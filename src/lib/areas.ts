// The competition areas of a tournament: where each category fights on the event day. The API
// decides what happens to the matches; here only what the admin's screen shows and sends.

import type {
  Area,
  Category,
  CategoryAreaAssignment,
  CategoryStructure,
  Gender,
} from "@/lib/api/types";

/** The API's limit. */
export const MAX_AREA_NAME = 60;

type AreaColor = { value: string; label: string };

/** Without red nor blue: those are the sides of a match. */
export const AREA_COLORS: AreaColor[] = [
  { value: "#43A047", label: "Verde" },
  { value: "#FB8C00", label: "Naranja" },
  { value: "#8E24AA", label: "Morado" },
  { value: "#FDD835", label: "Amarillo" },
  { value: "#EC407A", label: "Rosado" },
  { value: "#00ACC1", label: "Turquesa" },
  { value: "#6D4C41", label: "Marrón" },
  { value: "#757575", label: "Gris" },
];

const sameColor = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

const inPalette = (color: string) =>
  AREA_COLORS.find(({ value }) => sameColor(value, color));

/** The palette, plus the area's own color first when it isn't there («Área 1» is born blue). */
export function colorOptions(current?: string): AreaColor[] {
  return current && !inPalette(current)
    ? [{ value: current, label: "Color actual" }, ...AREA_COLORS]
    : AREA_COLORS;
}

export function areaColorLabel(color: string): string {
  return inPalette(color)?.label ?? color;
}

/** What a new area starts with: the next free «Área N» and a color not used yet. */
export function suggestArea(areas: Area[]): { name: string; color: string } {
  const names = new Set(areas.map(({ name }) => name.trim().toLowerCase()));
  let number = areas.length + 1;
  while (names.has(`área ${number}`)) number += 1;
  const free = AREA_COLORS.find(
    ({ value }) => !areas.some(({ color }) => sameColor(color, value)),
  );
  return { name: `Área ${number}`, color: (free ?? AREA_COLORS[0]).value };
}

export function parseArea(
  name: string,
  color: string,
):
  | { ok: true; area: { name: string; color: string } }
  | { ok: false; error: string } {
  const trimmed = name.trim();
  if (!trimmed) return { ok: false, error: "Falta el nombre." };
  if (!/^#[0-9a-f]{6}$/i.test(color)) {
    return { ok: false, error: "Elige un color." };
  }
  return { ok: true, area: { name: trimmed, color } };
}

/** Festival and poomsae have no matches, so they never enter an area's queue. */
export function queueCategories(categories: Category[]): Category[] {
  return categories.filter(
    (category) => !category.is_festival && category.discipline === "sparring",
  );
}

export function countByArea(categories: Category[]): {
  byArea: Map<number, number>;
  unassigned: number;
} {
  const byArea = new Map<number, number>();
  let unassigned = 0;
  for (const { area_id } of queueCategories(categories)) {
    if (area_id === null || area_id === undefined) unassigned += 1;
    else byArea.set(area_id, (byArea.get(area_id) ?? 0) + 1);
  }
  return { byArea, unassigned };
}

type AgeDivision = CategoryStructure["age_divisions"][number];

export type DivisionRow = {
  division: AgeDivision;
  gender: Gender;
  categories: Category[];
  /** The area they all share, `null` if none has one, or `several`. */
  area: number | null | "several";
};

/**
 * One row per age division and gender. A category doesn't say its division, but it starts at the
 * same age (`min_age` is the division's `from_age`).
 */
export function divisionRows(
  categories: Category[],
  divisions: AgeDivision[],
): DivisionRow[] {
  const inQueue = queueCategories(categories);
  return divisions
    .toSorted((a, b) => a.from_age - b.from_age)
    .flatMap((division) =>
      (["female", "male"] as const).map((gender) => {
        const own = inQueue.filter(
          (category) =>
            category.gender === gender &&
            category.min_age === division.from_age,
        );
        const areas = new Set(own.map(({ area_id }) => area_id ?? null));
        const [first = null] = areas;
        return {
          division,
          gender,
          categories: own,
          area: areas.size > 1 ? ("several" as const) : first,
        };
      }),
    )
    .filter((row) => row.categories.length > 0);
}

const toId = (value: string): number | null =>
  /^[1-9]\d*$/.test(value) ? Number(value) : null;

/**
 * What to send when an area is picked, for one category or for a whole division and gender. `null`
 * when the form can't be read: a filter with a part missing would move more than what was asked.
 */
export function parseAssignment(fields: {
  /** Empty for «Sin área». */
  areaId: string;
  categoryId: string;
  divisionId: string;
  gender: string;
}): CategoryAreaAssignment | null {
  const area_id = toId(fields.areaId);
  if (area_id === null && fields.areaId !== "") return null;

  const categoryId = toId(fields.categoryId);
  if (categoryId !== null) return { area_id, category_ids: [categoryId] };

  const divisionId = toId(fields.divisionId);
  const { gender } = fields;
  if (divisionId === null || (gender !== "female" && gender !== "male")) {
    return null;
  }
  return {
    area_id,
    age_division_id: divisionId,
    gender,
    discipline: "sparring",
  };
}
