"use client";

import { useActionState, useRef, useState } from "react";

import { AlertDialog } from "@/components/alert-dialog";
import { primaryButtonClass } from "@/components/button-classes";
import { ConfirmDialog } from "@/components/confirm-dialog";
import type { Tournament } from "@/lib/api/types";
import { pendingFromFinishError } from "@/lib/tournaments";
import type { WeighInFilter } from "@/lib/weigh-in";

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
    failure: "No se pudieron abrir las inscripciones",
  },
  registration_open: {
    action: "close",
    label: "Pasar a Pesaje",
    pendingLabel: "Cerrando…",
    consequence:
      "Las inscripciones se cierran ahora, antes de la fecha límite: ya no se podrá inscribir ni retirar a nadie, y empieza el pesaje.",
    confirm: "Sí, pasar a Pesaje",
    failure: "No se pudo pasar a Pesaje",
  },
  weigh_in: {
    action: "start",
    label: "Cerrar el pesaje e iniciar torneo",
    pendingLabel: "Iniciando…",
    consequence:
      "Se sortean las llaves de todas las categorías, y quien no se pesó queda como no presentado.",
    confirm: "Sí, cerrar e iniciar",
    failure: "No se pudo iniciar el torneo",
  },
  in_progress: {
    action: "finish",
    label: "Finalizar torneo",
    pendingLabel: "Finalizando…",
    consequence: "Los resultados de todas sus llaves quedan como definitivos.",
    confirm: "Sí, finalizar",
    failure: "No se puede finalizar el torneo",
  },
} as const;

export function StatusAction({
  tournament,
  weighIn,
  unfinished = [],
}: {
  tournament: Tournament;
  /** How the weigh-in stands: starting closes it, so the confirmation says who it leaves out. */
  weighIn?: Record<WeighInFilter, number>;
  /**
   * In progress: the categories and exhibitions with matches to play. With any, «Finalizar torneo»
   * says why it can't instead of asking to confirm.
   */
  unfinished?: string[];
}) {
  const [state, formAction, isPending] = useActionState<
    StatusActionState,
    FormData
  >(changeTournamentStatus, {});
  const dialogRef = useRef<HTMLDialogElement>(null);
  // Each attempt returns a new state: an error shows until «Aceptar», and again on the next try.
  const [dismissed, setDismissed] = useState<StatusActionState>();
  const [showUnfinished, setShowUnfinished] = useState(false);

  if (tournament.status === "finished") return null;
  const copy = actions[tournament.status];
  // Opening needs a deadline first (the API answers 409 without one).
  const blocked =
    tournament.status === "draft" && tournament.registration_deadline === null;
  const cannotFinish =
    tournament.status === "in_progress" && unfinished.length > 0;

  return (
    <form
      action={formAction}
      className="flex flex-col items-stretch gap-2 sm:items-end"
    >
      {state.notWeighedIn && <NotWeighedIn people={state.notWeighedIn} />}
      <input type="hidden" name="tournamentId" value={tournament.id} />
      <input type="hidden" name="action" value={copy.action} />
      <button
        type="button"
        onClick={() =>
          cannotFinish
            ? setShowUnfinished(true)
            : dialogRef.current?.showModal()
        }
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
      {showUnfinished && (
        <AlertDialog
          title={copy.failure}
          onClose={() => setShowUnfinished(false)}
        >
          <UnfinishedList names={unfinished} />
        </AlertDialog>
      )}
      {/* The API may still refuse (something changed since the page loaded): its reason, the same way. */}
      {state.error && state !== dismissed && (
        <AlertDialog title={copy.failure} onClose={() => setDismissed(state)}>
          <FailureMessage message={state.error} />
        </AlertDialog>
      )}
      <ConfirmDialog
        dialogRef={dialogRef}
        title={`¿${copy.label} «${tournament.name}»?`}
        confirmLabel={copy.confirm}
      >
        {copy.consequence}{" "}
        {tournament.status === "weigh_in" && weighIn && (
          <ClosingWeighIn counts={weighIn} />
        )}
        <strong className="text-zinc-950 dark:text-zinc-50">
          No se puede deshacer.
        </strong>
      </ConfirmDialog>
    </form>
  );
}

/** The API's reason; when finishing, what still has matches to play, as a list. */
function FailureMessage({ message }: { message: string }) {
  const pending = pendingFromFinishError(message);
  return pending ? <UnfinishedList names={pending} /> : <p>{message}</p>;
}

/** Why a tournament can't be finished yet: each bracket with matches to play. */
function UnfinishedList({ names }: { names: string[] }) {
  return (
    <div className="flex flex-col gap-3">
      <p>
        {names.length === 1
          ? "Queda 1 llave con combates por jugar:"
          : `Quedan ${names.length} llaves con combates por jugar:`}
      </p>
      <ul className="flex flex-col gap-1.5 rounded-md border border-zinc-200 p-3 text-zinc-950 dark:border-zinc-800 dark:text-zinc-50">
        {names.map((name, index) => (
          // Two exhibitions may share a name.
          <li key={`${index}-${name}`} className="break-words">
            {name}
          </li>
        ))}
      </ul>
      <p>
        Termínalas (o borra las exhibiciones sin rounds) y vuelve a intentar.
      </p>
    </div>
  );
}

/** What starting does to those without a result: the API closes the weigh-in. */
function ClosingWeighIn({ counts }: { counts: Record<WeighInFilter, number> }) {
  if (counts.pending === 0 && counts.deciding === 0) {
    return (
      <span className="block py-2">Todos tienen resultado de pesaje.</span>
    );
  }
  return (
    <span className="block py-2 font-medium text-amber-800 dark:text-amber-300">
      {[
        counts.pending > 0 &&
          (counts.pending === 1
            ? "1 sin pesar queda como no presentado y pierde sin pelear"
            : `${counts.pending} sin pesar quedan como no presentados y pierden sin pelear`),
        counts.deciding > 0 &&
          (counts.deciding === 1
            ? "1 por decidir queda descalificado"
            : `${counts.deciding} por decidir quedan descalificados`),
      ]
        .filter(Boolean)
        .join("; ")}
      .
    </span>
  );
}

/** Right after starting: who didn't come to the weigh-in, so the admin can tell the tables. */
function NotWeighedIn({
  people,
}: {
  people: NonNullable<StatusActionState["notWeighedIn"]>;
}) {
  return (
    <div
      role="status"
      className="flex flex-col gap-2 self-stretch rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200"
    >
      {people.length === 0 ? (
        <p>Torneo iniciado: todos los inscritos se pesaron.</p>
      ) : (
        <>
          <p className="font-medium">
            Torneo iniciado.{" "}
            {people.length === 1
              ? "1 inscrito no se presentó al pesaje"
              : `${people.length} inscritos no se presentaron al pesaje`}{" "}
            y pierden sin pelear:
          </p>
          <ul className="flex flex-col gap-1">
            {people.map((person) => (
              <li key={`${person.name}-${person.category}`}>
                <span className="font-medium">{person.name}</span> ·{" "}
                {person.club} · {person.category}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
