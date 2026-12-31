import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ErrorNotice } from "@/components/error-notice";
import { LoadingNotice } from "@/components/loading-notice";
import { TitleBar } from "@/components/title-bar";
import type { Category } from "@/lib/api/types";
import { pendingMatchCount } from "@/lib/bracket";
import {
  formatAgeRange,
  gradeGroupLabel,
  groupByGender,
} from "@/lib/categories";
import { registrantsArePublic } from "@/lib/tournaments";
import { genderLabels } from "@/lib/labels";
import { countByFilter, type WeighInFilter } from "@/lib/weigh-in";
import {
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/button-classes";
import { adminAttempt, getAdminApi } from "@/lib/session";

import { StatusAction } from "../status-action";

import { AreasCard } from "./areas/areas-card";
import { DeadlineCard } from "./deadline-card";
import { ExhibitionSection } from "./exhibition-section";
import { PointsCard } from "./points-card";

export default function AdminTournamentPage({
  params,
}: PageProps<"/admin/torneos/[id]">) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<LoadingNotice label="Cargando torneo…" />}>
        <AdminTournamentDetail params={params} />
      </Suspense>
    </div>
  );
}

async function AdminTournamentDetail({
  params,
}: Pick<PageProps<"/admin/torneos/[id]">, "params">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const tournamentId = Number(id);

  const api = await getAdminApi();
  const [tournament, registrations] = await Promise.all([
    adminAttempt(
      api.GET("/api/v1/tournaments/{tournament_id}", {
        params: { path: { tournament_id: tournamentId } },
      }),
    ),
    adminAttempt(
      api.GET("/api/v1/registrations", {
        params: { query: { tournament_id: tournamentId } },
      }),
    ),
  ]);

  if (!tournament.ok) {
    if (tournament.error.status === 404) notFound();
    return <ErrorNotice message={tournament.error.message} />;
  }
  if (!registrations.ok) {
    return <ErrorNotice message={registrations.error.message} />;
  }

  // Every tournament comes with the ~200 categories of its structure. Once the registration is
  // closed, the empty ones are of no use: only those with someone registered.
  const categories = await adminAttempt(
    api.GET("/api/v1/categories", {
      params: {
        query: {
          tournament_id: tournamentId,
          discipline: "sparring",
          ...(registrantsArePublic(tournament.data.status) && {
            has_registrants: true,
          }),
        },
      },
    }),
  );
  if (!categories.ok) return <ErrorNotice message={categories.error.message} />;

  const registered = Map.groupBy(
    registrations.data,
    (registration) => registration.category_id,
  );
  // Only the drawn ones: asking the others would be one request per empty category, for a 404.
  const brackets = await Promise.all(
    categories.data.map((category) =>
      category.has_bracket
        ? adminAttempt(
            api.GET("/api/v1/categories/{category_id}/bracket", {
              params: { path: { category_id: category.id } },
            }),
          )
        : null,
    ),
  );
  const failed = brackets.find(
    (bracket) =>
      bracket !== null && !bracket.ok && bracket.error.status !== 404,
  );
  if (failed && !failed.ok)
    return <ErrorNotice message={failed.error.message} />;

  const summaries = new Map(
    categories.data.map((category, index) => {
      const bracket = brackets[index];
      const summary: CategorySummary = {
        registered: registered.get(category.id)?.length ?? 0,
        // Any other error was handled above, so a failed request here is a 404: no bracket yet.
        pendingMatches: bracket?.ok
          ? pendingMatchCount(bracket.data.matches)
          : null,
      };
      return [category.id, summary];
    }),
  );

  const { status } = tournament.data;
  const started = status === "in_progress" || status === "finished";
  const path = { params: { path: { tournament_id: tournamentId } } };
  const [areas, exhibitions, candidates] = await Promise.all([
    status === "finished"
      ? null
      : adminAttempt(
          api.GET("/api/v1/tournaments/{tournament_id}/areas", path),
        ),
    started
      ? adminAttempt(
          api.GET(
            "/api/v1/tournaments/{tournament_id}/exhibition-brackets",
            path,
          ),
        )
      : null,
    status === "in_progress"
      ? adminAttempt(
          api.GET(
            "/api/v1/tournaments/{tournament_id}/exhibition-candidates",
            path,
          ),
        )
      : null,
  ]);
  // What still has matches to play, so «Finalizar torneo» says it can't before asking: the same
  // brackets the API would name in its 409.
  const unfinished =
    status === "in_progress"
      ? [
          ...categories.data
            .filter(
              (category) =>
                (summaries.get(category.id)?.pendingMatches ?? 0) > 0,
            )
            .map((category) => category.name),
          ...(exhibitions?.ok ? exhibitions.data : [])
            .filter((bracket) => pendingMatchCount(bracket.matches) > 0)
            .map((bracket) => bracket.name ?? "Exhibición"),
        ]
      : [];
  const preparing = status === "draft" || status === "registration_open";
  const weighIn = countByFilter(registrations.data);

  return (
    <>
      <TitleBar
        title={tournament.data.name}
        parentHref="/admin/torneos"
        parentLabel="Torneos"
      />

      {/* What comes next goes first: the deadline or the weigh-in, and the button to the next
          status. The ~200 categories of the structure after. */}
      {status !== "finished" && (
        <section className="flex flex-col gap-3">
          {preparing && <DeadlineCard tournament={tournament.data} />}
          {status === "draft" && (
            <StructureCard
              tournamentId={tournamentId}
              categories={categories.data.length}
            />
          )}
          {status === "draft" && <PointsCard tournament={tournament.data} />}
          {areas && (
            <AreasCard
              tournamentId={tournamentId}
              areas={areas}
              categories={categories.data}
              started={started}
            />
          )}
          {status === "weigh_in" && (
            <WeighInCard tournamentId={tournament.data.id} counts={weighIn} />
          )}
          <StatusAction
            tournament={tournament.data}
            weighIn={weighIn}
            unfinished={unfinished}
          />
        </section>
      )}

      {exhibitions && (
        <ExhibitionSection
          tournamentId={tournamentId}
          brackets={exhibitions}
          candidates={candidates}
        />
      )}

      <section className="flex flex-col gap-4">
        <h2 className="text-xl font-semibold">Categorías</h2>
        <CategoryGroups categories={categories.data} summaries={summaries} />
      </section>
    </>
  );
}

/** The way into the category structure, the only moment it can change. */
function StructureCard({
  tournamentId,
  categories,
}: {
  tournamentId: number;
  categories: number;
}) {
  return (
    <section
      aria-labelledby="estructura"
      className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <h2
          id="estructura"
          className="text-sm font-medium text-zinc-600 dark:text-zinc-400"
        >
          Estructura de categorías
        </h2>
        <p className="text-lg font-semibold">{categories} categorías</p>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Grupos de grado, edades y pesos. Se puede cambiar hasta abrir las
          inscripciones.
        </p>
      </div>
      <Link
        href={`/admin/torneos/${tournamentId}/estructura`}
        className={`${secondaryButtonClass} shrink-0`}
      >
        Editar
      </Link>
    </section>
  );
}

/** How the weigh-in is going, and the way into it. */
function WeighInCard({
  tournamentId,
  counts,
}: {
  tournamentId: number;
  counts: Record<WeighInFilter, number>;
}) {
  const decided = counts.cleared + counts.out;
  const toWeigh = decided + counts.pending + counts.deciding;
  return (
    <section className="flex items-center justify-between gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
          Pesaje
        </h2>
        <p className="text-lg font-semibold">
          {decided} de {toWeigh} con resultado
        </p>
        {(counts.pending > 0 || counts.deciding > 0) && (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {[
              counts.pending > 0 && `${counts.pending} sin pesar`,
              counts.deciding > 0 && `${counts.deciding} por decidir`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
      </div>
      <Link
        href={`/admin/torneos/${tournamentId}/pesaje`}
        className={`${primaryButtonClass} shrink-0`}
      >
        Ir al pesaje
      </Link>
    </section>
  );
}

type CategorySummary = { registered: number; pendingMatches: number | null };

function CategoryGroups({
  categories,
  summaries,
}: {
  categories: Category[];
  summaries: Map<number, CategorySummary>;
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
        {group.categories.map((category) => (
          <li key={category.id}>
            <Link
              href={`/admin/categorias/${category.id}`}
              className="flex h-full flex-col gap-1 rounded-lg border border-zinc-200 p-4 transition-colors hover:border-zinc-400 active:bg-zinc-100 dark:border-zinc-800 dark:hover:border-zinc-600 dark:active:bg-zinc-800"
            >
              <span className="font-semibold">
                {category.age_label} · {category.weight_label}
              </span>
              <span className="text-sm text-zinc-600 dark:text-zinc-400">
                {formatAgeRange(category.min_age, category.max_age)}
                {gradeGroupLabel(category) && ` · ${gradeGroupLabel(category)}`}
              </span>
              <BracketSummary summary={summaries.get(category.id)!} />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  ));
}

function BracketSummary({ summary }: { summary: CategorySummary }) {
  const registered =
    summary.registered === 1 ? "1 inscrito" : `${summary.registered} inscritos`;
  const bracket =
    summary.pendingMatches === null
      ? { label: "Sin llave", tone: "text-zinc-500" }
      : summary.pendingMatches === 0
        ? {
            label: "Llave terminada",
            tone: "text-amber-700 dark:text-amber-400",
          }
        : {
            label:
              summary.pendingMatches === 1
                ? "1 combate por jugar"
                : `${summary.pendingMatches} combates por jugar`,
            tone: "text-emerald-700 dark:text-emerald-400",
          };

  return (
    <span className="text-sm">
      {registered}
      {" · "}
      <span className={`font-medium ${bracket.tone}`}>{bracket.label}</span>
    </span>
  );
}
