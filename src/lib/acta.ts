// The printable results sheet of a category (the «acta»): what each match says on paper.

import type { Match } from "@/lib/api/types";

import { pendingMatchCount, roundsWon } from "./bracket";

/** Every match of the bracket is decided: nothing left to fight. */
export function isBracketDone(matches: Match[]): boolean {
  return matches.length > 0 && pendingMatchCount(matches) === 0;
}

const nameOf = (match: Match, athleteId: number | null) =>
  athleteId === match.athlete_red_id
    ? (match.athlete_red_name ?? "Rojo")
    : (match.athlete_blue_name ?? "Azul");

/** Each round as «red–blue», in order: «9–4 · 7–8 · 10–3». Empty if none was fought. */
export function roundPointsText(match: Match): string {
  return match.round_scores
    .toSorted((a, b) => a.round_number - b.round_number)
    .map((score) => `${score.red_points}–${score.blue_points}`)
    .join(" · ");
}

/** How the match ended, in words for the sheet. */
export function matchOutcome(match: Match): string {
  switch (match.status) {
    case "finished": {
      const won = roundsWon(match);
      return `Ganó ${nameOf(match, match.winner_id)}, ${Math.max(won.red, won.blue)} rounds a ${Math.min(won.red, won.blue)}`;
    }
    case "walkover": {
      const winner = nameOf(match, match.winner_id);
      if (match.forfeited_athlete_id) {
        return `Ganó ${winner}: ${nameOf(match, match.forfeited_athlete_id)} no se presentó`;
      }
      const disqualified =
        match.athlete_red_disqualified || match.athlete_blue_disqualified;
      return disqualified
        ? `Ganó ${winner}: rival descalificado en el pesaje`
        : `Ganó ${winner}: sin rival`;
    }
    case "bye":
      return `Pase directo de ${nameOf(match, match.winner_id)}`;
    case "no_contest":
      return "Sin combate: ninguno de los dos podía pelear";
    case "pending":
      return "Por jugar";
  }
}
