import Link from "next/link";
import { notFound } from "next/navigation";

import { BracketStatsSummary } from "@/components/bracket-stats";
import { ErrorNotice } from "@/components/error-notice";
import { ExhibitionLink } from "@/components/exhibition-link";
import { RankingLink } from "@/components/ranking-link";
import { LiveRefresh } from "@/components/live-refresh";
import { TitleBar } from "@/components/title-bar";
import { TournamentStatusBadge } from "@/components/tournament-status-badge";
import {
  getBracket,
  getCategories,
  getExhibitionBrackets,
  getRegistrants,
  getTournament,
} from "@/lib/api/public";
import type { Category, Tournament } from "@/lib/api/types";
import { type BracketStats, bracketStats } from "@/lib/bracket";
import {
  formatAgeRange,
  gradeGroupLabel,
  groupByGender,
} from "@/lib/categories";
import { registrantsArePublic } from "@/lib/tournaments";
import { formatDate, formatDateTime } from "@/lib/format";
import { genderLabels } from "@/lib/labels";

export async function TournamentDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const tournamentId = Number(id);

  const tournament = await getTournament(tournamentId);
  if (!tournament.ok) {
    if (tournament.error.status === 404) notFound();
    return <ErrorNotice message={tournament.error.message} />;
  }
  const { status } = tournament.data;
  // While the registration is open, who is registered isn't public yet and the ~200 categories of
  // the structure are almost all empty: the page shows only the deadline. From the weigh-in on, the
  // categories with someone registered.
  if (status === "registration_open") {
    return <OpenRegistration tournament={tournament.data} />;
  }
  const categories = await getCategories(
    tournamentId,
    registrantsArePublic(status),
  );

  // While it's being played, from the brackets.
  const stats =
    tournament.data.status === "in_progress" && categories.ok
      ? await fetchCategoryStats(categories.data)
      : undefined;
  const exhibitions =
    status === "in_progress" || status === "finished"
      ? await getExhibitionBrackets(tournamentId)
      : null;
  // During the weigh-in there are no brackets yet: how many are registered in each category.
  const registered =
    status === "weigh_in" && categories.ok
      ? await fetchRegistrantCounts(categories.data)
      : undefined;
  // The oldest of what's on screen: the reads are cached for a few seconds.
  const updatedAt = categories.ok
    ? [tournament.fetchedAt, categories.fetchedAt].toSorted()[0]
    : tournament.fetchedAt;

  return (
    <>
      <TitleBar
        title={tournament.data.name}
        parentHref="/"
        parentLabel="Torneos"
        subtitle={
          <div className="flex flex-col items-start gap-2">
            <TournamentStatusBadge status={tournament.data.status} />
            <TournamentFacts tournament={tournament.data} />
            {tournament.data.status === "in_progress" && (
              <LiveRefresh updatedAt={updatedAt} />
            )}
          </div>
        }
      />

      {(status === "in_progress" || status === "finished") && (
        <RankingLink href={`/torneos/${tournament.data.id}/ranking`} />
      )}
      {status === "weigh_in" && (
        <p className="rounded-lg border border-dashed border-zinc-300 p-4 text-center text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          Las inscripciones están cerradas y se está pesando a los inscritos.
          Las llaves se sortean al empezar el torneo.
        </p>
      )}

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Categorías</h2>
        {categories.ok ? (
          <CategoryGroups
            categories={categories.data}
            stats={stats}
            registered={registered}
          />
        ) : (
          <ErrorNotice message={categories.error.message} />
        )}
      </section>

      {/* Only once there is one: most tournaments won't have any. */}
      {exhibitions?.ok && exhibitions.data.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">Exhibición</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {exhibitions.data.map((bracket) => (
              <li key={bracket.id}>
                <ExhibitionLink
                  bracket={bracket}
                  href={`/exhibiciones/${bracket.id}`}
                />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function OpenRegistration({ tournament }: { tournament: Tournament }) {
  const deadline = tournament.registration_deadline;
  return (
    <>
      <TitleBar
        title={tournament.name}
        parentHref="/"
        parentLabel="Torneos"
        subtitle={
          <div className="flex flex-col items-start gap-2">
            <TournamentStatusBadge status={tournament.status} />
            <TournamentFacts tournament={tournament} />
          </div>
        }
      />
      <section className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-5 text-center dark:border-zinc-800">
        {deadline && (
          <p className="text-lg font-semibold">
            Inscripciones abiertas hasta el{" "}
            <time dateTime={deadline}>{formatDateTime(deadline)}</time>
          </p>
        )}
        <p className="text-zinc-600 dark:text-zinc-400">
          Las categorías con sus inscritos se publican al cerrar las
          inscripciones.
        </p>
      </section>
    </>
  );
}

/** When and where: labelled, so a visitor knows the date is the tournament's day. */
function TournamentFacts({ tournament }: { tournament: Tournament }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
      <dt className="text-zinc-500">Fecha del torneo</dt>
      <dd>
        <time dateTime={tournament.date}>{formatDate(tournament.date)}</time>
      </dd>
      <dt className="text-zinc-500">Lugar</dt>
      <dd>{tournament.location}</dd>
    </dl>
  );
}

function formatRegistered(count: number): string {
  return count === 1 ? "1 inscrito" : `${count} inscritos`;
}

/** Registrants per category, from the public lists (cached). A failed one just shows nothing. */
async function fetchRegistrantCounts(
  categories: Category[],
): Promise<Map<number, number>> {
  const entries = await Promise.all(
    categories.map(async (category) => {
      const registrants = await getRegistrants(category.id);
      return registrants.ok
        ? ([category.id, registrants.data.length] as const)
        : null;
    }),
  );
  return new Map(entries.filter((entry) => entry !== null));
}

async function fetchCategoryStats(
  categories: Category[],
): Promise<Map<number, BracketStats | null>> {
  const entries = await Promise.all(
    categories.map(async (category) => {
      // Without a bracket there's nothing to ask for: one request less per category, and this
      // runs again on every live refresh.
      if (!category.has_bracket) return [category.id, null] as const;
      const bracket = await getBracket(category.id);
      if (bracket.ok) {
        return [category.id, bracketStats(bracket.data.matches)] as const;
      }
      // A 404 is a bracket not drawn yet; any other failure just shows nothing.
      return bracket.error.status === 404
        ? ([category.id, null] as const)
        : null;
    }),
  );
  return new Map(entries.filter((entry) => entry !== null));
}

function CategoryGroups({
  categories,
  stats,
  registered,
}: {
  categories: Category[];
  stats?: Map<number, BracketStats | null>;
  registered?: Map<number, number>;
}) {
  if (categories.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-zinc-300 p-8 text-center text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
        Este torneo todavía no tiene categorías.
      </p>
    );
  }

  return groupByGender(categories).map((group) => (
    <div key={group.gender} className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold tracking-wide text-zinc-500 uppercase">
        {genderLabels[group.gender]}
      </h3>
      <ul className="grid gap-3 sm:grid-cols-2">
        {group.categories.map((category) => {
          const categoryStats = stats?.get(category.id);
          return (
            <li key={category.id}>
              <Link
                href={`/categorias/${category.id}`}
                className="flex h-full items-start justify-between gap-3 rounded-lg border border-zinc-200 p-4 transition-colors hover:border-zinc-400 active:bg-zinc-100 dark:border-zinc-800 dark:hover:border-zinc-600 dark:active:bg-zinc-800"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="font-semibold">
                    {category.age_label} · {category.weight_label}
                  </span>
                  <span className="text-sm text-zinc-600 dark:text-zinc-400">
                    {formatAgeRange(category.min_age, category.max_age)}
                    {gradeGroupLabel(category) &&
                      ` · ${gradeGroupLabel(category)}`}
                  </span>
                  {registered?.has(category.id) && (
                    <span className="text-sm text-zinc-600 dark:text-zinc-400">
                      {formatRegistered(registered.get(category.id)!)}
                    </span>
                  )}
                  {categoryStats && <PendingMatches stats={categoryStats} />}
                </div>
                {categoryStats !== undefined && (
                  <BracketStatsSummary
                    stats={categoryStats}
                    // Every bracket is drawn at the start: no bracket is Festival or a single
                    // registrant.
                    emptyLabel={category.is_festival ? "Festival" : "Sin llave"}
                  />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  ));
}

/** While it's being played: how many matches the category still has, or that it's over. */
function PendingMatches({ stats }: { stats: BracketStats }) {
  if (stats.pending === 0) {
    return (
      <span className="text-sm font-medium text-amber-700 dark:text-amber-400">
        Llave terminada
      </span>
    );
  }
  return (
    <span className="text-sm font-medium text-emerald-700 dark:text-emerald-400">
      {stats.pending === 1
        ? "1 combate pendiente"
        : `${stats.pending} combates pendientes`}
    </span>
  );
}
