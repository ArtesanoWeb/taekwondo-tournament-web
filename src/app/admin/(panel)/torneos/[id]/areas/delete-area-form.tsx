"use client";

import { useActionState, useRef } from "react";

import { secondaryButtonClass } from "@/components/button-classes";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormError } from "@/components/form-error";

import { deleteArea, type DeleteAreaState } from "./actions";

export function DeleteAreaForm({
  areaId,
  name,
  started,
}: {
  areaId: number;
  name: string;
  /** With the tournament in progress the area has matches, which go to another one. */
  started: boolean;
}) {
  const [state, formAction, isPending] = useActionState<
    DeleteAreaState,
    FormData
  >(deleteArea, {});
  const dialogRef = useRef<HTMLDialogElement>(null);

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="areaId" value={areaId} />
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        disabled={isPending}
        aria-label={`Borrar ${name}`}
        className={`${secondaryButtonClass} w-fit text-red-700 dark:text-red-300`}
      >
        {isPending ? "Borrando…" : "Borrar"}
      </button>
      <FormError message={state.error} />
      <ConfirmDialog
        dialogRef={dialogRef}
        title={`¿Borrar «${name}»?`}
        confirmLabel="Sí, borrar"
      >
        <p>
          {started
            ? "Sus combates pendientes pasan, en el mismo orden, al final de la cola del área con menos carga."
            : "Sus categorías quedan sin área y se reparten solas al iniciar el torneo."}
        </p>
      </ConfirmDialog>
    </form>
  );
}
