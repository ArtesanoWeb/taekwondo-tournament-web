import Link from "next/link";

import { secondaryButtonClass } from "@/components/button-classes";
import { ErrorNotice } from "@/components/error-notice";
import type { Result } from "@/lib/api/client";
import type { Area, Category } from "@/lib/api/types";
import { countByArea } from "@/lib/areas";

/** The way into the tournament's areas. Nothing with an API older than 0.11, which has none (404). */
export function AreasCard({
  tournamentId,
  areas,
  categories,
  started,
}: {
  tournamentId: number;
  areas: Result<Area[]>;
  categories: Category[];
  started: boolean;
}) {
  if (!areas.ok) {
    return areas.error.status === 404 ? null : (
      <ErrorNotice message={areas.error.message} />
    );
  }
  const count = areas.data.length;
  const { unassigned } = countByArea(categories);

  return (
    <section
      aria-labelledby="areas"
      className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h2
          id="areas"
          className="text-sm font-medium text-zinc-600 dark:text-zinc-400"
        >
          Áreas de competición
        </h2>
        <p className="text-lg font-semibold">
          {count} {count === 1 ? "área" : "áreas"}
        </p>
        {!started && unassigned > 0 && (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {unassigned}{" "}
            {unassigned === 1
              ? "categoría sin área: se le asigna una"
              : "categorías sin área: se reparten solas"}{" "}
            al iniciar.
          </p>
        )}
      </div>
      <Link
        href={`/admin/torneos/${tournamentId}/areas`}
        className={`${secondaryButtonClass} shrink-0`}
      >
        Editar
      </Link>
    </section>
  );
}
