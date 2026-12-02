"use client";

import { useActionState, useRef } from "react";

import { secondaryButtonClass } from "@/components/button-classes";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormError } from "@/components/form-error";
import type { Match } from "@/lib/api/types";

import { type ForfeitState, undoForfeit } from "./actions";

/**
 * «Deshacer» in the detail of a match won because the rival didn't show up: back to pending, as if
 * nothing had been marked. The API refuses (409) once the winner fought their next match.
 */
export function UndoForfeitForm({
  categoryId,
  match,
  onUndone,
}: {
  categoryId: number | null;
  match: Match;
  /** The match is pending again: its detail has nothing left to show. */
  onUndone: () => void;
}) {
  const [state, formAction, isPending] = useActionState<ForfeitState, FormData>(
    async (previous, formData) => {
      const result = await undoForfeit(previous, formData);
      if (!result.error) onUndone();
      return result;
    },
    {},
  );
  const dialogRef = useRef<HTMLDialogElement>(null);

  const absent =
    match.forfeited_athlete_id === match.athlete_red_id
      ? match.athlete_red_name
      : match.athlete_blue_name;
  const winner =
    match.winner_id === match.athlete_red_id
      ? match.athlete_red_name
      : match.athlete_blue_name;

  return (
    <form
      action={formAction}
      className="flex flex-col gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800"
    >
      <input type="hidden" name="categoryId" value={categoryId ?? ""} />
      <input type="hidden" name="matchId" value={match.id} />
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        disabled={isPending}
        className={secondaryButtonClass}
      >
        {isPending ? "Deshaciendo…" : "Deshacer «No se presenta»"}
      </button>
      <FormError message={state.error} />

      <ConfirmDialog
        dialogRef={dialogRef}
        title="¿Deshacer «No se presenta»?"
        confirmLabel="Sí, deshacer"
      >
        <p>
          El combate vuelve a quedar por pelear entre{" "}
          <strong>{winner ?? "el ganador"}</strong> y{" "}
          <strong>{absent ?? "el ausente"}</strong>, y {winner ?? "el ganador"}{" "}
          sale de la siguiente ronda.
        </p>
      </ConfirmDialog>
    </form>
  );
}
