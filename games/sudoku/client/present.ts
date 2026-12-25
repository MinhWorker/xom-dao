/** What the page says and how the hand moves over the grid, with no page (tested). */
import { columnOf, rowOf } from '../server/game/board.js';
import { TICK_RATE } from '../server/game/model.js';

/** Ticks as a clock shows them. */
export function clockOf(ticks: number): string {
  const seconds = Math.floor(ticks / TICK_RATE);
  const two = (n: number) => String(n).padStart(2, '0');
  const minutes = Math.floor(seconds / 60);
  return minutes < 60
    ? `${minutes}:${two(seconds % 60)}`
    : `${Math.floor(minutes / 60)}:${two(minutes % 60)}:${two(seconds % 60)}`;
}

/** Why a hint's digit is certain. */
export function why(digit: number, unit: number | null): string {
  if (unit === null) return `Ô này chỉ còn vừa số ${digit}`;
  const where = unit < 9 ? 'hàng này' : unit < 18 ? 'cột này' : 'khối này';
  return `Số ${digit} chỉ còn một chỗ trong ${where}`;
}

const MOVES: Record<string, readonly [down: number, right: number]> = {
  ArrowUp: [-1, 0],
  ArrowDown: [1, 0],
  ArrowLeft: [0, -1],
  ArrowRight: [0, 1],
};

/** The cell an arrow key leads to, round the edges; `null` for any other key. */
export function moved(cell: number, key: string): number | null {
  const move = MOVES[key];
  if (!move) return null;
  return ((rowOf(cell) + move[0] + 9) % 9) * 9 + ((columnOf(cell) + move[1] + 9) % 9);
}
