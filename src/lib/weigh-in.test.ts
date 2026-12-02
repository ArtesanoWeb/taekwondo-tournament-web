import { describe, expect, it } from "vitest";

import {
  countByFilter,
  fitsCategory,
  inFilter,
  parseWeighInWeight,
} from "./weigh-in";

describe("parseWeighInWeight", () => {
  it("reads a comma or a dot, one decimal at most", () => {
    expect(parseWeighInWeight("48,3")).toEqual({ ok: true, kg: 48.3 });
    expect(parseWeighInWeight(" 45 ")).toEqual({ ok: true, kg: 45 });
  });

  it.each(["", "abc", "48.05", "0", "-3", "251"])("rejects %j", (text) => {
    expect(parseWeighInWeight(text)).toMatchObject({ ok: false });
  });
});

describe("fitsCategory", () => {
  const division = { min_weight: 41.1, max_weight: 45 };

  it("includes both limits, without tolerance", () => {
    expect(fitsCategory(division, 41.1)).toBe(true);
    expect(fitsCategory(division, 45)).toBe(true);
    expect(fitsCategory(division, 45.1)).toBe(false);
    expect(fitsCategory(division, 41)).toBe(false);
  });

  it("has no upper limit in the heaviest division, nor any in Festival", () => {
    expect(fitsCategory({ min_weight: 65.1, max_weight: null }, 120)).toBe(
      true,
    );
    expect(fitsCategory({ min_weight: null, max_weight: null }, 20)).toBe(true);
  });
});

describe("weigh-in filters", () => {
  it("groups the statuses the admin acts on", () => {
    expect(inFilter("failed_first", "deciding")).toBe(true);
    expect(inFilter("second_allowed", "deciding")).toBe(true);
    expect(inFilter("no_show", "out")).toBe(true);
    expect(inFilter("not_required", "pending")).toBe(false);
    expect(inFilter("not_required", "all")).toBe(true);
  });

  it("counts each filter, Festival only in the total", () => {
    const statuses = [
      "pending",
      "pending",
      "failed_first",
      "cleared",
      "disqualified",
      "not_required",
    ] as const;
    expect(
      countByFilter(statuses.map((status) => ({ weigh_in_status: status }))),
    ).toEqual({ all: 6, pending: 2, deciding: 1, cleared: 1, out: 1 });
  });
});
