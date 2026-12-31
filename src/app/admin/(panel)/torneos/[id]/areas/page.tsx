import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { primaryButtonClass } from "@/components/button-classes";
import { ErrorNotice } from "@/components/error-notice";
import { LoadingNotice } from "@/components/loading-notice";
import { TitleBar } from "@/components/title-bar";
import type { Area } from "@/lib/api/types";
import { countByArea, divisionRows, suggestArea } from "@/lib/areas";
import { gradeGroupLabel } from "@/lib/categories";
import { genderLabels } from "@/lib/labels";
import { adminAttempt, getAdminApi } from "@/lib/session";
import { registrantsArePublic } from "@/lib/tournaments";

import { AreaDialogButton } from "./area-dialog";
import { DeleteAreaForm } from "./delete-area-form";
import { DivisionAssignment } from "./division-assignment";

export const metadata: Metadata = { title: "Áreas de competición" };

export default function AreasPage({
  params,
}: PageProps<"/admin/torneos/[id]/areas">) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<LoadingNotice label="Cargando áreas…" />}>
        <Areas params={params} />
      </Suspense>
    </div>
  );
}

async function Areas({
  params,
}: Pick<PageProps<"/admin/torneos/[id]/areas">, "params">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const tournamentId = Number(id);
  const path = { params: { path: { tournament_id: tournamentId } } };

  const api = await getAdminApi();
  const [tournament, areas] = await Promise.all([
    adminAttempt(api.GET("/api/v1/tournaments/{tournament_id}", path)),
    adminAttempt(api.GET("/api/v1/tournaments/{tournament_id}/areas", path)),
  ]);
  if (!tournament.ok) {
    if (tournament.error.status === 404) notFound();
    return <ErrorNotice message={tournament.error.message} />;
  }
  if (!areas.ok) {
    if (areas.error.status === 404) notFound();
    return <ErrorNotice message={areas.error.message} />;
  }

  const { status } = tournament.data;
  // The same categories the tournament's page counts: the empty ones are of no use once the
  // registration is closed.
  const [categories, structure] = await Promise.all([
    adminAttempt(
      api.GET("/api/v1/categories", {
        params: {
          query: {
            tournament_id: tournamentId,
            discipline: "sparring",
            ...(registrantsArePublic(status) && { has_registrants: true }),
          },
        },
      }),
    ),
    adminAttempt(
      api.GET("/api/v1/tournaments/{tournament_id}/category-structure", path),
    ),
  ]);
  if (!categories.ok) return <ErrorNotice message={categories.error.message} />;
  if (!structure.ok) return <ErrorNotice message={structure.error.message} />;

  const { byArea, unassigned } = countByArea(categories.data);
  const finished = status === "finished";
  const started = finished || status === "in_progress";
  const rows = divisionRows(categories.data, structure.data.age_divisions);

  return (
    <>
      <TitleBar
        title="Áreas de competición"
        parentHref={`/admin/torneos/${tournamentId}`}
        parentLabel={tournament.data.name}
        subtitle={
          <p>
            {finished
              ? "El torneo terminó: ya no se cambian."
              : "Cada categoría pelea entera en su área. Festival y poomsae no usan áreas."}
          </p>
        }
      />
      {!started && unassigned > 0 && (
        <p className="rounded-lg border border-zinc-200 p-4 text-sm text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
          {unassigned === 1
            ? "1 categoría sin área: se le asigna una al iniciar el torneo."
            : `${unassigned} categorías sin área: se reparten solas al iniciar el torneo.`}
        </p>
      )}
      {areas.data.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 p-8 text-center text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          Este torneo todavía no tiene áreas.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {areas.data.map((area) => (
            <AreaRow
              key={area.id}
              area={area}
              categories={byArea.get(area.id) ?? 0}
              started={started}
              editable={!finished}
              only={areas.data.length === 1}
            />
          ))}
        </ul>
      )}
      {!finished && (
        <AreaDialogButton
          tournamentId={tournamentId}
          initial={suggestArea(areas.data)}
          className={`${primaryButtonClass} sm:w-fit`}
        />
      )}
      {!finished && areas.data.length > 0 && rows.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-xl font-semibold">Reparto de categorías</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {started
              ? "Cambiar el área mueve los combates pendientes a otra cola."
              : "Se guarda al elegir un área."}
          </p>
          <ul className="flex flex-col gap-3">
            {rows.map((row) => (
              <DivisionAssignment
                key={`${row.division.id}-${row.gender}`}
                tournamentId={tournamentId}
                row={{
                  divisionId: row.division.id,
                  gender: row.gender,
                  label: `${row.division.name} · ${genderLabels[row.gender]}`,
                  area: row.area,
                  categories: row.categories.map((category) => ({
                    id: category.id,
                    label: [gradeGroupLabel(category), category.weight_label]
                      .filter(Boolean)
                      .join(" · "),
                    areaId: category.area_id ?? null,
                  })),
                }}
                areas={areas.data.map(({ id, name }) => ({ id, name }))}
                started={started}
              />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function AreaRow({
  area,
  categories,
  started,
  editable,
  only,
}: {
  area: Area;
  categories: number;
  started: boolean;
  editable: boolean;
  only: boolean;
}) {
  return (
    <li className="flex flex-col gap-3 rounded-lg border border-zinc-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden
          style={{ backgroundColor: area.color }}
          className="size-8 shrink-0 rounded-md border border-black/10 dark:border-white/20"
        />
        <div className="flex min-w-0 flex-col">
          <h2 className="font-semibold break-words">{area.name}</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {categories} {categories === 1 ? "categoría" : "categorías"}
          </p>
        </div>
      </div>
      {editable && (
        <div className="flex flex-col gap-2 sm:items-end">
          <div className="flex gap-2">
            <AreaDialogButton
              tournamentId={area.tournament_id}
              areaId={area.id}
              initial={{ name: area.name, color: area.color }}
            />
            {!only && (
              <DeleteAreaForm
                areaId={area.id}
                name={area.name}
                started={started}
              />
            )}
          </div>
          {only && (
            <p className="text-xs text-zinc-500">
              Es la única área: no se puede borrar.
            </p>
          )}
        </div>
      )}
    </li>
  );
}
