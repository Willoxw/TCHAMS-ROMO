import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";

import type { Backend, SupabaseConfig } from "./backend";
import { normalizeCode } from "./backend";
import { makeRoomCode, newSecret, createRoomState } from "./engine";
import type { BackendKind, CommitResult, Role, RoomState, Session, Snapshot } from "./types";

/*
 * Backend Supabase.
 * Toutes les lectures/écritures passent par des fonctions RPC « security definer »
 * (voir supabase/schema.sql) : la clé anon ne donne aucun accès direct aux tables.
 * Les photos vivent dans un bucket privé, sous un chemin préfixé par le secret
 * du joueur ; les URLs signées ne sont délivrées qu'aux membres du salon.
 */

interface RpcPayload {
  state: RoomState;
  serverNow: number | string;
  online?: Partial<Record<Role, boolean>> | null;
  joined?: Partial<Record<Role, boolean>> | null;
  applied?: boolean;
}

export class SupabaseBackend implements Backend {
  readonly kind: BackendKind = "supabase";

  private readonly client: SupabaseClient;
  private readonly channels = new Map<string, RealtimeChannel>();
  private readonly signedUrls = new Map<string, { url: string; expiresAt: number }>();

  constructor(config: SupabaseConfig) {
    this.client = createClient(config.url, config.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      realtime: { params: { eventsPerSecond: 6 } },
    });
  }

  private async rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
    const { data, error } = await this.client.rpc(fn, args);
    if (error) throw new Error(error.message || `rpc:${fn}`);
    return data as T;
  }

  private toSnapshot(payload: RpcPayload): Snapshot {
    const serverNow = Number(payload.serverNow);
    return {
      state: payload.state,
      serverNow: Number.isFinite(serverNow) ? serverNow : Date.now(),
      online: {
        william: Boolean(payload.online?.william),
        nolwenn: Boolean(payload.online?.nolwenn),
      },
      joined: {
        william: Boolean(payload.joined?.william),
        nolwenn: Boolean(payload.joined?.nolwenn),
      },
    };
  }

  private channel(code: string): RealtimeChannel {
    const existing = this.channels.get(code);
    if (existing) return existing;
    const channel = this.client.channel(`mat2-${code}`, {
      config: { broadcast: { self: false }, presence: { key: `mat2-${code}` } },
    });
    this.channels.set(code, channel);
    return channel;
  }

  async createRoom(role: Role): Promise<Session> {
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = makeRoomCode();
      const secret = newSecret();
      const state = createRoomState(code, role, Date.now());
      try {
        await this.rpc("room_create", {
          p_code: code,
          p_role: role,
          p_secret: secret,
          p_state: state,
        });
        return { code, role, secret };
      } catch (error) {
        lastError = error;
        const message = String((error as Error)?.message ?? "").toLowerCase();
        if (message.includes("room_exists")) continue;
        throw error;
      }
    }
    throw lastError instanceof Error ? lastError : new Error("room_exists");
  }

  async joinRoom(role: Role, rawCode: string, existingSecret?: string): Promise<Session> {
    const code = normalizeCode(rawCode);
    if (code.length < 4) throw new Error("room_not_found");
    const secret = existingSecret ?? newSecret();
    await this.rpc("room_join", { p_code: code, p_role: role, p_secret: secret });
    return { code, role, secret };
  }

  async fetch(session: Session): Promise<Snapshot> {
    const payload = await this.rpc<RpcPayload>("room_fetch", {
      p_code: session.code,
      p_secret: session.secret,
    });
    return this.toSnapshot(payload);
  }

  async commit(
    session: Session,
    next: RoomState,
    opts: { version: number; startInMs?: number },
  ): Promise<CommitResult> {
    const payload = await this.rpc<RpcPayload>("room_patch", {
      p_code: session.code,
      p_secret: session.secret,
      p_state: next,
      p_version: opts.version,
      p_start_in_ms: opts.startInMs ?? null,
    });
    const snap = this.toSnapshot(payload);
    const applied = Boolean(payload.applied);
    if (applied) this.ping(session.code);
    return { snap, applied };
  }

  async uploadPhoto(session: Session, rev: number, blob: Blob): Promise<void> {
    const rand = Math.random().toString(36).slice(2, 8);
    const path = `${session.secret}/${session.role}-${rev}-${rand}.jpg`;
    const { error } = await this.client.storage.from("photos").upload(path, blob, {
      contentType: "image/jpeg",
      upsert: false,
      cacheControl: "3600",
    });
    if (error) throw new Error(error.message || "storage_upload_failed");
    await this.rpc("room_photo_save", {
      p_code: session.code,
      p_secret: session.secret,
      p_rev: rev,
      p_path: path,
    });
  }

  async photoUrl(session: Session, _actor: Role, owner: Role, rev: number): Promise<string | null> {
    const path = await this.rpc<string | null>("room_photo_get", {
      p_code: session.code,
      p_secret: session.secret,
      p_owner: owner,
      p_rev: rev,
    });
    if (!path) return null;
    const cached = this.signedUrls.get(path);
    if (cached && cached.expiresAt > Date.now() + 60_000) return cached.url;
    const { data, error } = await this.client.storage.from("photos").createSignedUrl(path, 3600);
    if (error || !data?.signedUrl) {
      throw new Error(error?.message || "storage_sign_failed");
    }
    this.signedUrls.set(path, { url: data.signedUrl, expiresAt: Date.now() + 3_600_000 });
    return data.signedUrl;
  }

  subscribe(session: Session, onChange: () => void): () => void {
    const channel = this.channel(session.code);
    channel.on("broadcast", { event: "ping" }, () => onChange());
    channel.subscribe((status) => {
      if (status === "SUBSCRIBED") onChange();
    });
    return () => {
      const current = this.channels.get(session.code);
      if (current) {
        this.channels.delete(session.code);
        void this.client.removeChannel(current);
      }
    };
  }

  leave(_session: Session): void {
    /* Rien à libérer côté serveur : la présence expire avec le battement de cœur. */
  }

  private ping(code: string): void {
    const channel = this.channel(code);
    try {
      void channel.send({ type: "broadcast", event: "ping", payload: { at: Date.now() } });
    } catch {
      /* Le temps réel est un accélérateur, pas une nécessité : le sondage prend le relais. */
    }
  }
}
