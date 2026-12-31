"use server";

import { refresh, updateTag } from "next/cache";

import { categoryTag, PUBLIC_TAG, RESULTS_TAG } from "@/lib/api/tags";

import { parseRoundPoints } from "@/lib/scoring";
import { adminAttempt, getAdminApi } from "@/lib/session";

export type RegisterState = {
  /** Who was just registered, so the admin sees it and can keep going. */
  registeredId?: number;
  error?: string;
  errorAthleteId?: number;
  /** The tournament may have started meanwhile: the page is stale once the dialog closes. */
  stale?: boolean;
};

/** Registers an athlete in a category. The API enforces gender, weight and duplicates. */
export async function registerAthlete(
  _previous: RegisterState,
  formData: FormData,
): Promise<RegisterState> {
  const categoryId = Number(formData.get("categoryId"));
  const athleteId = Number(formData.get("athleteId"));
  if (!Number.isInteger(categoryId) || !Number.isInteger(athleteId)) {
    return { error: "No se pudo identificar la inscripción." };
  }

  const api = await getAdminApi();
  const result = await adminAttempt(
    api.POST("/api/v1/registrations", {
      body: { category_id: categoryId, athlete_id: athleteId },
    }),
  );
  if (!result.ok) {
    // Not refreshed on 409: if the tournament started, the button that owns this dialog would
    // disappear with it, taking the message along before it could be read.
    return {
      error: result.error.message,
      errorAthleteId: athleteId,
      stale: result.error.status === 409,
    };
  }

  updateTag(categoryTag(categoryId));
  refresh();
  return { registeredId: athleteId };
}

export type WithdrawState = { error?: string };

/** Removes an athlete from a category. Only while the tournament is a draft (else the API says 409). */
export async function withdrawRegistration(
  _previous: WithdrawState,
  formData: FormData,
): Promise<WithdrawState> {
  const registrationId = Number(formData.get("registrationId"));
  if (!Number.isInteger(registrationId)) {
    return { error: "No se pudo identificar la inscripción." };
  }

  const api = await getAdminApi();
  const result = await adminAttempt(
    api.DELETE("/api/v1/registrations/{registration_id}", {
      params: { path: { registration_id: registrationId } },
    }),
  );
  if (!result.ok) {
    // 409 when the tournament was started meanwhile (e.g. from another phone): re-render so the
    // page shows the real status and the "Retirar" buttons go away; the message stays visible.
    if (result.error.status === 409) refresh();
    return { error: result.error.message };
  }

  // Only the registration's id comes in: which category it was isn't known here.
  updateTag(PUBLIC_TAG);
  refresh();
  return {};
}

/** The typed values come back on error so the form doesn't lose them. */
export type RoundState = {
  error?: string;
  red?: string;
  blue?: string;
  /** The match changed meanwhile (another phone, or a retry): reload it before going on. */
  stale?: boolean;
};

export async function addRound(
  _previous: RoundState,
  formData: FormData,
): Promise<RoundState> {
  const red = String(formData.get("red") ?? "");
  const blue = String(formData.get("blue") ?? "");
  const matchId = Number(formData.get("matchId"));
  // Empty in an exhibition bracket, which has no category: `Number("")` would be 0.
  const categoryId = Number(formData.get("categoryId") || Number.NaN);
  const roundNumber = Number(formData.get("roundNumber"));
  if (!Number.isInteger(matchId) || !Number.isInteger(roundNumber)) {
    return { error: "No se pudo identificar el combate.", red, blue };
  }
  const parsed = parseRoundPoints(red, blue);
  if (!parsed.ok) return { error: parsed.error, red, blue };

  const api = await getAdminApi();
  const result = await adminAttempt(
    api.POST("/api/v1/matches/{match_id}/rounds", {
      params: { path: { match_id: matchId } },
      // The round the admin confirmed: if it was already saved (a retry after a lost
      // response, or another phone), the API answers 409 instead of saving it twice.
      body: {
        round_number: roundNumber,
        red_points: parsed.points.red,
        blue_points: parsed.points.blue,
      },
    }),
  );
  if (!result.ok) {
    if (isRoundOutOfOrder(result.error)) {
      return { error: ROUND_OUT_OF_ORDER, stale: true };
    }
    // 409 when the match already finished (e.g. scored from another phone), 400 if it isn't ready.
    return { error: result.error.message, red, blue };
  }

  // The bracket on the public site: the category's own tag if the form sent it.
  updateTag(
    Number.isInteger(categoryId) ? categoryTag(categoryId) : PUBLIC_TAG,
  );
  updateTag(RESULTS_TAG);
  refresh();
  return {};
}

const ROUND_OUT_OF_ORDER =
  "Ese round ya estaba guardado (quizá desde otro celular o por un reenvío). Revisa los rounds actualizados antes de cargar el siguiente.";

/** The API rejects a round that isn't the next one with this 409 message. */
function isRoundOutOfOrder(error: { status: number; message: string }) {
  return (
    error.status === 409 && error.message.startsWith("El round que sigue es el")
  );
}

export type ForfeitState = { error?: string };

/** One athlete doesn't show up: the match becomes a walkover for the other one, who advances. */
export async function forfeitMatch(
  _previous: ForfeitState,
  formData: FormData,
): Promise<ForfeitState> {
  const ids = readForfeitForm(formData);
  if (!ids || ids.athleteId === null) {
    return { error: "No se pudo identificar el combate." };
  }

  const api = await getAdminApi();
  const result = await adminAttempt(
    api.POST("/api/v1/matches/{match_id}/forfeit", {
      params: { path: { match_id: ids.matchId } },
      body: { athlete_id: ids.athleteId, win_method: "withdrawal" },
    }),
  );
  if (!result.ok) {
    // 409 when the match changed meanwhile (a round loaded from another phone): show it as it is.
    if (result.error.status === 409) refresh();
    return { error: result.error.message };
  }

  updateTag(ids.tag);
  updateTag(RESULTS_TAG);
  refresh();
  return {};
}

/** Takes back a forfeit marked by mistake: the match is pending again and the winner leaves the next one. */
export async function undoForfeit(
  _previous: ForfeitState,
  formData: FormData,
): Promise<ForfeitState> {
  const ids = readForfeitForm(formData);
  if (!ids) return { error: "No se pudo identificar el combate." };

  const api = await getAdminApi();
  const result = await adminAttempt(
    api.DELETE("/api/v1/matches/{match_id}/forfeit", {
      params: { path: { match_id: ids.matchId } },
    }),
  );
  if (!result.ok) {
    // 409 when the winner already fought the next match: nothing changed, the message says why.
    return { error: result.error.message };
  }

  updateTag(ids.tag);
  updateTag(RESULTS_TAG);
  refresh();
  return {};
}

function readForfeitForm(formData: FormData) {
  const matchId = Number(formData.get("matchId"));
  const athleteId = Number(formData.get("athleteId") || Number.NaN);
  // Empty in an exhibition bracket, which has no category.
  const categoryId = Number(formData.get("categoryId") || Number.NaN);
  if (!Number.isInteger(matchId)) return null;
  return {
    matchId,
    athleteId: Number.isInteger(athleteId) ? athleteId : null,
    tag: Number.isInteger(categoryId) ? categoryTag(categoryId) : PUBLIC_TAG,
  };
}
