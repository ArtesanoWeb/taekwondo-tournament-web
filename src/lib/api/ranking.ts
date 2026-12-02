import "server-only";

import type {
  CategoryPodium,
  ClubRankingRow,
  Tournament,
  TournamentStatus,
} from "@/lib/api/types";
import {
  type PointsTable,
  type WithoutFightChampion,
  withoutFightChampions,
} from "@/lib/ranking";

import { getPodiums, getRanking } from "./public";

export type TournamentRanking = {
  standings: ClubRankingRow[];
  withoutFight: WithoutFightChampion[];
  /** What each result is worth in this tournament. */
  points: PointsTable;
  /** The tournament is over: this is the final ranking. */
  final: boolean;
};

/**
 * A tournament's club ranking and its champions without a fight, both as the API computes them,
 * through the public cached reads. The API answers from `in_progress` on; before, the error says
 * why.
 */
export async function getTournamentRanking(
  tournament: Tournament,
): Promise<
  | { ok: true; data: TournamentRanking }
  | { ok: false; error: { status: number; message: string } }
> {
  const [ranking, podiums] = await Promise.all([
    getRanking(tournament.id),
    getPodiums(tournament.id),
  ]);
  if (!ranking.ok) return ranking;
  if (!podiums.ok) return podiums;

  return {
    ok: true,
    data: {
      standings: ranking.data,
      withoutFight: withoutFightChampions(podiums.data),
      points: tournament,
      final: tournament.status === "finished",
    },
  };
}

/**
 * One category's podium, for its bracket. `null` before the tournament starts (the API has none
 * yet) or if it can't be read: the bracket is still shown, only without its podium.
 */
export async function getCategoryPodium(
  tournamentId: number,
  status: TournamentStatus,
  categoryId: number,
): Promise<CategoryPodium | null> {
  if (status !== "in_progress" && status !== "finished") return null;
  const podiums = await getPodiums(tournamentId);
  if (!podiums.ok) return null;
  return (
    podiums.data.find((podium) => podium.category_id === categoryId) ?? null
  );
}
