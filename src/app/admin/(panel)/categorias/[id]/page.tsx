import { notFound } from "next/navigation";
import { Suspense } from "react";

import Link from "next/link";

import { BracketView } from "@/components/bracket-view";
import { secondaryButtonClass } from "@/components/button-classes";
import { isBracketDone } from "@/lib/acta";
import { getCategoryPodium } from "@/lib/api/ranking";
import { ErrorNotice } from "@/components/error-notice";
import { LoadingNotice } from "@/components/loading-notice";
import { TitleBar } from "@/components/title-bar";
import { NoBracketNotice } from "@/components/no-bracket-notice";
import { formatAgeRange, noBracket } from "@/lib/categories";
import { genderLabels } from "@/lib/labels";
import {
  canWithdraw,
  sortByAthleteName,
  toAthleteOptions,
} from "@/lib/registrations";
import { adminAttempt, getAdminApi } from "@/lib/session";

import { RegisterAthleteButton } from "./register-athlete-dialog";
import { RegistrationList } from "./registration-list";
import { RegistrationsButton } from "./registrations-button";
import { ScoringBracket } from "./scoring-bracket";

export default function AdminCategoryPage({
  params,
}: PageProps<"/admin/categorias/[id]">) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<LoadingNotice label="Cargando categoría…" />}>
        <AdminCategory params={params} />
      </Suspense>
    </div>
  );
}

async function AdminCategory({
  params,
}: Pick<PageProps<"/admin/categorias/[id]">, "params">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const categoryId = Number(id);
  const path = { params: { path: { category_id: categoryId } } };

  const api = await getAdminApi();
  const [category, bracket, registrations] = await Promise.all([
    adminAttempt(api.GET("/api/v1/categories/{category_id}", path)),
    adminAttempt(api.GET("/api/v1/categories/{category_id}/bracket", path)),
    adminAttempt(
      api.GET("/api/v1/registrations", {
        params: { query: { category_id: categoryId } },
      }),
    ),
  ]);

  if (!category.ok) {
    if (category.error.status === 404) notFound();
    return <ErrorNotice message={category.error.message} />;
  }
  if (!bracket.ok && bracket.error.status !== 404) {
    return <ErrorNotice message={bracket.error.message} />;
  }
  if (!registrations.ok) {
    return <ErrorNotice message={registrations.error.message} />;
  }

  const tournament = await adminAttempt(
    api.GET("/api/v1/tournaments/{tournament_id}", {
      params: { path: { tournament_id: category.data.tournament_id } },
    }),
  );
  if (!tournament.ok) return <ErrorNotice message={tournament.error.message} />;

  const status = tournament.data.status;
  const podium = bracket.ok
    ? await getCategoryPodium(tournament.data.id, status, categoryId)
    : null;
  const registered = registrations.data.length;
  const roster = sortByAthleteName(registrations.data);
  // The bracket only has names: the club comes from the registrations.
  const clubs = Object.fromEntries(
    registrations.data.map((registration) => [
      registration.athlete_id,
      registration.athlete.club.name,
    ]),
  );
  const grades = Object.fromEntries(
    registrations.data.map((registration) => [
      registration.athlete_id,
      registration.athlete.grade,
    ]),
  );

  // Only while athletes can still be registered: who fits the category (the API's rules) and
  // who is already in another category of the tournament (the API allows one).
  const [eligible, tournamentRegistrations] = canWithdraw(status)
    ? await Promise.all([
        adminAttempt(
          api.GET("/api/v1/categories/{category_id}/eligible-athletes", path),
        ),
        adminAttempt(
          api.GET("/api/v1/registrations", {
            params: { query: { tournament_id: tournament.data.id } },
          }),
        ),
      ])
    : [null, null];
  if (eligible && !eligible.ok) {
    return <ErrorNotice message={eligible.error.message} />;
  }
  if (tournamentRegistrations && !tournamentRegistrations.ok) {
    return <ErrorNotice message={tournamentRegistrations.error.message} />;
  }

  return (
    <>
      <TitleBar
        title={`${category.data.age_label} · ${category.data.weight_label}`}
        parentHref={`/admin/torneos/${tournament.data.id}`}
        parentLabel={tournament.data.name}
        subtitle={
          <p>
            {genderLabels[category.data.gender]}
            {" · "}
            {formatAgeRange(category.data.min_age, category.data.max_age)}
            {" · "}
            {registered === 1 ? "1 inscrito" : `${registered} inscritos`}
          </p>
        }
      />

      {status === "draft" ? (
        <p className="rounded-lg border border-dashed border-zinc-300 p-6 text-center text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          El torneo está en preparación: se puede inscribir cuando se abran las
          inscripciones.
        </p>
      ) : canWithdraw(status) ? (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">Inscritos</h2>
            {eligible?.ok && tournamentRegistrations?.ok && (
              <RegisterAthleteButton
                categoryId={categoryId}
                categoryName={`${category.data.age_label} · ${category.data.weight_label}`}
                options={toAthleteOptions(
                  eligible.data,
                  tournamentRegistrations.data,
                  categoryId,
                )}
              />
            )}
          </div>
          <RegistrationList registrations={roster} canWithdraw />
        </section>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <RegistrationsButton registrations={roster} />
            {bracket.ok && isBracketDone(bracket.data.matches) && (
              <Link
                href={`/admin/categorias/${categoryId}/acta`}
                className={secondaryButtonClass}
              >
                Imprimir acta
              </Link>
            )}
          </div>
          {status === "finished" && (
            <p
              role="status"
              className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
            >
              El torneo está finalizado: los resultados ya no se pueden cambiar.
            </p>
          )}
          {bracket.ok ? (
            status === "in_progress" ? (
              <ScoringBracket
                bracket={bracket.data}
                podium={podium}
                clubs={clubs}
                grades={grades}
                roundsToWin={category.data.rounds_to_win}
              />
            ) : (
              <BracketView
                bracket={bracket.data}
                podium={podium}
                clubs={clubs}
                grades={grades}
              />
            )
          ) : (
            <NoBracketNotice
              reason={noBracket(
                status,
                category.data,
                registrations.data.map((registration) => ({
                  name: registration.athlete.name,
                  club: registration.athlete.club.name,
                  weigh_in_status: registration.weigh_in_status,
                })),
              )}
            />
          )}
        </>
      )}
    </>
  );
}
