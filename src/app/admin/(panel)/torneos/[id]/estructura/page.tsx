import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ErrorNotice } from "@/components/error-notice";
import { LoadingNotice } from "@/components/loading-notice";
import { TitleBar } from "@/components/title-bar";
import { isFestival, toDraft } from "@/lib/category-structure";
import { gradeLabels } from "@/lib/labels";
import { adminAttempt, getAdminApi } from "@/lib/session";

import { StructureEditor } from "./structure-editor";

export const metadata: Metadata = { title: "Estructura de categorías" };

export default function StructurePage({
  params,
}: PageProps<"/admin/torneos/[id]/estructura">) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<LoadingNotice label="Cargando estructura…" />}>
        <Structure params={params} />
      </Suspense>
    </div>
  );
}

async function Structure({
  params,
}: Pick<PageProps<"/admin/torneos/[id]/estructura">, "params">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const tournamentId = Number(id);
  const path = { params: { path: { tournament_id: tournamentId } } };

  const api = await getAdminApi();
  const [tournament, structure, categories] = await Promise.all([
    adminAttempt(api.GET("/api/v1/tournaments/{tournament_id}", path)),
    adminAttempt(
      api.GET("/api/v1/tournaments/{tournament_id}/category-structure", path),
    ),
    adminAttempt(
      api.GET("/api/v1/categories", {
        params: {
          query: { tournament_id: tournamentId, discipline: "sparring" },
        },
      }),
    ),
  ]);
  if (!tournament.ok) {
    if (tournament.error.status === 404) notFound();
    return <ErrorNotice message={tournament.error.message} />;
  }
  if (!structure.ok) return <ErrorNotice message={structure.error.message} />;
  if (!categories.ok) return <ErrorNotice message={categories.error.message} />;

  const editable = tournament.data.status === "draft";

  return (
    <>
      <TitleBar
        title="Estructura de categorías"
        parentHref={`/admin/torneos/${tournamentId}`}
        parentLabel={tournament.data.name}
        subtitle={
          <p>
            {categories.data.length} categorías ·{" "}
            {editable
              ? "se puede cambiar hasta abrir las inscripciones"
              : "ya no se puede cambiar"}
          </p>
        }
      />
      {editable ? (
        <StructureEditor
          tournamentId={tournamentId}
          initial={toDraft(structure.data)}
          currentCount={categories.data.length}
        />
      ) : (
        <StructureView structure={structure.data} />
      )}
    </>
  );
}

/** Read only, once the registration opened. */
function StructureView({
  structure,
}: {
  structure: Parameters<typeof toDraft>[0];
}) {
  return (
    <div className="flex flex-col gap-6">
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">Grupos de grado</h2>
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {structure.grade_groups.map((group) => (
            <li key={group.id} className="flex flex-col px-4 py-3">
              <span className="font-medium">{group.name}</span>
              <span className="text-sm text-zinc-600 dark:text-zinc-400">
                {gradeLabels[group.from_grade]} a {gradeLabels[group.to_grade]}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="flex flex-col gap-2">
        <h2 className="text-xl font-semibold">Divisiones de edad</h2>
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {structure.age_divisions.map((division) => (
            <li key={division.id} className="flex flex-col gap-0.5 px-4 py-3">
              <span className="font-medium">{division.name}</span>
              <span className="text-sm text-zinc-600 dark:text-zinc-400">
                {division.to_age === null
                  ? `${division.from_age} años o más`
                  : `${division.from_age} a ${division.to_age} años`}
              </span>
              {isFestival(division) || !division.has_weight_divisions ? (
                <span className="text-xs text-zinc-500">Todos los pesos</span>
              ) : (
                <>
                  <span className="text-xs text-zinc-500">
                    Masculino: {division.weight_limits.male.join(", ")} kg
                  </span>
                  <span className="text-xs text-zinc-500">
                    Femenino: {division.weight_limits.female.join(", ")} kg
                  </span>
                </>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
