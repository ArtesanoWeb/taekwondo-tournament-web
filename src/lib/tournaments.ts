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
  /** Not started yet: in preparation (only the admin sees them), registration open, weigh-in. */
  upcoming: Tournament[];
  finished: Tournament[];
};

const UPCOMING: TournamentStatus[] = ["draft", "registration_open", "weigh_in"];

/**
 * Splits the tournaments by status: the ones being played and the finished ones from the most
 * recent to the oldest; the upcoming ones from the soonest.
 */
export function groupTournamentsByStatus(
  tournaments: Tournament[],
): TournamentGroups {
  const sorted = sortByMostRecent(tournaments);
  return {
    inProgress: sorted.filter((t) => t.status === "in_progress"),
    upcoming: sorted.filter((t) => UPCOMING.includes(t.status)).toReversed(),
    finished: sorted.filter((t) => t.status === "finished"),
  };
}
