"use server";

import { refresh, updateTag } from "next/cache";

import { PUBLIC_TAG } from "@/lib/api/tags";
import { parseArea, parseAssignment } from "@/lib/areas";
import { adminAttempt, getAdminApi } from "@/lib/session";

/** What was typed comes back on error so the form doesn't lose it. */
export type AreaState = {
  saved?: boolean;
  error?: string;
  name?: string;
  color?: string;
};

/** Creates an area in a tournament, or edits it when the form carries an `areaId`. */
export async function saveArea(
  _previous: AreaState,
  formData: FormData,
): Promise<AreaState> {
  const name = String(formData.get("name") ?? "");
  const color = String(formData.get("color") ?? "");
  const parsed = parseArea(name, color);
  if (!parsed.ok) return { error: parsed.error, name, color };

  const tournamentId = Number(formData.get("tournamentId"));
  const rawId = String(formData.get("areaId") ?? "");
  const api = await getAdminApi();
  const result = await adminAttempt(
    rawId
      ? api.PATCH("/api/v1/areas/{area_id}", {
          params: { path: { area_id: Number(rawId) } },
          body: parsed.area,
        })
      : api.POST("/api/v1/tournaments/{tournament_id}/areas", {
          params: { path: { tournament_id: tournamentId } },
          body: parsed.area,
        }),
  );
  // 409 when the tournament already has an area with that name.
  if (!result.ok) return { error: result.error.message, name, color };

  updateTag(PUBLIC_TAG);
  refresh();
  return { saved: true };
}

export type DeleteAreaState = { error?: string };

/** Deletes an area. The API moves its pending matches to the one with the least load. */
export async function deleteArea(
  _previous: DeleteAreaState,
  formData: FormData,
): Promise<DeleteAreaState> {
  const areaId = Number(formData.get("areaId"));
  if (!Number.isInteger(areaId) || areaId <= 0) {
    return { error: "No se pudo identificar el área." };
  }

  const api = await getAdminApi();
  const result = await adminAttempt(
    api.DELETE("/api/v1/areas/{area_id}", {
      params: { path: { area_id: areaId } },
    }),
  );
  if (!result.ok) {
    // 409 when it's the only one left or a match is being fought in it; 404 when another phone
    // already deleted it. Either way, show the areas as they are now.
    if (result.error.status === 409 || result.error.status === 404) refresh();
    return { error: result.error.message };
  }

  updateTag(PUBLIC_TAG);
  refresh();
  return {};
}

export type AssignState = { error?: string };

/** Puts a category, or a whole age division and gender, in an area (or in none). */
export async function assignArea(
  _previous: AssignState,
  formData: FormData,
): Promise<AssignState> {
  const field = (name: string) => String(formData.get(name) ?? "");
  const tournamentId = Number(formData.get("tournamentId"));
  const body = parseAssignment({
    areaId: field("areaId"),
    categoryId: field("categoryId"),
    divisionId: field("divisionId"),
    gender: field("gender"),
  });
  if (!body || !Number.isInteger(tournamentId) || tournamentId <= 0) {
    return { error: "No se pudo identificar qué asignar." };
  }

  const api = await getAdminApi();
  const result = await adminAttempt(
    api.PUT("/api/v1/tournaments/{tournament_id}/category-areas", {
      params: { path: { tournament_id: tournamentId } },
      body,
    }),
  );
  if (!result.ok) {
    // 422 when the area was deleted meanwhile (another phone): show the ones there are now.
    if (result.error.status === 422) refresh();
    return { error: result.error.message };
  }

  updateTag(PUBLIC_TAG);
  refresh();
  return {};
}
