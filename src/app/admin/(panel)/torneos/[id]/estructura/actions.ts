"use server";

import { updateTag } from "next/cache";

import { PUBLIC_TAG } from "@/lib/api/tags";
import type { CategoryPreview, CategoryStructureUpdate } from "@/lib/api/types";
import { adminAttempt, getAdminApi } from "@/lib/session";

export type StructureResult =
  { ok: true; categories: CategoryPreview[] } | { ok: false; error: string };

/**
 * Sends the whole structure: with `validateOnly` the API answers what categories would come out
 * without saving (the preview); without it, it saves. 422 with the reason when something isn't
 * valid, 409 when the tournament is no longer being prepared. Nothing changes on an error.
 */
async function putStructure(
  tournamentId: number,
  body: CategoryStructureUpdate,
  validateOnly: boolean,
): Promise<StructureResult> {
  if (!Number.isInteger(tournamentId)) {
    return { ok: false, error: "No se pudo identificar el torneo." };
  }
  const api = await getAdminApi();
  const result = await adminAttempt(
    api.PUT("/api/v1/tournaments/{tournament_id}/category-structure", {
      params: {
        path: { tournament_id: tournamentId },
        query: { validate_only: validateOnly },
      },
      body,
    }),
  );
  if (!result.ok) return { ok: false, error: result.error.message };
  // Like the lists it's compared with: only the sparring ones.
  return {
    ok: true,
    categories: result.data.categories.filter(
      (category) => category.discipline !== "poomsae",
    ),
  };
}

export async function previewStructure(
  tournamentId: number,
  body: CategoryStructureUpdate,
): Promise<StructureResult> {
  return putStructure(tournamentId, body, true);
}

export async function saveStructure(
  tournamentId: number,
  body: CategoryStructureUpdate,
): Promise<StructureResult> {
  const result = await putStructure(tournamentId, body, false);
  if (result.ok) updateTag(PUBLIC_TAG);
  return result;
}
