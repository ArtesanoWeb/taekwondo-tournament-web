"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";

import { PUBLIC_TAG } from "@/lib/api/tags";
import { adminAttempt, getAdminApi } from "@/lib/session";

export type ExhibitionState = { error?: string };

/**
 * Draws an exhibition bracket between the champions picked (2 or more) and opens it. The API
 * separates clubs and gives byes; it says 422 with the names of anyone who isn't a candidate.
 */
export async function createExhibition(
  _previous: ExhibitionState,
  formData: FormData,
): Promise<ExhibitionState> {
  const tournamentId = Number(formData.get("tournamentId"));
  const athleteIds = [
    ...new Set(formData.getAll("athleteId").map((value) => Number(value))),
  ];
  const name = String(formData.get("name") ?? "").trim();
  if (!Number.isInteger(tournamentId) || athleteIds.some(Number.isNaN)) {
    return { error: "No se pudo identificar a los atletas." };
  }
  if (athleteIds.length < 2) {
    return { error: "Elige al menos 2 atletas." };
  }

  const api = await getAdminApi();
  const result = await adminAttempt(
    api.POST("/api/v1/tournaments/{tournament_id}/exhibition-brackets", {
      params: { path: { tournament_id: tournamentId } },
      body: { athlete_ids: athleteIds, ...(name && { name }) },
    }),
  );
  if (!result.ok) return { error: result.error.message };

  updateTag(PUBLIC_TAG);
  redirect(`/admin/exhibiciones/${result.data.id}`);
}

/** Deletes an exhibition bracket while no round has been scored in it (else 409). */
export async function deleteExhibition(
  _previous: ExhibitionState,
  formData: FormData,
): Promise<ExhibitionState> {
  const bracketId = Number(formData.get("bracketId"));
  const tournamentId = Number(formData.get("tournamentId"));
  if (!Number.isInteger(bracketId) || !Number.isInteger(tournamentId)) {
    return { error: "No se pudo identificar la llave." };
  }

  const api = await getAdminApi();
  const result = await adminAttempt(
    api.DELETE("/api/v1/exhibition-brackets/{bracket_id}", {
      params: { path: { bracket_id: bracketId } },
    }),
  );
  if (!result.ok) {
    // 409 when a round was scored meanwhile (another phone): show the bracket as it is now.
    if (result.error.status === 409) refresh();
    return { error: result.error.message };
  }

  updateTag(PUBLIC_TAG);
  redirect(`/admin/torneos/${tournamentId}`);
}
