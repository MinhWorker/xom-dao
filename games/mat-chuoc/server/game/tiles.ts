/**
 * Mạt Chược's 144 tiles. A tile is a number 0–143; its `kind` is what is on its face:
 * 0–8 Vạn 1–9, 9–17 Sách, 18–26 Văn, 27–30 Đông Nam Tây Bắc, 31–33 Trung Phát Bạch (four of
 * each), 34–37 Xuân Hạ Thu Đông and 38–41 Mai Lan Cúc Trúc (one of each).
 */
export type Tile = number;
export type Kind = number;

export const TILES = 144;
export const KINDS = 34;
export const FACES = 42;
export const EAST = 27;
export const RED = 31;

export const kindOf = (tile: Tile): Kind => (tile < 136 ? tile >> 2 : tile - 102);
export const isFlower = (tile: Tile) => tile >= 136;
export const isHonor = (kind: Kind) => kind >= EAST;
/** 0 Vạn, 1 Sách, 2 Văn, 3 winds and dragons. */
export const suitOf = (kind: Kind) => (kind >= EAST ? 3 : Math.floor(kind / 9));
/** 1–9 (of a suited kind). */
export const rankOf = (kind: Kind) => (kind % 9) + 1;
export const isEdge = (kind: Kind) => isHonor(kind) || kind % 9 === 0 || kind % 9 === 8;
/** Which seat wind a flower belongs to (0 Đông … 3 Bắc). */
export const flowerWind = (tile: Tile) => (kindOf(tile) - 34) % 4;

const SUITS = ['Vạn', 'Sách', 'Văn'];
export const WINDS = ['Đông', 'Nam', 'Tây', 'Bắc'];
export const DRAGONS = ['Trung', 'Phát', 'Bạch'];
const FLOWERS = ['Xuân', 'Hạ', 'Thu', 'Đông (hoa)', 'Mai', 'Lan', 'Cúc', 'Trúc'];

export function kindName(kind: Kind): string {
  if (kind < EAST) return `${rankOf(kind)} ${SUITS[suitOf(kind)]}`;
  if (kind < RED) return WINDS[kind - EAST] as string;
  if (kind < KINDS) return DRAGONS[kind - RED] as string;
  return FLOWERS[kind - KINDS] as string;
}

/** How many of each of the 34 kinds there are. */
export function countKinds(tiles: readonly Tile[]): number[] {
  const counts = Array<number>(KINDS).fill(0);
  for (const t of tiles) if (!isFlower(t)) (counts[kindOf(t)] as number)++;
  return counts;
}

export const allTiles = (): Tile[] => Array.from({ length: TILES }, (_, i) => i);
export const sortTiles = (tiles: readonly Tile[]) => [...tiles].sort((a, b) => a - b);
