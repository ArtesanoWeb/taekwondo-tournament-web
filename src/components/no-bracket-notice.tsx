import { Medal } from "@/components/medal";
import type { NoBracket } from "@/lib/categories";

const noticeClass =
  "rounded-lg border border-dashed border-zinc-300 p-4 text-center text-zinc-600 dark:border-zinc-700 dark:text-zinc-400";

/**
 * What a category without a bracket shows instead (see `noBracket`): Festival, the champion without
 * a fight, or why there's nothing yet. Public site and admin alike.
 */
export function NoBracketNotice({ reason }: { reason: NoBracket }) {
  switch (reason.kind) {
    case "registration_open":
      return (
        <p className={noticeClass}>
          Las inscripciones están abiertas. La lista de inscritos está
          disponible al cerrar las inscripciones.
        </p>
      );
    case "weigh_in":
      return (
        <p className={noticeClass}>
          {reason.festival
            ? "Festival no tiene llave: los combates se organizan en el lugar."
            : reason.single
              ? "Con un solo inscrito no hay llave: si se habilita en el pesaje, queda campeón sin pelea."
              : "Se está pesando a los inscritos. La llave se sortea al empezar el torneo."}
        </p>
      );
    case "festival":
      return (
        <p className={noticeClass}>
          Festival no tiene llave: los combates se organizan en el lugar y no se
          registran resultados.
        </p>
      );
    case "champion":
      return (
        <section
          aria-label="Campeón sin pelea"
          className="flex items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/40"
        >
          <Medal place={1} className="h-11 w-9" />
          <div className="flex min-w-0 flex-col">
            <span className="text-xs font-semibold tracking-wide text-amber-800 uppercase dark:text-amber-300">
              Campeón sin pelea
            </span>
            <span className="text-lg font-semibold">{reason.athlete.name}</span>
            <span className="text-sm text-zinc-600 dark:text-zinc-400">
              {reason.athlete.club} · único inscrito de la categoría
            </span>
          </div>
        </section>
      );
    case "no_champion":
      return (
        <p className={noticeClass}>
          Sin campeón: el único inscrito no se presentó al pesaje o quedó
          descalificado.
        </p>
      );
    case "empty":
      return <p className={noticeClass}>Esta categoría no tiene inscritos.</p>;
  }
}
