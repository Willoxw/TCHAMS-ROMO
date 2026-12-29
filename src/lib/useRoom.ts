import { useCallback, useEffect, useRef, useState } from "react";

import type { Backend } from "./backend";
import { COUNTDOWN_MS, friendlyError, reduce, settle } from "./engine";
import type { Action, RoomState, Session, Snapshot } from "./types";

export interface RoomApi {
  snap: Snapshot | null;
  error: string | null;
  loading: boolean;
  /** heure estimée du serveur (ms) */
  now: () => number;
  act: (action: Action) => void;
  refresh: () => Promise<void>;
  clearError: () => void;
}

/*
 * Cœur temps réel de l'application.
 * - sondage régulier + notifications temps réel (Supabase Broadcast ou canal local) ;
 * - écritures optimistes sérialisées, avec contrôle de version et rejeu sur conflit ;
 * - transitions automatiques (accord des deux joueurs, fin du compte à rebours).
 */
export function useRoom(backend: Backend, session: Session | null): RoomApi {
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(Boolean(session));

  const sessionRef = useRef<Session | null>(session);
  sessionRef.current = session;

  const snapRef = useRef<Snapshot | null>(null);
  const stateRef = useRef<RoomState | null>(null);
  const receivedRef = useRef<number>(Date.now());
  const pendingRef = useRef(0);
  const queuedRef = useRef<Snapshot | null>(null);
  const epochRef = useRef(0);
  const tickVersionRef = useRef(-1);
  const chainRef = useRef<Promise<void>>(Promise.resolve());
  const debounceRef = useRef<number | null>(null);

  const key = session ? `${session.code}|${session.role}|${session.secret}` : "none";

  const now = useCallback(() => {
    const s = snapRef.current;
    if (!s) return Date.now();
    return s.serverNow + (Date.now() - receivedRef.current);
  }, []);

  const applySnapshot = useCallback((next: Snapshot) => {
    const current = snapRef.current;
    if (current && next.state.version < current.state.version) return;
    snapRef.current = next;
    stateRef.current = next.state;
    receivedRef.current = Date.now();
    setSnap(next);
  }, []);

  const flushQueued = useCallback(() => {
    const queued = queuedRef.current;
    queuedRef.current = null;
    const current = snapRef.current;
    if (queued && pendingRef.current === 0 && (!current || queued.state.version > current.state.version)) {
      applySnapshot(queued);
    }
  }, [applySnapshot]);

  const refresh = useCallback(async () => {
    const s = sessionRef.current;
    if (!s) return;
    const epoch = epochRef.current;
    try {
      const next = await backend.fetch(s);
      if (epoch !== epochRef.current) return;
      if (pendingRef.current > 0) {
        queuedRef.current = next;
        return;
      }
      applySnapshot(next);
      setError(null);
    } catch (err) {
      if (epoch !== epochRef.current) return;
      setError(friendlyError(err));
    } finally {
      if (epoch === epochRef.current) setLoading(false);
    }
  }, [backend, applySnapshot]);

  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;

  const scheduleRefresh = useCallback(() => {
    if (debounceRef.current !== null) return;
    debounceRef.current = window.setTimeout(() => {
      debounceRef.current = null;
      void refreshRef.current();
    }, 140);
  }, []);

  useEffect(() => {
    if (!session) {
      setSnap(null);
      snapRef.current = null;
      stateRef.current = null;
      setLoading(false);
      return;
    }
    epochRef.current += 1;
    const epoch = epochRef.current;
    tickVersionRef.current = -1;
    pendingRef.current = 0;
    queuedRef.current = null;
    chainRef.current = Promise.resolve();
    snapRef.current = null;
    stateRef.current = null;
    setSnap(null);
    setLoading(true);
    setError(null);

    const unsubscribe = backend.subscribe(session, scheduleRefresh);
    void refreshRef.current();

    const poll = window.setInterval(() => {
      if (document.visibilityState !== "hidden") void refreshRef.current();
    }, 1800);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshRef.current();
    };
    const onOnline = () => {
      void refreshRef.current();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("online", onOnline);

    return () => {
      if (epoch === epochRef.current) epochRef.current += 1;
      unsubscribe();
      window.clearInterval(poll);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("online", onOnline);
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
    };
    // Le cycle de vie dépend uniquement du salon et du backend.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, backend]);

  const runAct = useCallback(
    async (action: Action) => {
      const s = sessionRef.current;
      if (!s) return;
      const epoch = epochRef.current;
      for (let attempt = 0; attempt < 4; attempt++) {
        if (epoch !== epochRef.current) return;
        const cur = stateRef.current;
        const base = snapRef.current;
        if (!cur || !base) return;
        const t = now();
        const next = settle(reduce(cur, action, s.role, t), t);
        if (next === cur) return;
        const startInMs = cur.phase !== "countdown" && next.phase === "countdown" ? COUNTDOWN_MS : undefined;

        pendingRef.current += 1;
        const optimistic: Snapshot = { ...base, state: next };
        snapRef.current = optimistic;
        stateRef.current = next;
        setSnap(optimistic);

        try {
          const res = await backend.commit(s, next, { version: cur.version, startInMs });
          pendingRef.current -= 1;
          if (epoch !== epochRef.current) return;
          applySnapshot(res.snap);
          flushQueued();
          if (res.applied) return;
          continue; // conflit de version : on rejoue l'action sur l'état frais
        } catch (err) {
          pendingRef.current -= 1;
          if (epoch !== epochRef.current) return;
          setError(friendlyError(err));
          try {
            const fresh = await backend.fetch(s);
            if (epoch !== epochRef.current) return;
            applySnapshot(fresh);
            flushQueued();
            if (fresh.state.version !== cur.version) return; // notre écriture est peut-être déjà passée
          } catch {
            return;
          }
        }
      }
    },
    [backend, now, applySnapshot, flushQueued],
  );

  const act = useCallback(
    (action: Action) => {
      chainRef.current = chainRef.current.then(() => runAct(action)).catch(() => undefined);
    },
    [runAct],
  );

  // Laisse le temps avancer même si personne ne clique (accord, compte à rebours).
  useEffect(() => {
    if (!snap) return;
    const t = now();
    if (settle(snap.state, t) === snap.state) return;
    if (tickVersionRef.current === snap.state.version) return;
    tickVersionRef.current = snap.state.version;
    act({ type: "tick" });
  }, [snap, now, act]);

  const clearError = useCallback(() => setError(null), []);

  return { snap, error, loading, now, act, refresh, clearError };
}
