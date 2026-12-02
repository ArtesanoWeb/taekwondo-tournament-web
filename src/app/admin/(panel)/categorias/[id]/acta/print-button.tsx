"use client";

import { primaryButtonClass } from "@/components/button-classes";

/** Opens the browser's print dialog (or «Guardar como PDF»). */
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className={primaryButtonClass}
    >
      Imprimir
    </button>
  );
}
