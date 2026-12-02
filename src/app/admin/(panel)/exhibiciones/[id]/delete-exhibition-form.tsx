"use client";

import { useActionState, useRef } from "react";

import { secondaryButtonClass } from "@/components/button-classes";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormError } from "@/components/form-error";

import { deleteExhibition, type ExhibitionState } from "../actions";

/** «Borrar exhibición», while no round has been scored in it. Back to the tournament after. */
export function DeleteExhibitionForm({
  bracketId,
  tournamentId,
  name,
}: {
  bracketId: number;
  tournamentId: number;
  name: string;
}) {
  const [state, formAction, isPending] = useActionState<
    ExhibitionState,
    FormData
  >(deleteExhibition, {});
  const dialogRef = useRef<HTMLDialogElement>(null);

  return (
    <form action={formAction} className="flex flex-col gap-2">
      <input type="hidden" name="bracketId" value={bracketId} />
      <input type="hidden" name="tournamentId" value={tournamentId} />
      <button
        type="button"
        onClick={() => dialogRef.current?.showModal()}
        disabled={isPending}
        className={`${secondaryButtonClass} text-red-700 dark:text-red-300`}
      >
        {isPending ? "Borrando…" : "Borrar exhibición"}
      </button>
      <FormError message={state.error} />
      <ConfirmDialog
        dialogRef={dialogRef}
        title={`¿Borrar «${name}»?`}
        confirmLabel="Sí, borrar"
      >
        <p>
          Se borra la llave con sus combates. Los atletas siguen siendo
          campeones sin pelea y se pueden poner en otra exhibición.
        </p>
      </ConfirmDialog>
    </form>
  );
}
