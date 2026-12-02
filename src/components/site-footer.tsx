import Link from "next/link";
import { Suspense } from "react";

import { fetchApiVersion, webVersion } from "@/lib/versions";

async function ApiVersion() {
  const version = await fetchApiVersion();
  return version ? <> · API v{version}</> : null;
}

export function SiteFooter() {
  return (
    <footer className="hidden border-t border-zinc-200 lg:block dark:border-zinc-800 print:hidden">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4 text-xs text-zinc-500">
        <p>
          Web v{webVersion}
          <Suspense>
            <ApiVersion />
          </Suspense>
        </p>
        <Link
          href="/reglamento"
          className="hover:text-zinc-900 dark:hover:text-zinc-100"
        >
          Reglamento
        </Link>
      </div>
    </footer>
  );
}
