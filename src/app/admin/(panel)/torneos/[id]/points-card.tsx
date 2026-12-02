"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";

import {
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/button-classes";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { DigitsInput } from "@/components/digits-input";
import { FormError } from "@/components/form-error";
import type { Tournament } from "@/lib/api/types";
import { MAX_POINTS, POINT_KEYS, pointLabels } from "@/lib/ranking";

import { type PointsState, setTournamentPoints } from "../actions";

const hints: Record<(typeof POINT_KEYS)[number], string> = {
  points_gold: "Por cada campeón",
  points_silver: "Por cada segundo lugar",
  points_bronze: "Por cada tercer lugar",
  points_without_fight: "Único inscrito de su categoría",
  points_festival: "Por cada niño inscrito en Festival",
};

/**
 * What each result gives a club in this tournament's ranking. Shown while preparing the
 * tournament, the only moment the API lets them change; edited in a dialog.
 */
export function PointsCard({ tournament }: { tournament: Tournament }) {
  // Mounted only while open, so closing discards what was typed.
  const [open, setOpen] = useState(false);
  const titleId = useId();

  return (
    <section
      aria-labelledby={titleId}
      className="flex items-start justify-between gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800"
    >
      <div className="flex min-w-0 flex-col gap-2">
        <h2
          id={titleId}
          className="text-sm font-medium text-zinc-600 dark:text-zinc-400"
        >
          Puntos del ranking de clubes
        </h2>
        <dl className="grid grid-cols-[auto_auto] justify-start gap-x-4 gap-y-0.5 text-sm">
          {POINT_KEYS.map((key) => (
            <div key={key} className="contents">
              <dt className="text-zinc-600 dark:text-zinc-400">
                {pointLabels[key]}
              </dt>
              <dd className="font-semibold tabular-nums">{tournament[key]}</dd>
            </div>
          ))}
        </dl>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Se pueden cambiar hasta abrir las inscripciones.
        </p>
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${secondaryButtonClass} shrink-0`}
      >
        Editar
      </button>
      {open && (
        <PointsDialog tournament={tournament} onClose={() => setOpen(false)} />
      )}
    </section>
  );
}

function PointsDialog({
  tournament,
  onClose,
}: {
  tournament: Tournament;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [state, formAction, isPending] = useActionState<PointsState, FormData>(
    async (previous, formData) => {
      const next = await setTournamentPoints(previous, formData);
      if (next.saved) dialogRef.current?.close();
      return next;
    },
    {},
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={dialogRef}
      // React bubbles `close` from the nested confirmation: only this dialog's own close counts.
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      aria-label="Cambiar los puntos"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-lg bg-white p-5 text-zinc-950 shadow-xl backdrop:bg-black/50 dark:bg-zinc-900 dark:text-zinc-50"
    >
      <form action={formAction} className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">Cambiar los puntos</h2>
        <input type="hidden" name="tournamentId" value={tournament.id} />
        <FormError message={state.error} />
        {POINT_KEYS.map((key) => (
          <label key={key} className="flex items-center justify-between gap-4">
            <span className="flex min-w-0 flex-col">
              <span className="font-medium">{pointLabels[key]}</span>
              <span className="text-xs text-zinc-500">{hints[key]}</span>
            </span>
            <DigitsInput
              name={key}
              required
              pattern="[0-9]*"
              maxLength={String(MAX_POINTS).length}
              autoComplete="off"
              defaultValue={String(tournament[key])}
              className="h-11 w-20 shrink-0 rounded-md border border-zinc-300 bg-white text-center text-lg font-semibold tabular-nums outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-100 dark:focus:ring-zinc-100/10"
            />
          </label>
        ))}
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className={secondaryButtonClass}
          >
            Cancelar
          </button>
          <ConfirmSubmitButton
            className={primaryButtonClass}
            disabled={isPending}
            title="¿Guardar los puntos?"
            confirmLabel="Sí, guardar"
            message={(form) => {
              const data = new FormData(form);
              return (
                <dl className="grid grid-cols-[auto_auto] justify-start gap-x-4 gap-y-0.5 text-base text-zinc-950 dark:text-zinc-50">
                  {POINT_KEYS.map((key) => (
                    <div key={key} className="contents">
                      <dt>{pointLabels[key]}</dt>
                      <dd className="font-semibold tabular-nums">
                        {String(data.get(key))}
                      </dd>
                    </div>
                  ))}
                </dl>
              );
            }}
          >
            {isPending ? "Guardando…" : "Guardar"}
          </ConfirmSubmitButton>
        </div>
      </form>
    </dialog>
  );
}
