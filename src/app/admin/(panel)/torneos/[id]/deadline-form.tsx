"use client";

import { useActionState } from "react";

import { secondaryButtonClass } from "@/components/button-classes";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { FormError } from "@/components/form-error";
import type { Tournament } from "@/lib/api/types";
import { deadlineInputs, lastDeadlineDay } from "@/lib/deadline";
import { formatDate, formatDateTime } from "@/lib/format";

import { type DeadlineState, setRegistrationDeadline } from "../actions";

const inputClass =
  "min-h-[2.625rem] w-full appearance-none rounded-md border border-zinc-300 bg-white px-3 py-2 text-left text-base outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-100 dark:focus:ring-zinc-100/10 [&::-webkit-date-and-time-value]:text-left";

/**
 * The registration deadline, in Bolivian time: set it while preparing the tournament, move it
 * while the registration is open. When it passes, the tournament moves to the weigh-in by itself.
 */
export function DeadlineForm({ tournament }: { tournament: Tournament }) {
  const [state, formAction, isPending] = useActionState<
    DeadlineState,
    FormData
  >(setRegistrationDeadline, {});
  const current = tournament.registration_deadline;
  const values = current ? deadlineInputs(current) : null;
  const lastDay = lastDeadlineDay(tournament.date);

  return (
    <section className="flex flex-col gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex flex-col gap-1">
        <h2 className="text-lg font-semibold">Fecha límite de inscripción</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {current ? (
            <>
              Inscripciones hasta el{" "}
              <time dateTime={current}>{formatDateTime(current)}</time>
              <span className="block">
                Al vencer, el torneo pasa solo a Pesaje.
              </span>
            </>
          ) : (
            "Todavía no tiene fecha límite: hace falta para abrir las inscripciones."
          )}
        </p>
      </div>
      {/* `key` refills the inputs with the saved deadline after each save. */}
      <form
        key={current ?? "none"}
        action={formAction}
        className="flex flex-col gap-3 sm:flex-row sm:items-end"
      >
        <input type="hidden" name="tournamentId" value={tournament.id} />
        <label className="flex flex-1 flex-col gap-1 text-sm font-medium">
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
        <label className="flex flex-1 flex-col gap-1 text-sm font-medium">
          Hora (Bolivia)
          <input
            name="time"
            type="time"
            required
            defaultValue={values?.time ?? "19:00"}
            className={inputClass}
          />
        </label>
        <ConfirmSubmitButton
          className={secondaryButtonClass}
          disabled={isPending}
          title={
            current ? "¿Cambiar la fecha límite?" : "¿Fijar la fecha límite?"
          }
          confirmLabel="Sí, guardar"
          message={(form) => {
            const data = new FormData(form);
            return `Inscripciones hasta el ${formatDate(String(data.get("date")))}, a las ${String(data.get("time"))} (hora de Bolivia).`;
          }}
        >
          {isPending ? "Guardando…" : "Guardar"}
        </ConfirmSubmitButton>
      </form>
      <p className="text-xs text-zinc-500">
        A más tardar la víspera del torneo ({formatDate(lastDay)}) a las 19:59.
      </p>
      {state.error && <FormError message={state.error} />}
    </section>
  );
}
