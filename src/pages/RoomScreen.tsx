import type { ReactNode } from "react";

import { Shell } from "@/components/Theme";
import type { Backend } from "@/lib/backend";
import { useRoom } from "@/lib/useRoom";
import type { Session } from "@/lib/types";
import { ChallengeGamePage } from "./ChallengeGame";
import { CountdownPage } from "./CountdownPage";
import { EnsembleGamePage } from "./EnsembleGame";
import { LobbyPage } from "./LobbyPage";
import { ModePage } from "./ModePage";
import { ResultPage } from "./ResultPage";
import { ErrorPanel, LoadingPanel } from "./StatusPages";
import { UploadPage } from "./UploadPage";
import { Notice, type PageProps } from "./common";

/** Le salon : choisit la page à afficher selon la phase et l'humeur de la soirée. */
export function RoomScreen({
  backend,
  session,
  onExit,
}: {
  backend: Backend;
  session: Session;
  onExit: () => void;
}) {
  const api = useRoom(backend, session);
  const { snap, error, loading } = api;
  const state = snap?.state ?? null;

  if (!snap || !state) {
    return (
      <Shell code={session.code} onExit={onExit} demo={backend.kind === "demo"}>
        {error ? (
          <ErrorPanel message={error} onRetry={() => void api.refresh()}>
            <button type="button" className="btn btn-ghost w-full" onClick={onExit}>
              Retour à l'accueil
            </button>
          </ErrorPanel>
        ) : (
          <LoadingPanel label={loading ? "On allume les guirlandes…" : "Un instant…"} />
        )}
      </Shell>
    );
  }

  const props: PageProps = {
    api,
    session,
    state,
    snap,
    backend,
    act: api.act,
    now: api.now,
  };

  let content: ReactNode;
  switch (state.phase) {
    case "lobby":
      content = <LobbyPage {...props} />;
      break;
    case "mode":
      content = <ModePage {...props} />;
      break;
    case "upload":
      content = <UploadPage {...props} />;
      break;
    case "countdown":
      content = <CountdownPage {...props} />;
      break;
    case "playing":
      content = state.mode === "ensemble" ? <EnsembleGamePage {...props} /> : <ChallengeGamePage {...props} />;
      break;
    default:
      content = <ResultPage {...props} />;
      break;
  }

  return (
    <Shell
      code={session.code}
      onExit={onExit}
      demo={backend.kind === "demo"}
      wide={state.phase === "mode"}
    >
      {error ? (
        <Notice tone="error" className="mb-3 flex items-center justify-between gap-3">
          <span className="min-w-0 flex-1">{error}</span>
          <button
            type="button"
            onClick={() => void api.refresh()}
            className="shrink-0 rounded-full border border-rose/40 px-3 py-1 text-[0.6rem] font-medium uppercase tracking-[0.16em] text-rose"
          >
            Réessayer
          </button>
        </Notice>
      ) : null}
      {content}
    </Shell>
  );
}
