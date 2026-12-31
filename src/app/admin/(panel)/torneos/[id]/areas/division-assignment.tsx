"use client";

import { useState } from "react";

import { type AreaOption, AreaSelect } from "./area-select";

type AssignmentRow = {
  divisionId: number;
  gender: "female" | "male";
  /** «Cadete · Femenino». */
  label: string;
  area: number | null | "several";
  categories: { id: number; label: string; areaId: number | null }[];
};

/** An age division and gender with its area, and its categories one by one when opened. */
export function DivisionAssignment({
  tournamentId,
  row,
  areas,
  started,
}: {
  tournamentId: number;
  row: AssignmentRow;
  areas: AreaOption[];
  started: boolean;
}) {
  // A division has up to 36 categories: their selectors only exist while it's open.
  const [open, setOpen] = useState(false);
  const count = row.categories.length;

  return (
    <li className="flex flex-col gap-3 rounded-lg border border-zinc-200 p-4 dark:border-zinc-800">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h3 className="font-semibold">{row.label}</h3>
        <AreaSelect
          tournamentId={tournamentId}
          target={{ divisionId: row.divisionId, gender: row.gender }}
          label={row.label}
          current={row.area}
          areas={areas}
          started={started}
        />
      </div>
      <button
        type="button"
        aria-expanded={open}
        aria-label={`${open ? "Ocultar" : "Ver"} categorías de ${row.label}`}
        onClick={() => setOpen(!open)}
        className="-my-2 w-fit py-2 text-sm text-zinc-600 underline underline-offset-2 dark:text-zinc-400"
      >
        {open
          ? "Ocultar categorías"
          : `Ver ${count} ${count === 1 ? "categoría" : "categorías"}`}
      </button>
      {open && (
        <ul className="flex flex-col divide-y divide-zinc-200 border-t border-zinc-200 dark:divide-zinc-800 dark:border-zinc-800">
          {row.categories.map((category) => (
            <li
              key={category.id}
              className="flex flex-col gap-2 py-3 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <span className="text-sm">{category.label}</span>
              <AreaSelect
                tournamentId={tournamentId}
                target={{ categoryId: category.id }}
                label={`${row.label} · ${category.label}`}
                current={category.areaId}
                areas={areas}
                started={started}
              />
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
