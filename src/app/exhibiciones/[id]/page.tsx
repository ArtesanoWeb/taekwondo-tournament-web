import type { Metadata } from "next";
import { Suspense } from "react";

import { LoadingNotice } from "@/components/loading-notice";

import { ExhibitionBracket } from "./exhibition-bracket";

export const metadata: Metadata = { title: "Exhibición" };

export default function ExhibitionPage({
  params,
}: PageProps<"/exhibiciones/[id]">) {
  return (
    <div className="flex flex-col gap-6 pt-6 pb-8 sm:pt-8">
      <Suspense fallback={<LoadingNotice label="Cargando llave…" />}>
        <ExhibitionBracket params={params} />
      </Suspense>
    </div>
  );
}
