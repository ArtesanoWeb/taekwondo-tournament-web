import { Medal } from "@/components/medal";

/** An exhibition's winner, above its bracket. Not a podium: exhibitions give no medals. */
export function ExhibitionWinner({ name }: { name: string }) {
  return (
    <section
      aria-label="Ganador de la exhibición"
      className="flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/40"
    >
      <Medal place={1} className="h-11 w-9" />
      <div className="flex min-w-0 flex-col">
        <span className="text-xs font-semibold tracking-wide text-amber-800 uppercase dark:text-amber-300">
          Ganador de la exhibición
        </span>
        <span className="truncate text-lg font-semibold">{name}</span>
      </div>
    </section>
  );
}
