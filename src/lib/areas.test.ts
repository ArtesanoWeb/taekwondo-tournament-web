import { describe, expect, it } from "vitest";

import type { Area, Category, CategoryStructure } from "@/lib/api/types";

import {
  AREA_COLORS,
  areaColorLabel,
  colorOptions,
  countByArea,
  divisionRows,
  parseArea,
  parseAssignment,
  queueCategories,
  suggestArea,
} from "./areas";

const area = (id: number, overrides: Partial<Area> = {}): Area => ({
  id,
  name: `Área ${id}`,
  color: "#1E88E5",
  tournament_id: 1,
  ...overrides,
});

const category = (id: number, overrides: Partial<Category> = {}): Category => ({
  id,
  name: `Categoría ${id}`,
  tournament_id: 1,
  gender: "female",
  discipline: "sparring",
  is_festival: false,
  has_bracket: false,
  rounds_to_win: 2,
  age_label: "Cadete",
  weight_label: "37.1–41 kg",
  min_age: 12,
  max_age: 14,
  min_weight: 37.1,
  max_weight: 41,
  grade_group_id: 1,
  grade_group_name: "Avanzados",
  area_id: null,
  ...overrides,
});

const division = (
  id: number,
  name: string,
  from_age: number,
): CategoryStructure["age_divisions"][number] => ({
  id,
  name,
  from_age,
  to_age: null,
  has_weight_divisions: from_age > 0,
  weight_limits: { male: [], female: [] },
});

describe("queueCategories", () => {
  it("leaves out what never fights in an area: Festival and poomsae", () => {
    const categories = [
      category(1),
      category(2, { is_festival: true }),
      category(3, { discipline: "poomsae" }),
    ];
    expect(queueCategories(categories).map(({ id }) => id)).toEqual([1]);
  });
});

describe("countByArea", () => {
  it("counts each area's categories, and the ones without an area", () => {
    const counts = countByArea([
      category(1, { area_id: 7 }),
      category(2, { area_id: 7 }),
      category(3),
      category(4, { area_id: undefined }),
      category(5, { is_festival: true }),
    ]);
    expect(counts.byArea.get(7)).toBe(2);
    expect(counts.byArea.get(8)).toBeUndefined();
    expect(counts.unassigned).toBe(2);
  });
});

describe("divisionRows", () => {
  const divisions = [
    division(1, "Festival", 0),
    division(2, "Infantil", 10),
    division(3, "Cadete", 12),
  ];

  it("makes a row per age division and gender, youngest first, without empty ones", () => {
    const rows = divisionRows(
      [
        category(1, { gender: "male" }),
        category(2),
        category(3, { min_age: 10 }),
        category(4, { min_age: 0, is_festival: true }),
      ],
      divisions,
    );
    expect(rows.map((row) => [row.division.name, row.gender])).toEqual([
      ["Infantil", "female"],
      ["Cadete", "female"],
      ["Cadete", "male"],
    ]);
  });

  it("says the area they share, none, or that they are in several", () => {
    const areaOf = (...ids: (number | null)[]) =>
      divisionRows(
        ids.map((area_id, index) => category(index, { area_id })),
        divisions,
      )[0].area;
    expect(areaOf(7, 7)).toBe(7);
    expect(areaOf(null, null)).toBeNull();
    expect(areaOf(7, 8)).toBe("several");
    expect(areaOf(7, null)).toBe("several");
  });
});

describe("area colors", () => {
  it("offers neither red nor blue, the sides of a match", () => {
    const labels = AREA_COLORS.map(({ label }) => label);
    expect(labels).not.toContain("Rojo");
    expect(labels).not.toContain("Azul");
  });

  it("keeps an area's color when it isn't in the palette", () => {
    expect(colorOptions("#1E88E5")[0]).toEqual({
      value: "#1E88E5",
      label: "Color actual",
    });
    expect(colorOptions("#43a047")).toEqual(AREA_COLORS);
    expect(colorOptions()).toEqual(AREA_COLORS);
  });

  it("names a color for the confirmation", () => {
    expect(areaColorLabel("#43a047")).toBe("Verde");
    expect(areaColorLabel("#1E88E5")).toBe("#1E88E5");
  });
});

describe("suggestArea", () => {
  it("proposes the next free number and a color nobody uses", () => {
    expect(suggestArea([area(1), area(2, { color: "#43a047" })])).toEqual({
      name: "Área 3",
      color: AREA_COLORS[1].value,
    });
  });

  it("skips a name that is taken", () => {
    expect(suggestArea([area(1), area(9, { name: "área 3" })]).name).toBe(
      "Área 4",
    );
  });

  it("repeats a color once they are all used", () => {
    const all = AREA_COLORS.map(({ value }, index) =>
      area(index + 1, { color: value }),
    );
    expect(suggestArea(all).color).toBe(AREA_COLORS[0].value);
  });
});

describe("parseArea", () => {
  it("trims the name and accepts a #RRGGBB color", () => {
    expect(parseArea(" Área A ", "#43A047")).toEqual({
      ok: true,
      area: { name: "Área A", color: "#43A047" },
    });
  });

  it("says what is missing", () => {
    expect(parseArea("  ", "#43A047")).toEqual({
      ok: false,
      error: "Falta el nombre.",
    });
    expect(parseArea("Área A", "verde")).toEqual({
      ok: false,
      error: "Elige un color.",
    });
  });
});

describe("parseAssignment", () => {
  const fields = { areaId: "7", categoryId: "", divisionId: "", gender: "" };

  it("sends one category on its own", () => {
    expect(parseAssignment({ ...fields, categoryId: "12" })).toEqual({
      area_id: 7,
      category_ids: [12],
    });
  });

  it("sends a division and gender, only its matches: poomsae has no area", () => {
    expect(
      parseAssignment({ ...fields, divisionId: "3", gender: "female" }),
    ).toEqual({
      area_id: 7,
      age_division_id: 3,
      gender: "female",
      discipline: "sparring",
    });
  });

  it("takes an empty area as none", () => {
    expect(
      parseAssignment({ ...fields, areaId: "", categoryId: "12" })?.area_id,
    ).toBeNull();
  });

  it("rejects what it can't identify, never a whole tournament by mistake", () => {
    expect(parseAssignment(fields)).toBeNull();
    expect(parseAssignment({ ...fields, divisionId: "3" })).toBeNull();
    expect(parseAssignment({ ...fields, gender: "female" })).toBeNull();
    expect(
      parseAssignment({ ...fields, areaId: "several", categoryId: "12" }),
    ).toBeNull();
    expect(
      parseAssignment({ ...fields, divisionId: "3", gender: "x" }),
    ).toBeNull();
  });
});
