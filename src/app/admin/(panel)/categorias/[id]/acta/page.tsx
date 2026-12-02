import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { secondaryButtonClass } from "@/components/button-classes";
import { ErrorNotice } from "@/components/error-notice";
import { LoadingNotice } from "@/components/loading-notice";
import { isBracketDone, matchOutcome, roundPointsText } from "@/lib/acta";
import { getCategoryPodium } from "@/lib/api/ranking";
import type { Match, PodiumAthlete } from "@/lib/api/types";
import { groupRounds } from "@/lib/bracket";
import { formatAgeRange } from "@/lib/categories";
import { formatDate, formatDateTime } from "@/lib/format";
import { genderLabels } from "@/lib/labels";
import { adminAttempt, getAdminApi } from "@/lib/session";

import { PrintButton } from "./print-button";

export const metadata: Metadata = { title: "Acta de resultados" };

export default function ActaPage({
  params,
}: PageProps<"/admin/categorias/[id]/acta">) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<LoadingNotice label="Cargando acta…" />}>
        <Acta params={params} />
      </Suspense>
    </div>
  );
}

async function Acta({
  params,
}: Pick<PageProps<"/admin/categorias/[id]/acta">, "params">) {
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
  if (!bracket.ok) {
    return (
      <ErrorNotice
        message={
          bracket.error.status === 404
            ? "Esta categoría no tiene llave: no hay acta de combates."
            : bracket.error.message
        }
      />
    );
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

  const podium = await getCategoryPodium(
    tournament.data.id,
    tournament.data.status,
    categoryId,
  );
  const clubs = new Map(
    registrations.data.map((registration) => [
      registration.athlete_id,
      registration.athlete.club.name,
    ]),
  );
  const rounds = groupRounds(bracket.data.matches);
  const done = isBracketDone(bracket.data.matches);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/admin/categorias/${categoryId}`}
          className={secondaryButtonClass}
        >
          ← Volver a la categoría
        </Link>
        <PrintButton />
      </div>
      {!done && (
        <p
          role="status"
          className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200 print:hidden"
        >
          Todavía hay combates por jugar: el acta no está completa.
        </p>
      )}

      {/* The sheet: black on white in print whatever the theme on screen. */}
      <article className="flex flex-col gap-6 print:text-black">
        <header className="flex flex-col gap-1 border-b-2 border-zinc-900 pb-3 dark:border-zinc-100 print:border-black">
          <p className="text-sm font-semibold tracking-wide uppercase">
            Acta de resultados
          </p>
          <h1 className="text-2xl font-bold">{tournament.data.name}</h1>
          <p className="text-sm">
            {formatDate(tournament.data.date)} · {tournament.data.location}
          </p>
        </header>

        <section className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 print:grid-cols-2">
          <Field label="Categoría" value={category.data.name} />
          <Field label="Género" value={genderLabels[category.data.gender]} />
          <Field
            label="Edad"
            value={formatAgeRange(category.data.min_age, category.data.max_age)}
          />
          <Field label="Peso" value={category.data.weight_label} />
          <Field label="Inscritos" value={String(registrations.data.length)} />
          <Field
            label="Llave sorteada"
            value={formatDateTime(bracket.data.generated_at)}
          />
        </section>

        <section className="flex flex-col gap-2">
          <h2 className="text-lg font-semibold">Combates</h2>
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[40rem] border-collapse text-sm print:min-w-0 print:text-xs">
              <thead>
                <tr className="border-b border-zinc-400 text-left">
                  <th scope="col" className="py-1.5 pr-3 font-semibold">
                    Combate
                  </th>
                  <th scope="col" className="py-1.5 pr-3 font-semibold">
                    Rojo
                  </th>
                  <th scope="col" className="py-1.5 pr-3 font-semibold">
                    Azul
                  </th>
                  <th scope="col" className="py-1.5 pr-3 font-semibold">
                    Rounds (rojo–azul)
                  </th>
                  <th scope="col" className="py-1.5 font-semibold">
                    Resultado
                  </th>
                </tr>
              </thead>
              <tbody>
                {rounds.flatMap((round) =>
                  round.matches.map((match) => (
                    <tr
                      key={match.id}
                      className="break-inside-avoid border-b border-zinc-200 align-top dark:border-zinc-800 print:border-zinc-300"
                    >
                      <td className="py-1.5 pr-3 whitespace-nowrap">
                        {round.name} {match.slot + 1}
                      </td>
                      <SideCell match={match} side="red" clubs={clubs} />
                      <SideCell match={match} side="blue" clubs={clubs} />
                      <td className="py-1.5 pr-3 tabular-nums">
                        {roundPointsText(match) || "—"}
                      </td>
                      <td className="py-1.5">{matchOutcome(match)}</td>
                    </tr>
                  )),
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="flex break-inside-avoid flex-col gap-2">
          <h2 className="text-lg font-semibold">Podio</h2>
          {podium?.gold ? (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
              <Place label="Oro" athlete={podium.gold} />
              <Place label="Plata" athlete={podium.silver} />
              <Place label="Bronce" athlete={podium.bronze} />
            </dl>
          ) : (
            <p className="text-sm">Sin campeón todavía.</p>
          )}
        </section>

        <section className="grid break-inside-avoid grid-cols-1 gap-8 pt-10 text-sm sm:grid-cols-3 print:grid-cols-3">
          {["Árbitro central", "Mesa de control", "Organización"].map(
            (role) => (
              <div key={role} className="flex flex-col items-center gap-1">
                <span className="h-10 w-full border-b border-zinc-900 dark:border-zinc-100 print:border-black" />
                <span>{role}</span>
              </div>
            ),
          )}
        </section>
      </article>
    </>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <p>
      <span className="font-semibold">{label}:</span> {value}
    </p>
  );
}

function SideCell({
  match,
  side,
  clubs,
}: {
  match: Match;
  side: "red" | "blue";
  clubs: Map<number, string>;
}) {
  const id = side === "red" ? match.athlete_red_id : match.athlete_blue_id;
  const name =
    side === "red" ? match.athlete_red_name : match.athlete_blue_name;
  return (
    <td className="py-1.5 pr-3">
      {name ? (
        <>
          <span className={match.winner_id === id ? "font-semibold" : ""}>
            {name}
          </span>
          {id !== null && clubs.has(id) && (
            <span className="block text-xs text-zinc-600 dark:text-zinc-400 print:text-zinc-700">
              {clubs.get(id)}
            </span>
          )}
        </>
      ) : (
        <span className="text-zinc-500">—</span>
      )}
    </td>
  );
}

function Place({
  label,
  athlete,
}: {
  label: string;
  athlete: PodiumAthlete | null;
}) {
  return (
    <>
      <dt className="font-semibold">{label}</dt>
      <dd>{athlete ? `${athlete.name} · ${athlete.club_name}` : "—"}</dd>
    </>
  );
}
