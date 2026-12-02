"use client";

import { useActionState, useRef } from "react";

import { primaryButtonClass } from "@/components/button-classes";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormError } from "@/components/form-error";
import type { Tournament } from "@/lib/api/types";

import { changeTournamentStatus, type StatusActionState } from "./actions";

// One step forward per status; none of them can be undone.
const actions = {
  draft: {
    action: "open",
    label: "Abrir inscripciones",
    pendingLabel: "Abriendo…",
    consequence:
      "Se podrá inscribir atletas hasta la fecha límite, y ya no se podrá volver a preparar el torneo.",
    confirm: "Sí, abrir",
  },
  registration_open: {
    action: "close",
    label: "Pasar a Pesaje",
    pendingLabel: "Cerrando…",
    consequence:
      "Las inscripciones se cierran ahora, antes de la fecha límite: ya no se podrá inscribir ni retirar a nadie, y empieza el pesaje.",
    confirm: "Sí, pasar a Pesaje",
  },
  weigh_in: {
    action: "start",
    label: "Cerrar el pesaje e iniciar torneo",
    pendingLabel: "Iniciando…",
    consequence:
      "Se sortean las llaves de todas las categorías, y quien no se pesó queda como no presentado.",
    confirm: "Sí, cerrar e iniciar",
  },
  in_progress: {
    action: "finish",
    label: "Finalizar torneo",
    pendingLabel: "Finalizando…",
    consequence: "Los resultados de todas sus llaves quedan como definitivos.",
    confirm: "Sí, finalizar",
  },
} as const;

export function StatusAction({ tournament }: { tournament: Tournament }) {
  const [state, formAction, isPending] = useActionState<
    StatusActionState,
    FormData
  >(changeTournamentStatus, {});
  const dialogRef = useRef<HTMLDialogElement>(null);

  if (tournament.status === "finished") return null;
  const copy = actions[tournament.status];
  // Opening needs a deadline first (the API answers 409 without one).
  const blocked =
    tournament.status === "draft" && tournament.registration_deadline === null;

  return (
    <form
      action={formAction}
      className="flex flex-col items-stretch gap-2 sm:items-end"
    >
      <input type="hidden" name="tournamentId" value={tournament.id} />
      <input type="hidden" name="action" value={copy.action} />
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        disabled={isPending || blocked}
        className={primaryButtonClass}
      >
        {isPending ? copy.pendingLabel : copy.label}
      </button>
      {blocked && (
        <p className="text-sm text-zinc-600 sm:max-w-xs sm:text-right dark:text-zinc-400">
          Primero fija la fecha límite de inscripción.
        </p>
      )}
      {state.error && (
        <div className="sm:max-w-xs">
          <FormError message={state.error} />
        </div>
      )}
      <ConfirmDialog
        dialogRef={dialogRef}
        title={`¿${copy.label} «${tournament.name}»?`}
        confirmLabel={copy.confirm}
      >
        {copy.consequence}{" "}
        <strong className="text-zinc-950 dark:text-zinc-50">
          No se puede deshacer.
        </strong>
      </ConfirmDialog>
    </form>
  );
}
