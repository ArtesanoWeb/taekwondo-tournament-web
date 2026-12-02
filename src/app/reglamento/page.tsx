import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { TitleBar } from "@/components/title-bar";

export const metadata: Metadata = { title: "Reglamento" };

/**
 * A summary for visitors of how these tournaments are fought, in our own words: based on World
 * Taekwondo's competition rules (the translation the club uses is for the team only and isn't
 * quoted) and on the tournament's own decisions (one bronze, the club ranking).
 */
export default function RulesPage() {
  return (
    <div className="flex flex-col gap-6 pt-6 pb-8 sm:pt-8">
      <TitleBar
        title="Reglamento"
        parentHref="/"
        parentLabel="Torneos"
        subtitle={
          <p>
            Cómo se compite en estos torneos, en resumen. Se basa en el
            reglamento de combate de World Taekwondo y en las reglas propias del
            torneo.
          </p>
        }
      />

      <div className="flex max-w-2xl flex-col gap-4">
        <Rule title="Cómo se gana un combate">
          <p>
            Se pelea al <strong>mejor de 3 rounds</strong>: gana el combate
            quien gana 2. Cada round lo gana quien hace más puntos, y no termina
            en empate.
          </p>
          <p>
            La llave de cada categoría dice cuántos rounds hacen falta, y al
            tocar un combate se ven los puntos de cada round.
          </p>
        </Rule>

        <Rule title="Ganar sin pelear">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Pase directo:</strong> no le tocó rival en esa ronda y
              pasa a la siguiente.
            </li>
            <li>
              <strong>Rival descalificado</strong> en el pesaje (en la llave,{" "}
              <Tag>DESC.</Tag>): gana sin necesidad de presentarse.
            </li>
            <li>
              <strong>Rival ausente:</strong> pasó el pesaje pero no se presentó
              a ese combate (en la llave, <Tag>AUSENTE</Tag>).
            </li>
          </ul>
        </Rule>

        <Rule title="Pesaje">
          <p>
            Cada inscrito se pesa antes del torneo. Quien no da el peso de su
            categoría tiene <strong>un segundo pesaje</strong>. Quien no se pesa
            o no da el peso queda descalificado y pierde sin pelear.
          </p>
          <p>
            Los límites son «sin exceder»: en «Hasta 48 kg» entra quien pesa
            48,0 kg, y con 48,1 kg ya no.
          </p>
        </Rule>

        <Rule title="Categorías">
          <p>
            Cada categoría junta a atletas del mismo <strong>género</strong>,{" "}
            <strong>edad</strong>, <strong>grupo de grado</strong> (cinturón) y{" "}
            <strong>peso</strong>. La edad se cuenta por año de nacimiento: año
            del torneo menos año de nacimiento. Cada atleta compite en una sola
            categoría por torneo.
          </p>
          <p>
            <strong>Festival</strong> (hasta 9 años) no tiene llave ni
            resultados: los combates se organizan en el lugar y todos llevan
            medalla.
          </p>
        </Rule>

        <Rule title="La llave">
          <p>
            Eliminación simple: quien pierde un combate queda afuera y el
            ganador pasa a la ronda siguiente, hasta la final. La llave se
            sortea al empezar el torneo.
          </p>
        </Rule>

        <Rule title="Podio">
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Oro:</strong> quien gana la final.
            </li>
            <li>
              <strong>Plata:</strong> quien pierde la final.
            </li>
            <li>
              <strong>Bronce, uno solo:</strong> el semifinalista que perdió con
              el campeón. No hay combate por el tercer lugar.
            </li>
          </ul>
          <p>
            Si una categoría tiene un solo inscrito, es campeón sin pelea. Los
            descalificados no llevan medalla.
          </p>
        </Rule>

        <Rule title="Ranking de clubes">
          <p>
            Cada medalla suma puntos al club del atleta, y también cada niño de
            Festival. Los puntos los fija cada torneo y se ven arriba de su
            ranking (por ejemplo, oro 7, plata 3 y bronce 1).
          </p>
        </Rule>

        <Rule title="Exhibición">
          <p>
            Los campeones sin pelea pueden competir entre sí en llaves de
            exhibición, que se ganan con 2 rounds. No suman al podio ni al
            ranking.
          </p>
        </Rule>

        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Ante cualquier duda en el torneo, manda lo que decidan los árbitros y
          la organización.{" "}
          <Link href="/" className="font-medium underline underline-offset-2">
            Volver a los torneos
          </Link>
        </p>
      </div>
    </div>
  );
}

function Rule({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 rounded-lg border border-zinc-200 p-4 text-zinc-700 dark:border-zinc-800 dark:text-zinc-300">
      <h2 className="text-lg font-semibold text-zinc-950 dark:text-zinc-50">
        {title}
      </h2>
      {children}
    </section>
  );
}

/** The marks the bracket shows next to a name, as they look there. */
function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="rounded bg-zinc-200 px-1 text-xs font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
      {children}
    </span>
  );
}
