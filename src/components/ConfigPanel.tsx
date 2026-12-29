import { useState } from "react";

import { IconSparkle } from "@/components/Theme";
import {
  clearStoredSupabaseConfig,
  getSupabaseConfig,
  isLikelySupabaseConfig,
  readStoredSupabaseConfig,
  storeSupabaseConfig,
} from "@/lib/backend";

/**
 * Réglage à chaud de Supabase : la version hébergée de l'application (un seul
 * fichier HTML) peut ainsi être reliée à un projet Supabase sans reconstruction.
 */
export function ConfigPanel({ onClose }: { onClose: () => void }) {
  const stored = readStoredSupabaseConfig();
  const current = getSupabaseConfig();
  const [url, setUrl] = useState(stored?.url ?? current?.url ?? "");
  const [key, setKey] = useState(stored?.anonKey ?? current?.anonKey ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (!isLikelySupabaseConfig(url, key)) {
      setError(
        "URL attendue : https://votre-projet.supabase.co — et la clé « anon public » (une longue chaîne commençant par eyJ…).",
      );
      return;
    }
    storeSupabaseConfig(url, key);
    window.location.reload();
  };

  const clear = () => {
    clearStoredSupabaseConfig();
    window.location.reload();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-night-950/80 p-4 backdrop-blur-sm sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-label="Configuration Supabase"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="glass max-h-[88dvh] w-full max-w-lg animate-fade-up overflow-y-auto p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Deux appareils, un seul salon</p>
            <h2 className="mt-1 text-3xl">Configuration Supabase</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="rounded-full border border-gold/25 px-3 py-1.5 text-sm text-cream/70 transition hover:border-gold/60 hover:text-cream"
          >
            ✕
          </button>
        </div>

        <p className="mt-3 text-sm leading-relaxed text-cream/70">
          Renseignez ici l'URL et la clé publique de votre projet Supabase pour jouer à deux appareils, sur des réseaux
          différents. Les clés restent dans ce navigateur et ne sont jamais envoyées ailleurs.
        </p>

        <label className="mt-5 block text-[0.68rem] font-medium uppercase tracking-[0.22em] text-gold/80" htmlFor="sb-url">
          URL du projet
        </label>
        <input
          id="sb-url"
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://xxxxxxxxxxxx.supabase.co"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
          className="mt-2 w-full rounded-2xl border border-gold/25 bg-night-900/60 px-4 py-3 text-base text-cream placeholder:text-cream/25 focus:border-gold/60 focus:outline-none"
        />

        <label className="mt-4 block text-[0.68rem] font-medium uppercase tracking-[0.22em] text-gold/80" htmlFor="sb-key">
          Clé anon public
        </label>
        <textarea
          id="sb-key"
          value={key}
          onChange={(event) => setKey(event.target.value)}
          placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…"
          rows={3}
          spellCheck={false}
          className="mt-2 w-full resize-none rounded-2xl border border-gold/25 bg-night-900/60 px-4 py-3 font-mono text-[0.08rem] leading-relaxed text-cream placeholder:text-cream/25 focus:border-gold/60 focus:outline-none [font-size:0.8rem]"
        />

        {error ? (
          <p role="alert" className="mt-4 rounded-2xl border border-rose/45 bg-rose/10 px-4 py-3 text-sm text-rose">
            {error}
          </p>
        ) : null}

        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" className="btn btn-gold flex-1" onClick={save}>
            <IconSparkle className="h-4 w-4" />
            Enregistrer et recharger
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Fermer
          </button>
        </div>

        {stored ? (
          <button
            type="button"
            onClick={clear}
            className="mt-3 w-full text-center text-[0.7rem] uppercase tracking-[0.18em] text-rose/70 underline decoration-rose/30 underline-offset-4 transition hover:text-rose"
          >
            Effacer la configuration locale (revenir en démo)
          </button>
        ) : null}

        <div className="mt-5 rounded-2xl border border-gold/15 bg-night-800/40 p-4 text-[0.76rem] leading-relaxed text-cream/55">
          <p className="font-medium text-cream/75">Avant la première connexion</p>
          <p className="mt-1">
            Exécutez <code className="rounded bg-night-950/70 px-1 py-0.5 text-gold/85">supabase/schema.sql</code> puis{" "}
            <code className="rounded bg-night-950/70 px-1 py-0.5 text-gold/85">supabase/storage.sql</code> dans l'éditeur SQL
            de votre projet (détails dans le README). Le temps réel est activé par défaut.
          </p>
        </div>
      </div>
    </div>
  );
}
