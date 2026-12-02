// The club ranking and the podiums come from the API (`GET /tournaments/{id}/ranking` and
// `/podiums`), which applies the official rules: forfeits, disqualifications, Festival and
// categories without a fight. Here only what the screens derive from them.

import type {
  CategoryPodium,
  PodiumAthlete,
  Tournament,
} from "@/lib/api/types";

/** A category won without a fight, for the table under the ranking. */
export type WithoutFightChampion = {
  categoryId: number;
  categoryName: string;
  athlete: PodiumAthlete;
};

/** The champions who never fought (`without_fight`), in the API's category order. */
export function withoutFightChampions(
  podiums: CategoryPodium[],
): WithoutFightChampion[] {
  return podiums.flatMap((podium) =>
    podium.gold && podium.without_fight
      ? [
          {
            categoryId: podium.category_id,
            categoryName: podium.category_name,
            athlete: podium.gold,
          },
        ]
      : [],
  );
}

export type PointsTable = Pick<
  Tournament,
  | "points_gold"
  | "points_silver"
  | "points_bronze"
  | "points_without_fight"
  | "points_festival"
>;

/** The five results that give points, in the order they're shown and edited. */
export const POINT_KEYS = [
  "points_gold",
  "points_silver",
  "points_bronze",
  "points_without_fight",
  "points_festival",
] as const satisfies readonly (keyof PointsTable)[];

export const pointLabels: Record<keyof PointsTable, string> = {
  points_gold: "Oro",
  points_silver: "Plata",
  points_bronze: "Bronce",
  points_without_fight: "Sin pelea",
  points_festival: "Festival",
};

/** «Oro 7 · Plata 3 · Bronce 1 · Sin pelea 1 · Festival 7». */
export function pointsLegend(points: PointsTable): string {
  return POINT_KEYS.map((key) => `${pointLabels[key]} ${points[key]}`).join(
    " · ",
  );
}

export const MAX_POINTS = 1000;

/** The five points typed in the admin, as whole numbers from 0 to 1000 (what the API accepts). */
export function parsePoints(
  read: (key: keyof PointsTable) => FormDataEntryValue | null,
): { ok: true; points: PointsTable } | { ok: false; error: string } {
  const points = {} as PointsTable;
  for (const key of POINT_KEYS) {
    const text = String(read(key) ?? "").trim();
    const value = Number(text);
    if (!/^\d+$/.test(text) || value > MAX_POINTS) {
      return {
        ok: false,
        error: `${pointLabels[key]}: un número entero de 0 a ${MAX_POINTS}.`,
      };
    }
    points[key] = value;
  }
  return { ok: true, points };
}
