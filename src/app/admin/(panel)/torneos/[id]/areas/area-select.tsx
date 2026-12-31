"use client";

import { startTransition, useActionState, useRef, useState } from "react";
import { flushSync } from "react-dom";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormError } from "@/components/form-error";

import { assignArea, type AssignState } from "./actions";

export type AreaOption = { id: number; name: string };

/** What a selector assigns: one category, or a whole age division and gender. */
export type AssignTarget =
  { categoryId: number } | { divisionId: number; gender: "female" | "male" };

const SEVERAL = "several";

/**
 * Saves as soon as an area is picked. With the tournament in progress it asks first, because the
 * pending matches go to the end of another queue.
 */
export function AreaSelect({
  tournamentId,
  target,
  label,
  current,
  areas,
  started,
}: {
  tournamentId: number;
  target: AssignTarget;
  /** What is being assigned, such as «Cadete · Femenino». */
  label: string;
  current: number | null | "several";
  areas: AreaOption[];
  started: boolean;
}) {
  const [state, formAction, isPending] = useActionState<AssignState, FormData>(
    assignArea,
    {},
  );
  const [choice, setChoice] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const saved = current === null ? "" : String(current);
  const chosen = areas.find((area) => String(area.id) === choice);

  return (
    <form
      ref={formRef}
      // Not `action={formAction}`: React resets the form after its action, which puts the select
      // back on the option it had when the page loaded, whatever its `value`.
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        startTransition(() => formAction(formData));
      }}
      className="flex flex-col gap-2"
    >
      <input type="hidden" name="tournamentId" value={tournamentId} />
      <input type="hidden" name="areaId" value={choice} />
      {Object.entries(target).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <select
        aria-label={`Área de ${label}`}
        // The saved area, except while saving: cancelling the confirmation leaves it as it was.
        value={isPending ? choice : saved}
        disabled={isPending}
        onChange={(event) => {
          const { value } = event.target;
          // The hidden field has to carry the choice before the form is sent.
          flushSync(() => setChoice(value));
          if (started) dialogRef.current?.showModal();
          else formRef.current?.requestSubmit();
        }}
        className="w-full rounded-md border border-zinc-300 bg-white px-3 py-2.5 text-base outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 disabled:opacity-60 sm:w-56 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-100 dark:focus:ring-zinc-100/10"
      >
        {current === "several" && (
          <option value={SEVERAL} disabled>
            Varias áreas
          </option>
        )}
        {/* Once started, every category has an area: the API gave one to those without. */}
        {(!started || current === null) && <option value="">Sin área</option>}
        {areas.map((area) => (
          <option key={area.id} value={area.id}>
            {area.name}
          </option>
        ))}
      </select>
      <FormError message={state.error} />
      {started && (
        <ConfirmDialog
          dialogRef={dialogRef}
          title={`¿Pasar ${label} a «${chosen?.name ?? "Sin área"}»?`}
          confirmLabel="Sí, pasar"
        >
          <p>
            Sus combates pendientes van al final de la cola de esa área, en el
            mismo orden. Los que ya se están peleando o terminaron no se mueven.
          </p>
        </ConfirmDialog>
      )}
    </form>
  );
}
