"use server";

import { refresh, updateTag } from "next/cache";

import type { WeighInStatus } from "@/lib/api/types";
import { categoryTag } from "@/lib/api/tags";
import { adminAttempt, getAdminApi } from "@/lib/session";
import { parseWeighInWeight } from "@/lib/weigh-in";

/** After a weigh-in action: the new status (to open the next step), or why it failed. */
export type WeighInState = { error?: string; status?: WeighInStatus };

function ids(formData: FormData) {
  const registrationId = Number(formData.get("registrationId"));
  const categoryId = Number(formData.get("categoryId"));
  return Number.isInteger(registrationId) && Number.isInteger(categoryId)
    ? { registrationId, categoryId }
    : null;
}

/**
 * First or second weigh-in: `cleared` if the weight fits the category; otherwise `failed_first`
 * (the admin then chooses) or, at the second one, `disqualified`. Not fitting isn't an error.
 */
export async function weighIn(
  _previous: WeighInState,
  formData: FormData,
): Promise<WeighInState> {
  const found = ids(formData);
  if (!found) return { error: "No se pudo identificar la inscripción." };
  const weight = parseWeighInWeight(String(formData.get("weight") ?? ""));
  if (!weight.ok) return { error: weight.error };

  const api = await getAdminApi();
  const result = await adminAttempt(
    api.POST("/api/v1/registrations/{registration_id}/weigh-in", {
      params: { path: { registration_id: found.registrationId } },
      body: { weight_kg: weight.kg },
    }),
  );
  // 409 when the tournament isn't in the weigh-in or the status doesn't take a weight.
  if (!result.ok) return { error: result.error.message };

  // The public list of the category shows each registrant's status.
  updateTag(categoryTag(found.categoryId));
  refresh();
  return { status: result.data.weigh_in_status };
}

const STEPS = {
  second: "/api/v1/registrations/{registration_id}/second-weigh-in",
  disqualify: "/api/v1/registrations/{registration_id}/disqualify",
} as const;

/** After a first weigh-in that didn't fit: allow a second one, or disqualify. */
export async function decideWeighIn(
  _previous: WeighInState,
  formData: FormData,
): Promise<WeighInState> {
  const found = ids(formData);
  const step = formData.get("step");
  if (!found || (step !== "second" && step !== "disqualify")) {
    return { error: "No se pudo identificar la inscripción." };
  }
  const api = await getAdminApi();
  const result = await adminAttempt(
    api.POST(STEPS[step], {
      params: { path: { registration_id: found.registrationId } },
    }),
  );
  if (!result.ok) return { error: result.error.message };

  updateTag(categoryTag(found.categoryId));
  refresh();
  return { status: result.data.weigh_in_status };
}

/** Clears a weigh-in typed by mistake: back to `pending`, both weights erased. */
export async function undoWeighIn(
  _previous: WeighInState,
  formData: FormData,
): Promise<WeighInState> {
  const found = ids(formData);
  if (!found) return { error: "No se pudo identificar la inscripción." };
  const api = await getAdminApi();
  const result = await adminAttempt(
    api.DELETE("/api/v1/registrations/{registration_id}/weigh-in", {
      params: { path: { registration_id: found.registrationId } },
    }),
  );
  if (!result.ok) return { error: result.error.message };

  updateTag(categoryTag(found.categoryId));
  refresh();
  return { status: "pending" };
}
