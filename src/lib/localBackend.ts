/*
 * Backend de démonstration (sans configuration Supabase).
 * Le salon vit dans le navigateur (localStorage + BroadcastChannel). Si un seul
 * des deux rôles est occupé par un humain, l'autre est tenu par un joueur simulé
 * (« le robot de Noël ») : tout le parcours reste jouable, y compris en cas de
 * victoire, de défaite et de revanche. Deux onglets du même navigateur peuvent
 * aussi tenir les deux rôles : le robot s'efface alors.
 */
import chaletUrl from "@/assets/chalet.jpg";

import { normalizeCode, type Backend } from "./backend";
import {
  applyServerRules,
  canSeePhoto,
  COUNTDOWN_MS,
  createRoomState,
  makeRoomCode,
  newSecret,
  other,
  reduce,
  ROLES,
  settle,
} from "./engine";
import { squareDataUrlFromUrl } from "./photo";
import type {
  Action,
  BackendKind,
  CommitResult,
  Mode,
  Role,
  RoomState,
  Session,
  Snapshot,
} from "./types";

const STORE_KEY = "mat2.demo.store.v1";
const CHANNEL_NAME = "mat2-demo";
const BOT_PHOTO_REV = 20251225;
const PRESENCE_TTL = 15_000;
const BOT_ROOM_TTL = 22_000;
const MAX_ROOMS = 4;
const MAX_PHOTO_CHARS = 2_600_000;

interface DemoPhoto {
  rev: number;
  dataUrl: string;
}

interface DemoRoom {
  state: RoomState;
  secrets: Partial<Record<Role, string>>;
  photos: Partial<Record<Role, DemoPhoto>>;
}

type DemoStore = Record<string, DemoRoom>;

interface BotMemory {
  sig?: string;
  joinAt?: number;
  modeAt?: number;
  modeEchoAt?: number;
  photoAt?: number;
  photoEchoAt?: number;
  photoVoteAt?: number;
  nextSwapAt?: number;
  nextSelectAt?: number;
  nextBotSwapAt?: number;
  msgAt?: number;
  rematchAt?: number;
}

let memoryStore: DemoStore | null = null;
const presence = new Map<string, Partial<Record<Role, number>>>();
const listeners = new Map<string, Set<() => void>>();
const botMem = new Map<string, BotMemory>();

let broadcast: BroadcastChannel | null = null;

function emitLocal(code: string): void {
  const set = listeners.get(code);
  if (!set) return;
  for (const cb of Array.from(set)) {
    try {
      cb();
    } catch {
      /* un abonné qui échoue ne doit pas bloquer les autres */
    }
  }
}

function notify(code: string): void {
  emitLocal(code);
  try {
    broadcast?.postMessage({ code });
  } catch {
    /* canal fermé */
  }
}

if (typeof BroadcastChannel !== "undefined") {
  try {
    broadcast = new BroadcastChannel(CHANNEL_NAME);
    broadcast.onmessage = (event: MessageEvent) => {
      const code = (event.data as { code?: unknown } | null)?.code;
      if (typeof code === "string") emitLocal(code);
    };
  } catch {
    broadcast = null;
  }
}

function readStore(): DemoStore {
  if (typeof localStorage === "undefined") return memoryStore ?? {};
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoStore;
      memoryStore = parsed;
      return parsed;
    }
  } catch {
    /* stockage corrompu ou indisponible */
  }
  return memoryStore ?? {};
}

function writeStore(store: DemoStore): void {
  memoryStore = store;
  if (typeof localStorage === "undefined") return;
  try {
    const codes = Object.keys(store);
    if (codes.length > MAX_ROOMS) {
      codes
        .sort((a, b) => (store[a]?.state.createdAt ?? 0) - (store[b]?.state.createdAt ?? 0))
        .slice(0, codes.length - MAX_ROOMS)
        .forEach((code) => delete store[code]);
    }
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    /* quota dépassé : l'état reste en mémoire pour la session en cours */
  }
}

function heartbeat(code: string, role: Role): void {
  const current = presence.get(code) ?? {};
  current[role] = Date.now();
  presence.set(code, current);
}

function isHumanActive(code: string, role: Role, ttl: number): boolean {
  const last = presence.get(code)?.[role];
  return typeof last === "number" && Date.now() - last <= ttl;
}

function snapshotFor(code: string, room: DemoRoom): Snapshot {
  const now = Date.now();
  const online = { william: false, nolwenn: false } as Record<Role, boolean>;
  for (const role of ROLES) {
    online[role] =
      isHumanActive(code, role, PRESENCE_TTL) ||
      (room.state.players[role].joined && isHumanActive(code, other(role), BOT_ROOM_TTL));
  }
  return {
    state: room.state,
    serverNow: now,
    online,
    joined: {
      william: room.state.players.william.joined,
      nolwenn: room.state.players.nolwenn.joined,
    },
  };
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    try {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result ?? ""));
      reader.onerror = () => reject(new Error("photo_read_failed"));
      reader.readAsDataURL(blob);
    } catch (error) {
      reject(error instanceof Error ? error : new Error("photo_read_failed"));
    }
  });
}

let botPhotoPromise: Promise<string | null> | null = null;

function getBotPhoto(): Promise<string | null> {
  if (!botPhotoPromise) botPhotoPromise = squareDataUrlFromUrl(chaletUrl, 900, 0.82);
  return botPhotoPromise;
}

const BOT_MESSAGES = [
  "Tu as perdu la partie… mais tu gardes tout mon cœur. Joyeux Noël, mon amour.",
  "Ce soir, le plus beau cadeau n'était pas l'image : c'était de te savoir là, tout près.",
  "Je t'ai battu(e) à ce petit jeu. Promis, je te laisse gagner au prochain… ou presque.",
  "Nos deux morceaux se sont retrouvés, comme nos deux cœurs sous la neige. Joyeux Noël.",
  "Même à travers l'écran, c'est toi que je regardais. À très vite, mon étoile.",
];

function botMessage(): string {
  return BOT_MESSAGES[Math.floor(Math.random() * BOT_MESSAGES.length)];
}

/** Une paire (i, p) qui place la pièce i à sa bonne place, sans toucher aux pièces interdites. */
function pickHelpfulSwap(order: number[], prefer: number | null, forbidden: number[]): [number, number] | null {
  const n = order.length;
  const blocked = (i: number) => forbidden.indexOf(i) !== -1;
  const candidates: number[] = [];
  for (let i = 0; i < n; i++) {
    if (order[i] === i || blocked(i)) continue;
    const p = order.indexOf(i);
    if (p !== i && !blocked(p)) candidates.push(i);
  }
  const movable = Array.from({ length: n }, (_, i) => i).filter((i) => order[i] !== i && !blocked(i));
  if (candidates.length === 0) {
    if (movable.length >= 2) return [movable[0], movable[1]];
    const any = Array.from({ length: n }, (_, i) => i).filter((i) => !blocked(i));
    return any.length >= 2 ? [any[0], any[1]] : null;
  }
  const i =
    prefer !== null && candidates.indexOf(prefer) !== -1
      ? prefer
      : candidates[Math.floor(Math.random() * candidates.length)];
  const p = order.indexOf(i);
  if (p === i || blocked(p)) return null;
  return [i, p];
}

function pickTile(order: number[], forbidden: number[]): number | null {
  const n = order.length;
  const blocked = (i: number) => forbidden.indexOf(i) !== -1;
  const candidates: number[] = [];
  for (let i = 0; i < n; i++) {
    if (order[i] === i || blocked(i)) continue;
    if (!blocked(order.indexOf(i))) candidates.push(i);
  }
  const pool = candidates.length > 0 ? candidates : Array.from({ length: n }, (_, i) => i).filter((i) => !blocked(i));
  if (pool.length === 0) return null;
  return pool[Math.floor(Math.random() * pool.length)];
}

function botSwapDelay(difficulty: number): number {
  const base = 2600 - difficulty * 120; // 6 → 1880 ms, 8 → 1640 ms
  const jitter = 0.8 + Math.random() * 0.5;
  const pause = Math.random() < 0.12 ? 2200 : 0; // petites distractions
  return base * jitter + pause;
}

function getBotMem(code: string): BotMemory {
  let mem = botMem.get(code);
  if (!mem) {
    mem = {};
    botMem.set(code, mem);
  }
  return mem;
}

function resetPhaseTimers(mem: BotMemory, sig: string): void {
  if (mem.sig === sig) return;
  mem.sig = sig;
  delete mem.modeAt;
  delete mem.modeEchoAt;
  delete mem.photoAt;
  delete mem.photoEchoAt;
  delete mem.photoVoteAt;
  delete mem.nextSwapAt;
  delete mem.nextSelectAt;
  delete mem.nextBotSwapAt;
  delete mem.msgAt;
  delete mem.rematchAt;
}

export class DemoBackend implements Backend {
  readonly kind: BackendKind = "demo";

  private loop: number | null = null;

  private ensureLoop(): void {
    if (this.loop !== null || typeof window === "undefined") return;
    this.loop = window.setInterval(() => this.tickAll(), 400);
  }

  async createRoom(role: Role): Promise<Session> {
    const store = readStore();
    let code = makeRoomCode();
    let guard = 0;
    while (store[code] && guard++ < 12) code = makeRoomCode();
    const secret = newSecret();
    store[code] = { state: createRoomState(code, role, Date.now()), secrets: { [role]: secret }, photos: {} };
    writeStore(store);
    heartbeat(code, role);
    notify(code);
    this.ensureLoop();
    return { code, role, secret };
  }

  async joinRoom(role: Role, rawCode: string, existingSecret?: string): Promise<Session> {
    const code = normalizeCode(rawCode);
    if (code.length < 4) throw new Error("room_not_found");
    const store = readStore();
    let room = store[code];
    const secret = existingSecret ?? newSecret();
    if (!room) {
      if (existingSecret) throw new Error("room_not_found");
      room = { state: createRoomState(code, role, Date.now()), secrets: { [role]: secret }, photos: {} };
      store[code] = room;
    } else {
      const owner = room.secrets[role];
      if (owner && owner !== secret) throw new Error("role_taken");
      room.secrets[role] = secret;
      if (!room.state.players[role].joined) {
        room.state = {
          ...room.state,
          version: room.state.version + 1,
          players: {
            ...room.state.players,
            [role]: { ...room.state.players[role], joined: true },
          },
        };
      }
    }
    writeStore(store);
    heartbeat(code, role);
    notify(code);
    this.ensureLoop();
    return { code, role, secret };
  }

  async fetch(session: Session): Promise<Snapshot> {
    const room = readStore()[session.code];
    if (!room) throw new Error("room_not_found");
    if (room.secrets[session.role] !== session.secret) throw new Error("forbidden");
    heartbeat(session.code, session.role);
    return snapshotFor(session.code, room);
  }

  async commit(
    session: Session,
    next: RoomState,
    opts: { version: number; startInMs?: number },
  ): Promise<CommitResult> {
    const store = readStore();
    const room = store[session.code];
    if (!room) throw new Error("room_not_found");
    if (room.secrets[session.role] !== session.secret) throw new Error("forbidden");
    heartbeat(session.code, session.role);
    if (room.state.version !== opts.version) {
      return { snap: snapshotFor(session.code, room), applied: false };
    }
    room.state = applyServerRules(room.state, next, session.role, Date.now(), opts.startInMs);
    writeStore(store);
    notify(session.code);
    return { snap: snapshotFor(session.code, room), applied: true };
  }

  async uploadPhoto(session: Session, rev: number, blob: Blob): Promise<void> {
    const store = readStore();
    const room = store[session.code];
    if (!room) throw new Error("room_not_found");
    if (room.secrets[session.role] !== session.secret) throw new Error("forbidden");
    const dataUrl = await blobToDataUrl(blob);
    if (!dataUrl || dataUrl.length > MAX_PHOTO_CHARS) throw new Error("photo_too_large");
    room.photos[session.role] = { rev, dataUrl };
    writeStore(store);
    notify(session.code);
  }

  async photoUrl(session: Session, actor: Role, owner: Role, rev: number): Promise<string | null> {
    const room = readStore()[session.code];
    if (!room) return null;
    if (room.secrets[session.role] !== session.secret) return null;
    if (!canSeePhoto(room.state, actor, owner)) return null;
    const photo = room.photos[owner];
    if (!photo || photo.rev !== rev) return null;
    return photo.dataUrl;
  }

  subscribe(session: Session, onChange: () => void): () => void {
    let set = listeners.get(session.code);
    if (!set) {
      set = new Set();
      listeners.set(session.code, set);
    }
    set.add(onChange);
    return () => {
      const current = listeners.get(session.code);
      current?.delete(onChange);
      if (current && current.size === 0) listeners.delete(session.code);
    };
  }

  leave(_session: Session): void {
    /* La présence expire d'elle-même. */
  }

  /* ------------------------------------------------------------------ */
  /* Robot de Noël : tient le rôle laissé libre par les humains.          */
  /* ------------------------------------------------------------------ */

  private tickAll(): void {
    if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
    const store = readStore();
    for (const code of Object.keys(store)) this.drive(code);
  }

  private drive(code: string): void {
    const now = Date.now();
    const humans = ROLES.filter((r) => isHumanActive(code, r, BOT_ROOM_TTL));
    if (humans.length === 0 || humans.length === 2) return;
    const human = humans[0];
    const bot = other(human);

    const room = readStore()[code];
    if (!room) return;
    const s = room.state;
    const mem = getBotMem(code);

    if (!s.players[bot].joined) {
      if (mem.joinAt === undefined) {
        mem.joinAt = now + 3200;
        return;
      }
      if (now >= mem.joinAt) this.botJoin(code, bot);
      return;
    }

    // Laisse le temps faire son œuvre (lobby → mode, fin du compte à rebours…)
    if (settle(s, now) !== s) {
      this.botAct(code, bot, { type: "tick" });
      return;
    }

    resetPhaseTimers(mem, `${s.phase}|${s.mode ?? "-"}|${s.difficulty}|${s.round}`);

    switch (s.phase) {
      case "mode": {
        const humanVote = s.votes[human];
        const botVote = s.votes[bot];
        if (humanVote) {
          const same =
            botVote && botVote.mode === humanVote.mode && botVote.difficulty === humanVote.difficulty;
          if (!same) {
            if (mem.modeEchoAt === undefined) mem.modeEchoAt = now + 1300;
            else if (now >= mem.modeEchoAt) {
              mem.modeEchoAt = undefined;
              this.botAct(code, bot, { type: "voteMode", mode: humanVote.mode, difficulty: humanVote.difficulty });
            }
          }
        } else if (!botVote) {
          if (mem.modeAt === undefined) mem.modeAt = now + 6000;
          else if (now >= mem.modeAt) {
            mem.modeAt = undefined;
            const mode: Mode = Math.random() < 0.55 ? "challenge" : "ensemble";
            this.botAct(code, bot, { type: "voteMode", mode, difficulty: 6 });
          }
        }
        return;
      }

      case "upload": {
        const ready = (r: Role) => {
          const photo = s.photos[r];
          return Boolean(photo && s.players[r].photoRev === photo.rev);
        };
        if (!ready(bot)) {
          if (mem.photoAt === undefined) mem.photoAt = now + 2600;
          else if (now >= mem.photoAt) {
            mem.photoAt = undefined;
            void this.ensureBotPhoto(code, bot).then((ok) => {
              if (ok) this.botAct(code, bot, { type: "photo", rev: BOT_PHOTO_REV });
            });
          }
          return;
        }
        if (s.mode === "ensemble") {
          const hv = s.sharedOwnerVote[human];
          const bv = s.sharedOwnerVote[bot];
          if (hv) {
            if (bv !== hv) {
              if (mem.photoEchoAt === undefined) mem.photoEchoAt = now + 1400;
              else if (now >= mem.photoEchoAt) {
                mem.photoEchoAt = undefined;
                this.botAct(code, bot, { type: "votePhoto", owner: hv });
              }
            }
          } else if (!bv) {
            if (mem.photoVoteAt === undefined) mem.photoVoteAt = now + 4200;
            else if (now >= mem.photoVoteAt) {
              mem.photoVoteAt = undefined;
              this.botAct(code, bot, { type: "votePhoto", owner: Math.random() < 0.6 ? human : bot });
            }
          }
        }
        return;
      }

      case "playing": {
        if (s.mode === "challenge") {
          const me = s.players[bot];
          if (!me.order || me.finishedAt) return;
          if (mem.nextSwapAt === undefined) {
            mem.nextSwapAt = now + 1400;
            return;
          }
          if (now < mem.nextSwapAt) return;
          mem.nextSwapAt = now + botSwapDelay(s.difficulty);
          const pair = pickHelpfulSwap(me.order, null, []);
          if (pair) this.botAct(code, bot, { type: "swap", a: pair[0], b: pair[1] });
          return;
        }

        const ens = s.ensemble;
        if (!ens.order || ens.done) return;
        const sel = ens.selected;
        const humanTile = sel && sel.by === human ? sel.tile : null;
        const forbidden = humanTile === null ? [] : [humanTile];

        if (sel && sel.by === bot) {
          if (mem.nextBotSwapAt === undefined) mem.nextBotSwapAt = now + 950;
          else if (now >= mem.nextBotSwapAt) {
            mem.nextBotSwapAt = undefined;
            const pair = pickHelpfulSwap(ens.order, sel.tile, forbidden);
            if (pair) this.botAct(code, bot, { type: "swap", a: pair[0], b: pair[1] });
            else this.botAct(code, bot, { type: "select", tile: null });
          }
          return;
        }

        if (mem.nextSelectAt === undefined) mem.nextSelectAt = now + 2300;
        else if (now >= mem.nextSelectAt) {
          mem.nextSelectAt = undefined;
          const tile = pickTile(ens.order, forbidden);
          if (tile !== null) this.botAct(code, bot, { type: "select", tile });
        }
        return;
      }

      case "finished": {
        const partnerReady = Boolean(s.rematch[human]);
        if (s.mode === "challenge" && s.winner === bot && !s.message) {
          if (mem.msgAt === undefined) mem.msgAt = now + 3500;
          else if (now >= mem.msgAt) {
            mem.msgAt = undefined;
            this.botAct(code, bot, { type: "message", text: botMessage() });
          }
          return;
        }
        if (partnerReady && !s.rematch[bot]) {
          if (mem.rematchAt === undefined) mem.rematchAt = now + 1500;
          else if (now >= mem.rematchAt) {
            mem.rematchAt = undefined;
            this.botAct(code, bot, { type: "rematch" });
          }
        }
        return;
      }

      default:
        return;
    }
  }

  private botJoin(code: string, bot: Role): void {
    const store = readStore();
    const room = store[code];
    if (!room || room.state.players[bot].joined) return;
    room.state = {
      ...room.state,
      version: room.state.version + 1,
      players: { ...room.state.players, [bot]: { ...room.state.players[bot], joined: true } },
    };
    writeStore(store);
    notify(code);
  }

  private botAct(code: string, bot: Role, action: Action): void {
    const store = readStore();
    const room = store[code];
    if (!room) return;
    const now = Date.now();
    const prev = room.state;
    const next = settle(reduce(prev, action, bot, now), now);
    if (next === prev) return;
    const startInMs = prev.phase !== "countdown" && next.phase === "countdown" ? COUNTDOWN_MS : undefined;
    room.state = applyServerRules(prev, next, bot, now, startInMs);
    writeStore(store);
    notify(code);
  }

  private async ensureBotPhoto(code: string, bot: Role): Promise<boolean> {
    const room = readStore()[code];
    if (!room) return false;
    if (room.photos[bot]?.rev === BOT_PHOTO_REV) return true;
    const dataUrl = await getBotPhoto();
    if (!dataUrl) return false;
    const store = readStore();
    const fresh = store[code];
    if (!fresh) return false;
    fresh.photos[bot] = { rev: BOT_PHOTO_REV, dataUrl };
    writeStore(store);
    notify(code);
    return true;
  }
}
