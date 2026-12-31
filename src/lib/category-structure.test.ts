import { describe, expect, it } from "vitest";

import type { CategoryStructure } from "@/lib/api/types";

import {
  ageRange,
  countByAge,
  parseWeightLimits,
  toDraft,
  toGrade,
  toUpdate,
  type DivisionDraft,
  type GroupDraft,
} from "./category-structure";

const noPoomsaeMinimums = {
  poomsae_min_gold: null,
  poomsae_min_silver: null,
  poomsae_min_bronze: null,
};

const structure: CategoryStructure = {
  grade_groups: [
    {
      id: 1,
      name: "Iniciación",
      from_grade: "kup_10",
      to_grade: "kup_6",
      ...noPoomsaeMinimums,
    },
    {
      id: 2,
      name: "Avanzados",
      from_grade: "kup_5",
      to_grade: "dan",
      ...noPoomsaeMinimums,
    },
  ],
  age_divisions: [
    {
      id: 1,
      name: "Festival",
      from_age: 0,
      to_age: 9,
      has_weight_divisions: false,
      weight_limits: { male: [], female: [] },
    },
    {
      id: 2,
      name: "Infantil",
      from_age: 10,
      to_age: 11,
      has_weight_divisions: true,
      weight_limits: { male: [26, 29.5], female: [26] },
    },
  ],
};

describe("toDraft", () => {
  it("leaves Festival out and writes the limits as text", () => {
    const draft = toDraft(structure);
    expect(draft.groups.map((group) => group.name)).toEqual([
      "Iniciación",
      "Avanzados",
    ]);
    expect(draft.divisions).toEqual([
      {
        key: "d2",
        id: 2,
        name: "Infantil",
        fromAge: "10",
        male: "26, 29.5",
        female: "26",
      },
    ]);
  });
});

describe("parseWeightLimits", () => {
  it("reads numbers separated by commas, semicolons or spaces", () => {
    expect(parseWeightLimits(" 48, 55.5;63  73 ")).toEqual({
      ok: true,
      limits: [48, 55.5, 63, 73],
    });
    expect(parseWeightLimits("")).toEqual({ ok: true, limits: [] });
  });

  it("rejects more than one decimal, commas as decimals and over 30 limits", () => {
    expect(parseWeightLimits("48.05").ok).toBe(false);
    expect(parseWeightLimits("abc").ok).toBe(false);
    const many = Array.from({ length: 31 }, (_, i) => i + 20).join(", ");
    expect(parseWeightLimits(many)).toEqual({
      ok: false,
      error: "hasta 30 límites",
    });
  });
});

describe("toUpdate", () => {
  it("keeps the ids of what exists and sends new rows without one", () => {
    const draft = toDraft(structure);
    draft.divisions.push({
      key: "new",
      id: null,
      name: " Cadete ",
      fromAge: "12",
      male: "33, 37",
      female: "",
    });
    const result = toUpdate(draft);
    expect(result).toEqual({
      ok: true,
      body: {
        grade_groups: [
          {
            id: 1,
            name: "Iniciación",
            from_grade: "kup_10",
            ...noPoomsaeMinimums,
          },
          {
            id: 2,
            name: "Avanzados",
            from_grade: "kup_5",
            ...noPoomsaeMinimums,
          },
        ],
        age_divisions: [
          {
            id: 2,
            name: "Infantil",
            from_age: 10,
            weight_limits: { male: [26, 29.5], female: [26] },
          },
          {
            name: "Cadete",
            from_age: 12,
            weight_limits: { male: [33, 37], female: [] },
          },
        ],
      },
    });
  });

  it("keeps the poomsae minimums, which the API erases when they aren't sent", () => {
    const minimums = {
      poomsae_min_gold: 8.5,
      poomsae_min_silver: 7,
      poomsae_min_bronze: null,
    };
    const [first, second] = structure.grade_groups;
    const result = toUpdate(
      toDraft({
        ...structure,
        grade_groups: [{ ...first, ...minimums }, second],
      }),
    );
    expect(result).toMatchObject({
      ok: true,
      body: { grade_groups: [minimums, noPoomsaeMinimums] },
    });
  });

  it("names the division whose text can't be read", () => {
    const draft = toDraft(structure);
    draft.divisions[0].female = "26, 2x";
    expect(toUpdate(draft)).toMatchObject({
      ok: false,
      error: expect.stringMatching(/^Infantil, femenino: «2x»/),
    });
  });
});

describe("toGrade", () => {
  const groups = [
    { fromGrade: "kup_10" },
    { fromGrade: "kup_5" },
  ] as GroupDraft[];
  it("ends each group before the next one starts, and the last at Dan", () => {
    expect(toGrade(groups, 0)).toBe("kup_6");
    expect(toGrade(groups, 1)).toBe("dan");
  });
});

describe("ageRange", () => {
  const divisions = [
    { fromAge: "10" },
    { fromAge: "12" },
    { fromAge: "15" },
    { fromAge: "18" },
  ] as DivisionDraft[];
  it("goes up to the age before the next division", () => {
    expect(ageRange(divisions, 0)).toBe("10 a 11 años");
    expect(ageRange(divisions, 2)).toBe("15 a 17 años");
    expect(ageRange(divisions, 3)).toBe("18 años o más");
  });
});

describe("countByAge", () => {
  it("counts the categories of each age division, in order", () => {
    const category = (age_label: string) =>
      ({ age_label }) as Parameters<typeof countByAge>[0][number];
    expect(
      countByAge([
        category("Infantil"),
        category("Infantil"),
        category("Cadete"),
      ]),
    ).toEqual([
      { ageLabel: "Infantil", count: 2 },
      { ageLabel: "Cadete", count: 1 },
    ]);
  });
});
