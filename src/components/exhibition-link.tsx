import Link from "next/link";

import type { Bracket } from "@/lib/api/types";
import { exhibitionAthletes, exhibitionWinner } from "@/lib/exhibition";

/** One exhibition bracket as a card: its name, who's in it, and how it's going. Admin and public. */
export function ExhibitionLink({
  bracket,
  href,
}: {
  bracket: Bracket;
  href: string;
}) {
  const winner = exhibitionWinner(bracket.matches);
  const athletes = exhibitionAthletes(bracket);
  return (
    <Link
      href={href}
      className="flex h-full items-start justify-between gap-3 rounded-lg border border-zinc-200 p-4 transition-colors hover:border-zinc-400 active:bg-zinc-100 dark:border-zinc-800 dark:hover:border-zinc-600 dark:active:bg-zinc-800"
    >
      <div className="flex min-w-0 flex-col gap-1">
        <span className="font-semibold break-words">{bracket.name}</span>
        <span className="text-sm text-zinc-600 dark:text-zinc-400">
          {athletes === 1 ? "1 atleta" : `${athletes} atletas`}
        </span>
        {winner && (
          <span className="text-sm">
            Ganó <strong>{winner}</strong>
          </span>
        )}
      </div>
      <span className="shrink-0 text-sm text-zinc-500">
        {winner ? "Terminada" : "En juego"}
      </span>
    </Link>
  );
}
