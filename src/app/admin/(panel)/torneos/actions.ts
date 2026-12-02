"use server";

import { refresh, updateTag } from "next/cache";
import { redirect } from "next/navigation";

import { PUBLIC_TAG } from "@/lib/api/tags";

import {
  parseTournamentForm,
  type TournamentFormValues,
} from "@/lib/tournament-form";
import { parseDeadline } from "@/lib/deadline";
import { parsePoints } from "@/lib/ranking";
import { adminAttempt, getAdminApi } from "@/lib/session";

/** The typed values come back on error so the form doesn't lose them. */
export type CreateTournamentState = {
  error?: string;
  values?: TournamentFormValues;
};

/** Creates a tournament (the API leaves it in draft) and goes back to the admin list. */
export async function createTournament(
  _previous: CreateTournamentState,
  formData: FormData,
): Promise<CreateTournamentState> {
  const typed = {
    name: String(formData.get("name") ?? ""),
    date: String(formData.get("date") ?? ""),
    location: String(formData.get("location") ?? ""),
  };
  const parsed = parseTournamentForm(typed.name, typed.date, typed.location);
  if (!parsed.ok) return { error: parsed.error, values: typed };

  const api = await getAdminApi();
  const result = await adminAttempt(
    api.POST("/api/v1/tournaments", { body: parsed.values }),
  );
  if (!result.ok) return { error: result.error.message, values: typed };

  // The public list shows tournaments with open inscriptions too.
  updateTag(PUBLIC_TAG);
  // Outside any try/catch: `redirect` works by throwing.
  redirect(`/admin/torneos?creado=${result.data.id}`);
}

export type StatusActionState = {
  error?: string;
  /** After starting: who didn't show up at the weigh-in (now `no_show`, they lose without fighting). */
  notWeighedIn?: { name: string; club: string; category: string }[];
};

const STATUS_ACTIONS = ["open", "close", "start", "finish"] as const;
export type StatusAction = (typeof STATUS_ACTIONS)[number];

/**
 * Moves a tournament one step along its lifecycle, never back: open the registration (draft →
 * registration_open), close it now (→ weigh_in), start (→ in_progress, draws every bracket) or
 * finish.
 */
export async function changeTournamentStatus(
  _previous: StatusActionState,
  formData: FormData,
): Promise<StatusActionState> {
  const tournamentId = Number(formData.get("tournamentId"));
  const action = STATUS_ACTIONS.find((name) => name === formData.get("action"));
  if (!Number.isInteger(tournamentId) || action === undefined) {
    return { error: "No se pudo identificar el torneo." };
  }

  const api = await getAdminApi();
  const options = { params: { path: { tournament_id: tournamentId } } };
  const paths = {
    open: "/api/v1/tournaments/{tournament_id}/open-registration",
    close: "/api/v1/tournaments/{tournament_id}/close-registration",
    start: "/api/v1/tournaments/{tournament_id}/start",
    finish: "/api/v1/tournaments/{tournament_id}/finish",
  } as const;
  const result = await adminAttempt(api.POST(paths[action], options));
  // e.g. 409 when finishing with matches still to play: `detail` names the pending categories.
  if (!result.ok) return { error: result.error.message };

  updateTag(PUBLIC_TAG);
  refresh();
  if (action === "start" && "not_weighed_in" in result.data) {
    return {
      notWeighedIn: result.data.not_weighed_in.map((registration) => ({
        name: registration.name,
        club: registration.club,
        category: registration.category_name,
      })),
    };
  }
  return {};
}

export type DeadlineState = { error?: string; saved?: boolean };

/** Sets or moves the registration deadline: only in draft or while it hasn't passed (else 409). */
export async function setRegistrationDeadline(
  _previous: DeadlineState,
  formData: FormData,
): Promise<DeadlineState> {
  const tournamentId = Number(formData.get("tournamentId"));
  if (!Number.isInteger(tournamentId)) {
    return { error: "No se pudo identificar el torneo." };
  }
  const parsed = parseDeadline(
    String(formData.get("date") ?? ""),
    String(formData.get("time") ?? ""),
  );
  if (!parsed.ok) return { error: parsed.error };

  const api = await getAdminApi();
  const result = await adminAttempt(
    api.PATCH("/api/v1/tournaments/{tournament_id}", {
      params: { path: { tournament_id: tournamentId } },
      body: { registration_deadline: parsed.value },
    }),
  );
  // 422 when it isn't in the future or doesn't fall before the tournament's day.
  if (!result.ok) return { error: result.error.message };

  updateTag(PUBLIC_TAG);
  refresh();
  return { saved: true };
}

export type PointsState = { error?: string; saved?: boolean };

/** The tournament's points for the club ranking: only while it's being prepared (else 409). */
export async function setTournamentPoints(
  _previous: PointsState,
  formData: FormData,
): Promise<PointsState> {
  const tournamentId = Number(formData.get("tournamentId"));
  if (!Number.isInteger(tournamentId)) {
    return { error: "No se pudo identificar el torneo." };
  }
  const parsed = parsePoints((key) => formData.get(key));
  if (!parsed.ok) return { error: parsed.error };

  const api = await getAdminApi();
  const result = await adminAttempt(
    api.PATCH("/api/v1/tournaments/{tournament_id}", {
      params: { path: { tournament_id: tournamentId } },
      body: parsed.points,
    }),
  );
  if (!result.ok) {
    // 409 when the tournament left draft meanwhile: show the page as it is now.
    if (result.error.status === 409) refresh();
    return { error: result.error.message };
  }

  updateTag(PUBLIC_TAG);
  refresh();
  return { saved: true };
}
