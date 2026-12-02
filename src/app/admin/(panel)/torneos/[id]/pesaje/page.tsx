import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ErrorNotice } from "@/components/error-notice";
import { LoadingNotice } from "@/components/loading-notice";
import { TitleBar } from "@/components/title-bar";
import { tournamentStatusLabels } from "@/lib/labels";
import { adminAttempt, getAdminApi } from "@/lib/session";

import { WeighInScreen } from "./weigh-in-screen";

export const metadata: Metadata = { title: "Pesaje" };

export default function WeighInPage({
  params,
}: PageProps<"/admin/torneos/[id]/pesaje">) {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<LoadingNotice label="Cargando pesaje…" />}>
        <WeighIn params={params} />
      </Suspense>
    </div>
  );
}

async function WeighIn({
  params,
}: Pick<PageProps<"/admin/torneos/[id]/pesaje">, "params">) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();
  const tournamentId = Number(id);

  const api = await getAdminApi();
  const [tournament, registrations] = await Promise.all([
    adminAttempt(
      api.GET("/api/v1/tournaments/{tournament_id}", {
        params: { path: { tournament_id: tournamentId } },
      }),
    ),
    adminAttempt(
      api.GET("/api/v1/registrations", {
        params: { query: { tournament_id: tournamentId } },
      }),
    ),
  ]);
  if (!tournament.ok) {
    if (tournament.error.status === 404) notFound();
    return <ErrorNotice message={tournament.error.message} />;
  }
  if (!registrations.ok) {
    return <ErrorNotice message={registrations.error.message} />;
  }

  const back = `/admin/torneos/${tournamentId}`;
  return (
    <>
      <TitleBar
        title="Pesaje"
        parentHref={back}
        parentLabel={tournament.data.name}
      />
      {tournament.data.status === "weigh_in" ? (
        <WeighInScreen registrations={registrations.data} />
      ) : (
        // The API only takes weights during the weigh-in (409 otherwise).
        <p className="rounded-lg border border-dashed border-zinc-300 p-6 text-center text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          El torneo está en «{tournamentStatusLabels[tournament.data.status]}»:
          el pesaje se hace con el torneo en Pesaje.{" "}
          <Link href={back} className="underline">
            Volver al torneo
          </Link>
        </p>
      )}
    </>
  );
}
