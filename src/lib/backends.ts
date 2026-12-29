import { getSupabaseConfig, type Backend } from "./backend";
import { DemoBackend } from "./localBackend";
import { SupabaseBackend } from "./supabaseBackend";

let singleton: Backend | null = null;

/** Backend actif : Supabase dès qu'une configuration est disponible, sinon démo locale. */
export function getBackend(): Backend {
  if (singleton) return singleton;
  const config = getSupabaseConfig();
  singleton = config ? new SupabaseBackend(config) : new DemoBackend();
  return singleton;
}

export function backendKind(): "supabase" | "demo" {
  return getBackend().kind;
}
