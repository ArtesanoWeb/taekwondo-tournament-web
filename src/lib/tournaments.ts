import type { Tournament, TournamentStatus } from "@/lib/api/types";

/** From the weigh-in on, the public can see who is registered (before, the API answers 403). */
export function registrantsArePublic(status: TournamentStatus): boolean {
  return (
    status === "weigh_in" || status === "in_progress" || status === "finished"
  );
}

export function sortByMostRecent(tournaments: Tournament[]): Tournament[] {
  return tournaments.toSorted((a, b) => b.date.localeCompare(a.date));
}

export type TournamentGroups = {
  inProgress: Tournament[];
  open: Tournament[];
  finished: Tournament[];
};

/** Splits the tournaments by status, each group from the most recent to the oldest. */
export function groupTournamentsByStatus(
  tournaments: Tournament[],
): TournamentGroups {
  const sorted = sortByMostRecent(tournaments);
  return {
    inProgress: sorted.filter((t) => t.status === "in_progress"),
    open: sorted.filter((t) => t.status === "draft"),
    finished: sorted.filter((t) => t.status === "finished"),
  };
}
