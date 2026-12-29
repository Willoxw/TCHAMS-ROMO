import { useEffect, useRef, useState } from "react";

import { Board } from "@/components/Board";
import { Card, IconClock, IconHeart, IconLock, InitialBadge, ProgressBar } from "@/components/Theme";
import { useAudio } from "@/lib/audio";
import { formatPercent, other, ROLE_LABEL } from "@/lib/engine";
import { usePhotoUrl } from "@/lib/usePhoto";
import { cn } from "@/utils/cn";
import { Elapsed, Instruction, useCoarsePointer, type PageProps } from "./common";

/** Mode Puzzle ensemble : un seul plateau partagé, la pièce tenue par l'autre est verrouillée. */
export function EnsembleGamePage({ state, session, act, backend, now, snap }: PageProps) {
  const me = session.role;
  const otherRole = other(me);
  const chime = useAudio().chime;
  const coarse = useCoarsePointer();

  const ens = state.ensemble;
  const owner = state.sharedPhotoOwner ?? me;
  const rev = state.photos[owner]?.rev;
  const photoUrl = usePhotoUrl(backend, session, me, owner, rev, state.phase, state.mode);

  const [peek, setPeek] = useState(false);
  const [denied, setDenied] = useState(false);
  const peekTimer = useRef<number | null>(null);
  const deniedTimer = useRef<number | null>(null);

  useEffect(() => {
    setPeek(false);
    setDenied(false);
  }, [state.round]);

  useEffect(
    () => () => {
      if (peekTimer.current !== null) window.clearTimeout(peekTimer.current);
      if (deniedTimer.current !== null) window.clearTimeout(deniedTimer.current);
    },
    [],
  );

  const showPeek = () => {
    if (!photoUrl) return;
    setPeek(true);
    if (peekTimer.current !== null) window.clearTimeout(peekTimer.current);
    peekTimer.current = window.setTimeout(() => setPeek(false), 2400);
  };

  const selectedByOther = ens.selected && ens.selected.by === otherRole ? ens.selected : null;
  const mySelected = ens.selected && ens.selected.by === me ? ens.selected.tile : null;

  const handleSelect = (tile: number | null) => {
    if (tile !== null) chime("select");
    act({ type: "select", tile });
  };

  const handleSwap = (a: number, b: number) => {
    chime("swap");
    act({ type: "swap", a, b });
  };

  const handleDenied = () => {
    chime("denied");
    setDenied(true);
    if (deniedTimer.current !== null) window.clearTimeout(deniedTimer.current);
    deniedTimer.current = window.setTimeout(() => setDenied(false), 2200);
  };

  const total = state.difficulty * state.difficulty;

  return (
    <div className="flex flex-1 flex-col items-center gap-3 pb-2">
      <Card className="w-full animate-fade-up p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow flex min-w-0 items-center gap-1.5">
            <IconHeart className="h-3.5 w-3.5 shrink-0 text-rose/80" />
            <span className="whitespace-nowrap">Notre puzzle</span>
          </p>
          <p className="min-w-0 truncate text-[0.58rem] font-medium uppercase tracking-[0.14em] text-cream/40 sm:text-[0.6rem] sm:tracking-[0.2em]">
            Photo de {ROLE_LABEL[owner]} · {state.difficulty} × {state.difficulty}
          </p>
        </div>

        <div className="mt-2.5 flex items-center gap-3">
          <div className="flex shrink-0 -space-x-2">
            <InitialBadge role={me} size="sm" />
            <InitialBadge role={otherRole} size="sm" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-[0.6rem] font-medium uppercase tracking-[0.2em] text-fir">Ensemble</span>
              <span className="font-display text-2xl leading-none text-fir tabular-nums">
                {formatPercent(ens.progress)}
              </span>
            </div>
            <ProgressBar value={ens.progress} tone="fir" className="mt-2" />
          </div>
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/20 bg-night-900/40 px-3 py-1.5 text-[0.72rem] text-cream/75">
            <IconClock className="h-3.5 w-3.5 text-gold/70" />
            <Elapsed since={state.startAt} now={now} />
          </span>
          <span className="text-[0.6rem] font-medium uppercase tracking-[0.18em] text-cream/40">
            {ens.moves} échange{ens.moves > 1 ? "s" : ""} · {total} pièces
          </span>
          <button
            type="button"
            onClick={showPeek}
            disabled={!photoUrl || peek || state.phase !== "playing"}
            className="rounded-full border border-gold/35 bg-gold/10 px-3.5 py-1.5 text-[0.6rem] font-medium uppercase tracking-[0.18em] text-gold-light transition hover:border-gold/70 active:scale-95 disabled:opacity-40"
          >
            Aperçu
          </button>
        </div>
      </Card>

      <div
        className={cn(
          "relative mx-auto transition-transform duration-200",
          denied && "motion-safe:animate-[pop_0.25s_ease-out]",
        )}
        style={{ width: "min(100%, 32rem, max(17rem, calc(100dvh - 23.5rem)))" }}
      >
        <Board
          photoUrl={photoUrl}
          n={state.difficulty}
          order={ens.order}
          selected={mySelected}
          locked={selectedByOther ? { tile: selectedByOther.tile, by: ROLE_LABEL[otherRole] } : null}
          interactive={state.phase === "playing"}
          hint
          myTone="gold"
          onSelect={handleSelect}
          onSwap={handleSwap}
          onDenied={handleDenied}
          ariaLabel="Le puzzle commun : la pièce tenue par l'autre joueur est verrouillée"
        />
        {peek && photoUrl ? (
          <img
            src={photoUrl}
            alt=""
            aria-hidden
            draggable={false}
            className="pointer-events-none absolute inset-0 z-20 h-full w-full animate-fade-in rounded-[1.35rem] border border-gold/60 object-cover shadow-[0_0_70px_rgba(232,207,154,0.4)]"
          />
        ) : null}
      </div>

      {selectedByOther ? (
        <p className="flex items-center gap-2 rounded-full border border-rose/35 bg-rose/10 px-3.5 py-1.5 text-[0.66rem] font-medium uppercase tracking-[0.14em] text-rose">
          <IconLock className="h-3.5 w-3.5" />
          {ROLE_LABEL[otherRole]} tient une pièce : elle est verrouillée pour vous
        </p>
      ) : denied ? (
        <p className="flex items-center gap-2 rounded-full border border-rose/35 bg-rose/10 px-3.5 py-1.5 text-[0.66rem] font-medium uppercase tracking-[0.14em] text-rose">
          <IconLock className="h-3.5 w-3.5" />
          Cette pièce est tenue par {ROLE_LABEL[otherRole]}
        </p>
      ) : (
        <p className="flex items-center gap-2 text-[0.66rem] font-medium uppercase tracking-[0.16em] text-cream/40">
          <span
            className={cn(
              "inline-block h-1.5 w-1.5 rounded-full",
              snap.online[otherRole] ? "animate-pulse bg-fir" : "bg-rose/70",
            )}
          />
          {ROLE_LABEL[otherRole]} {snap.online[otherRole] ? "joue avec vous" : "est absent(e) un instant"}
        </p>
      )}

      <Instruction
        text={
          coarse
            ? "Touchez une pièce, puis une autre pour les échanger ensemble."
            : "Cliquez sur deux pièces ou glissez-déposez-en une sur l'autre. La pièce tenue par l'autre est verrouillée."
        }
      />
    </div>
  );
}
