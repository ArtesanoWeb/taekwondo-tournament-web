"use client";

import { useActionState, useEffect, useRef, useState } from "react";

import {
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/button-classes";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormError } from "@/components/form-error";
import type { ExhibitionCandidate } from "@/lib/api/types";
import { candidateKey, pickedAthleteIds } from "@/lib/exhibition";

import {
  createExhibition,
  type ExhibitionState,
} from "../../exhibiciones/actions";

/** «Nueva exhibición»: opens the picker. Mounted only while open, so closing discards the picks. */
export function NewExhibitionButton({
  tournamentId,
  candidates,
}: {
  tournamentId: number;
  candidates: ExhibitionCandidate[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={primaryButtonClass}
      >
        Nueva exhibición
      </button>
      {open && (
        <NewExhibitionDialog
          tournamentId={tournamentId}
          candidates={candidates}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

function NewExhibitionDialog({
  tournamentId,
  candidates,
  onClose,
}: {
  tournamentId: number;
  candidates: ExhibitionCandidate[];
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const confirmRef = useRef<HTMLDialogElement>(null);
  const [state, formAction, isPending] = useActionState<
    ExhibitionState,
    FormData
  >(createExhibition, {});
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [name, setName] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  const athleteIds = pickedAthleteIds(candidates, picked);
  const chosen = candidates.filter((candidate) =>
    picked.has(candidateKey(candidate)),
  );
  const toggle = (key: string) =>
    setPicked((current) => {
      const next = new Set(current);
      if (!next.delete(key)) next.add(key);
      return next;
    });

  return (
    <dialog
      ref={dialogRef}
      // React bubbles `close` from the nested confirmation: only this dialog's own close counts.
      onClose={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      aria-label="Nueva exhibición"
      className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-lg bg-white p-5 text-zinc-950 shadow-xl backdrop:bg-black/50 dark:bg-zinc-900 dark:text-zinc-50"
    >
      <form action={formAction} className="flex flex-col gap-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold">Nueva exhibición</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Elige 2 o más campeones sin pelea. La llave se sortea separando
            clubes y se gana con 2 rounds.
          </p>
        </div>
        <input type="hidden" name="tournamentId" value={tournamentId} />
        {athleteIds.map((id) => (
          <input key={id} type="hidden" name="athleteId" value={id} />
        ))}

        <fieldset className="flex flex-col gap-2">
          <legend className="mb-2 text-sm font-medium">
            Atletas (
            {athleteIds.length === 1
              ? "1 elegido"
              : `${athleteIds.length} elegidos`}
            )
          </legend>
          {candidates.map((candidate) => {
            const key = candidateKey(candidate);
            return (
              <label
                key={key}
                className="flex items-start gap-3 rounded-md border border-zinc-200 p-3 has-checked:border-zinc-900 has-checked:bg-zinc-50 dark:border-zinc-800 dark:has-checked:border-zinc-100 dark:has-checked:bg-zinc-800"
              >
                <input
                  type="checkbox"
                  checked={picked.has(key)}
                  onChange={() => toggle(key)}
                  className="mt-1 size-4 shrink-0 accent-zinc-900 dark:accent-zinc-100"
                />
                <span className="flex min-w-0 flex-col">
                  <span className="font-medium break-words">
                    {candidate.name}
                  </span>
                  <span className="text-sm text-zinc-600 dark:text-zinc-400">
                    {candidate.club_name}
                  </span>
                  <span className="text-xs text-zinc-500">
                    {candidate.category_name}
                  </span>
                  {candidate.exhibition_brackets > 0 && (
                    <span className="text-xs font-medium text-blue-700 dark:text-blue-300">
                      {candidate.exhibition_brackets === 1
                        ? "Ya está en 1 exhibición"
                        : `Ya está en ${candidate.exhibition_brackets} exhibiciones`}
                    </span>
                  )}
                </span>
              </label>
            );
          })}
        </fieldset>

        <label className="flex flex-col gap-1 text-sm font-medium">
          Nombre (opcional)
          <input
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={60}
            placeholder="Exhibición 1, 2…"
            className="rounded-md border border-zinc-300 bg-white px-3 py-2 text-base font-normal outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-100 dark:focus:ring-zinc-100/10"
          />
        </label>

        <FormError message={state.error} />

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            className={secondaryButtonClass}
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={athleteIds.length < 2 || isPending}
            onClick={() => confirmRef.current?.showModal()}
            className={primaryButtonClass}
          >
            {isPending ? "Sorteando…" : "Sortear la llave"}
          </button>
        </div>

        <ConfirmDialog
          dialogRef={confirmRef}
          title="¿Sortear la exhibición?"
          confirmLabel="Sí, sortear"
        >
          <div className="flex flex-col gap-3">
            <p>
              <strong className="text-zinc-950 dark:text-zinc-50">
                {name.trim() || "Exhibición con nombre automático"}
              </strong>
              , con {athleteIds.length} atletas:
            </p>
            <ul className="list-disc pl-5 text-zinc-950 dark:text-zinc-50">
              {chosen.map((candidate) => (
                <li key={candidateKey(candidate)}>
                  {candidate.name} · {candidate.club_name}
                </li>
              ))}
            </ul>
            <p>
              Se puede borrar mientras no tenga ningún round cargado. No suma al
              podio ni al ranking.
            </p>
          </div>
        </ConfirmDialog>
      </form>
    </dialog>
  );
}
