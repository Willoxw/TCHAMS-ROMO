import { useState } from "react";

import {
  Card,
  IconArrowLeft,
  IconSparkle,
  InitialBadge,
  Ornament,
  Shell,
} from "@/components/Theme";
import { normalizeCode, type Backend } from "@/lib/backend";
import { friendlyError, other, ROLE_LABEL } from "@/lib/engine";
import type { BackendKind, Role, Session } from "@/lib/types";
import { Notice } from "./common";

/** Créer un salon ou en rejoindre un avec un code (ou un lien). */
export function GatePage({
  role,
  backend,
  kind,
  initialCode,
  onBack,
  onSession,
}: {
  role: Role;
  backend: Backend;
  kind: BackendKind;
  initialCode: string | null;
  onBack: () => void;
  onSession: (session: Session) => void;
}) {
  const [code, setCode] = useState(initialCode ?? "");
  const [busy, setBusy] = useState<"create" | "join" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const name = ROLE_LABEL[role];
  const otherName = ROLE_LABEL[other(role)];

  const create = async () => {
    setBusy("create");
    setError(null);
    try {
      const session = await backend.createRoom(role);
      onSession(session);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setBusy(null);
    }
  };

  const join = async () => {
    const cleaned = normalizeCode(code);
    if (cleaned.length < 4) {
      setError("Entrez le code du salon (6 caractères, lettres et chiffres).");
      return;
    }
    setBusy("join");
    setError(null);
    try {
      const session = await backend.joinRoom(role, cleaned);
      onSession(session);
    } catch (err) {
      const raw = String((err as Error)?.message ?? "").toLowerCase();
      if (raw.includes("role_taken")) {
        setError(
          `Le rôle de ${name} est déjà pris dans ce salon. Choisissez l'autre prénom, ou demandez à ${otherName} de vous envoyer son lien.`,
        );
      } else {
        setError(friendlyError(err));
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <Shell demo={kind === "demo"}>
      <div className="flex flex-1 flex-col justify-center gap-4 pb-6">
        <Card className="animate-fade-up">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-[0.64rem] font-medium uppercase tracking-[0.2em] text-cream/55 transition hover:text-gold-light"
          >
            <IconArrowLeft className="h-3.5 w-3.5" />
            Changer de prénom
          </button>

          <div className="mt-5 flex items-center gap-3.5">
            <InitialBadge role={role} size="lg" />
            <div className="min-w-0">
              <p className="eyebrow">Bonsoir</p>
              <h1 className="mt-0.5 text-4xl leading-none sm:text-5xl">{name}</h1>
            </div>
          </div>

          <p className="mt-4 text-sm leading-relaxed text-cream/70">
            Créez votre salon, puis envoyez le lien à {otherName}. Il n'aura qu'à choisir son prénom et à entrer le code.
            Vous pouvez aussi rejoindre un salon déjà ouvert avec le code reçu.
          </p>

          <button type="button" className="btn btn-gold mt-5 w-full" onClick={create} disabled={busy !== null}>
            <IconSparkle className="h-4 w-4" />
            {busy === "create" ? "On allume les guirlandes…" : "Créer notre salon"}
          </button>

          <Ornament label="ou" className="my-5" />

          <label
            className="block text-center text-[0.64rem] font-medium uppercase tracking-[0.24em] text-gold/75"
            htmlFor="room-code"
          >
            J'ai déjà un code
          </label>
          <div className="mt-2.5 flex items-stretch gap-2">
            <input
              id="room-code"
              value={code}
              onChange={(event) => setCode(normalizeCode(event.target.value))}
              placeholder="K7QM2X"
              autoCapitalize="characters"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              maxLength={12}
              className="min-w-0 flex-1 rounded-full border border-gold/25 bg-night-900/60 px-4 py-3 text-center font-display text-2xl tracking-[0.24em] text-gold-light placeholder:text-cream/20 focus:border-gold/60 focus:outline-none"
            />
            <button type="button" className="btn btn-ghost px-5" onClick={join} disabled={busy !== null}>
              {busy === "join" ? "…" : "Rejoindre"}
            </button>
          </div>
          <p className="mt-2 text-center text-[0.66rem] leading-relaxed text-cream/40">
            Un lien reçu ? Ouvrez-le : le code se remplit tout seul.
          </p>

          {error ? (
            <Notice tone="error" className="mt-4">
              {error}
            </Notice>
          ) : null}

          {kind === "demo" ? (
            <Notice tone="info" className="mt-5 text-[0.74rem]">
              <span className="font-medium text-cream/85">Mode démo.</span> Un seul navigateur : l'autre joueur est simulé
              par le robot de Noël, et un code inconnu crée un salon local. Deux onglets de ce navigateur peuvent aussi
              tenir les deux rôles. Pour deux appareils sur des réseaux différents, renseignez vos clés Supabase.
            </Notice>
          ) : null}
        </Card>
      </div>
    </Shell>
  );
}
