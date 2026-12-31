import { describe, expect, it } from "vitest";

import type { Match } from "@/lib/api/types";

import { isBracketDone, matchOutcome, roundPointsText } from "./acta";

const match = (overrides: Partial<Match> = {}): Match => ({
  id: 1,
  round_number: 1,
  slot: 0,
  athlete_red_id: 10,
  athlete_red_name: "Ana",
  athlete_blue_id: 20,
  athlete_blue_name: "Bea",
  athlete_red_disqualified: false,
  athlete_blue_disqualified: false,
  winner_id: null,
  winner_name: null,
  next_match_id: null,
  status: "pending",
  in_combat: false,
  red_inspected: false,
  blue_inspected: false,
  round_scores: [],
  ...overrides,
});

const score = (round_number: number, red: number, blue: number) => ({
  id: round_number,
  match_id: 1,
  round_number,
  red_points: red,
  blue_points: blue,
  round_winner_id: red > blue ? 10 : 20,
});

describe("isBracketDone", () => {
  it("is true once no match is pending", () => {
    expect(isBracketDone([match({ status: "finished" })])).toBe(true);
    expect(isBracketDone([match({ status: "finished" }), match()])).toBe(false);
    expect(isBracketDone([])).toBe(false);
  });
});

describe("roundPointsText", () => {
  it("lists each round red–blue, in order", () => {
    expect(
      roundPointsText(
        match({
          round_scores: [score(2, 7, 8), score(1, 9, 4), score(3, 10, 3)],
        }),
      ),
    ).toBe("9–4 · 7–8 · 10–3");
  });
});

describe("matchOutcome", () => {
  it("says who won and by how many rounds", () => {
    expect(
      matchOutcome(
        match({
          status: "finished",
          winner_id: 10,
          round_scores: [score(1, 9, 4), score(2, 7, 8), score(3, 10, 3)],
        }),
      ),
    ).toBe("Ganó Ana, 2 rounds a 1");
  });

  it("tells a forfeit, a disqualification, a bye and a match without contest apart", () => {
    expect(
      matchOutcome(
        match({ status: "walkover", winner_id: 20, forfeited_athlete_id: 10 }),
      ),
    ).toBe("Ganó Bea: Ana no se presentó");
    expect(
      matchOutcome(
        match({
          status: "walkover",
          winner_id: 10,
          athlete_blue_disqualified: true,
        }),
      ),
    ).toBe("Ganó Ana: rival descalificado en el pesaje");
    expect(
      matchOutcome(
        match({
          status: "bye",
          winner_id: 10,
          athlete_blue_id: null,
          athlete_blue_name: null,
        }),
      ),
    ).toBe("Pase directo de Ana");
    expect(matchOutcome(match({ status: "no_contest" }))).toBe(
      "Sin combate: ninguno de los dos podía pelear",
    );
  });
});
