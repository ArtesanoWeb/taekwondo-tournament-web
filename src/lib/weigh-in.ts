// The official weigh-in of a registration (API 0.9.0): what the admin types, whether it fits the
// category and how the list is split while weighing.

import { MAX_WEIGHT_KG } from "@/lib/athlete-form";
import type { Category, Registration, WeighInStatus } from "@/lib/api/types";
import { normalize } from "@/lib/athlete-search";

/** `48,3` or `48.3` → 48.3. One decimal at most, like the API (422 with 48.05). */
export function parseWeighInWeight(
  text: string,
): { ok: true; kg: number } | { ok: false; error: string } {
  const value = text.trim().replace(",", ".");
  if (!value) return { ok: false, error: "Falta el peso." };
  const kg = /^\d+(\.\d)?$/.test(value) ? Number(value) : NaN;
  if (!(kg > 0 && kg <= MAX_WEIGHT_KG)) {
    return {
      ok: false,
      error: `El peso debe ser un número mayor que 0 y de hasta ${MAX_WEIGHT_KG} kg, con un decimal como máximo.`,
    };
  }
  return { ok: true, kg };
}

/** Inclusive limits and no tolerance, like the API: 45 fits «Hasta 45 kg», 45.1 doesn't. */
export function fitsCategory(
  category: Pick<Category, "min_weight" | "max_weight">,
  kg: number,
): boolean {
  const { min_weight: min, max_weight: max } = category;
  return (min == null || kg >= min) && (max == null || kg <= max);
}

export type WeighInFilter = "all" | "pending" | "deciding" | "cleared" | "out";

/** Which filter of the weigh-in screen a status belongs to (Festival only shows under «Todos»). */
const filterOf: Record<WeighInStatus, WeighInFilter | null> = {
  pending: "pending",
  failed_first: "deciding",
  second_allowed: "deciding",
  cleared: "cleared",
  disqualified: "out",
  no_show: "out",
  not_required: null,
};

export function inFilter(
  status: WeighInStatus,
  filter: WeighInFilter,
): boolean {
  return filter === "all" || filterOf[status] === filter;
}

/** How many registrations fall in each filter. */
export function countByFilter(
  registrations: Pick<Registration, "weigh_in_status">[],
): Record<WeighInFilter, number> {
  const counts = { all: 0, pending: 0, deciding: 0, cleared: 0, out: 0 };
  for (const { weigh_in_status: status } of registrations) {
    counts.all += 1;
    const filter = filterOf[status];
    if (filter) counts[filter] += 1;
  }
  return counts;
}

/** Name or CI, without accents or case: `perez` finds `Pérez`. */
export function matchesRegistration(
  registration: Pick<Registration, "athlete">,
  query: string,
): boolean {
  const wanted = normalize(query);
  if (!wanted) return true;
  const { name, ci } = registration.athlete;
  return (
    normalize(name).includes(wanted) ||
    (ci ?? "").toLowerCase().includes(wanted)
  );
}
