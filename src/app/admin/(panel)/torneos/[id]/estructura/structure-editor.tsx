"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";

import {
  primaryButtonClass,
  secondaryButtonClass,
} from "@/components/button-classes";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { FormError } from "@/components/form-error";
import type { CategoryPreview, Grade } from "@/lib/api/types";
import {
  ageRange,
  countByAge,
  type DivisionDraft,
  FIRST_AGE,
  GRADES,
  type GroupDraft,
  MAX_NAME,
  type StructureDraft,
  toGrade,
  toUpdate,
} from "@/lib/category-structure";
import { gradeLabels } from "@/lib/labels";

import { previewStructure, saveStructure } from "./actions";

const inputClass =
  "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-base outline-none focus:border-zinc-900 focus:ring-2 focus:ring-zinc-900/10 disabled:bg-zinc-100 disabled:text-zinc-500 dark:border-zinc-700 dark:bg-zinc-900 dark:focus:border-zinc-100 dark:focus:ring-zinc-100/10 dark:disabled:bg-zinc-800";
const cardClass =
  "flex flex-col gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800";
const removeClass =
  "shrink-0 rounded-md px-2 py-1 text-sm text-red-700 hover:bg-red-50 disabled:opacity-40 dark:text-red-300 dark:hover:bg-red-950/40";

let nextKey = 0;
const newKey = () => `new-${(nextKey += 1)}`;

/**
 * The tournament's category structure, editable while it's being prepared. Nothing is saved
 * until a preview of exactly what's on screen came back valid from the API and the admin confirms.
 */
export function StructureEditor({
  tournamentId,
  initial,
  currentCount,
}: {
  tournamentId: number;
  initial: StructureDraft;
  /** Categories the tournament has now, to compare with the preview. */
  currentCount: number;
}) {
  const router = useRouter();
  const [draft, setDraft] = useState(initial);
  // The draft the preview was made for: any change after it asks for a new one.
  const [preview, setPreview] = useState<{
    draft: StructureDraft;
    categories: CategoryPreview[];
  }>();
  const [error, setError] = useState<string>();
  const [isPending, startTransition] = useTransition();
  const confirmRef = useRef<HTMLDialogElement>(null);

  const changed = draft !== initial;
  const previewIsCurrent = preview?.draft === draft;

  const update = (next: StructureDraft) => {
    setDraft(next);
    setError(undefined);
  };
  const setGroup = (index: number, patch: Partial<GroupDraft>) =>
    update({
      ...draft,
      groups: draft.groups.map((group, i) =>
        i === index ? { ...group, ...patch } : group,
      ),
    });
  const setDivision = (index: number, patch: Partial<DivisionDraft>) =>
    update({
      ...draft,
      divisions: draft.divisions.map((division, i) =>
        i === index ? { ...division, ...patch } : division,
      ),
    });

  const runPreview = () => {
    const parsed = toUpdate(draft);
    if (!parsed.ok) {
      setError(parsed.error);
      return;
    }
    const sent = draft;
    startTransition(async () => {
      const result = await previewStructure(tournamentId, parsed.body);
      if (result.ok) {
        setPreview({ draft: sent, categories: result.categories });
        setError(undefined);
      } else {
        setPreview(undefined);
        setError(result.error);
      }
    });
  };

  const save = () => {
    const parsed = toUpdate(draft);
    if (!parsed.ok) return;
    startTransition(async () => {
      const result = await saveStructure(tournamentId, parsed.body);
      if (result.ok) {
        router.push(`/admin/torneos/${tournamentId}`);
        router.refresh();
      } else {
        setError(result.error);
      }
    });
  };

  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold">Grupos de grado</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Cada grupo va desde su grado hasta el anterior al del grupo
            siguiente. El primero empieza en 10.º Kup y el último llega a Dan.
          </p>
        </div>
        {draft.groups.map((group, index) => {
          const to = toGrade(draft.groups, index);
          return (
            <div key={group.key} className={cardClass}>
              <div className="flex items-start gap-2">
                <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">
                  Nombre
                  <input
                    value={group.name}
                    maxLength={MAX_NAME}
                    onChange={(event) =>
                      setGroup(index, { name: event.target.value })
                    }
                    className={inputClass}
                  />
                </label>
                <button
                  type="button"
                  // The API keeps at least the last group.
                  disabled={draft.groups.length === 1}
                  onClick={() =>
                    update({
                      ...draft,
                      groups: draft.groups.filter((_, i) => i !== index),
                    })
                  }
                  aria-label={`Quitar el grupo ${group.name}`}
                  className={`${removeClass} mt-6`}
                >
                  Quitar
                </button>
              </div>
              <label className="flex flex-col gap-1 text-sm font-medium">
                Desde
                <select
                  value={group.fromGrade}
                  disabled={index === 0}
                  onChange={(event) =>
                    setGroup(index, { fromGrade: event.target.value as Grade })
                  }
                  className={inputClass}
                >
                  {GRADES.map((grade) => (
                    <option key={grade} value={grade}>
                      {gradeLabels[grade]}
                    </option>
                  ))}
                </select>
              </label>
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                {to
                  ? `${gradeLabels[group.fromGrade]} a ${gradeLabels[to]}`
                  : "Revisa el orden: cada grupo empieza después del anterior."}
              </p>
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => {
            const last = draft.groups.at(-1);
            const from = last
              ? GRADES[Math.min(GRADES.indexOf(last.fromGrade) + 1, 10)]
              : "kup_10";
            update({
              ...draft,
              groups: [
                ...draft.groups,
                { key: newKey(), id: null, name: "", fromGrade: from },
              ],
            });
          }}
          className={secondaryButtonClass}
        >
          Agregar grupo
        </button>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="text-xl font-semibold">Divisiones de edad</h2>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            La edad es el año del torneo menos el año de nacimiento. Los pesos
            son límites superiores en kg, separados por coma y con punto
            decimal: «48, 55, 63» da Hasta 48, 48.1–55, 55.1–63 y Más de 63.
            Vacío: todos los pesos juntos.
          </p>
        </div>
        <div className={`${cardClass} bg-zinc-50 dark:bg-zinc-900`}>
          <p className="font-medium">Festival</p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Hasta 9 años, sin grupos de grado ni pesos. Siempre está y no se
            edita.
          </p>
        </div>
        {draft.divisions.map((division, index) => (
          <div key={division.key} className={cardClass}>
            <div className="flex items-start gap-2">
              <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">
                Nombre
                <input
                  value={division.name}
                  maxLength={MAX_NAME}
                  onChange={(event) =>
                    setDivision(index, { name: event.target.value })
                  }
                  className={inputClass}
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  update({
                    ...draft,
                    divisions: draft.divisions.filter((_, i) => i !== index),
                  })
                }
                aria-label={`Quitar la división ${division.name}`}
                className={`${removeClass} mt-6`}
              >
                Quitar
              </button>
            </div>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Desde (años)
              <input
                value={division.fromAge}
                inputMode="numeric"
                disabled={index === 0}
                onChange={(event) =>
                  setDivision(index, {
                    fromAge: event.target.value.replace(/\D/g, ""),
                  })
                }
                className={inputClass}
              />
            </label>
            {ageRange(draft.divisions, index) && (
              <p className="text-sm text-zinc-600 dark:text-zinc-400">
                {ageRange(draft.divisions, index)}
              </p>
            )}
            <label className="flex flex-col gap-1 text-sm font-medium">
              Pesos masculino (kg)
              <input
                value={division.male}
                inputMode="decimal"
                placeholder="Todos los pesos"
                onChange={(event) =>
                  setDivision(index, { male: event.target.value })
                }
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm font-medium">
              Pesos femenino (kg)
              <input
                value={division.female}
                inputMode="decimal"
                placeholder="Todos los pesos"
                onChange={(event) =>
                  setDivision(index, { female: event.target.value })
                }
                className={inputClass}
              />
            </label>
          </div>
        ))}
        <button
          type="button"
          onClick={() => {
            const last = draft.divisions.at(-1);
            const from = last ? Number(last.fromAge) + 1 : FIRST_AGE;
            update({
              ...draft,
              divisions: [
                ...draft.divisions,
                {
                  key: newKey(),
                  id: null,
                  name: "",
                  fromAge: Number.isInteger(from) ? String(from) : "",
                  male: last?.male ?? "",
                  female: last?.female ?? "",
                },
              ],
            });
          }}
          className={secondaryButtonClass}
        >
          Agregar división
        </button>
      </section>

      <section
        aria-label="Vista previa"
        className="flex flex-col gap-3 border-t border-zinc-200 pt-6 dark:border-zinc-800"
      >
        <FormError message={error} />
        {previewIsCurrent && preview && (
          <PreviewSummary
            categories={preview.categories}
            currentCount={currentCount}
          />
        )}
        {!previewIsCurrent && changed && (
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Hay cambios sin guardar. Mira la vista previa para ver las
            categorías que resultan antes de guardar.
          </p>
        )}
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => {
              update(initial);
              setPreview(undefined);
            }}
            disabled={!changed || isPending}
            className={secondaryButtonClass}
          >
            Descartar cambios
          </button>
          <button
            type="button"
            onClick={runPreview}
            disabled={isPending || previewIsCurrent}
            className={secondaryButtonClass}
          >
            {isPending && !previewIsCurrent
              ? "Calculando…"
              : "Ver vista previa"}
          </button>
          <button
            type="button"
            onClick={() => confirmRef.current?.showModal()}
            disabled={!changed || !previewIsCurrent || isPending}
            className={primaryButtonClass}
          >
            {isPending && previewIsCurrent
              ? "Guardando…"
              : "Guardar estructura"}
          </button>
        </div>
      </section>

      {/* The confirmation's button submits this form, which saves. */}
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save();
        }}
      >
        <ConfirmDialog
          dialogRef={confirmRef}
          title="¿Guardar la estructura?"
          confirmLabel="Sí, guardar"
        >
          {preview && (
            <p>
              El torneo pasa de {currentCount} a{" "}
              <strong className="text-zinc-950 dark:text-zinc-50">
                {preview.categories.length} categorías
              </strong>
              . Las de los grupos y divisiones que se quitaron se borran.
            </p>
          )}
        </ConfirmDialog>
      </form>
    </div>
  );
}

function PreviewSummary({
  categories,
  currentCount,
}: {
  categories: CategoryPreview[];
  currentCount: number;
}) {
  const byAge = countByAge(categories);
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100">
      <p className="font-semibold">
        Estructura válida: quedarían {categories.length} categorías (ahora{" "}
        {currentCount}).
      </p>
      <ul className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5">
        {byAge.map(({ ageLabel, count }) => (
          <li key={ageLabel} className="contents">
            <span>{ageLabel}</span>
            <span className="text-right tabular-nums">{count}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
