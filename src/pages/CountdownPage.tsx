import { useEffect, useRef, useState } from "react";

import { Card, Ornament } from "@/components/Theme";
import { useAudio } from "@/lib/audio";
import { other, ROLE_LABEL } from "@/lib/engine";
import { usePhotoUrl } from "@/lib/usePhoto";
import { PlayerRow, type PageProps } from "./common";

/** Le tracé du départ : la photo se révèle, puis le top départ est donné aux deux joueurs. */
export function CountdownPage({ state, session, now, act, backend, snap }: PageProps) {
  const me = session.role;
  const otherRole = other(me);
  const chime = useAudio().chime;
  const startAt = state.startAt ?? now();

  const [remaining, setRemaining] = useState(() => Math.max(0, startAt - now()));
  const firedRef = useRef(false);
  const lastChimedRef = useRef<number | null>(null);

  useEffect(() => {
    firedRef.current = false;
    const refresh = () => {
      const left = Math.max(0, startAt - now());
      setRemaining(left);
      if (left <= 0 && !firedRef.current) {
        firedRef.current = true;
        act({ type: "tick" });
      }
    };
    refresh();
    const id = window.setInterval(refresh, 100);
    return () => window.clearInterval(id);
  }, [startAt, now, act]);

  const seconds = Math.ceil(remaining / 1000);

  useEffect(() => {
    if (seconds > 0 && seconds <= 3 && lastChimedRef.current !== seconds) {
      lastChimedRef.current = seconds;
      chime("select");
    }
  }, [seconds, chime]);

  const targetOwner = state.mode === "challenge" ? otherRole : (state.sharedPhotoOwner ?? me);
  const targetRev = state.photos[targetOwner]?.rev;
  const url = usePhotoUrl(backend, session, me, targetOwner, targetRev, state.phase, state.mode);

  return (
    <div className="flex flex-1 flex-col justify-center gap-4 pb-6">
      <Card className="animate-fade-up text-center">
        <Ornament label={state.round > 1 ? `Revanche · manche ${state.round}` : "Que la magie commence"} />
        <h1 className="mt-3 text-4xl sm:text-5xl">{seconds > 0 ? "Prêts ?" : "C'est parti…"}</h1>

        <div className="relative mx-auto mt-5 grid h-32 w-32 place-items-center sm:h-40 sm:w-40">
          <div className="absolute inset-0 rounded-full border border-gold/30 bg-[radial-gradient(circle,rgba(232,207,154,0.16),transparent_68%)] shadow-[inset_0_0_40px_rgba(7,21,16,0.8)]" />
          <div className="absolute inset-2 animate-spin-slow rounded-full border border-dashed border-gold/20" />
          <span
            key={seconds}
            className="relative animate-pop font-display text-6xl leading-none text-gold-light tabular-nums sm:text-7xl"
          >
            {Math.max(0, seconds)}
          </span>
        </div>

        <p className="mx-auto mt-5 max-w-sm text-sm leading-relaxed text-cream/70">
          {state.mode === "challenge" ? (
            <>
              Vous allez reconstituer la photo de {ROLE_LABEL[otherRole]}, et {ROLE_LABEL[otherRole]} reconstituera la
              vôtre. Le premier qui termine gagne. Que le plus vif l'emporte !
            </>
          ) : (
            <>
              Un seul plateau, deux paires de mains : vous reconstruisez ensemble la photo de{" "}
              {ROLE_LABEL[targetOwner]}. Regardez-la bien, puis à vous deux !
            </>
          )}
        </p>

        <div className="mx-auto mt-5 w-32 sm:w-40">
          {url ? (
            <img
              src={url}
              alt={state.mode === "challenge" ? `La photo de ${ROLE_LABEL[targetOwner]}` : "La photo du puzzle commun"}
              className="aspect-square w-full rounded-2xl border border-gold/30 object-cover shadow-[0_24px_50px_-28px_rgba(0,0,0,0.95)]"
              draggable={false}
            />
          ) : (
            <div className="grid aspect-square w-full place-items-center rounded-2xl border border-gold/20 bg-night-800/60 text-[0.6rem] uppercase tracking-[0.22em] text-cream/40">
              Photo…
            </div>
          )}
        </div>
        <p className="mt-2.5 text-[0.6rem] font-medium uppercase tracking-[0.24em] text-cream/40">
          {state.mode === "challenge" ? `Photo de ${ROLE_LABEL[targetOwner]}` : "Notre photo commune"}
        </p>

        <ul className="mt-5 grid gap-2 text-left sm:grid-cols-2">
          <PlayerRow role={me} tag="Prêt(e)" online you />
          <PlayerRow role={otherRole} tag={snap.online[otherRole] ? "Prêt(e)" : "Absent(e) un instant"} online={snap.online[otherRole]} />
        </ul>
      </Card>
    </div>
  );
}
