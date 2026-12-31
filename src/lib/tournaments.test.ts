import { describe, expect, it } from "vitest";

import type { Tournament, TournamentStatus } from "@/lib/api/types";

import {
  groupTournamentsByStatus,
  pendingFromFinishError,
  sortByMostRecent,
} from "./tournaments";

const tournament = (
  id: number,
  date: string,
  status: TournamentStatus = "draft",
): Tournament => ({
  id,
  date,
  name: `Torneo ${id}`,
  location: "Cochabamba",
  status,
  registration_deadline: null,
  points_gold: 7,
  points_silver: 3,
  points_bronze: 1,
  points_without_fight: 1,
  points_festival: 7,
  matches_start_at: null,
  match_duration_minutes: 10,
  correction_window_minutes: 30,
});

describe("sortByMostRecent", () => {
  it("puts the most recent tournament first without mutating the input", () => {
    const input = [
      tournament(1, "2026-03-01"),
      tournament(2, "2026-11-15"),
      tournament(3, "2025-12-31"),
    ];
    expect(sortByMostRecent(input).map((t) => t.id)).toEqual([2, 1, 3]);
    expect(input.map((t) => t.id)).toEqual([1, 2, 3]);
  });
});

describe("groupTournamentsByStatus", () => {
  it("splits every status: played and finished from the most recent, upcoming from the soonest", () => {
    const groups = groupTournamentsByStatus([
      tournament(1, "2026-01-01", "draft"),
      tournament(2, "2026-02-01", "in_progress"),
      tournament(3, "2026-03-01", "registration_open"),
      tournament(4, "2026-04-01", "finished"),
      tournament(5, "2026-05-01", "in_progress"),
      tournament(6, "2026-02-15", "weigh_in"),
    ]);
    expect(groups.inProgress.map((t) => t.id)).toEqual([5, 2]);
    expect(groups.upcoming.map((t) => t.id)).toEqual([1, 6, 3]);
    expect(groups.finished.map((t) => t.id)).toEqual([4]);
  });
});

describe("pendingFromFinishError", () => {
  it("lists the categories and exhibitions with matches to play", () => {
    expect(
      pendingFromFinishError(
        "Quedan combates por jugar en: Principiantes · Infantil · Femenino · 29.1–32 kg, Exhibición 1",
      ),
    ).toEqual([
      "Principiantes · Infantil · Femenino · 29.1–32 kg",
      "Exhibición 1",
    ]);
  });

  it("is null for any other message", () => {
    expect(pendingFromFinishError("El torneo ya está finalizado")).toBeNull();
  });
});
