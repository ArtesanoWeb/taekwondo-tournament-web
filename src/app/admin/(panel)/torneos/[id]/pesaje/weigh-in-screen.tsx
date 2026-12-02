"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import {
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/button-classes";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormError } from "@/components/form-error";
import { WeighInBadge } from "@/components/weigh-in-badge";
import type { Registration, WeighInStatus } from "@/lib/api/types";
import { formatAgeRange, gradeGroupLabel } from "@/lib/categories";
import {
  countByFilter,
  fitsCategory,
  inFilter,
  matchesRegistration,
  parseWeighInWeight,
  type WeighInFilter,
} from "@/lib/weigh-in";

import {
  decideWeighIn,
  undoWeighIn,
  weighIn,
  type WeighInState,
} from "./actions";

const inputClass =
  "rounded-md border border-zinc-300 bg-white px-3 py-2 text-base outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-100 dark:focus:ring-zinc-100/10";

const dangerButtonClass =
  "inline-flex items-center justify-center rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-red-700 disabled:opacity-50";

const filters: { key: WeighInFilter; label: string }[] = [
  { key: "all", label: "Todos" },
  { key: "pending", label: "Sin pesar" },
  { key: "deciding", label: "Por decidir" },
  { key: "cleared", label: "Habilitados" },
  { key: "out", label: "Fuera" },
];

/** What the dialog asks for: a weight, the choice after one that didn't fit, or a correction. */
type Step = "first" | "second" | "decide" | "undo";

/** The step each status leads to from its row; `null`: nothing to do (Festival). */
const stepOf: Record<WeighInStatus, { step: Step; label: string } | null> = {
  pending: { step: "first", label: "Pesar" },
  failed_first: { step: "decide", label: "Decidir" },
  second_allowed: { step: "second", label: "Segundo pesaje" },
  cleared: { step: "undo", label: "Corregir" },
  disqualified: { step: "undo", label: "Corregir" },
  no_show: null,
  not_required: null,
};

/**
 * The weigh-in of a tournament: every registration, findable by name or CI and filtered by where it
 * stands, with the step it needs next. Each step opens a dialog that walks the admin through it.
 */
export function WeighInScreen({
  registrations,
}: {
  registrations: Registration[];
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<WeighInFilter>("all");
  const [open, setOpen] = useState<{ id: number; step: Step } | null>(null);

  const counts = countByFilter(registrations);
  const toWeigh = registrations.filter(
    (registration) => registration.weigh_in_status !== "not_required",
  ).length;
  const decided = counts.cleared + counts.out;
  const shown = registrations
    .filter((registration) => inFilter(registration.weigh_in_status, filter))
    .filter((registration) => matchesRegistration(registration, query))
    .toSorted((a, b) =>
      a.athlete.name.localeCompare(b.athlete.name, "es", {
        sensitivity: "base",
      }),
    );
  // Read from the fresh list on each render: after an action the dialog sees the new status.
  const opened = open
    ? registrations.find((registration) => registration.id === open.id)
    : undefined;

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        <span className="font-semibold text-zinc-950 dark:text-zinc-50">
          {decided} de {toWeigh}
        </span>{" "}
        con resultado
        {counts.deciding > 0 && ` · ${counts.deciding} por decidir`}
      </p>

      <input
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Buscar por nombre o CI"
        aria-label="Buscar por nombre o CI"
        className={inputClass}
      />

      <div
        role="group"
        aria-label="Filtrar"
        data-no-swipe
        className="-mx-4 flex [scrollbar-width:none] gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0"
      >
        {filters.map(({ key, label }) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className="shrink-0 rounded-full border border-zinc-300 px-3 py-1.5 text-sm aria-pressed:border-zinc-900 aria-pressed:bg-zinc-900 aria-pressed:text-white dark:border-zinc-700 dark:aria-pressed:border-zinc-100 dark:aria-pressed:bg-zinc-100 dark:aria-pressed:text-zinc-900"
          >
            {label} <span className="tabular-nums">{counts[key]}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-lg border border-dashed border-zinc-300 p-6 text-center text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          {registrations.length === 0
            ? "Este torneo no tiene inscritos."
            : "Nadie coincide con la búsqueda."}
        </p>
      ) : (
        <ul className="divide-y divide-zinc-200 rounded-lg border border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {shown.map((registration) => (
            <li key={registration.id}>
              <WeighInRow
                registration={registration}
                onStep={(step) => setOpen({ id: registration.id, step })}
              />
            </li>
          ))}
        </ul>
      )}

      {open && opened && (
        <WeighInDialog
          key={open.id}
          registration={opened}
          initialStep={open.step}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

function WeighInRow({
  registration,
  onStep,
}: {
  registration: Registration;
  onStep: (step: Step) => void;
}) {
  const { athlete, category, weigh_in_status: status } = registration;
  const next = stepOf[status];
  return (
    <div className="flex items-start justify-between gap-3 p-3">
      <div className="flex min-w-0 flex-col gap-1">
        <span className="font-medium break-words">{athlete.name}</span>
        <span className="text-sm text-zinc-600 dark:text-zinc-400">
          {athlete.club.name}
        </span>
        <span className="text-sm text-zinc-600 dark:text-zinc-400">
          {categoryLine(registration)}
        </span>
        <span className="text-sm text-zinc-600 dark:text-zinc-400">
          Declarado {athlete.weight_kg} kg
          {weightsLine(registration) && ` · ${weightsLine(registration)}`}
        </span>
        <span className="flex">
          <WeighInBadge status={status} showFestival />
        </span>
      </div>
      {next && (
        <button
          type="button"
          onClick={() => onStep(next.step)}
          className={`${next.step === "undo" ? secondaryButtonClass : primaryButtonClass} shrink-0`}
          aria-label={`${next.label}: ${athlete.name}`}
        >
          {next.label}
        </button>
      )}
      {!next && category.is_festival && (
        <span className="sr-only">Festival no se pesa.</span>
      )}
    </div>
  );
}

function categoryLine({ category }: Registration): string {
  const group = gradeGroupLabel(category);
  return [
    category.age_label,
    category.weight_label,
    group && group !== "Festival" ? group : null,
  ]
    .filter(Boolean)
    .join(" · ");
}

function weightsLine({
  first_weight_kg: first,
  second_weight_kg: second,
}: Registration): string | null {
  if (first === null) return null;
  return second === null
    ? `Pesó ${first} kg`
    : `Pesó ${first} kg, luego ${second} kg`;
}

function WeighInDialog({
  registration,
  initialStep,
  onClose,
}: {
  registration: Registration;
  initialStep: Step;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState<Step>(initialStep);
  const { athlete, category } = registration;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  // What the API answered decides what comes next: a first weight that didn't fit asks for the
  // choice, a second weigh-in allowed asks for the weight; anything final closes the dialog.
  const after = (state: WeighInState) => {
    if (state.status === "failed_first") setStep("decide");
    else if (state.status === "second_allowed") setStep("second");
    else if (state.status) dialogRef.current?.close();
  };

  const titles: Record<Step, string> = {
    first: `Pesar a ${athlete.name}`,
    second: `Segundo pesaje de ${athlete.name}`,
    decide: `${athlete.name} no entró`,
    undo: `Corregir el pesaje de ${athlete.name}`,
  };

  return (
    <dialog
      ref={dialogRef}
      // React bubbles `close` from the nested confirmation: only this dialog's own close counts.
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      aria-label={titles[step]}
      className="m-auto w-[calc(100%-2rem)] max-w-md rounded-lg bg-white p-5 text-zinc-950 shadow-xl backdrop:bg-black/50 dark:bg-zinc-900 dark:text-zinc-50"
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">{titles[step]}</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            {categoryLine(registration)} ·{" "}
            {formatAgeRange(category.min_age, category.max_age)}
          </p>
        </div>
        {step === "first" || step === "second" ? (
          <WeightForm
            registration={registration}
            second={step === "second"}
            onDone={after}
            onCancel={() => dialogRef.current?.close()}
          />
        ) : step === "decide" ? (
          <DecideForm
            registration={registration}
            onDone={after}
            onCancel={() => dialogRef.current?.close()}
          />
        ) : (
          <UndoForm
            registration={registration}
            onDone={after}
            onCancel={() => dialogRef.current?.close()}
          />
        )}
      </div>
    </dialog>
  );
}

function Ids({ registration }: { registration: Registration }) {
  return (
    <>
      <input type="hidden" name="registrationId" value={registration.id} />
      <input type="hidden" name="categoryId" value={registration.category_id} />
    </>
  );
}

function useStepAction(
  action: (previous: WeighInState, formData: FormData) => Promise<WeighInState>,
  onDone: (state: WeighInState) => void,
) {
  return useActionState<WeighInState, FormData>(async (previous, formData) => {
    const next = await action(previous, formData);
    if (!next.error) onDone(next);
    return next;
  }, {});
}

function WeightForm({
  registration,
  second,
  onDone,
  onCancel,
}: {
  registration: Registration;
  second: boolean;
  onDone: (state: WeighInState) => void;
  onCancel: () => void;
}) {
  const [state, formAction, isPending] = useStepAction(weighIn, onDone);
  const [typed, setTyped] = useState("");
  const confirmRef = useRef<HTMLDialogElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const parsed = parseWeighInWeight(typed);
  const fits = parsed.ok
    ? fitsCategory(registration.category, parsed.kg)
    : null;

  return (
    <form ref={formRef} action={formAction} className="flex flex-col gap-4">
      <Ids registration={registration} />
      <FormError message={state.error} />
      {second && (
        <p className="rounded-md bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          Primer pesaje: {registration.first_weight_kg} kg. Si este tampoco
          entra, queda descalificado.
        </p>
      )}
      <label className="flex flex-col gap-1 text-sm font-medium">
        Peso (kg)
        <input
          name="weight"
          inputMode="decimal"
          autoComplete="off"
          required
          autoFocus
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          placeholder={String(registration.athlete.weight_kg)}
          className={`${inputClass} text-2xl tabular-nums`}
        />
      </label>
      <p
        aria-live="polite"
        className={`text-sm font-medium ${
          fits === null
            ? "text-zinc-500"
            : fits
              ? "text-emerald-700 dark:text-emerald-300"
              : "text-red-700 dark:text-red-300"
        }`}
      >
        {fits === null
          ? `Categoría ${registration.category.weight_label}.`
          : fits
            ? `Entra en ${registration.category.weight_label}.`
            : `No entra en ${registration.category.weight_label}.`}
      </p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className={secondaryButtonClass}
        >
          Cancelar
        </button>
        <button
          type={second && fits === false ? "button" : "submit"}
          disabled={isPending}
          onClick={() => {
            // A second weight that doesn't fit disqualifies: that one asks first.
            if (second && fits === false) confirmRef.current?.showModal();
          }}
          className={primaryButtonClass}
        >
          {isPending ? "Guardando…" : "Guardar peso"}
        </button>
      </div>
      <ConfirmDialog
        dialogRef={confirmRef}
        title={`¿Descalificar a ${registration.athlete.name}?`}
        confirmLabel="Sí, guardar y descalificar"
      >
        Con {parsed.ok ? parsed.kg : "?"} kg no entra en{" "}
        {registration.category.weight_label}: queda descalificado.
      </ConfirmDialog>
    </form>
  );
}

function DecideForm({
  registration,
  onDone,
  onCancel,
}: {
  registration: Registration;
  onDone: (state: WeighInState) => void;
  onCancel: () => void;
}) {
  const [state, formAction, isPending] = useStepAction(decideWeighIn, onDone);
  const confirmRef = useRef<HTMLDialogElement>(null);

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Ids registration={registration} />
      <FormError message={state.error} />
      <p>
        Pesó <strong>{registration.first_weight_kg} kg</strong> y la categoría
        es {registration.category.weight_label}. ¿Habilitar un segundo pesaje o
        descalificar?
      </p>
      <div className="flex flex-col gap-2">
        <button
          type="submit"
          name="step"
          value="second"
          disabled={isPending}
          className={primaryButtonClass}
        >
          Habilitar segundo pesaje
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => confirmRef.current?.showModal()}
          className={dangerButtonClass}
        >
          Descalificar
        </button>
        <button
          type="button"
          onClick={onCancel}
          className={secondaryButtonClass}
        >
          Decidir después
        </button>
      </div>
      {/* The confirmation's button submits this form, with the step it confirms. */}
      <ConfirmDialog
        dialogRef={confirmRef}
        title={`¿Descalificar a ${registration.athlete.name}?`}
        confirmLabel="Sí, descalificar"
        confirmName="step"
        confirmValue="disqualify"
      >
        No va a pelear en el torneo.
      </ConfirmDialog>
    </form>
  );
}

function UndoForm({
  registration,
  onDone,
  onCancel,
}: {
  registration: Registration;
  onDone: (state: WeighInState) => void;
  onCancel: () => void;
}) {
  const [state, formAction, isPending] = useStepAction(undoWeighIn, onDone);
  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Ids registration={registration} />
      <FormError message={state.error} />
      <p>
        Se borran los pesos cargados ({weightsLine(registration)}) y vuelve a
        «Sin pesar», para pesarlo de nuevo. Sirve para corregir un error de
        carga.
      </p>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className={secondaryButtonClass}
        >
          Cancelar
        </button>
        <button
          type="submit"
          disabled={isPending}
          className={dangerButtonClass}
        >
          {isPending ? "Borrando…" : "Borrar el pesaje"}
        </button>
      </div>
    </form>
  );
}
