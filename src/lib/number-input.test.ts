import { describe, expect, it } from "vitest";

import { acceptsNumberInput } from "./number-input";

describe("acceptsNumberInput", () => {
  it("only takes digits in a whole-number field", () => {
    expect(acceptsNumberInput("4", "45", "integer")).toBe(true);
    expect(acceptsNumberInput("4", "4.", "integer")).toBe(false);
    expect(acceptsNumberInput("4", "-4", "integer")).toBe(false);
  });

  it("keeps a value saved with decimals while it's edited in a whole-number field", () => {
    // An athlete saved as 38.5: deleting a digit mustn't turn it into 385.
    expect(acceptsNumberInput("38.5", "3.5", "integer")).toBe(true);
    expect(acceptsNumberInput("38.5", "38.5.", "integer")).toBe(false);
  });

  it("takes one decimal, with a dot or a comma, in a weight", () => {
    expect(acceptsNumberInput("38", "38,", "one-decimal")).toBe(true);
    expect(acceptsNumberInput("38,", "38,5", "one-decimal")).toBe(true);
    expect(acceptsNumberInput("38", "38.5", "one-decimal")).toBe(true);
    expect(acceptsNumberInput("", "", "one-decimal")).toBe(true);
  });

  it("refuses a second decimal, a second separator or a sign in a weight", () => {
    expect(acceptsNumberInput("38.5", "38.55", "one-decimal")).toBe(false);
    expect(acceptsNumberInput("38.5", "38.5.", "one-decimal")).toBe(false);
    expect(acceptsNumberInput("38", "38,.", "one-decimal")).toBe(false);
    expect(acceptsNumberInput("38", "-38", "one-decimal")).toBe(false);
  });
});
