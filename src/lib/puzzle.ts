export type PlayerIndex = 0 | 1;
export type PuzzleSize = 6 | 7 | 8;

export type RoomPlayer = {
  name: string;
  joined: boolean;
  photoReady: boolean;
};

export type PuzzleBoard = {
  tiles: number[];
  moves: number;
  playerMoves: [number, number];
  solved: boolean;
};

export type RoomState = {
  players: [RoomPlayer, RoomPlayer];
  size: PuzzleSize;
  activeImage: PlayerIndex;
  boards: [PuzzleBoard, PuzzleBoard];
  started: boolean;
  photoVersion: number;
  createdAt: number;
};

export function createEmptyBoard(): PuzzleBoard {
  return { tiles: [], moves: 0, playerMoves: [0, 0], solved: false };
}

export function createInitialRoomState(hostName: string): RoomState {
  return {
    players: [
      { name: hostName, joined: true, photoReady: false },
      { name: "Nolwenn", joined: false, photoReady: false },
    ],
    size: 6,
    activeImage: 0,
    boards: [createEmptyBoard(), createEmptyBoard()],
    started: false,
    photoVersion: 0,
    createdAt: Date.now(),
  };
}

export function createShuffledTiles(size: number): number[] {
  const tiles = Array.from({ length: size * size }, (_, index) => index);

  for (let index = tiles.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [tiles[index], tiles[swapIndex]] = [tiles[swapIndex], tiles[index]];
  }

  if (tiles.every((tile, index) => tile === index)) {
    [tiles[0], tiles[1]] = [tiles[1], tiles[0]];
  }

  return tiles;
}

export function startRoomPuzzles(state: RoomState): RoomState {
  const boards: [PuzzleBoard, PuzzleBoard] = [
    { ...createEmptyBoard(), tiles: createShuffledTiles(state.size) },
    { ...createEmptyBoard(), tiles: createShuffledTiles(state.size) },
  ];

  return { ...state, boards, started: true };
}
