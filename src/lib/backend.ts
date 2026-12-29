import type { BackendKind, CommitResult, Role, RoomState, Session, Snapshot } from "./types";

/** Contrat commun aux deux backends : Supabase (deux appareils) et démo (salon local). */
export interface Backend {
  readonly kind: BackendKind;
  createRoom(role: Role): Promise<Session>;
  joinRoom(role: Role, code: string, existingSecret?: string): Promise<Session>;
  fetch(session: Session): Promise<Snapshot>;
  commit(
    session: Session,
    next: RoomState,
    opts: { version: number; startInMs?: number },
  ): Promise<CommitResult>;
  uploadPhoto(session: Session, rev: number, blob: Blob): Promise<void>;
  photoUrl(session: Session, actor: Role, owner: Role, rev: number): Promise<string | null>;
  subscribe(session: Session, onChange: () => void): () => void;
  leave(session: Session): void;
}

export interface SupabaseConfig {
  url: string;
  anonKey: string;
  /** true si la configuration vient du navigateur (réglage local) */
  local?: boolean;
}

const CONFIG_KEY = "mat2.supabase.config.v1";

function cleanUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

export function isLikelySupabaseConfig(url: string, key: string): boolean {
  const u = cleanUrl(url);
  return /^https:\/\/[a-z0-9-]+\.supabase\.(co|in)$/i.test(u) && key.trim().length > 40;
}

export function readStoredSupabaseConfig(): SupabaseConfig | null {
  if (typeof localStorage === "undefined") return null;
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SupabaseConfig>;
    if (parsed.url && parsed.anonKey && isLikelySupabaseConfig(parsed.url, parsed.anonKey)) {
      return { url: cleanUrl(parsed.url), anonKey: parsed.anonKey.trim(), local: true };
    }
  } catch {
    /* configuration locale illisible : on l'ignore */
  }
  return null;
}

export function storeSupabaseConfig(url: string, anonKey: string): SupabaseConfig {
  const config: SupabaseConfig = { url: cleanUrl(url), anonKey: anonKey.trim(), local: true };
  if (typeof localStorage !== "undefined") {
    localStorage.setItem(CONFIG_KEY, JSON.stringify({ url: config.url, anonKey: config.anonKey }));
  }
  return config;
}

export function clearStoredSupabaseConfig(): void {
  if (typeof localStorage !== "undefined") localStorage.removeItem(CONFIG_KEY);
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const stored = readStoredSupabaseConfig();
  if (stored) return stored;
  const env = import.meta.env as Record<string, string | undefined>;
  const url = env.VITE_SUPABASE_URL?.trim();
  const key = env.VITE_SUPABASE_ANON_KEY?.trim();
  if (url && key && isLikelySupabaseConfig(url, key)) {
    return { url: cleanUrl(url), anonKey: key };
  }
  return null;
}

export function normalizeCode(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 12);
}
