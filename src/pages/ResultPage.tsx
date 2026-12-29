import { useEffect, useRef, useState } from "react";

import {
  Card,
  Divider,
  IconCrown,
  IconHeart,
  IconSend,
  IconSparkle,
  Ornament,
} from "@/components/Theme";
import { useAudio } from "@/lib/audio";
import { formatClock, formatPercent, other, ROLE_LABEL } from "@/lib/engine";
import { usePhotoUrl } from "@/lib/usePhoto";
import { cn } from "@/utils/cn";
import { Notice, Stat, type PageProps } from "./common";

/** Écran de fin : victoire, défaite, message personnalisé, réussite commune, revanche. */
export function ResultPage({ state, session, act, backend }: PageProps) {
  const me = session.role;
  const otherRole = other(me);
  const chime = useAudio().chime;
  const isChallenge = state.mode === "challenge";
  const iWon = isChallenge && state.winner === me;
  const winner = state.winner;
  const message = state.message;

  const mine = state.players[me];
  const theirs = state.players[otherRole];
  const elapsed = state.startAt && state.finishedAt ? Math.max(0, state.finishedAt - state.startAt) : 0;

  const photoOwner = isChallenge ? otherRole : (state.sharedPhotoOwner ?? me);
  const rev = state.photos[photoOwner]?.rev;
  const url = usePhotoUrl(backend, session, me, photoOwner, rev, state.phase, state.mode);

  const myRematch = Boolean(state.rematch[me]);
  const theirRematch = Boolean(state.rematch[otherRole]);

  const [text, setText] = useState("");
  const chimeRef = useRef(chime);
  chimeRef.current = chime;
  const playedRef = useRef("");

  useEffect(() => {
    const key = `${state.round}:${winner ?? "-"}:${isChallenge ? "c" : "e"}`;
    if (playedRef.current === key) return;
    playedRef.current = key;
    chimeRef.current(isChallenge ? (iWon ? "win" : "select") : "shared");
  }, [state.round, winner, isChallenge, iWon]);

  const send = () => {
    const clean = text.trim();
    if (!clean) return;
    chime("select");
    act({ type: "message", text: clean });
  };

  const rematch = () => {
    chime("select");
    act({ type: "rematch" });
  };

  const title = isChallenge ? (iWon ? "Victoire !" : "Défaite…") : "Notre puzzle est terminé";
  const subtitle = isChallenge
    ? iWon
      ? `Votre photo est complète avant celle de ${ROLE_LABEL[otherRole]}. Il vous reste un mot à lui écrire.`
      : `${ROLE_LABEL[winner ?? otherRole]} a terminé la première. Vous y étiez presque : ${formatPercent(mine.progress)} de la photo.`
    : "Deux paires de mains, une seule image : vous l'avez reconstituée ensemble, sous la neige.";

  return (
    <div className="flex flex-1 flex-col gap-4 pb-6">
      <Card className="animate-fade-up text-center">
        <Ornament label={isChallenge ? (iWon ? "Manche gagnée" : "Manche perdue") : "Réussite commune"} />
        <div className="mt-3 flex items-center justify-center gap-3">
          <span
            className={cn(
              "grid h-14 w-14 place-items-center rounded-full border",
              iWon || !isChallenge
                ? "border-gold/50 bg-gold/12 text-gold-light"
                : "border-rose/45 bg-rose/10 text-rose",
            )}
          >
            {iWon ? <IconCrown className="h-7 w-7" /> : <IconHeart className="h-7 w-7" />}
          </span>
        </div>
        <h1 className="mt-3 text-4xl sm:text-5xl">{title}</h1>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-cream/65">{subtitle}</p>

        {url ? (
          <img
            src={url}
            alt={isChallenge ? `La photo de ${ROLE_LABEL[photoOwner]} reconstituée` : "La photo terminée"}
            className="mx-auto mt-5 aspect-square w-40 rounded-2xl border border-gold/30 object-cover shadow-[0_26px_56px_-30px_rgba(0,0,0,0.95)] sm:w-48"
            draggable={false}
          />
        ) : null}
        <p className="mt-2.5 text-[0.6rem] font-medium uppercase tracking-[0.24em] text-cream/40">
          {isChallenge ? `La photo de ${ROLE_LABEL[photoOwner]}, reconstituée` : `Notre photo de Noël`}
        </p>

        <div className="mt-5 grid grid-cols-3 gap-2">
          <Stat label="Temps" value={formatClock(elapsed)} tone="gold" />
          {isChallenge ? (
            <>
              <Stat label="Vous" value={formatPercent(mine.progress)} tone="gold" />
              <Stat label={ROLE_LABEL[otherRole]} value={formatPercent(theirs.progress)} tone="rose" />
            </>
          ) : (
            <>
              <Stat label="Échanges" value={state.ensemble.moves} tone="fir" />
              <Stat label="Pièces" value={state.difficulty * state.difficulty} tone="cream" />
            </>
          )}
        </div>
      </Card>

      {isChallenge ? (
        iWon ? (
          <Card className="animate-fade-up">
            <p className="eyebrow text-center">Votre mot pour {ROLE_LABEL[otherRole]}</p>
            {message ? (
              <>
                <blockquote className="mt-4 rounded-2xl border border-gold/20 bg-night-800/40 p-4">
                  <p className="font-display text-[1.5rem] leading-snug text-cream">« {message.text} »</p>
                  <footer className="mt-3 flex items-center justify-end gap-2 text-[0.66rem] uppercase tracking-[0.2em] text-gold/70">
                    <IconHeart className="h-3.5 w-3.5 text-rose/80" />
                    {ROLE_LABEL[me]}
                  </footer>
                </blockquote>
                <p className="mt-3 text-center text-[0.7rem] leading-relaxed text-cream/45">
                  Votre message est remis à {ROLE_LABEL[otherRole]} en direct — ou à sa reconnexion, s'il n'est plus là.
                </p>
              </>
            ) : (
              <>
                <h2 className="mt-2 text-3xl sm:text-[2rem]">Un mot doux, maintenant</h2>
                <p className="mt-2 text-sm leading-relaxed text-cream/65">
                  {ROLE_LABEL[otherRole]} va recevoir ce message sur son écran de défaite… et le retrouvera à sa
                  reconnexion. Prenez votre plus belle plume.
                </p>
                <textarea
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  rows={4}
                  maxLength={500}
                  placeholder="Ex. : Tu as perdu la partie, mais tu gardes tout mon cœur. Joyeux Noël, mon amour."
                  className="mt-4 w-full resize-none rounded-2xl border border-gold/25 bg-night-900/60 px-4 py-3 text-base leading-relaxed text-cream placeholder:text-cream/25 focus:border-gold/60 focus:outline-none"
                />
                <div className="mt-1.5 flex items-center justify-between gap-2 text-[0.62rem] uppercase tracking-[0.16em] text-cream/35">
                  <span>500 caractères au plus</span>
                  <span className="tabular-nums">{text.length} / 500</span>
                </div>
                <button type="button" className="btn btn-gold mt-3 w-full" onClick={send} disabled={!text.trim()}>
                  <IconSend className="h-4 w-4" />
                  Envoyer mon message
                </button>
              </>
            )}
          </Card>
        ) : (
          <Card className="animate-fade-up">
            <p className="eyebrow text-center">Un mot de {ROLE_LABEL[winner ?? otherRole]}</p>
            {message ? (
              <>
                <blockquote className="mt-4 rounded-2xl border border-rose/25 bg-night-800/40 p-4">
                  <p className="font-display text-[1.5rem] leading-snug text-cream">« {message.text} »</p>
                  <footer className="mt-3 flex items-center justify-end gap-2 text-[0.66rem] uppercase tracking-[0.2em] text-rose/80">
                    <IconHeart className="h-3.5 w-3.5" />
                    {ROLE_LABEL[message.from]}
                  </footer>
                </blockquote>
                <p className="mt-3 text-center text-[0.7rem] leading-relaxed text-cream/45">
                  Gardez ce petit mot au chaud : il est à vous.
                </p>
              </>
            ) : (
              <div className="mt-4 flex flex-col items-center gap-3 rounded-2xl border border-gold/15 bg-night-800/35 p-5 text-center">
                <span className="relative grid h-12 w-12 place-items-center">
                  <span className="absolute inset-0 animate-glow rounded-full bg-[radial-gradient(circle,rgba(237,163,173,0.4),transparent_70%)]" />
                  <IconHeart className="relative h-6 w-6 animate-float-soft text-rose" />
                </span>
                <p className="font-display text-[1.6rem] leading-snug text-cream/90">
                  {ROLE_LABEL[winner ?? otherRole]} vous écrit un mot…
                </p>
                <p className="text-[0.72rem] leading-relaxed text-cream/50">
                  Il s'affichera ici dès son envoi. Si vous vous absentez, vous le retrouverez en revenant dans le salon.
                </p>
              </div>
            )}
          </Card>
        )
      ) : (
        <Card className="animate-fade-up">
          <p className="eyebrow text-center">Notre message commun</p>
          <blockquote className="mt-4 rounded-2xl border border-gold/20 bg-night-800/40 p-5 text-center">
            <IconSparkle className="mx-auto h-5 w-5 text-gold/70" />
            <p className="mt-3 font-display text-[1.65rem] leading-snug text-cream sm:text-[1.8rem]">
              « Deux paires de mains, une seule image : notre photo de Noël est reconstituée. Joyeux Noël, William &
              Nolwenn. »
            </p>
            <footer className="mt-3 text-[0.64rem] uppercase tracking-[0.24em] text-gold/70">— W × N</footer>
          </blockquote>
          <p className="mt-3 text-center text-[0.7rem] leading-relaxed text-cream/45">
            Ce message est le même pour vous deux : il reste affiché jusqu'à la revanche.
          </p>
        </Card>
      )}

      <Divider className="my-1" />

      <div className="flex flex-col gap-2">
        <button type="button" className="btn btn-gold w-full" onClick={rematch} disabled={myRematch}>
          {myRematch ? `En attente de ${ROLE_LABEL[otherRole]}…` : "Revanche"}
        </button>
        <p className="text-center text-[0.68rem] leading-relaxed text-cream/45">
          {myRematch
            ? "La revanche partira dès que l'autre joueur aura cliqué."
            : theirRematch
              ? `${ROLE_LABEL[otherRole]} est prêt(e) pour la revanche : à vous de cliquer.`
              : "La revanche redémarre au choix du mode ; les photos restent disponibles."}
        </p>
        {!myRematch && state.round > 1 ? (
          <Notice tone="info" className="text-center text-[0.72rem]">
            Manche {state.round} terminée. Belles fêtes, William & Nolwenn.
          </Notice>
        ) : null}
      </div>
    </div>
  );
}
