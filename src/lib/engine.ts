/*
 * Moteur de jeu « Morceaux à deux ».
 * Fonctions pures : le même code tourne dans le navigateur (mise à jour optimiste)
 * et sert de référence aux fonctions SQL Supabase (règles serveur).
 */
import type { Action, EnsembleState, Mode, PlayerState, Role, RoomState } from "./types";

export const ROLES: Role[] = ["william", "nolwenn"];
export const ROLE_LABEL: Record<Role, string> = { william: "William", nolwenn: "Nolwenn" };
export const OTHER: Record<Role, Role> = { william: "nolwenn", nolwenn: "william" };
export const COUNTDOWN_MS = 8000;
export const DIFFICULTIES = [6, 7, 8] as const;
export const MODE_LABEL: Record<Mode, string> = { challenge: "Challenge", ensemble: "Puzzle ensemble" };

export const other = (role: Role): Role => OTHER[role];

export function makeRoomCode(): string {
  // Alphabet sans caractères ambigus (pas de O/0, I/1)
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(6);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  let out = "";
  for (let i = 0; i < bytes.length; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

export function newSecret(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function emptyEnsemble(): EnsembleState {
  return { order: null, selected: null, moves: 0, progress: 0, done: false, doneAt: null };
}

function freshPlayer(joined: boolean): PlayerState {
  return { joined, progress: 0, order: null, moves: 0, finishedAt: null, photoRev: null };
}

export function createRoomState(code: string, host: Role, now: number): RoomState {
  return {
    version: 1,
    code,
    createdAt: now,
    round: 1,
    phase: "lobby",
    mode: null,
    difficulty: 6,
    votes: {},
    photos: {},
    sharedOwnerVote: {},
    sharedPhotoOwner: null,
    startAt: null,
    players: {
      william: freshPlayer(host === "william"),
      nolwenn: freshPlayer(host === "nolwenn"),
    },
    ensemble: emptyEnsemble(),
    winner: null,
    finishedAt: null,
    message: null,
    rematch: {},
  };
}

/** Pourcentage de pièces bien placées, arrondi au dixième (100 = résolu). */
export function progressOf(order: number[]): number {
  if (order.length === 0) return 0;
  let ok = 0;
  for (let i = 0; i < order.length; i++) if (order[i] === i) ok++;
  return Math.round((ok / order.length) * 1000) / 10;
}

export function isSolved(order: number[] | null): boolean {
  if (!order || order.length === 0) return false;
  for (let i = 0; i < order.length; i++) if (order[i] !== i) return false;
  return true;
}

/** Mélange de Fisher-Yates, en évitant un plateau presque résolu. */
export function shuffleOrder(count: number): number[] {
  let best: number[] = [];
  let bestProgress = 101;
  for (let attempt = 0; attempt < 24; attempt++) {
    const order = Array.from({ length: count }, (_, i) => i);
    for (let i = count - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    const p = progressOf(order);
    if (p < bestProgress) {
      best = order;
      bestProgress = p;
    }
    if (count > 12 && p <= 6) return order;
  }
  return best;
}

function resetPlayers(players: Record<Role, PlayerState>): Record<Role, PlayerState> {
  return {
    william: freshPlayer(players.william.joined),
    nolwenn: freshPlayer(players.nolwenn.joined),
  };
}

function bothPhotosReady(s: RoomState): boolean {
  for (const r of ROLES) {
    const photo = s.photos[r];
    if (!photo || s.players[r].photoRev !== photo.rev) return false;
  }
  return true;
}

function beginPlaying(s: RoomState, now: number): RoomState {
  const count = s.difficulty * s.difficulty;
  if (s.mode === "challenge") {
    const players = { ...s.players };
    for (const r of ROLES) {
      const order = shuffleOrder(count);
      players[r] = { ...players[r], order, moves: 0, progress: progressOf(order), finishedAt: null };
    }
    return { ...s, phase: "playing", players, startAt: s.startAt ?? now };
  }
  const order = shuffleOrder(count);
  return {
    ...s,
    phase: "playing",
    ensemble: {
      order,
      selected: null,
      moves: 0,
      progress: progressOf(order),
      done: false,
      doneAt: null,
    },
    startAt: s.startAt ?? now,
  };
}

/** Transitions automatiques (accord des deux joueurs, fin du compte à rebours…). */
export function settle(state: RoomState, now: number): RoomState {
  let s = state;

  if (s.phase === "lobby" && s.players.william.joined && s.players.nolwenn.joined) {
    s = { ...s, phase: "mode" };
  }

  if (s.phase === "mode") {
    const w = s.votes.william;
    const n = s.votes.nolwenn;
    if (w && n && w.mode === n.mode && w.difficulty === n.difficulty) {
      s = {
        ...s,
        mode: w.mode,
        difficulty: w.difficulty,
        phase: "upload",
        votes: {},
        sharedOwnerVote: {},
        sharedPhotoOwner: null,
        startAt: null,
        winner: null,
        finishedAt: null,
        message: null,
        rematch: {},
        players: resetPlayers(s.players),
        ensemble: emptyEnsemble(),
      };
    }
  }

  if (s.phase === "upload" && bothPhotosReady(s)) {
    if (s.mode === "challenge") {
      s = { ...s, phase: "countdown", startAt: now + COUNTDOWN_MS };
    } else if (s.mode === "ensemble") {
      const w = s.sharedOwnerVote.william;
      const n = s.sharedOwnerVote.nolwenn;
      if (w && n && w === n) {
        s = { ...s, sharedPhotoOwner: w, phase: "countdown", startAt: now + COUNTDOWN_MS };
      }
    }
  }

  if (s.phase === "countdown" && s.startAt !== null && now >= s.startAt) {
    s = beginPlaying(s, now);
  }

  return s;
}

const validIndex = (v: number, size: number): boolean => Number.isInteger(v) && v >= 0 && v < size;

/** Réducteur : applique une action d'un joueur. Retourne l'état inchangé si l'action est refusée. */
export function reduce(state: RoomState, action: Action, actor: Role, now: number): RoomState {
  const s = state;
  const size = s.difficulty * s.difficulty;

  switch (action.type) {
    case "tick":
      return settle(s, now);

    case "voteMode": {
      if (s.phase !== "mode") return s;
      if (action.mode !== "challenge" && action.mode !== "ensemble") return s;
      if (!DIFFICULTIES.includes(action.difficulty as (typeof DIFFICULTIES)[number])) return s;
      const prev = s.votes[actor];
      if (prev && prev.mode === action.mode && prev.difficulty === action.difficulty) return s;
      return settle(
        { ...s, votes: { ...s.votes, [actor]: { mode: action.mode, difficulty: action.difficulty } } },
        now,
      );
    }

    case "photo": {
      if (s.phase !== "upload") return s;
      if (!Number.isFinite(action.rev) || action.rev <= 0) return s;
      const existing = s.photos[actor];
      const alreadyReady = existing && existing.rev === action.rev && s.players[actor].photoRev === action.rev;
      if (alreadyReady) return s;
      const photo = existing && existing.rev === action.rev ? existing : { rev: action.rev, at: now };
      return settle(
        {
          ...s,
          photos: { ...s.photos, [actor]: photo },
          players: { ...s.players, [actor]: { ...s.players[actor], photoRev: action.rev } },
        },
        now,
      );
    }

    case "votePhoto": {
      if (s.phase !== "upload" || s.mode !== "ensemble") return s;
      if (action.owner !== "william" && action.owner !== "nolwenn") return s;
      if (s.sharedOwnerVote[actor] === action.owner) return s;
      return settle({ ...s, sharedOwnerVote: { ...s.sharedOwnerVote, [actor]: action.owner } }, now);
    }

    case "select": {
      if (s.phase !== "playing" || s.mode !== "ensemble" || s.ensemble.done) return s;
      const sel = s.ensemble.selected;
      if (action.tile === null) {
        if (!sel || sel.by !== actor) return s;
        return { ...s, ensemble: { ...s.ensemble, selected: null } };
      }
      if (!validIndex(action.tile, size)) return s;
      if (sel && sel.by !== actor && sel.tile === action.tile) return s; // verrouillée par l'autre
      if (sel && sel.by === actor && sel.tile === action.tile) {
        return { ...s, ensemble: { ...s.ensemble, selected: null } };
      }
      return { ...s, ensemble: { ...s.ensemble, selected: { by: actor, tile: action.tile, at: now } } };
    }

    case "swap": {
      if (s.phase !== "playing") return s;
      const { a, b } = action;
      if (!validIndex(a, size) || !validIndex(b, size) || a === b) return s;

      if (s.mode === "challenge") {
        const me = s.players[actor];
        if (!me.order || me.finishedAt) return s;
        const order = [...me.order];
        [order[a], order[b]] = [order[b], order[a]];
        const progress = progressOf(order);
        const updated: PlayerState = { ...me, order, moves: me.moves + 1, progress };
        let next: RoomState = { ...s, players: { ...s.players, [actor]: updated } };
        if (progress === 100) {
          next = {
            ...next,
            players: { ...next.players, [actor]: { ...updated, finishedAt: now } },
            winner: actor,
            finishedAt: now,
            phase: "finished",
          };
        }
        return next;
      }

      // Puzzle ensemble : un seul plateau partagé
      const ens = s.ensemble;
      if (!ens.order || ens.done) return s;
      const sel = ens.selected;
      if (sel && sel.by !== actor && (sel.tile === a || sel.tile === b)) return s; // pièce verrouillée
      const order = [...ens.order];
      [order[a], order[b]] = [order[b], order[a]];
      const progress = progressOf(order);
      const solved = progress === 100;
      return {
        ...s,
        ensemble: {
          ...ens,
          order,
          moves: ens.moves + 1,
          progress,
          selected: solved ? null : sel && sel.by === actor ? null : sel,
          done: solved,
          doneAt: solved ? now : null,
        },
        ...(solved ? { phase: "finished" as const, finishedAt: now } : {}),
      };
    }

    case "message": {
      if (s.phase !== "finished" || s.mode !== "challenge") return s;
      if (s.winner !== actor || s.message) return s;
      const text = action.text.trim().slice(0, 500);
      if (text.length === 0) return s;
      return { ...s, message: { from: actor, text, at: now } };
    }

    case "rematch": {
      if (s.phase !== "finished") return s;
      if (s.rematch[actor]) return s;
      const rematch = { ...s.rematch, [actor]: true };
      if (rematch.william && rematch.nolwenn) {
        return {
          ...s,
          round: s.round + 1,
          phase: "mode",
          mode: null,
          votes: {},
          sharedOwnerVote: {},
          sharedPhotoOwner: null,
          startAt: null,
          winner: null,
          finishedAt: null,
          message: null,
          rematch: {},
          players: resetPlayers(s.players),
          ensemble: emptyEnsemble(),
        };
      }
      return { ...s, rematch };
    }

    default:
      return s;
  }
}

/**
 * Règles serveur (miroir de la fonction SQL `room_patch`).
 * - l'heure de fin et le vainqueur sont ceux du serveur, jamais ceux du client ;
 * - le premier commit de fin gagne (« l'heure du serveur départage ») ;
 * - le départ du compte à rebours est fixé par le serveur.
 */
export function applyServerRules(
  prev: RoomState,
  next: RoomState,
  actor: Role,
  now: number,
  startInMs?: number | null,
): RoomState {
  let s: RoomState = { ...next, version: prev.version + 1, code: prev.code, createdAt: prev.createdAt };

  if (typeof startInMs === "number" && startInMs > 0 && s.phase === "countdown") {
    s = { ...s, startAt: now + startInMs };
  }

  if (prev.winner === null && s.winner !== null && s.mode === "challenge") {
    s = { ...s, winner: actor, finishedAt: now, phase: "finished" };
  }
  if (!prev.ensemble.done && s.ensemble.done) {
    s = { ...s, finishedAt: s.finishedAt ?? now, ensemble: { ...s.ensemble, doneAt: now } };
  }
  return s;
}

export function friendlyError(error: unknown): string {
  const raw =
    typeof error === "string"
      ? error
      : error && typeof error === "object" && "message" in error
        ? String((error as { message?: unknown }).message ?? "")
        : "";
  const m = raw.toLowerCase();
  if (!raw) return "Un flocon s'est posé sur la connexion. Réessayez dans un instant.";
  if (m.includes("role_taken"))
    return "Ce rôle est déjà pris dans ce salon. Choisissez l'autre prénom, ou demandez le bon lien.";
  if (m.includes("room_exists")) return "Ce code de salon est déjà utilisé. Réessayez.";
  if (m.includes("room_not_found") || m.includes("not_found") || m.includes("pgrst116"))
    return "Ce salon est introuvable. Vérifiez le code, ou créez un nouveau salon.";
  if (m.includes("forbidden") || m.includes("401") || m.includes("permission"))
    return "Ce salon ne s'ouvre pas depuis cet appareil : le rôle ou le lien n'est pas reconnu.";
  if (m.includes("failed to fetch") || m.includes("networkerror") || m.includes("load failed"))
    return "Pas de réseau : la connexion s'est interrompue. Nous réessayons dès que possible.";
  return "Un petit imprévu est survenu. Réessayez dans un instant.";
}

/**
 * Règle de confidentialité des photos (miroir de `room_photo_get` côté SQL) :
 * - en Challenge, la photo de l'autre reste cachée jusqu'au départ ;
 * - en Puzzle ensemble, les deux photos sont visibles pour choisir celle du plateau.
 */
export function canSeePhoto(s: RoomState, viewer: Role, owner: Role): boolean {
  if (viewer === owner) return true;
  if (s.mode === "ensemble") return true;
  if (s.mode === "challenge") return s.phase === "countdown" || s.phase === "playing" || s.phase === "finished";
  return false;
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatPercent(p: number): string {
  return `${Math.round(p)} %`;
}
