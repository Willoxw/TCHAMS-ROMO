import {
  createEmptyBoard,
  createInitialRoomState,
  createShuffledTiles,
  startRoomPuzzles,
  type PlayerIndex,
  type PuzzleSize,
  type RoomState,
} from "./puzzle";

/**
 * Couche API locale — réplique fidèle des routes Next.js d'origine
 * (src/app/api/rooms/route.ts, src/app/api/rooms/[code]/route.ts,
 *  src/app/api/rooms/[code]/photos/route.ts).
 *
 * Mêmes validations, mêmes messages d'erreur, mêmes codes de statut.
 * Les salons sont persistés dans localStorage : deux onglets du même
 * navigateur se synchronisent grâce au polling (1,9 s) déjà présent
 * dans le client — la logique du jeu est donc inchangée.
 */

type StoredRoom = {
  code: string;
  state: RoomState;
  imageOne: string | null;
  imageTwo: string | null;
  createdAt: string;
  updatedAt: string;
};

const STORAGE_KEY = "morceaux-a-deux:rooms";

class ApiProblem extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

function readRooms(): Record<string, StoredRoom> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, StoredRoom>;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

function writeRooms(rooms: Record<string, StoredRoom>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms));
  } catch {
    // Stockage plein ou indisponible : le jeu continue en mémoire de session.
  }
}

function generateCode(): string {
  const bytes = new Uint8Array(3);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

function isPlayerIndex(value: unknown): value is PlayerIndex {
  return value === 0 || value === 1;
}

function copyState(state: RoomState): RoomState {
  return {
    ...state,
    players: state.players.map((player) => ({ ...player })) as RoomState["players"],
    boards: state.boards.map((board) => ({
      ...board,
      tiles: [...board.tiles],
      playerMoves: [...board.playerMoves] as [number, number],
    })) as RoomState["boards"],
  };
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

/* POST /api/rooms — création d'un salon */
function createRoom(body: { name?: unknown }): Response {
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 24) : "";
  const state = createInitialRoomState(name || "William");
  const rooms = readRooms();

  for (let attempt = 0; attempt < 4; attempt += 1) {
    const code = generateCode();
    if (rooms[code]) continue;

    const now = new Date().toISOString();
    rooms[code] = { code, state, imageOne: null, imageTwo: null, createdAt: now, updatedAt: now };
    writeRooms(rooms);
    return jsonResponse({ code, state }, 201);
  }

  return jsonResponse({ error: "Impossible de créer le salon." }, 500);
}

/* GET /api/rooms/[code] — lecture d'un salon */
function getRoom(code: string): Response {
  const room = readRooms()[code];
  if (!room) return jsonResponse({ error: "Ce salon n’existe pas." }, 404);
  return jsonResponse({ code: room.code, state: room.state, updatedAt: room.updatedAt });
}

/* GET /api/rooms/[code]/photos — lecture des photos */
function getPhotos(code: string): Response {
  const room = readRooms()[code];
  if (!room) return jsonResponse({ error: "Ce salon n’existe pas." }, 404);
  return jsonResponse({
    images: [room.imageOne, room.imageTwo],
    photoVersion: room.state.photoVersion,
  });
}

/* POST /api/rooms/[code] — actions du salon */
function roomAction(code: string, body: Record<string, unknown>): Response {
  const rooms = readRooms();
  const room = rooms[code];

  try {
    if (!room) throw new ApiProblem("Ce salon n’existe pas.", 404);

    const next = copyState(room.state);
    let imageOne = room.imageOne;
    let imageTwo = room.imageTwo;

    if (body.action === "join") {
      const name = typeof body.name === "string" ? body.name.trim().slice(0, 24) : "";
      if (!name) throw new ApiProblem("Choisis un prénom pour rejoindre la partie.", 400);
      if (next.players[1].joined) throw new ApiProblem("La place de Nolwenn est déjà prise.", 409);
      next.players[1] = { ...next.players[1], name, joined: true };
    } else {
      if (!isPlayerIndex(body.playerIndex)) throw new ApiProblem("Joueur non reconnu.", 400);
      const playerIndex = body.playerIndex;
      if (!next.players[playerIndex].joined) throw new ApiProblem("Rejoins le salon avant de jouer.", 403);

      if (body.action === "upload") {
        if (typeof body.image !== "string" || !/^data:image\/(jpeg|png|webp);base64,/i.test(body.image)) {
          throw new ApiProblem("Choisis une image JPG, PNG ou WebP.", 400);
        }
        if (body.image.length > 1_200_000) {
          throw new ApiProblem("Cette image est trop volumineuse. Essaie une photo plus légère.", 413);
        }

        if (playerIndex === 0) imageOne = body.image;
        else imageTwo = body.image;
        next.players[playerIndex] = { ...next.players[playerIndex], photoReady: true };
        next.photoVersion += 1;

        if (next.players.every((player) => player.joined && player.photoReady) && !next.started) {
          Object.assign(next, startRoomPuzzles(next));
        }
      } else if (body.action === "difficulty") {
        if (playerIndex !== 0) throw new ApiProblem("William peut choisir la difficulté du salon.", 403);
        if (next.started) throw new ApiProblem("Les puzzles ont déjà commencé.", 409);
        if (body.size !== 6 && body.size !== 7 && body.size !== 8) {
          throw new ApiProblem("Choisis une grille de 6, 7 ou 8 pièces de côté.", 400);
        }
        next.size = body.size as PuzzleSize;
      } else if (body.action === "select-image") {
        if (body.imageIndex !== 0 && body.imageIndex !== 1) {
          throw new ApiProblem("Photo introuvable.", 400);
        }
        const imageIndex = body.imageIndex as PlayerIndex;
        if (!next.players[imageIndex].photoReady) throw new ApiProblem("Cette photo n’est pas encore arrivée.", 409);
        next.activeImage = imageIndex;
      } else if (body.action === "move") {
        if (!next.started) throw new ApiProblem("Le puzzle démarre quand vos deux photos sont prêtes.", 409);
        if (body.imageIndex !== 0 && body.imageIndex !== 1) throw new ApiProblem("Photo introuvable.", 400);

        const imageIndex = body.imageIndex as PlayerIndex;
        const from = body.from;
        const to = body.to;
        const board = next.boards[imageIndex];
        const count = next.size * next.size;

        if (!Number.isInteger(from) || !Number.isInteger(to) || (from as number) < 0 || (to as number) < 0 || (from as number) >= count || (to as number) >= count) {
          throw new ApiProblem("Déplacement invalide.", 400);
        }
        if (board.solved) throw new ApiProblem("Ce puzzle est déjà terminé.", 409);
        if (from === to) return jsonResponse({ state: next });

        const tiles = [...board.tiles];
        [tiles[from as number], tiles[to as number]] = [tiles[to as number], tiles[from as number]];
        const playerMoves: [number, number] = [...board.playerMoves] as [number, number];
        playerMoves[playerIndex] += 1;
        next.boards[imageIndex] = {
          ...board,
          tiles,
          playerMoves,
          moves: board.moves + 1,
          solved: tiles.every((tile, index) => tile === index),
        };
      } else if (body.action === "reset") {
        if (!next.started) throw new ApiProblem("Le puzzle n’a pas encore commencé.", 409);
        if (body.imageIndex !== 0 && body.imageIndex !== 1) throw new ApiProblem("Photo introuvable.", 400);
        const imageIndex = body.imageIndex as PlayerIndex;
        next.boards[imageIndex] = { ...createEmptyBoard(), tiles: createShuffledTiles(next.size) };
      } else {
        throw new ApiProblem("Action inconnue.", 400);
      }
    }

    const updated: StoredRoom = {
      ...room,
      state: next,
      updatedAt: new Date().toISOString(),
    };
    if (body.action === "upload") {
      if (body.playerIndex === 0) updated.imageOne = imageOne;
      if (body.playerIndex === 1) updated.imageTwo = imageTwo;
    }
    rooms[code] = updated;
    writeRooms(rooms);

    return jsonResponse({ state: next });
  } catch (error) {
    if (error instanceof ApiProblem) {
      return jsonResponse({ error: error.message }, error.status);
    }
    return jsonResponse({ error: "L’action n’a pas pu être synchronisée." }, 500);
  }
}

/**
 * Remplacement direct de `fetch` : même signature, mêmes réponses.
 * Le client n'a donc pas à changer sa logique d'un iota.
 */
export async function apiFetch(input: string, init?: RequestInit): Promise<Response> {
  const url = new URL(input, window.location.origin);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const method = (init?.method ?? "GET").toUpperCase();

  let body: Record<string, unknown> = {};
  if (init?.body && typeof init.body === "string") {
    try {
      body = JSON.parse(init.body) as Record<string, unknown>;
    } catch {
      body = {};
    }
  }

  const segments = path.split("/").filter(Boolean);

  // POST /api/rooms
  if (method === "POST" && segments.length === 2 && segments[0] === "api" && segments[1] === "rooms") {
    return createRoom(body);
  }

  // /api/rooms/[code] et /api/rooms/[code]/photos
  if (segments.length >= 3 && segments[0] === "api" && segments[1] === "rooms") {
    const code = decodeURIComponent(segments[2]).toUpperCase();
    if (segments.length === 3 && method === "GET") return getRoom(code);
    if (segments.length === 3 && method === "POST") return roomAction(code, body);
    if (segments.length === 4 && segments[3] === "photos" && method === "GET") return getPhotos(code);
  }

  return jsonResponse({ error: "Ressource introuvable." }, 404);
}
