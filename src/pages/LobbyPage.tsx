import { useState } from "react";

import { Card, Divider, IconCopy, Ornament } from "@/components/Theme";
import { other, ROLE_LABEL } from "@/lib/engine";
import { roomLink } from "@/lib/session";
import { PlayerRow, type PageProps } from "./common";

/** Salle d'attente : le code, le lien, et qui est là. */
export function LobbyPage({ state, session, snap }: PageProps) {
  const me = session.role;
  const otherRole = other(me);
  const [copied, setCopied] = useState<"link" | "code" | null>(null);

  const link = roomLink(state.code);
  const theirJoined = state.players[otherRole].joined;
  const theirOnline = snap.online[otherRole];
  const myOnline = snap.online[me];

  const copy = async (text: string, what: "link" | "code") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      window.setTimeout(() => setCopied((current) => (current === what ? null : current)), 2400);
    } catch {
      setCopied(null);
    }
  };

  return (
    <div className="flex flex-1 flex-col justify-center gap-4 pb-6">
      <Card className="animate-fade-up">
        <Ornament label="Salle d'attente" />
        <h1 className="mt-3 text-center text-4xl sm:text-5xl">Le salon est ouvert</h1>
        <p className="mx-auto mt-2 max-w-sm text-center text-sm leading-relaxed text-cream/65">
          Transmettez ce code à {ROLE_LABEL[otherRole]}. Dès que le salon sera complet, le choix du jeu s'ouvrira.
        </p>

        <div className="mt-5 flex items-center justify-center">
          <div className="plate px-5 py-4 font-display text-[2.5rem] leading-none tracking-[0.26em] text-gold-light sm:px-7 sm:text-5xl">
            {state.code}
          </div>
        </div>

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          <button type="button" className="btn btn-gold" onClick={() => void copy(link, "link")}>
            {copied === "link" ? "Lien copié ✓" : "Copier le lien"}
            {copied === "link" ? null : <IconCopy className="h-4 w-4" />}
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => void copy(state.code, "code")}>
            {copied === "code" ? "Code copié ✓" : "Copier le code"}
          </button>
        </div>
        <p className="mt-3 break-all text-center text-[0.64rem] leading-relaxed text-cream/35 select-all">{link}</p>

        <Divider className="my-6" />

        <ul className="space-y-2.5">
          <PlayerRow role={me} tag="Dans le salon" online={myOnline} you />
          <PlayerRow
            role={otherRole}
            tag={theirJoined ? (theirOnline ? "Dans le salon" : "Absent(e) un instant") : "En attente…"}
            online={theirJoined && theirOnline}
            pending={!theirJoined}
          />
        </ul>

        <p className="mt-4 text-center text-[0.68rem] leading-relaxed text-cream/40">
          Le salon reste privé : seuls les deux prénoms peuvent y entrer, et les photos n'en sortent pas.
        </p>
      </Card>
    </div>
  );
}
