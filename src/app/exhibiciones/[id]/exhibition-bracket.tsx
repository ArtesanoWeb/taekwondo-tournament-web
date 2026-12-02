import { notFound } from "next/navigation";

import { BracketView } from "@/components/bracket-view";
import { ErrorNotice } from "@/components/error-notice";
import { ExhibitionWinner } from "@/components/exhibition-winner";
import { LiveRefresh } from "@/components/live-refresh";
import { TitleBar } from "@/components/title-bar";
import { getExhibitionBracket, getTournament } from "@/lib/api/public";
import { EXHIBITION_ROUNDS_TO_WIN, exhibitionWinner } from "@/lib/exhibition";

/** An exhibition bracket for visitors: like a category's, without podium, live while it's played. */
export async function ExhibitionBracket({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  const bracket = await getExhibitionBracket(Number(id));
  if (!bracket.ok) {
    if (bracket.error.status === 404) notFound();
    return <ErrorNotice message={bracket.error.message} />;
  }
  const tournament = await getTournament(bracket.data.tournament_id);
  const winner = exhibitionWinner(bracket.data.matches);

  return (
    <>
      <TitleBar
        title={bracket.data.name ?? "Exhibición"}
        parentHref={`/torneos/${bracket.data.tournament_id}`}
        parentLabel={tournament.ok ? tournament.data.name : "Torneo"}
        subtitle={
          <div className="flex flex-col gap-2">
            <p>
              Exhibición entre campeones sin pelea · se gana con{" "}
              {EXHIBITION_ROUNDS_TO_WIN} rounds
            </p>
            {tournament.ok && tournament.data.status === "in_progress" && (
              <LiveRefresh updatedAt={bracket.fetchedAt} />
            )}
          </div>
        }
      />
      {winner && <ExhibitionWinner name={winner} />}
      <BracketView bracket={bracket.data} />
    </>
  );
}
