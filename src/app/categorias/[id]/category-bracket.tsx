import { notFound } from "next/navigation";

import { BracketView } from "@/components/bracket-view";
import { ErrorNotice } from "@/components/error-notice";
import { LiveRefresh } from "@/components/live-refresh";
import { TitleBar } from "@/components/title-bar";
import {
  getBracket,
  getCategory,
  getRegistrants,
  getTournament,
} from "@/lib/api/public";
import { getCategoryPodium } from "@/lib/api/ranking";
import { WeighInBadge } from "@/components/weigh-in-badge";
import { NoBracketNotice } from "@/components/no-bracket-notice";
import { formatAgeRange, gradeGroupLabel, noBracket } from "@/lib/categories";
import { formatDateTime } from "@/lib/format";
import { genderLabels } from "@/lib/labels";
import type { Registrant } from "@/lib/api/types";

export async function CategoryBracket({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const categoryId = Number(id);

  // Registrants are fetched together: they're what's shown while there's no bracket.
  const [category, bracket, registrants] = await Promise.all([
    getCategory(categoryId),
    getBracket(categoryId),
    getRegistrants(categoryId),
  ]);

  if (!category.ok) {
    if (category.error.status === 404) notFound();
    return <ErrorNotice message={category.error.message} />;
  }

  const tournament = await getTournament(category.data.tournament_id);
  const status = tournament.ok ? tournament.data.status : null;
  const inProgress = status === "in_progress";
  const podium =
    status && category.data.has_bracket
      ? await getCategoryPodium(category.data.tournament_id, status, categoryId)
      : null;
  // The bracket is what changes during the tournament; it's cached for a few seconds.
  const updatedAt = bracket.ok ? bracket.fetchedAt : category.fetchedAt;

  return (
    <>
      <TitleBar
        title={`${category.data.age_label} · ${category.data.weight_label}`}
        parentHref={`/torneos/${category.data.tournament_id}`}
        parentLabel={tournament.ok ? tournament.data.name : "Torneo"}
        subtitle={
          <div className="flex flex-col gap-2">
            <p>
              {genderLabels[category.data.gender]}
              {" · "}
              {formatAgeRange(category.data.min_age, category.data.max_age)}
              {gradeGroupLabel(category.data) &&
                ` · ${gradeGroupLabel(category.data)}`}
            </p>
            {inProgress && <LiveRefresh updatedAt={updatedAt} />}
          </div>
        }
      />

      {category.data.has_bracket ? (
        bracket.ok ? (
          <section className="flex flex-col gap-4">
            <p className="text-sm text-zinc-500">
              {bracket.data.size} lugares · Sorteada el{" "}
              <time dateTime={bracket.data.generated_at}>
                {formatDateTime(bracket.data.generated_at)}
              </time>
            </p>
            <BracketView
              bracket={bracket.data}
              podium={podium}
              clubs={registrants.ok ? clubsById(registrants.data) : undefined}
            />
          </section>
        ) : (
          <ErrorNotice message={bracket.error.message} />
        )
      ) : (
        <section className="flex flex-col gap-4">
          {status && (
            <NoBracketNotice
              reason={noBracket(
                status,
                category.data,
                registrants.ok ? registrants.data : [],
              )}
            />
          )}
          {/* Before the weigh-in the API keeps the list private (403): the notice is all there is. */}
          {registrants.ok && <RegistrantList registrants={registrants.data} />}
        </section>
      )}
    </>
  );
}

function RegistrantList({ registrants }: { registrants: Registrant[] }) {
  if (registrants.length === 0) {
    return (
      <p className="text-center text-zinc-600 dark:text-zinc-400">
        Todavía no hay inscritos.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <h2 className="text-lg font-semibold">
        {registrants.length === 1
          ? "1 inscrito"
          : `${registrants.length} inscritos`}
      </h2>
      <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
        {registrants.map((registrant) => (
          <li
            key={registrant.athlete_id}
            className="flex items-start justify-between gap-3 px-4 py-3"
          >
            <span className="flex min-w-0 flex-col">
              <span className="font-medium">{registrant.name}</span>
              <span className="text-sm text-zinc-600 dark:text-zinc-400">
                {registrant.club}
              </span>
            </span>
            <WeighInBadge status={registrant.weigh_in_status} showFestival />
          </li>
        ))}
      </ul>
    </div>
  );
}

/** The bracket only has names: the club comes from the public list of registrants. */
function clubsById(registrants: Registrant[]): Record<number, string> {
  return Object.fromEntries(
    registrants.map((registrant) => [registrant.athlete_id, registrant.club]),
  );
}
