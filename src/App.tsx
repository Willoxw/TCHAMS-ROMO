import { useCallback, useMemo, useState } from "react";

import { Shell } from "@/components/Theme";
import { AudioProvider } from "@/lib/audio";
import type { Backend } from "@/lib/backend";
import { getBackend } from "@/lib/backends";
import { clearSession, codeFromUrl, loadSession, saveSession } from "@/lib/session";
import type { Role, Session } from "@/lib/types";
import { GatePage } from "@/pages/GatePage";
import { LoginPage } from "@/pages/LoginPage";
import { RoomScreen } from "@/pages/RoomScreen";
import { ErrorPanel } from "@/pages/StatusPages";

type Stage =
  | { name: "login" }
  | { name: "gate"; role: Role }
  | { name: "room"; session: Session };

export default function App() {
  return (
    <AudioProvider>
      <Root />
    </AudioProvider>
  );
}

function Root() {
  const backend = useMemo<Backend | null>(() => {
    try {
      return getBackend();
    } catch {
      return null;
    }
  }, []);
  const initialCode = useMemo(() => codeFromUrl(), []);
  const [stage, setStage] = useState<Stage>({ name: "login" });
  const [busyRole, setBusyRole] = useState<Role | null>(null);

  /** Étape 1 : on choisit son prénom. Si un billet d'accès existe, on reprend le salon. */
  const chooseRole = useCallback(
    async (role: Role) => {
      if (!backend || busyRole) return;
      setBusyRole(role);
      try {
        const existing = loadSession(role);
        if (existing) {
          try {
            const session = await backend.joinRoom(role, existing.code, existing.secret);
            saveSession(session);
            setStage({ name: "room", session });
            return;
          } catch {
            clearSession(role);
          }
        }
        setStage({ name: "gate", role });
      } finally {
        setBusyRole(null);
      }
    },
    [backend, busyRole],
  );

  const enterRoom = useCallback((session: Session) => {
    saveSession(session);
    // Le code du lien a rempli son office : on nettoie l'adresse pour les rechargements.
    try {
      window.history.replaceState({}, "", window.location.pathname);
    } catch {
      /* historique indisponible */
    }
    setStage({ name: "room", session });
  }, []);

  const exitRoom = useCallback((role: Role) => {
    clearSession(role);
    setStage({ name: "login" });
  }, []);

  if (!backend) {
    return (
      <Shell>
        <ErrorPanel
          title="L'hiver est en panne"
          message="L'application n'a pas pu s'initialiser. Rechargez la page ; si le problème persiste, la configuration Supabase enregistrée dans ce navigateur est peut-être incomplète."
          onRetry={() => window.location.reload()}
          retryLabel="Recharger la page"
        />
      </Shell>
    );
  }

  if (stage.name === "login") {
    return <LoginPage kind={backend.kind} busyRole={busyRole} onChoose={(role) => void chooseRole(role)} />;
  }

  if (stage.name === "gate") {
    return (
      <GatePage
        role={stage.role}
        backend={backend}
        kind={backend.kind}
        initialCode={initialCode}
        onBack={() => setStage({ name: "login" })}
        onSession={enterRoom}
      />
    );
  }

  return (
    <RoomScreen
      key={`${stage.session.code}|${stage.session.role}`}
      backend={backend}
      session={stage.session}
      onExit={() => exitRoom(stage.session.role)}
    />
  );
}
