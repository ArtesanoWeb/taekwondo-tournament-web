import type { Match } from "@/lib/api/types";

export type Round = {
  number: number;
  name: string;
  /** For the phone tabs, where the full name doesn't fit. */
  shortName: string;
  matches: Match[];
};

// Named from the end: the last round is always the final.
const NAMES_FROM_FINAL = [
  "Final",
  "Semifinal",
  "Cuartos de final",
  "Octavos de final",
  "Dieciseisavos de final",
];

const SHORT_NAMES_FROM_FINAL = [
  "Final",
  "Semi",
  "Cuartos",
  "Octavos",
  "16avos",
];

export function roundName(roundNumber: number, totalRounds: number): string {
  return NAMES_FROM_FINAL[totalRounds - roundNumber] ?? `Ronda ${roundNumber}`;
}

export function shortRoundName(
  roundNumber: number,
  totalRounds: number,
): string {
  return SHORT_NAMES_FROM_FINAL[totalRounds - roundNumber] ?? `R${roundNumber}`;
}

/** The API returns every match of every round in one unordered list. */
export function groupRounds(matches: Match[]): Round[] {
  const byRound = Map.groupBy(matches, (match) => match.round_number);
  const roundNumbers = [...byRound.keys()].toSorted((a, b) => a - b);
  const totalRounds = roundNumbers.length;
  return roundNumbers.map((number) => ({
    number,
    name: roundName(number, totalRounds),
    shortName: shortRoundName(number, totalRounds),
    matches: byRound.get(number)!.toSorted((a, b) => a.slot - b.slot),
  }));
}

/** Rounds won by each side, from the loaded round scores. */
export function roundsWon(match: Match): { red: number; blue: number } {
  const won = (athleteId: number | null) =>
    athleteId === null
      ? 0
      : match.round_scores.filter(
          (score) => score.round_winner_id === athleteId,
        ).length;
  return { red: won(match.athlete_red_id), blue: won(match.athlete_blue_id) };
}

/** Pending matches with both athletes known, in the order they are fought: round by round. */
export function matchesToScore(matches: Match[]): Match[] {
  return matches
    .filter(
      (match) =>
        match.status === "pending" &&
        match.athlete_red_id !== null &&
        match.athlete_blue_id !== null,
    )
    .toSorted((a, b) => a.round_number - b.round_number || a.slot - b.slot);
}

/** Matches still to be fought, counting those that wait for an earlier result. */
export function pendingMatchCount(matches: Match[]): number {
  return matches.filter((match) => match.status === "pending").length;
}

/** The round to open first: the earliest with a pending match, or the final when all are done. */
export function currentRoundIndex(rounds: Round[]): number {
  const index = rounds.findIndex((round) =>
    round.matches.some((match) => match.status === "pending"),
  );
  return index === -1 ? Math.max(rounds.length - 1, 0) : index;
}

export type BracketStats = { matches: number; athletes: number };

/** Matches that aren't fought: a bye, one won without a fight, one without contest. */
const NOT_FOUGHT: Match["status"][] = ["bye", "walkover", "no_contest"];

/** Real matches (the ones fought or to be fought) and distinct athletes across brackets. */
export function bracketStats(matches: Match[]): BracketStats {
  const fought = matches.filter((match) => !NOT_FOUGHT.includes(match.status));
  const athletes = new Set(
    matches
      .flatMap((match) => [match.athlete_red_id, match.athlete_blue_id])
      .filter((id) => id !== null),
  );
  return { matches: fought.length, athletes: athletes.size };
}

/** The winner of the final once it's been fought, or `null` while it's still on. */
export type Placed = { id: number; name: string };

/** The other athlete of a match, as `{ id, name }`, or null when that side is empty. */
function opponent(match: Match, athleteId: number): Placed | null {
  const red = match.athlete_red_id === athleteId;
  const id = red ? match.athlete_blue_id : match.athlete_red_id;
  const name = red ? match.athlete_blue_name : match.athlete_red_name;
  return id === null ? null : { id, name: name ?? "" };
}

/**
 * The category's podium once the final is over: gold the champion, silver who lost the final and
 * bronze the semifinalist who lost to the champion (one bronze, no match for it, as Abel decided).
 * No bronze without a semifinal, or when the champion's semifinal was a bye. `null` before the
 * final ends.
 */
export function podium(
  matches: Match[],
): { gold: Placed; silver: Placed | null; bronze: Placed | null } | null {
  const gold = champion(matches);
  if (!gold) return null;
  const finalRound = Math.max(...matches.map((match) => match.round_number));
  const inRound = (round: number) =>
    matches.find(
      (match) =>
        match.round_number === round &&
        (match.athlete_red_id === gold.id || match.athlete_blue_id === gold.id),
    );
  const final = inRound(finalRound);
  const semifinal = inRound(finalRound - 1);
  return {
    gold,
    // Someone who lost the final fighting, or who reached it and didn't show up; not an
    // automatic walkover's empty side (#153 takes the rest of the API's rules).
    silver:
      final &&
      (final.status === "finished" ||
        (final.status === "walkover" && final.forfeited_athlete_id))
        ? opponent(final, gold.id)
        : null,
    bronze:
      semifinal && semifinal.status === "finished"
        ? opponent(semifinal, gold.id)
        : null,
  };
}

export function champion(
  matches: Match[],
): { id: number; name: string } | null {
  const final = matches.reduce<Match | null>(
    (last, match) =>
      !last || match.round_number > last.round_number ? match : last,
    null,
  );
  // A final won without a fight has a champion too; one without contest, nobody.
  if (
    !final ||
    (final.status !== "finished" && final.status !== "walkover") ||
    final.winner_id === null
  ) {
    return null;
  }
  const name =
    final.winner_name ??
    (final.winner_id === final.athlete_red_id
      ? final.athlete_red_name
      : final.athlete_blue_name);
  return { id: final.winner_id, name: name ?? "" };
}

export type RoundRow = {
  number: number;
  red: number;
  blue: number;
  /** The side that won the round, or null if the API didn't name a winner. */
  winner: "red" | "blue" | null;
};

/** A match's rounds in order, with which side won each one. */
export function roundRows(match: Match): RoundRow[] {
  return match.round_scores
    .toSorted((a, b) => a.round_number - b.round_number)
    .map((score) => ({
      number: score.round_number,
      red: score.red_points,
      blue: score.blue_points,
      winner:
        score.round_winner_id === null
          ? null
          : score.round_winner_id === match.athlete_red_id
            ? "red"
            : score.round_winner_id === match.athlete_blue_id
              ? "blue"
              : null,
    }));
}

/** Whether there's anything to show when tapping a match: at least one athlete in it. */
export function hasMatchDetail(match: Match): boolean {
  return match.athlete_red_id !== null || match.athlete_blue_id !== null;
}
