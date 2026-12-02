import { ErrorNotice } from "@/components/error-notice";
import { ExhibitionLink } from "@/components/exhibition-link";
import type { Bracket, ExhibitionCandidate } from "@/lib/api/types";

import { NewExhibitionButton } from "./new-exhibition-dialog";

type Loaded<T> =
  { ok: true; data: T } | { ok: false; error: { message: string } };

/**
 * The tournament's exhibition brackets, between champions without a fight, and (while it's being
 * played) the way to draw a new one.
 */
export function ExhibitionSection({
  tournamentId,
  brackets,
  candidates,
}: {
  tournamentId: number;
  brackets: Loaded<Bracket[]>;
  /** Only while the tournament is in progress: afterwards no bracket can be drawn. */
  candidates: Loaded<ExhibitionCandidate[]> | null;
}) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">Exhibición</h2>
        {candidates?.ok && candidates.data.length >= 2 && (
          <NewExhibitionButton
            tournamentId={tournamentId}
            candidates={candidates.data}
          />
        )}
      </div>
      {candidates && !candidates.ok && (
        <ErrorNotice message={candidates.error.message} />
      )}
      {candidates?.ok && candidates.data.length < 2 && (
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {candidates.data.length === 0
            ? "Todavía no hay campeones sin pelea."
            : "Solo hay 1 campeón sin pelea."}{" "}
          Una exhibición necesita al menos 2.
        </p>
      )}
      {!brackets.ok ? (
        <ErrorNotice message={brackets.error.message} />
      ) : brackets.data.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 p-4 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          Sin llaves de exhibición. Sirven para que los campeones sin pelea
          también compitan; no suman al podio ni al ranking.
        </p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {brackets.data.map((bracket) => (
            <li key={bracket.id}>
              <ExhibitionLink
                bracket={bracket}
                href={`/admin/exhibiciones/${bracket.id}`}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
