import type { TournamentRanking } from "@/lib/api/ranking";
import type { ClubRankingRow } from "@/lib/api/types";
import { pointsLegend } from "@/lib/ranking";

type Count = "gold" | "silver" | "bronze" | "without_fight" | "festival";

const countLabels: Record<Count, string> = {
  gold: "Oro",
  silver: "Plata",
  bronze: "Bronce",
  without_fight: "Sin pelea",
  festival: "Festival",
};

const countClass: Record<Count, string> = {
  gold: "bg-amber-400 text-amber-950",
  silver: "bg-zinc-300 text-zinc-900",
  bronze: "bg-orange-300 text-orange-950",
  without_fight:
    "border border-zinc-300 text-zinc-700 dark:border-zinc-600 dark:text-zinc-300",
  festival:
    "border border-sky-300 text-sky-800 dark:border-sky-800 dark:text-sky-300",
};

const MEDALS = ["gold", "silver", "bronze"] as const;
const EXTRAS = ["without_fight", "festival"] as const;

/**
 * A tournament's club ranking as the API computes it: one row per club with its medals, its
 * categories without a fight, its Festival kids and its points; then the champions without a
 * fight. `showTitle={false}` when the page's own title already says «Ranking de clubes» (the
 * heading stays for screen readers).
 */
export function ClubRanking({
  ranking,
  showTitle = true,
}: {
  ranking: TournamentRanking;
  showTitle?: boolean;
}) {
  const { standings, withoutFight, points, final } = ranking;

  return (
    <div className="flex flex-col gap-8">
      <section aria-labelledby="ranking-clubes" className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2
            id="ranking-clubes"
            className={showTitle ? "text-xl font-semibold" : "sr-only"}
          >
            Ranking de clubes
          </h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {final
              ? "Ranking final del torneo."
              : "Crece a medida que terminan las finales."}
          </p>
          <p className="text-xs text-zinc-500">
            Puntos: {pointsLegend(points)}
          </p>
        </div>

        {standings.length === 0 ? (
          <p className="rounded-lg border border-dashed border-zinc-300 p-8 text-center text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
            Todavía no hay medallas. El ranking se arma a medida que terminan
            las finales.
          </p>
        ) : (
          <ol className="flex flex-col gap-3">
            {standings.map((club, index) => (
              <ClubRow key={club.club_id} club={club} place={index + 1} />
            ))}
          </ol>
        )}
      </section>

      {withoutFight.length > 0 && (
        <section
          aria-labelledby="campeones-sin-pelea"
          className="flex flex-col gap-3"
        >
          <div className="flex flex-col gap-1">
            <h2 id="campeones-sin-pelea" className="text-xl font-semibold">
              Campeones sin pelea
            </h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Ganaron su categoría sin pelear ningún combate: eran los únicos
              inscritos o no tuvieron rival en ninguno de sus combates.
            </p>
          </div>
          <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
            {withoutFight.map((champion) => (
              <li
                key={champion.categoryId}
                className="flex flex-col gap-0.5 px-4 py-3"
              >
                <span className="font-semibold break-words">
                  {champion.athlete.name}
                </span>
                <span className="text-sm text-zinc-600 dark:text-zinc-400">
                  {champion.athlete.club_name}
                </span>
                <span className="text-xs text-zinc-500">
                  {champion.categoryName}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ClubRow({ club, place }: { club: ClubRankingRow; place: number }) {
  return (
    <li className="flex items-center gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <span
        className={`flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold tabular-nums ${
          place === 1
            ? "bg-blue-600 text-white"
            : "bg-zinc-100 dark:bg-zinc-800"
        }`}
      >
        <span className="sr-only">Puesto </span>
        {place}
      </span>
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <span className="truncate font-semibold">{club.club_name}</span>
        <div className="flex flex-wrap gap-1.5 text-xs font-medium tabular-nums">
          {MEDALS.map((count) => (
            <span
              key={count}
              title={countLabels[count]}
              className={`rounded-full px-2 py-0.5 ${countClass[count]}`}
            >
              <span className="sr-only">{countLabels[count]}: </span>
              {club[count]}
            </span>
          ))}
          {/* Spelled out: they aren't medals, and most clubs have none. */}
          {EXTRAS.filter((count) => club[count] > 0).map((count) => (
            <span
              key={count}
              className={`rounded-full px-2 py-0.5 ${countClass[count]}`}
            >
              {countLabels[count]} {club[count]}
            </span>
          ))}
        </div>
      </div>
      <span className="shrink-0 text-right">
        <span className="block text-xl font-semibold tabular-nums">
          {club.points}
        </span>
        <span className="text-xs text-zinc-500">puntos</span>
      </span>
    </li>
  );
}
