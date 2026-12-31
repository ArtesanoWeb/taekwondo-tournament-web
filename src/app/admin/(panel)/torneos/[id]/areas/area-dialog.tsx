"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import {
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/button-classes";
import { ConfirmSubmitButton } from "@/components/confirm-submit-button";
import { ConfirmSummary } from "@/components/confirm-summary";
import { FormError } from "@/components/form-error";
import { colorOptions, MAX_AREA_NAME } from "@/lib/areas";
import { areaSummary, formValues } from "@/lib/confirm-summary";

import { type AreaState, saveArea } from "./actions";

type AreaValues = { name: string; color: string };

type AreaDialogProps = {
  tournamentId: number;
  /** Without an id, the dialog creates a new area. */
  areaId?: number;
  /** The area as it is, or what a new one starts with. */
  initial: AreaValues;
};

export function AreaDialogButton({
  className = secondaryButtonClass,
  ...props
}: AreaDialogProps & { className?: string }) {
  // Mounted only while open, so closing discards the form.
  const [open, setOpen] = useState(false);
  const editing = props.areaId !== undefined;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={editing ? `Editar ${props.initial.name}` : undefined}
        className={className}
      >
        {editing ? "Editar" : "Nueva área"}
      </button>
      {open && <AreaDialog {...props} onClose={() => setOpen(false)} />}
    </>
  );
}

function AreaDialog({
  tournamentId,
  areaId,
  initial,
  onClose,
}: AreaDialogProps & { onClose: () => void }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [state, formAction, isPending] = useActionState<AreaState, FormData>(
    async (previous, formData) => {
      const next = await saveArea(previous, formData);
      if (next.saved) dialogRef.current?.close();
      return next;
    },
    {},
  );

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const editing = areaId !== undefined;
  const name = state.name ?? initial.name;
  const color = state.color ?? initial.color;
  const title = editing ? `Editar ${initial.name}` : "Nueva área";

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
      {/* `key`: React resets uncontrolled inputs after an action, so remount them with what came back. */}
      <form
        key={`${name}|${color}`}
        action={formAction}
        className="flex flex-col gap-4"
      >
        <h2 className="text-lg font-semibold">{title}</h2>
        <input type="hidden" name="tournamentId" value={tournamentId} />
        {editing && <input type="hidden" name="areaId" value={areaId} />}
        <FormError message={state.error} />
        <label className="flex flex-col gap-1 text-sm font-medium">
          Nombre
          <input
            name="name"
            required
            maxLength={MAX_AREA_NAME}
            autoComplete="off"
            defaultValue={name}
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-base outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-100 dark:focus:ring-zinc-100/10"
          />
        </label>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">Color</legend>
          <div className="grid grid-cols-2 gap-2">
            {colorOptions(initial.color).map((option) => (
              <label
                key={option.value}
                className="flex cursor-pointer items-center gap-2 rounded-md border border-zinc-300 px-3 py-2.5 text-sm has-checked:border-zinc-900 has-checked:ring-1 has-checked:ring-zinc-900 has-focus-visible:ring-2 dark:border-zinc-700 dark:has-checked:border-zinc-100 dark:has-checked:ring-zinc-100"
              >
                <input
                  type="radio"
                  name="color"
                  value={option.value}
                  required
                  defaultChecked={
                    option.value.toLowerCase() === color.toLowerCase()
                  }
                  className="sr-only"
                />
                <span
                  aria-hidden
                  style={{ backgroundColor: option.value }}
                  className="size-5 shrink-0 rounded-full border border-black/10 dark:border-white/20"
                />
                {option.label}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className={secondaryButtonClass}
          >
            Cancelar
          </button>
          <ConfirmSubmitButton
            disabled={isPending}
            className={primaryButtonClass}
            title={editing ? "¿Guardar los cambios?" : "¿Crear el área?"}
            confirmLabel={editing ? "Sí, guardar" : "Sí, crear"}
            message={(form) => (
              <ConfirmSummary
                rows={areaSummary(
                  formValues(form, { name: "", color: "" }),
                  editing ? initial : undefined,
                )}
                note={editing ? undefined : "Empieza sin categorías."}
              />
            )}
          >
            {isPending ? "Guardando…" : "Guardar"}
          </ConfirmSubmitButton>
        </div>
      </form>
    </dialog>
  );
}
