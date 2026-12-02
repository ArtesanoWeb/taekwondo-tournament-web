"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import {
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/button-classes";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { FormError } from "@/components/form-error";
import type { Tournament } from "@/lib/api/types";
import { deadlineInputs, lastDeadlineDay } from "@/lib/deadline";
import { formatDate, formatDateTime } from "@/lib/format";

import { type DeadlineState, setRegistrationDeadline } from "../actions";

const inputClass =
  "min-h-[2.625rem] w-full appearance-none rounded-md border border-zinc-300 bg-white px-3 py-2 text-left text-base outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-100 dark:focus:ring-zinc-100/10 [&::-webkit-date-and-time-value]:text-left";

/**
 * The registration deadline, in Bolivian time: shown as information, edited in a dialog. Set while
 * preparing the tournament, moved while the registration is open. When it passes, the tournament
 * moves to the weigh-in by itself.
 */
export function DeadlineCard({ tournament }: { tournament: Tournament }) {
  const current = tournament.registration_deadline;
  // Mounted only while open, so closing discards what was typed.
  const [open, setOpen] = useState(false);

  return (
    <section className="flex items-start justify-between gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex min-w-0 flex-col gap-1">
        <h2 className="text-sm font-medium text-zinc-600 dark:text-zinc-400">
          Fecha límite de inscripción
        </h2>
        {current ? (
          <>
            <p className="text-lg font-semibold">
              <time dateTime={current}>{formatDateTime(current)}</time>
            </p>
            <p className="text-sm text-zinc-600 dark:text-zinc-400">
              Al vencer, el torneo pasa solo a Pesaje.
            </p>
          </>
        ) : (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Sin fecha límite: hace falta para abrir las inscripciones.
          </p>
        )}
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${secondaryButtonClass} shrink-0`}
      >
        {current ? "Editar" : "Fijar"}
      </button>
      {open && (
        <DeadlineDialog
          tournament={tournament}
          onClose={() => setOpen(false)}
        />
      )}
    </section>
  );
}

function DeadlineDialog({
  tournament,
  onClose,
}: {
  tournament: Tournament;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [state, formAction, isPending] = useActionState<
    DeadlineState,
    FormData
  >(async (previous, formData) => {
    const next = await setRegistrationDeadline(previous, formData);
    if (next.saved) dialogRef.current?.close();
    return next;
  }, {});

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const current = tournament.registration_deadline;
  const values = current ? deadlineInputs(current) : null;
  const lastDay = lastDeadlineDay(tournament.date);
  const title = current ? "Cambiar la fecha límite" : "Fijar la fecha límite";

  return (
    <dialog
      ref={dialogRef}
      // React bubbles `close` from the nested confirmation: only this dialog's own close counts.
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      aria-label={title}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg bg-white p-5 text-zinc-950 shadow-xl backdrop:bg-black/50 dark:bg-zinc-900 dark:text-zinc-50"
    >
      <form action={formAction} className="flex flex-col gap-4">
        <h2 className="text-lg font-semibold">{title}</h2>
        <input type="hidden" name="tournamentId" value={tournament.id} />
        <FormError message={state.error} />
        <label className="flex flex-col gap-1 text-sm font-medium">
          Día
          <input
            name="date"
            type="date"
            required
            max={lastDay}
            defaultValue={values?.date}
            className={inputClass}
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Hora (Bolivia)
          <input
            name="time"
            type="time"
            required
            defaultValue={values?.time ?? "19:00"}
            className={inputClass}
          />
        </label>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          A más tardar la víspera del torneo ({formatDate(lastDay)}) a las
          19:59.
        </p>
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
            title={`¿${title}?`}
            confirmLabel="Sí, guardar"
            message={(form) => {
              const data = new FormData(form);
              return `Inscripciones hasta el ${formatDate(String(data.get("date")))}, a las ${String(data.get("time"))} (hora de Bolivia).`;
            }}
          >
            {isPending ? "Guardando…" : "Guardar"}
          </ConfirmSubmitButton>
        </div>
      </form>
    </dialog>
  );
}
