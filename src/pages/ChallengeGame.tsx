import { useEffect, useRef, useState } from "react";

import { Board } from "@/components/Board";
import { Card, IconClock, InitialBadge, ProgressBar } from "@/components/Theme";
import { useAudio } from "@/lib/audio";
import { formatPercent, other, ROLE_LABEL } from "@/lib/engine";
import { usePhotoUrl } from "@/lib/usePhoto";
import { cn } from "@/utils/cn";
import { Elapsed, Instruction, useCoarsePointer, type PageProps } from "./common";

/** Mode Challenge : chacun son plateau, la progression de l'autre en pourcentage. */
export function ChallengeGamePage({ state, session, act, backend, now, snap }: PageProps) {
  const me = session.role;
  const otherRole = other(me);
  const chime = useAudio().chime;
  const coarse = useCoarsePointer();

  const mine = state.players[me];
  const theirs = state.players[otherRole];
  const targetRev = state.photos[otherRole]?.rev;
  const photoUrl = usePhotoUrl(backend, session, me, otherRole, targetRev, state.phase, state.mode);

  const [selected, setSelected] = useState<number | null>(null);
  const [peek, setPeek] = useState(false);
  const peekTimer = useRef<number | null>(null);

  useEffect(() => {
    setSelected(null);
    setPeek(false);
  }, [state.round]);

  useEffect(
    () => () => {
      if (peekTimer.current !== null) window.clearTimeout(peekTimer.current);
    },
    [],
  );

  const showPeek = () => {
    if (!photoUrl) return;
    setPeek(true);
    if (peekTimer.current !== null) window.clearTimeout(peekTimer.current);
    peekTimer.current = window.setTimeout(() => setPeek(false), 2400);
  };

  const handleSelect = (tile: number | null) => {
    setSelected(tile);
    if (tile !== null) chime("select");
  };

  const handleSwap = (a: number, b: number) => {
    setSelected(null);
    chime("swap");
    act({ type: "swap", a, b });
  };

  const total = state.difficulty * state.difficulty;

  return (
    <div className="flex flex-1 flex-col items-center gap-3 pb-2">
      <Card className="w-full animate-fade-up p-3.5 sm:p-4">
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow">Votre plateau</p>
          <p className="text-[0.6rem] font-medium uppercase tracking-[0.2em] text-cream/40">
            {state.difficulty} × {state.difficulty} · {total} pièces
          </p>
        </div>

        <div className="mt-2.5 grid grid-cols-2 gap-3">
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[0.6rem] font-medium uppercase tracking-[0.2em] text-gold/80">
                <InitialBadge role={me} size="sm" />
                Vous
              </span>
              <span className="font-display text-2xl leading-none text-gold-light tabular-nums">
                {formatPercent(mine.progress)}
              </span>
            </div>
            <ProgressBar value={mine.progress} tone="gold" className="mt-2.5" />
          </div>
          <div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="inline-flex min-w-0 items-center gap-1.5 text-[0.6rem] font-medium uppercase tracking-[0.2em] text-rose/80">
                <InitialBadge role={otherRole} size="sm" />
                <span className="truncate">{ROLE_LABEL[otherRole]}</span>
                <span
                  aria-hidden
                  className={cn(
                    "ml-0.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full",
                    snap.online[otherRole] ? "animate-pulse bg-fir" : "bg-rose/70",
                  )}
                />
              </span>
              <span className="font-display text-2xl leading-none text-rose tabular-nums">
                {formatPercent(theirs.progress)}
              </span>
            </div>
            <ProgressBar value={theirs.progress} tone="rose" className="mt-2.5" />
          </div>
        </div>

        <div className="mt-3.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/20 bg-night-900/40 px-3 py-1.5 text-[0.72rem] text-cream/75">
            <IconClock className="h-3.5 w-3.5 text-gold/70" />
            <Elapsed since={state.startAt} now={now} />
          </span>
          <span className="text-[0.6rem] font-medium uppercase tracking-[0.18em] text-cream/40">
            {mine.moves} échange{mine.moves > 1 ? "s" : ""}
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
        className="relative mx-auto"
        style={{ width: "min(100%, 32rem, max(17rem, calc(100dvh - 23.5rem)))" }}
      >
        <Board
          photoUrl={photoUrl}
          n={state.difficulty}
          order={mine.order}
          selected={selected}
          interactive={state.phase === "playing"}
          hint
          myTone="gold"
          onSelect={handleSelect}
          onSwap={handleSwap}
          ariaLabel={`Votre puzzle : la photo envoyée par ${ROLE_LABEL[otherRole]}`}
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

      <Instruction
        text={
          coarse
            ? "Touchez une pièce, puis une autre pour les échanger."
            : "Cliquez sur deux pièces ou glissez-déposez-en une sur l'autre. « Aperçu » montre la photo 2 secondes."
        }
      />
      <p className="text-center text-[0.66rem] leading-relaxed text-cream/35">
        {ROLE_LABEL[otherRole]} ne voit que votre pourcentage — jamais votre plateau. Le premier dont la photo est complète
        gagne.
      </p>
    </div>
  );
}
