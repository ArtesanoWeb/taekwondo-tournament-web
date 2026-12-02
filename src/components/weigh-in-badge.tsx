import type { WeighInStatus } from "@/lib/api/types";
import { weighInStatusLabels } from "@/lib/labels";

const styles: Record<WeighInStatus, string> = {
  pending: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  failed_first:
    "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  second_allowed:
    "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200",
  cleared:
    "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300",
  disqualified: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  no_show: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  not_required: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300",
};

/**
 * Where a registration stands in the weigh-in, never the kilos. Festival isn't weighed: it says so
 * with `showFestival`, and shows nothing without it.
 */
export function WeighInBadge({
  status,
  showFestival = false,
}: {
  status: WeighInStatus;
  showFestival?: boolean;
}) {
  if (status === "not_required" && !showFestival) return null;
  return (
    <span
      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      {weighInStatusLabels[status]}
    </span>
  );
}
