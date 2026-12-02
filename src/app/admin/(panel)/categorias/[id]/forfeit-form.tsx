"use client";

import { useActionState, useRef, useState } from "react";

import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormError } from "@/components/form-error";
import type { Match } from "@/lib/api/types";

import { forfeitMatch, type ForfeitState } from "./actions";

/**
 * «No se presenta», under the scoring of a match that hasn't started: the other athlete wins
 * without fighting and advances. Asks first, naming who wins.
 */
export function ForfeitForm({
  categoryId,
  match,
}: {
  categoryId: number | null;
  match: Match;
}) {
  const [state, formAction, isPending] = useActionState<ForfeitState, FormData>(
    forfeitMatch,
    {},
  );
  const [absent, setAbsent] = useState<"red" | "blue">("red");
  const dialogRef = useRef<HTMLDialogElement>(null);

  const sides = {
    red: { id: match.athlete_red_id!, name: match.athlete_red_name ?? "Rojo" },
    blue: {
      id: match.athlete_blue_id!,
      name: match.athlete_blue_name ?? "Azul",
    },
  };
  const winner = sides[absent === "red" ? "blue" : "red"];

  const ask = (color: "red" | "blue") => {
    setAbsent(color);
    dialogRef.current?.showModal();
  };

  return (
    <form
      action={formAction}
      className="flex flex-col gap-2 border-t border-zinc-200 pt-4 dark:border-zinc-800"
    >
      <input type="hidden" name="categoryId" value={categoryId ?? ""} />
      <input type="hidden" name="matchId" value={match.id} />
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        ¿Alguien no se presenta?
      </p>
      <div className="grid grid-cols-2 gap-2">
        {(["red", "blue"] as const).map((color) => (
          <button
            key={color}
            type="button"
            onClick={() => ask(color)}
            disabled={isPending}
            aria-label={`${sides[color].name} no se presenta`}
            className="flex min-w-0 items-center gap-2 rounded-md border border-zinc-300 px-3 py-2 text-left text-sm hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            <span
              aria-hidden
              className={`h-8 w-1 shrink-0 rounded-full ${color === "red" ? "bg-hong" : "bg-chung"}`}
            />
            <span className="flex min-w-0 flex-col">
              <span className="truncate font-medium">{sides[color].name}</span>
              <span className="text-xs text-zinc-500">No se presenta</span>
            </span>
          </button>
        ))}
      </div>
      <FormError message={state.error} />

      <ConfirmDialog
        dialogRef={dialogRef}
        title={`¿${sides[absent].name} no se presenta?`}
        confirmLabel="Sí, no se presenta"
        confirmName="athleteId"
        confirmValue={String(sides[absent].id)}
      >
        <p>
          Gana <strong>{winner.name}</strong> sin pelear y pasa a la siguiente
          ronda.
        </p>
        <p className="mt-2">
          Si fue un error, se puede deshacer mientras {winner.name} no haya
          peleado su siguiente combate.
        </p>
      </ConfirmDialog>
    </form>
  );
}
