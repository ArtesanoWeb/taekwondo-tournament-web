import type {
  Category,
  Gender,
  Registrant,
  TournamentStatus,
} from "@/lib/api/types";

const GENDER_ORDER: Gender[] = ["female", "male"];

/** `12, 14` → `12 a 14 años`; without a maximum → `18 años o más`. */
export function formatAgeRange(minAge: number, maxAge?: number | null): string {
  if (maxAge === null || maxAge === undefined) return `${minAge} años o más`;
  if (minAge === maxAge) return `${minAge} años`;
  return `${minAge} a ${maxAge} años`;
}

/** The category's grade group (`Principiantes`, `Avanzados`…), or `Festival`, which has none. */
export function gradeGroupLabel(category: Category): string | null {
  if (category.is_festival) return "Festival";
  return category.grade_group_name ?? null;
}

function byAgeThenWeight(a: Category, b: Category): number {
  const maxWeight = (category: Category) =>
    category.max_weight ?? Number.POSITIVE_INFINITY;
  return a.min_age - b.min_age || maxWeight(a) - maxWeight(b);
}

/** Groups categories by gender (female first), each group sorted by age and then weight. */
export function groupByGender(
  categories: Category[],
): { gender: Gender; categories: Category[] }[] {
  return GENDER_ORDER.map((gender) => ({
    gender,
    categories: categories
      .filter((category) => category.gender === gender)
      .toSorted(byAgeThenWeight),
  })).filter((group) => group.categories.length > 0);
}

/** Why a category has no bracket, and what to show instead. */
export type NoBracket =
  | { kind: "registration_open" }
  | { kind: "weigh_in"; festival: boolean; single: boolean }
  | { kind: "festival" }
  | { kind: "champion"; athlete: Pick<Registrant, "name" | "club"> }
  | { kind: "no_champion" }
  | { kind: "empty" };

/**
 * A category without a bracket (API 0.9.0): Festival never has one; with a single registrant there's
 * no match, and once the tournament starts that one is champion without a fight, if they passed
 * the weigh-in. Before the weigh-in the list is private.
 */
export function noBracket(
  status: TournamentStatus,
  category: Pick<Category, "is_festival">,
  registrants: Pick<Registrant, "name" | "club" | "weigh_in_status">[],
): NoBracket {
  if (status === "draft" || status === "registration_open") {
    return { kind: "registration_open" };
  }
  if (status === "weigh_in") {
    return {
      kind: "weigh_in",
      festival: category.is_festival,
      single: registrants.length === 1,
    };
  }
  if (category.is_festival) return { kind: "festival" };
  if (registrants.length === 0) return { kind: "empty" };
  const [only] = registrants;
  return registrants.length === 1 && only.weigh_in_status === "cleared"
    ? { kind: "champion", athlete: { name: only.name, club: only.club } }
    : { kind: "no_champion" };
}
