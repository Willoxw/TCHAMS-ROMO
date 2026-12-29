import { useEffect, useState, type ReactNode } from "react";

import { IconHeart, InitialBadge } from "@/components/Theme";
import type { Backend } from "@/lib/backend";
import { formatClock, ROLE_LABEL } from "@/lib/engine";
import type { Action, Role, RoomState, Session, Snapshot } from "@/lib/types";
import type { RoomApi } from "@/lib/useRoom";
import { cn } from "@/utils/cn";

/** Tout ce dont une page de salon a besoin. */
export interface PageProps {
  api: RoomApi;
  session: Session;
  state: RoomState;
  snap: Snapshot;
  backend: Backend;
  /** raccourci vers api.act */
  act: (action: Action) => void;
  /** raccourci vers api.now (heure estimée du serveur) */
  now: () => number;
}

/** Chronomètre auto-suffisant : seul ce petit composant se rafraîchit. */
export function Elapsed({ since, now, className }: { since: number | null; now: () => number; className?: string }) {
  const [, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((v) => v + 1), 500);
    return () => window.clearInterval(id);
  }, []);
  const ms = since ? Math.max(0, now() - since) : 0;
  return <span className={cn("tabular-nums", className)}>{formatClock(ms)}</span>;
}

/** Force un rendu périodique (compte à rebours). */
export function useTick(intervalMs = 200): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setTick((v) => v + 1), intervalMs);
    return () => window.clearInterval(id);
  }, [intervalMs]);
  return tick;
}

export function Notice({
  tone = "info",
  children,
  className,
}: {
  tone?: "error" | "info" | "success";
  children: ReactNode;
  className?: string;
}) {
  const styles =
    tone === "error"
      ? "border-rose/45 bg-rose/10 text-rose"
      : tone === "success"
        ? "border-fir/35 bg-fir/10 text-fir"
        : "border-gold/25 bg-night-800/45 text-cream/75";
  return (
    <div
      role={tone === "error" ? "alert" : undefined}
      className={cn("rounded-2xl border px-4 py-3 text-sm leading-relaxed", styles, className)}
    >
      {children}
    </div>
  );
}

export function PlayerRow({
  role,
  tag,
  online,
  pending,
  you,
}: {
  role: Role;
  tag: string;
  online: boolean;
  pending?: boolean;
  you?: boolean;
}) {
  return (
    <li className="flex items-center gap-3 rounded-2xl border border-gold/12 bg-night-800/35 px-3 py-2.5">
      <InitialBadge role={role} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="font-display text-xl leading-none text-cream">
          {ROLE_LABEL[role]}
          {you ? (
            <span className="ml-2 align-middle font-sans text-[0.56rem] font-medium uppercase tracking-[0.2em] text-gold/70">
              vous
            </span>
          ) : null}
        </p>
        <p
          className={cn(
            "mt-1 flex items-center gap-1.5 text-[0.64rem] font-medium uppercase tracking-[0.16em]",
            pending ? "text-cream/40" : online ? "text-fir" : "text-rose/80",
          )}
        >
          <span
            className={cn(
              "inline-block h-1.5 w-1.5 rounded-full",
              pending ? "bg-cream/25" : online ? "animate-pulse bg-fir" : "bg-rose/80",
            )}
          />
          {tag}
        </p>
      </div>
      {online && !pending ? <IconHeart className="h-4 w-4 shrink-0 text-rose/70" /> : null}
    </li>
  );
}

export function Stat({
  label,
  value,
  tone = "cream",
}: {
  label: string;
  value: ReactNode;
  tone?: "cream" | "gold" | "rose" | "fir";
}) {
  const color = tone === "gold" ? "text-gold-light" : tone === "rose" ? "text-rose" : tone === "fir" ? "text-fir" : "text-cream";
  return (
    <div className="rounded-2xl border border-gold/12 bg-night-800/35 px-3 py-2.5 text-center">
      <p className={cn("font-display text-2xl leading-none", color)}>{value}</p>
      <p className="mt-1.5 text-[0.56rem] font-medium uppercase tracking-[0.2em] text-cream/45">{label}</p>
    </div>
  );
}

export function Instruction({ text }: { text: string }) {
  return (
    <p className="text-center text-[0.68rem] leading-relaxed text-cream/45">
      <span className="mr-1.5 inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-gold/70 align-middle" />
      {text}
    </p>
  );
}

/** Vrai sur téléphone/tablette (pointeur grossier) : les consignes s'adaptent. */
export function useCoarsePointer(): boolean {
  const [coarse, setCoarse] = useState(false);
  useEffect(() => {
    const query = window.matchMedia?.("(pointer: coarse)");
    if (!query) return;
    setCoarse(query.matches);
    const onChange = (event: MediaQueryListEvent) => setCoarse(event.matches);
    query.addEventListener?.("change", onChange);
    return () => query.removeEventListener?.("change", onChange);
  }, []);
  return coarse;
}
