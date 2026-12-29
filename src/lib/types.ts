/* Types partagés entre le moteur de jeu, les backends et l'interface. */

export type Role = "william" | "nolwenn";
export type Mode = "challenge" | "ensemble";
export type Phase = "lobby" | "mode" | "upload" | "countdown" | "playing" | "finished";

export interface PhotoMeta {
  /** identifiant de version de la photo (horodatage côté client) */
  rev: number;
  at: number;
}

export interface PlayerState {
  joined: boolean;
  /** avancement de son propre plateau en mode Challenge (0 → 100) */
  progress: number;
  /** ordre des pièces de son plateau (Challenge uniquement) */
  order: number[] | null;
  moves: number;
  finishedAt: number | null;
  /** version de la photo que ce joueur a envoyée pour la manche en cours */
  photoRev: number | null;
}

export interface EnsembleState {
  order: number[] | null;
  /** pièce tenue par un joueur : visible et verrouillée pour l'autre */
  selected: { by: Role; tile: number; at: number } | null;
  moves: number;
  progress: number;
  done: boolean;
  doneAt: number | null;
}

export interface ModeVote {
  mode: Mode;
  difficulty: number;
}

export interface Message {
  from: Role;
  text: string;
  at: number;
}

export interface RoomState {
  version: number;
  code: string;
  createdAt: number;
  round: number;
  phase: Phase;
  mode: Mode | null;
  difficulty: number;
  votes: Partial<Record<Role, ModeVote>>;
  photos: Partial<Record<Role, PhotoMeta>>;
  sharedOwnerVote: Partial<Record<Role, Role>>;
  sharedPhotoOwner: Role | null;
  startAt: number | null;
  players: Record<Role, PlayerState>;
  ensemble: EnsembleState;
  winner: Role | null;
  finishedAt: number | null;
  message: Message | null;
  rematch: Partial<Record<Role, boolean>>;
}

export type Action =
  | { type: "tick" }
  | { type: "voteMode"; mode: Mode; difficulty: number }
  | { type: "photo"; rev: number }
  | { type: "votePhoto"; owner: Role }
  | { type: "swap"; a: number; b: number }
  | { type: "select"; tile: number | null }
  | { type: "message"; text: string }
  | { type: "rematch" };

export interface Session {
  code: string;
  role: Role;
  secret: string;
}

export interface Snapshot {
  state: RoomState;
  /** heure du serveur (ms) au moment de la réponse */
  serverNow: number;
  online: Record<Role, boolean>;
  joined: Record<Role, boolean>;
}

export interface CommitResult {
  snap: Snapshot;
  applied: boolean;
}

export type BackendKind = "supabase" | "demo";
