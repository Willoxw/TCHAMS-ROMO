import { useState } from "react";

import { Card, IconCheck, IconClock, IconGrid, IconHeart, InitialBadge, Ornament } from "@/components/Theme";
import { useAudio } from "@/lib/audio";
import { DIFFICULTIES, MODE_LABEL, other, ROLE_LABEL } from "@/lib/engine";
import type { Mode } from "@/lib/types";
import { cn } from "@/utils/cn";
import { Notice, PlayerRow, type PageProps } from "./common";

const MODE_COPY: Record<Mode, { tagline: string; lines: string[] }> = {
  challenge: {
    tagline: "Chacun son plateau, un seul vainqueur",
    lines: [
      "Chacun envoie une photo, cachée à l'autre jusqu'au départ.",
      "Vous reconstituez la photo reçue, chacun sur son propre plateau.",
      "Le premier qui termine gagne — et écrit un mot pour l'autre.",
    ],
  },
  ensemble: {
    tagline: "Un seul plateau, deux paires de mains",
    lines: [
      "Vous choisissez ensemble l'une des deux photos.",
      "Chacun déplace les pièces du même puzzle, en direct.",
      "La pièce tenue par l'autre est visible et verrouillée.",
    ],
  },
};

const DIFF_COPY: Record<number, { name: string; pieces: number }> = {
  6: { name: "Doux", pieces: 36 },
  7: { name: "Tendu", pieces: 49 },
  8: { name: "Redoutable", pieces: 64 },
};

/** Choix du mode et de la difficulté : il faut l'accord des deux joueurs. */
export function ModePage({ state, session, act, snap }: PageProps) {
  const me = session.role;
  const otherRole = other(me);
  const mine = state.votes[me];
  const theirs = state.votes[otherRole];
  const chime = useAudio().chime;

  const [mode, setMode] = useState<Mode | null>(mine?.mode ?? null);
  const [difficulty, setDifficulty] = useState<number>(mine?.difficulty ?? 6);

  const dirty = !mine || mine.mode !== mode || mine.difficulty !== difficulty;
  const differ =
    Boolean(mine && theirs) && (mine!.mode !== theirs!.mode || mine!.difficulty !== theirs!.difficulty);

  const validate = () => {
    if (!mode) return;
    chime("select");
    act({ type: "voteMode", mode, difficulty });
  };

  const alignTo = (nextMode: Mode, nextDifficulty: number) => {
    setMode(nextMode);
    setDifficulty(nextDifficulty);
    chime("select");
    act({ type: "voteMode", mode: nextMode, difficulty: nextDifficulty });
  };

  return (
    <div className="flex flex-1 flex-col gap-4 pb-6">
      <Card className="animate-fade-up p-5 sm:p-7">
        <Ornament label="La soirée" />
        <h1 className="mt-3 text-center text-4xl sm:text-5xl">Choisissons notre jeu</h1>
        <p className="mx-auto mt-2 max-w-md text-center text-sm leading-relaxed text-cream/65">
          Le jeu ne commence que lorsque vos deux choix seront identiques. Prenez le temps : la neige tombe doucement.
        </p>

        <div className="mt-5 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Mode de jeu">
          {(["challenge", "ensemble"] as Mode[]).map((option) => {
            const active = mode === option;
            const Icon = option === "challenge" ? IconClock : IconHeart;
            return (
              <button
                key={option}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setMode(option);
                  chime("select");
                }}
                className={cn(
                  "group relative flex h-full flex-col rounded-2xl border p-4 text-left transition duration-200 active:scale-[0.985]",
                  active
                    ? "border-gold/70 bg-gold/12 shadow-[0_0_0_1px_rgba(232,207,154,0.25),0_20px_50px_-30px_rgba(232,207,154,0.8)]"
                    : "border-gold/18 bg-night-800/35 hover:border-gold/45 hover:bg-night-800/55",
                )}
              >
                <span className="flex items-center justify-between gap-2">
                  <span
                    className={cn(
                      "grid h-10 w-10 shrink-0 place-items-center rounded-full border",
                      option === "challenge"
                        ? "border-gold/45 bg-gold/10 text-gold-light"
                        : "border-rose/45 bg-rose/10 text-rose",
                    )}
                  >
                    <Icon className="h-5 w-5" />
                  </span>
                  <span
                    className={cn(
                      "grid h-5 w-5 place-items-center rounded-full border transition",
                      active ? "border-gold bg-gold text-night-900" : "border-cream/25 text-transparent",
                    )}
                  >
                    <IconCheck className="h-3 w-3" />
                  </span>
                </span>
                <span className="mt-3 block font-display text-[1.8rem] leading-none text-cream">
                  {MODE_LABEL[option]}
                </span>
                <span className="mt-1 block text-[0.68rem] font-medium uppercase tracking-[0.16em] text-gold/70">
                  {MODE_COPY[option].tagline}
                </span>
                <span className="mt-3 block space-y-1.5">
                  {MODE_COPY[option].lines.map((line) => (
                    <span key={line} className="flex gap-2 text-[0.78rem] leading-snug text-cream/60">
                      <span className="mt-[0.42rem] h-1 w-1 shrink-0 rounded-full bg-gold/60" />
                      {line}
                    </span>
                  ))}
                </span>
              </button>
            );
          })}
        </div>

        <p className="eyebrow mt-6 text-center">Difficulté</p>
        <div className="mt-2.5 grid grid-cols-3 gap-2" role="radiogroup" aria-label="Difficulté">
          {DIFFICULTIES.map((value) => {
            const active = difficulty === value;
            const info = DIFF_COPY[value];
            return (
              <button
                key={value}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => {
                  setDifficulty(value);
                  chime("select");
                }}
                className={cn(
                  "rounded-2xl border px-2 py-3 text-center transition duration-200 active:scale-[0.97]",
                  active
                    ? "border-gold/70 bg-gold/12 text-cream shadow-[0_0_0_1px_rgba(232,207,154,0.22)]"
                    : "border-gold/18 bg-night-800/35 text-cream/65 hover:border-gold/45",
                )}
              >
                <span className="block font-display text-2xl leading-none">
                  {value} <span className="text-gold/70">×</span> {value}
                </span>
                <span className="mt-1 block text-[0.58rem] font-medium uppercase tracking-[0.16em] text-gold/70">
                  {info.name}
                </span>
                <span className="mt-0.5 block text-[0.6rem] text-cream/40">{info.pieces} pièces</span>
              </button>
            );
          })}
        </div>

        <button type="button" className="btn btn-gold mt-5 w-full" disabled={!mode || !dirty} onClick={validate}>
          {!mine ? "Valider mon choix" : dirty ? "Valider le nouveau choix" : "Choix validé ✓"}
        </button>

        {differ ? (
          <Notice tone="info" className="mt-4">
            <p>
              Vos choix ne se rejoignent pas encore. {ROLE_LABEL[otherRole]} propose{" "}
              <span className="font-medium text-cream">
                {MODE_LABEL[theirs!.mode]} · {theirs!.difficulty} × {theirs!.difficulty}
              </span>
              .
            </p>
            <button
              type="button"
              onClick={() => alignTo(theirs!.mode, theirs!.difficulty)}
              className="btn btn-ghost mt-3 w-full py-2.5 text-[0.8rem]"
            >
              Choisir la même chose
            </button>
          </Notice>
        ) : (
          <p className="mt-4 text-center text-[0.7rem] leading-relaxed text-cream/45">
            {theirs
              ? `${ROLE_LABEL[otherRole]} a déjà fait son choix.`
              : `${ROLE_LABEL[otherRole]} n'a pas encore fait son choix.`}{" "}
            Dès que vous serez d'accord, les photos seront demandées.
          </p>
        )}
      </Card>

      <Card className="animate-fade-up p-4 sm:p-5">
        <div className="flex items-center gap-2.5">
          <InitialBadge role={me} size="sm" />
          <p className="min-w-0 flex-1 truncate text-sm text-cream/70">Vous</p>
          <span className="text-[0.68rem] uppercase tracking-[0.16em] text-gold/75">
            {mine ? `${MODE_LABEL[mine.mode]} · ${mine.difficulty} × ${mine.difficulty}` : "Pas encore choisi"}
          </span>
        </div>
        <div className="mt-2 flex items-center gap-2.5">
          <InitialBadge role={otherRole} size="sm" />
          <p className="min-w-0 flex-1 truncate text-sm text-cream/70">{ROLE_LABEL[otherRole]}</p>
          <span className="text-[0.68rem] uppercase tracking-[0.16em] text-rose/80">
            {theirs
              ? `${MODE_LABEL[theirs.mode]} · ${theirs.difficulty} × ${theirs.difficulty}`
              : snap.online[otherRole]
                ? "En train de choisir…"
                : "Absent(e) un instant"}
          </span>
        </div>
        <div className="mt-4">
          <ul className="sr-only">
            <PlayerRow role={me} tag="Vous" online you />
          </ul>
        </div>
        <p className="mt-2 text-center text-[0.66rem] leading-relaxed text-cream/40">
          <IconGrid className="mr-1.5 inline h-3.5 w-3.5 align-[-2px] text-gold/60" />
          Plus la grille est fine, plus les morceaux sont nombreux… et plus la soirée dure.
        </p>
      </Card>
    </div>
  );
}
