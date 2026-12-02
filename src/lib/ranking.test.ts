import { describe, expect, it } from "vitest";

import type { CategoryPodium } from "@/lib/api/types";

import { parsePoints, pointsLegend, withoutFightChampions } from "./ranking";

const athlete = (id: number, name: string) => ({
  id,
  name,
  club_id: 1,
  club_name: "Club Halcones",
});

const podium = (
  category_id: number,
  overrides: Partial<CategoryPodium> = {},
): CategoryPodium => ({
  category_id,
  category_name: `Categoría ${category_id}`,
  gold: null,
  silver: null,
  bronze: null,
  without_fight: false,
  ...overrides,
});

describe("withoutFightChampions", () => {
  it("keeps only the champions who never fought, in the API's order", () => {
    const podiums = [
      podium(1, { gold: athlete(10, "Ana"), without_fight: true }),
      podium(2, { gold: athlete(20, "Bea"), silver: athlete(30, "Caro") }),
      podium(3),
      podium(4, { gold: athlete(40, "Dani"), without_fight: true }),
    ];
    expect(withoutFightChampions(podiums)).toEqual([
      {
        categoryId: 1,
        categoryName: "Categoría 1",
        athlete: athlete(10, "Ana"),
      },
      {
        categoryId: 4,
        categoryName: "Categoría 4",
        athlete: athlete(40, "Dani"),
      },
    ]);
  });

  it("is empty when every champion fought or nothing is decided yet", () => {
    expect(withoutFightChampions([podium(1), podium(2)])).toEqual([]);
  });
});

describe("pointsLegend", () => {
  it("lists the five results with this tournament's points", () => {
    expect(
      pointsLegend({
        points_gold: 10,
        points_silver: 5,
        points_bronze: 2,
        points_without_fight: 1,
        points_festival: 7,
      }),
    ).toBe("Oro 10 · Plata 5 · Bronce 2 · Sin pelea 1 · Festival 7");
  });
});

describe("parsePoints", () => {
  const form = (values: Record<string, string>) => (key: string) =>
    values[key] ?? null;
  const valid = {
    points_gold: "7",
    points_silver: "3",
    points_bronze: "1",
    points_without_fight: "1",
    points_festival: "0",
  };

  it("reads the five points as whole numbers", () => {
    expect(parsePoints(form(valid))).toEqual({
      ok: true,
      points: {
        points_gold: 7,
        points_silver: 3,
        points_bronze: 1,
        points_without_fight: 1,
        points_festival: 0,
      },
    });
  });

  it("names the first value that isn't a whole number from 0 to 1000", () => {
    expect(parsePoints(form({ ...valid, points_silver: "" }))).toEqual({
      ok: false,
      error: "Plata: un número entero de 0 a 1000.",
    });
    expect(parsePoints(form({ ...valid, points_bronze: "1.5" }))).toMatchObject(
      { ok: false },
    );
    expect(
      parsePoints(form({ ...valid, points_festival: "1001" })),
    ).toMatchObject({ ok: false, error: expect.stringMatching(/^Festival/) });
  });
});
