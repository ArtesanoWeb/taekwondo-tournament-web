// Editing a tournament's category structure (`/category-structure`): the grade groups and the age
// divisions with their weight limits. The API checks everything on save (or on a preview,
// `validate_only`); here only what's needed to send it: turning the typed text into numbers.

import type {
  CategoryPreview,
  CategoryStructure,
  CategoryStructureUpdate,
  Grade,
} from "@/lib/api/types";

/** Grades from the lowest up, the order the groups follow. */
export const GRADES: Grade[] = [
  "kup_10",
  "kup_9",
  "kup_8",
  "kup_7",
  "kup_6",
  "kup_5",
  "kup_4",
  "kup_3",
  "kup_2",
  "kup_1",
  "dan",
];

/** The API's limits: names up to 60 characters, up to 30 weight limits per list. */
export const MAX_NAME = 60;
export const MAX_WEIGHT_LIMITS = 30;
/** The first division after Festival starts at this age. */
export const FIRST_AGE = 10;

export type GroupDraft = {
  /** For React lists: new rows have no `id` yet. */
  key: string;
  id: number | null;
  name: string;
  fromGrade: Grade;
  /** Not edited here, but sent back as they came: the API erases the ones it doesn't get. */
  poomsaeMinimums?: Pick<
    CategoryStructure["grade_groups"][number],
    "poomsae_min_gold" | "poomsae_min_silver" | "poomsae_min_bronze"
  >;
};

export type DivisionDraft = {
  key: string;
  id: number | null;
  name: string;
  /** As typed. */
  fromAge: string;
  /** Upper limits as typed, such as «48, 55, 63». */
  male: string;
  female: string;
};

export type StructureDraft = {
  groups: GroupDraft[];
  divisions: DivisionDraft[];
};

/** Festival is the first division, always there and fixed: it isn't sent nor edited. */
export function isFestival(
  division: CategoryStructure["age_divisions"][number],
) {
  return !division.has_weight_divisions && division.from_age === 0;
}

const formatLimits = (limits: number[]) =>
  limits.map((limit) => String(limit)).join(", ");

/** The structure as the API gives it, ready to edit. */
export function toDraft(structure: CategoryStructure): StructureDraft {
  return {
    groups: structure.grade_groups.map((group) => ({
      key: `g${group.id}`,
      id: group.id,
      name: group.name,
      fromGrade: group.from_grade,
      poomsaeMinimums: {
        poomsae_min_gold: group.poomsae_min_gold,
        poomsae_min_silver: group.poomsae_min_silver,
        poomsae_min_bronze: group.poomsae_min_bronze,
      },
    })),
    divisions: structure.age_divisions
      .filter((division) => !isFestival(division))
      .map((division) => ({
        key: `d${division.id}`,
        id: division.id,
        name: division.name,
        fromAge: String(division.from_age),
        male: formatLimits(division.weight_limits.male),
        female: formatLimits(division.weight_limits.female),
      })),
  };
}

/**
 * Weight limits typed as a list: numbers separated by commas, semicolons or spaces, with a point
 * for decimals («48, 55.5, 63»). Empty means a single division with every weight. Order and
 * repeats are the API's to check; here only that each one is a number with one decimal at most.
 */
export function parseWeightLimits(
  text: string,
): { ok: true; limits: number[] } | { ok: false; error: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (parts.length > MAX_WEIGHT_LIMITS) {
    return { ok: false, error: `hasta ${MAX_WEIGHT_LIMITS} límites` };
  }
  const limits: number[] = [];
  for (const part of parts) {
    if (!/^\d+(\.\d)?$/.test(part)) {
      return {
        ok: false,
        error: `«${part}» no es un peso (en kg, con un decimal como máximo y punto decimal)`,
      };
    }
    limits.push(Number(part));
  }
  return { ok: true, limits };
}

/** The draft as `PUT /category-structure` takes it, or the first thing that can't be read. */
export function toUpdate(
  draft: StructureDraft,
): { ok: true; body: CategoryStructureUpdate } | { ok: false; error: string } {
  const divisions: CategoryStructureUpdate["age_divisions"] = [];
  for (const division of draft.divisions) {
    const label = division.name.trim() || "Una división sin nombre";
    if (!/^\d+$/.test(division.fromAge.trim())) {
      return {
        ok: false,
        error: `${label}: la edad desde es un número entero.`,
      };
    }
    const male = parseWeightLimits(division.male);
    if (!male.ok)
      return { ok: false, error: `${label}, masculino: ${male.error}.` };
    const female = parseWeightLimits(division.female);
    if (!female.ok) {
      return { ok: false, error: `${label}, femenino: ${female.error}.` };
    }
    divisions.push({
      ...(division.id !== null && { id: division.id }),
      name: division.name.trim(),
      from_age: Number(division.fromAge.trim()),
      weight_limits: { male: male.limits, female: female.limits },
    });
  }
  return {
    ok: true,
    body: {
      grade_groups: draft.groups.map((group) => ({
        ...(group.id !== null && { id: group.id }),
        name: group.name.trim(),
        from_grade: group.fromGrade,
        ...group.poomsaeMinimums,
      })),
      age_divisions: divisions,
    },
  };
}

/** The last grade of each group: the one before the next group's first; the last one, Dan. */
export function toGrade(groups: GroupDraft[], index: number): Grade | null {
  if (index === groups.length - 1) return "dan";
  const next = GRADES.indexOf(groups[index + 1].fromGrade);
  return next > 0 ? GRADES[next - 1] : null;
}

/** «Hasta 11 años», «12 a 14 años», «Desde 18 años»: the ages each division takes, as typed. */
export function ageRange(divisions: DivisionDraft[], index: number): string {
  const from = Number(divisions[index].fromAge);
  const next =
    index < divisions.length - 1 ? Number(divisions[index + 1].fromAge) : null;
  if (!Number.isInteger(from) || divisions[index].fromAge.trim() === "")
    return "";
  if (next === null) return `${from} años o más`;
  if (!Number.isInteger(next) || next - 1 < from) return "";
  return next - 1 === from ? `${from} años` : `${from} a ${next - 1} años`;
}

/** How many categories a preview gives per age division, in the order they come. */
export function countByAge(
  categories: CategoryPreview[],
): { ageLabel: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const category of categories) {
    counts.set(category.age_label, (counts.get(category.age_label) ?? 0) + 1);
  }
  return [...counts].map(([ageLabel, count]) => ({ ageLabel, count }));
}
