/** Building by day: what is in hand, the cells dragged over, and the cell picked to look at. */
import { type BuildId, TOWERS } from '../server/game/content.js';
import { cellOf, middleOf, plotFree } from '../server/game/field.js';
import { H, type State, W } from '../server/game/model.js';
import {
  canBuild,
  countOf,
  isLand,
  leftOf,
  onMound,
  placeOf,
  priceAt,
  razeWorth,
  towerRange,
} from '../server/game/power.js';
import type { Plan } from './scene.js';

export type Tool = BuildId | 'raze' | null;

/** What stands on a cell: the tower before the mound under it. */
export function standsAt(state: State, at: number) {
  return (
    state.towers.find((tower) => tower.at === at) ?? state.lands.find((land) => land.at === at)
  );
}

/** Cells from one to another, in a straight line. */
export function between(a: number, b: number): number[] {
  const [ax, ay] = [a % W, Math.floor(a / W)];
  const [bx, by] = [b % W, Math.floor(b / W)];
  const n = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
  return Array.from({ length: n + 1 }, (_, i) => {
    const k = n ? i / n : 0;
    return Math.round(ay + (by - ay) * k) * W + Math.round(ax + (bx - ax) * k);
  });
}

const MOST = 40;

export class Builder {
  tool: Tool = null;
  picked: number | null = null;
  private hover: number | null = null;
  private stroke: number[] | null = null;

  /** Whether the thing in hand can go there. */
  fits(state: State, at: number): boolean {
    const { tool } = this;
    if (!tool) return false;
    if (tool === 'raze') return Boolean(standsAt(state, at));
    if (!plotFree(placeOf(state.night), at) || state.towers.some((it) => it.at === at))
      return false;
    const land = state.lands.find((it) => it.at === at);
    return !land || (land.kind === 'go' && !isLand(tool));
  }

  /** What is about to happen: the cells, whether there is money for each, and what it all comes to. */
  bill(state: State): { cells: number[]; paid: number; sum: number } {
    const list = this.stroke ?? (this.hover === null ? [] : [this.hover]);
    const cells = list.filter((at) => this.fits(state, at));
    const { tool } = this;
    if (!tool) return { cells: [], paid: 0, sum: 0 };
    if (tool === 'raze') {
      const sum = cells.reduce((all, at) => {
        const it = standsAt(state, at);
        return it ? all + razeWorth(state, it.kind, 'lv' in it ? it.lv : 1) : all;
      }, 0);
      return { cells, paid: cells.length, sum };
    }
    let sum = 0;
    let paid = 0;
    const owned = countOf(state, tool);
    const room = leftOf(state, tool);
    for (; paid < Math.min(room, cells.length); paid++) {
      const price = priceAt(state, tool, owned + paid);
      if (sum + price > state.cash) break;
      sum += price;
    }
    return { cells, paid, sum: paid ? sum : priceAt(state, tool, owned) };
  }

  /** Takes a tool in hand, or puts it back. */
  take(tool: Tool) {
    this.tool = tool === this.tool ? null : tool;
    this.picked = null;
    this.stroke = null;
    this.hover = null;
  }

  over(at: number | null) {
    this.hover = at;
    if (!this.stroke || at === null) return;
    const last = this.stroke[this.stroke.length - 1];
    if (last === undefined || at === last) return;
    for (const cell of between(last, at))
      if (!this.stroke.includes(cell) && this.stroke.length < MOST) this.stroke.push(cell);
  }

  press(state: State, at: number | null) {
    this.hover = at;
    if (at === null) {
      this.picked = null;
      return;
    }
    if (this.tool && (this.fits(state, at) || this.tool === 'raze' || !standsAt(state, at))) {
      this.stroke = [at];
      this.picked = null;
      return;
    }
    this.picked = standsAt(state, at) && this.picked !== at ? at : null;
  }

  /** The cells to build on or clear, once the hand lets go. */
  release(state: State, touch: boolean): number[] {
    const { cells, paid } = this.bill(state);
    const had = this.stroke !== null;
    this.stroke = null;
    if (touch) this.hover = null;
    return had ? cells.slice(0, Math.max(paid, cells.length && !paid ? 1 : 0)) : [];
  }

  cancel() {
    this.stroke = null;
    this.hover = null;
  }

  get busy() {
    return this.stroke !== null;
  }
  get at() {
    return this.hover;
  }

  plan(state: State): Plan {
    const { tool, picked } = this;
    const { cells, paid } = this.bill(state);
    const wrong = this.stroke
      ? []
      : this.hover !== null && tool && !cells.length
        ? [this.hover]
        : [];
    const raze = tool === 'raze';
    const spot = picked ?? (tool && cells.length ? (cells[cells.length - 1] ?? null) : null);
    const kind = picked === null ? tool : standsAt(state, picked)?.kind;
    let reach: Plan['reach'] = null;
    if (
      spot !== null &&
      kind &&
      kind !== 'raze' &&
      !isLand(kind) &&
      kind in TOWERS &&
      kind !== 'voi'
    )
      reach = { ...middleOf(spot), r: towerRange(state, kind, onMound(state, spot)) };
    return {
      on: tool !== null && !raze,
      free: (at) => tool !== null && !raze && this.fits(state, at),
      wanted: new Set(raze ? [] : cells.slice(0, paid)),
      refused: new Set(raze ? cells : [...cells.slice(paid), ...wrong]),
      picked,
      reach,
    };
  }

  /** Lets go of what a new life has not learnt yet. */
  check(state: State) {
    if (this.tool && this.tool !== 'raze' && !canBuild(state, this.tool)) this.take(null);
    if (this.picked !== null && !standsAt(state, this.picked)) this.picked = null;
  }
}

export const cellUnder = (spot: { x: number; y: number } | null): number | null =>
  spot && spot.x >= 0 && spot.x < W && spot.y >= 0 && spot.y < H ? cellOf(spot.x, spot.y) : null;
