import { useEffect, useRef, useState } from "react";

import type { Backend } from "./backend";
import type { Mode, Phase, Role, Session } from "./types";

/** Charge (et met en cache côté backend) l'URL d'une photo, selon les règles de visibilité. */
export function usePhotoUrl(
  backend: Backend,
  session: Session,
  viewer: Role,
  owner: Role | null | undefined,
  rev: number | null | undefined,
  phase: Phase,
  mode: Mode | null,
): string | null {
  const [url, setUrl] = useState<string | null>(null);
  const lastBase = useRef("");

  const baseKey = `${session.code}|${viewer}|${owner ?? "-"}|${rev ?? 0}`;

  useEffect(() => {
    let alive = true;
    if (!owner || !rev) {
      lastBase.current = "";
      setUrl(null);
      return;
    }
    if (lastBase.current !== baseKey) {
      lastBase.current = baseKey;
      setUrl(null);
    }
    backend
      .photoUrl(session, viewer, owner, rev)
      .then((next) => {
        if (alive) setUrl(next ?? null);
      })
      .catch(() => {
        if (alive) setUrl(null);
      });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backend, baseKey, viewer, owner, rev, phase, mode]);

  return url;
}
