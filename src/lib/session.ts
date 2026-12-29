import type { Role, Session } from "./types";

const PREFIX = "mat2.session.v1.";

export function loadSession(role: Role): Session | null {
  try {
    const raw = localStorage.getItem(PREFIX + role);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<Session>;
    if (
      parsed &&
      typeof parsed.code === "string" &&
      typeof parsed.secret === "string" &&
      (parsed.role === "william" || parsed.role === "nolwenn")
    ) {
      return { code: parsed.code, secret: parsed.secret, role: parsed.role };
    }
  } catch {
    /* billet illisible : on l'oublie */
  }
  return null;
}

export function saveSession(session: Session): void {
  try {
    localStorage.setItem(PREFIX + session.role, JSON.stringify(session));
  } catch {
    /* stockage indisponible (navigation privée) : la session reste en mémoire */
  }
}

export function clearSession(role: Role): void {
  try {
    localStorage.removeItem(PREFIX + role);
  } catch {
    /* rien à faire */
  }
}

export function roomLink(code: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}?salon=${encodeURIComponent(code)}`;
}

export function codeFromUrl(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const code = params.get("salon") ?? params.get("room");
    if (!code) return null;
    const normalized = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    return normalized || null;
  } catch {
    return null;
  }
}
