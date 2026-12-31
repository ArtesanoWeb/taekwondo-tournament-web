// What a number field on a phone lets through, checked after each change (see `DigitsInput`).

/** `integer`: digits only. `one-decimal`: a weight, with one decimal after a dot or a comma. */
export type NumberInputKind = "integer" | "one-decimal";

const countNonDigits = (text: string) => text.replace(/\d/g, "").length;

/**
 * Whether the field may go from `previous` to `next`. A whole-number field refuses any new
 * non-digit instead of stripping them all, so a value already saved with decimals (an athlete
 * weighing 38.5 kg) can't silently become 385. A weight takes one decimal at most, like the API.
 */
export function acceptsNumberInput(
  previous: string,
  next: string,
  kind: NumberInputKind,
): boolean {
  if (kind === "one-decimal") return /^\d*(?:[.,]\d?)?$/.test(next);
  return countNonDigits(next) <= countNonDigits(previous);
}
