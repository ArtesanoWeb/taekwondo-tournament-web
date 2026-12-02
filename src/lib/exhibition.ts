// Exhibition brackets: matches between champions without a fight, so they compete too. They're
// brackets like any other (`Bracket`) but without a category: a name instead, won with 2 rounds,
// and they don't count for the podium or the ranking.

import type { Bracket, ExhibitionCandidate, Match } from "@/lib/api/types";

/** Rounds to win an exhibition match: fixed by the API, unlike a category's `rounds_to_win`. */
export const EXHIBITION_ROUNDS_TO_WIN = 2;

/** The final's winner once it's decided, `null` while it's still on. */
export function exhibitionWinner(matches: Match[]): string | null {
  const final = matches.reduce<Match | null>(
    (last, match) =>
      !last || match.round_number > last.round_number ? match : last,
    null,
  );
  if (!final || final.winner_id === null) return null;
  return (
    final.winner_name ??
    (final.winner_id === final.athlete_red_id
      ? final.athlete_red_name
      : final.athlete_blue_name) ??
    null
  );
}

/** The API deletes a bracket only while no round has been scored in it. */
export function canDeleteExhibition(bracket: Bracket): boolean {
  return bracket.matches.every((match) => match.round_scores.length === 0);
}

/** How many athletes are in it: everyone who appears in a first-round match. */
export function exhibitionAthletes(bracket: Bracket): number {
  const first = Math.min(...bracket.matches.map((match) => match.round_number));
  return bracket.matches
    .filter((match) => match.round_number === first)
    .reduce(
      (count, match) =>
        count +
        (match.athlete_red_id !== null ? 1 : 0) +
        (match.athlete_blue_id !== null ? 1 : 0),
      0,
    );
}

/**
 * A candidate's key in the picker: the same athlete may be a champion without a fight in two
 * categories, and appears once for each.
 */
export function candidateKey(candidate: ExhibitionCandidate): string {
  return `${candidate.id}-${candidate.category_id}`;
}

/** The athletes picked, once each (the API rejects repeated ids). */
export function pickedAthleteIds(
  candidates: ExhibitionCandidate[],
  pickedKeys: Set<string>,
): number[] {
  return [
    ...new Set(
      candidates
        .filter((candidate) => pickedKeys.has(candidateKey(candidate)))
        .map((candidate) => candidate.id),
    ),
  ];
}
