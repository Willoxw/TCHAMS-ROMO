import { useState } from "react";

import { ConfigPanel } from "@/components/ConfigPanel";
import {
  Card,
  ChaletBanner,
  IconHeart,
  IconSparkle,
  InitialBadge,
  Ornament,
  Shell,
} from "@/components/Theme";
import { ROLE_LABEL, ROLES } from "@/lib/engine";
import type { BackendKind, Role } from "@/lib/types";
import { cn } from "@/utils/cn";

export function LoginPage({
  kind,
  busyRole,
  onChoose,
}: {
  kind: BackendKind;
  busyRole: Role | null;
  onChoose: (role: Role) => void;
}) {
  const [configOpen, setConfigOpen] = useState(false);
  const year = new Date().getFullYear();

  return (
    <Shell demo={kind === "demo"}>
      <div className="flex flex-1 flex-col justify-center gap-5 pb-6">
        <div className="animate-fade-up text-center">
          <p className="eyebrow">Noël {year} · rien qu'à deux</p>
          <h1 className="mt-3 text-[2.7rem] leading-[0.92] sm:text-6xl">
            Morceaux <span className="text-gold-light">à deux</span>
          </h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-cream/70">
            Une photo chacun, un puzzle à reconstruire… et deux cœurs qui se retrouvent sous la neige.
          </p>
        </div>

        <ChaletBanner height="h-40 sm:h-56" className="animate-fade-up">
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="font-display text-2xl leading-none text-cream sm:text-3xl">Notre soirée d'hiver</p>
              <p className="mt-1 text-[0.62rem] uppercase tracking-[0.24em] text-gold/80 sm:text-[0.68rem]">
                Un salon privé, rien qu'à nous deux
              </p>
            </div>
            <IconSparkle className="hidden h-6 w-6 shrink-0 text-gold/70 sm:block" />
          </div>
        </ChaletBanner>

        <Card className="animate-fade-up">
          <Ornament label="Qui êtes-vous ?" className="mb-5" />
          <div className="grid gap-3 sm:grid-cols-2">
            {ROLES.map((role) => (
              <button
                key={role}
                type="button"
                onClick={() => onChoose(role)}
                disabled={busyRole !== null}
                className={cn(
                  "group relative flex items-center gap-3.5 rounded-2xl border p-4 text-left transition duration-200 active:scale-[0.985] disabled:opacity-60 sm:gap-4",
                  role === "william"
                    ? "border-gold/35 bg-gold/8 hover:border-gold/70 hover:bg-gold/12"
                    : "border-rose/35 bg-rose/8 hover:border-rose/70 hover:bg-rose/12",
                )}
              >
                <InitialBadge role={role} size="lg" />
                <span className="min-w-0 flex-1">
                  <span className="block font-display text-[1.75rem] leading-none text-cream">{ROLE_LABEL[role]}</span>
                  <span className="mt-1.5 block text-[0.62rem] font-medium uppercase tracking-[0.2em] text-cream/50">
                    {busyRole === role ? "Ouverture du salon…" : "Entrer dans la soirée"}
                  </span>
                </span>
                <IconHeart
                  className={cn(
                    "h-5 w-5 shrink-0 transition group-hover:scale-110",
                    role === "william" ? "text-gold/70" : "text-rose/80",
                  )}
                />
              </button>
            ))}
          </div>
          <p className="mt-4 text-center text-[0.72rem] leading-relaxed text-cream/45">
            Pas de prénom à taper, pas de mot de passe : choisissez simplement qui vous êtes.
          </p>
        </Card>

        <p className="mx-auto max-w-md text-center text-[0.7rem] leading-relaxed text-cream/40">
          {kind === "demo" ? (
            <>
              Mode démo : l'autre joueur est simulé dans ce navigateur. Pour jouer à deux appareils, ajoutez vos clés
              Supabase dans{" "}
              <button
                type="button"
                onClick={() => setConfigOpen(true)}
                className="text-gold/80 underline decoration-gold/40 underline-offset-4 transition hover:text-gold-light"
              >
                la configuration
              </button>{" "}
              (mode d'emploi dans le README).
            </>
          ) : (
            <>
              Salon privé, deux places : William et Nolwenn.{" "}
              <button
                type="button"
                onClick={() => setConfigOpen(true)}
                className="text-gold/80 underline decoration-gold/40 underline-offset-4 transition hover:text-gold-light"
              >
                Configuration Supabase
              </button>
            </>
          )}
        </p>
      </div>

      {configOpen ? <ConfigPanel onClose={() => setConfigOpen(false)} /> : null}
    </Shell>
  );
}
