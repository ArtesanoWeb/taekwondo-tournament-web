import { describe, expect, it } from "vitest";

import type { Bracket, ExhibitionCandidate, Match } from "@/lib/api/types";

import {
  canDeleteExhibition,
  candidateKey,
  exhibitionAthletes,
  exhibitionWinner,
  pickedAthleteIds,
} from "./exhibition";

const match = (
  id: number,
  round_number: number,
  overrides: Partial<Match> = {},
): Match => ({
  id,
  round_number,
  slot: 0,
  athlete_red_id: null,
  athlete_red_name: null,
  athlete_blue_id: null,
  athlete_blue_name: null,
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

const bracket = (matches: Match[]): Bracket => ({
  id: 1,
  category_id: null,
  tournament_id: 1,
  name: "Exhibición 1",
  size: 4,
  generated_at: "2026-12-02T10:00:00Z",
  matches,
});

const score = {
  id: 1,
  match_id: 1,
  round_number: 1,
  red_points: 5,
  blue_points: 3,
  round_winner_id: 10,
};

describe("exhibitionWinner", () => {
  it("is the final's winner, by name", () => {
    const matches = [
      match(1, 1, { winner_id: 10 }),
      match(2, 2, {
        athlete_red_id: 10,
        athlete_red_name: "Ana",
        athlete_blue_id: 20,
        athlete_blue_name: "Bea",
        winner_id: 20,
        status: "finished",
      }),
    ];
    expect(exhibitionWinner(matches)).toBe("Bea");
  });

  it("is null while the final is still on", () => {
    expect(exhibitionWinner([match(1, 1), match(2, 2)])).toBeNull();
  });
});

describe("canDeleteExhibition", () => {
  it("is true only while no round was scored", () => {
    expect(canDeleteExhibition(bracket([match(1, 1), match(2, 2)]))).toBe(true);
    expect(
      canDeleteExhibition(
        bracket([match(1, 1, { round_scores: [score] }), match(2, 2)]),
      ),
    ).toBe(false);
  });
});

describe("exhibitionAthletes", () => {
  it("counts who is in the first round, byes included", () => {
    const matches = [
      match(1, 1, { athlete_red_id: 1, athlete_blue_id: 2 }),
      match(2, 1, { athlete_red_id: 3 }),
      match(3, 2, { athlete_blue_id: 3 }),
    ];
    expect(exhibitionAthletes(bracket(matches))).toBe(3);
  });
});

describe("pickedAthleteIds", () => {
  const candidate = (id: number, category_id: number): ExhibitionCandidate => ({
    id,
    name: `Atleta ${id}`,
    club_id: 1,
    club_name: "Club",
    category_id,
    category_name: `Categoría ${category_id}`,
    exhibition_brackets: 0,
  });

  it("sends each athlete once, even if picked for two categories", () => {
    const candidates = [candidate(1, 10), candidate(1, 11), candidate(2, 12)];
    const picked = new Set(candidates.map(candidateKey));
    expect(pickedAthleteIds(candidates, picked)).toEqual([1, 2]);
  });
});
