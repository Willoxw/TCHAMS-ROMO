import type { ReactNode } from "react";

import { Card, IconRefresh, Ornament } from "@/components/Theme";
import { cn } from "@/utils/cn";

export function LoadingPanel({ label = "On allume les guirlandes…" }: { label?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-5 py-16 text-center">
      <span className="relative grid h-20 w-20 place-items-center">
        <span className="absolute inset-0 animate-spin rounded-full border border-gold/15 border-t-gold/80" />
        <span className="absolute inset-3 animate-glow rounded-full bg-[radial-gradient(circle,rgba(232,207,154,0.35),transparent_70%)]" />
        <span className="font-display text-3xl text-gold-light">W×N</span>
      </span>
      <p className="font-display text-2xl text-cream/85">{label}</p>
      <div className="h-px w-40 overflow-hidden rounded-full bg-gold/10">
        <div className="h-full w-1/2 animate-[shimmer_1.6s_linear_infinite] bg-gradient-to-r from-transparent via-gold/70 to-transparent" />
      </div>
    </div>
  );
}

export function ErrorPanel({
  title = "Un flocon s'est égaré",
  message,
  onRetry,
  retryLabel = "Réessayer",
  children,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
  retryLabel?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-1 flex-col justify-center py-6">
      <Card className="animate-fade-up">
        <Ornament label="Oups" />
        <h1 className="mt-4 text-center text-4xl">{title}</h1>
        <p className="mx-auto mt-3 max-w-sm text-center text-sm leading-relaxed text-cream/70">{message}</p>
        {children ? <div className="mt-5">{children}</div> : null}
        {onRetry ? (
          <button type="button" className={cn("btn btn-gold mt-5 w-full")} onClick={onRetry}>
            <IconRefresh className="h-4 w-4" />
            {retryLabel}
          </button>
        ) : null}
      </Card>
    </div>
  );
}
