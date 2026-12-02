// Server Component on purpose: React doesn't hydrate the fallback of a Suspense boundary that is
// still streaming, so a client-side timer would never start while the API is waking up. The
// "waking up" hint is revealed by a delayed CSS animation instead (see `--animate-reveal-late`),
// and the fighter kicks with CSS too.

import { PixelFighter } from "@/components/pixel-fighter";

export function LoadingNotice({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[calc(100dvh-16rem)] flex-col items-center justify-center gap-3 text-center"
    >
      <PixelFighter className="h-32 w-[141px]" />
      <p className="font-medium">{label}</p>
      <p className="animate-reveal-late max-w-xs text-sm text-zinc-600 dark:text-zinc-400">
        Despertando el servidor, puede tardar hasta un minuto…
      </p>
    </div>
  );
}
