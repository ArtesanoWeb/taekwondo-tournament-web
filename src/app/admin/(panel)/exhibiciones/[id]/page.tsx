import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { BracketView } from "@/components/bracket-view";
import { ErrorNotice } from "@/components/error-notice";
import { ExhibitionWinner } from "@/components/exhibition-winner";
import { LoadingNotice } from "@/components/loading-notice";
import { TitleBar } from "@/components/title-bar";
import {
  canDeleteExhibition,
  EXHIBITION_ROUNDS_TO_WIN,
  exhibitionWinner,
} from "@/lib/exhibition";
import { adminAttempt, getAdminApi } from "@/lib/session";

import { ScoringBracket } from "../../categorias/[id]/scoring-bracket";

import { DeleteExhibitionForm } from "./delete-exhibition-form";

export const metadata: Metadata = { title: "Exhibición" };

export default function AdminExhibitionPage({
  params,
}: PageProps<"/admin/exhibiciones/[id]">) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<LoadingNotice label="Cargando exhibición…" />}>
        <AdminExhibition params={params} />
      </Suspense>
    </div>
  );
}

async function AdminExhibition({
  params,
}: Pick<PageProps<"/admin/exhibiciones/[id]">, "params">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const bracketId = Number(id);

  const api = await getAdminApi();
  const bracket = await adminAttempt(
    api.GET("/api/v1/exhibition-brackets/{bracket_id}", {
      params: { path: { bracket_id: bracketId } },
    }),
  );
  if (!bracket.ok) {
    if (bracket.error.status === 404) notFound();
    return <ErrorNotice message={bracket.error.message} />;
  }

  const tournamentId = bracket.data.tournament_id;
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
  if (!tournament.ok) return <ErrorNotice message={tournament.error.message} />;
  if (!registrations.ok) {
    return <ErrorNotice message={registrations.error.message} />;
  }

  // The bracket only has names: club and grade come from the athletes' registrations.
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
  const name = bracket.data.name ?? "Exhibición";
  const inProgress = tournament.data.status === "in_progress";
  const winner = exhibitionWinner(bracket.data.matches);

  return (
    <>
      <TitleBar
        title={name}
        parentHref={`/admin/torneos/${tournamentId}`}
        parentLabel={tournament.data.name}
        subtitle={
          <p>
            Exhibición · se gana con {EXHIBITION_ROUNDS_TO_WIN} rounds · no suma
            al podio ni al ranking
          </p>
        }
      />
      {winner && <ExhibitionWinner name={winner} />}
      {inProgress ? (
        <ScoringBracket
          bracket={bracket.data}
          podium={null}
          clubs={clubs}
          grades={grades}
          roundsToWin={EXHIBITION_ROUNDS_TO_WIN}
        />
      ) : (
        <BracketView bracket={bracket.data} clubs={clubs} grades={grades} />
      )}
      {inProgress && canDeleteExhibition(bracket.data) && (
        <DeleteExhibitionForm
          bracketId={bracket.data.id}
          tournamentId={tournamentId}
          name={name}
        />
      )}
    </>
  );
}
