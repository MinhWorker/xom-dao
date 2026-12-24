/** The search for a way to hand everything over, for hints and for making levels. */
import { drives, emptied, type Lot, type Move, type Parked } from './lot.js';

interface Node {
  now: Parked;
  move: Move | null;
  from: Node | null;
  moves: number;
  /** The longest chain so far, up to the one asked for. */
  chain: number;
}

export interface Search {
  /** The moves to the end; `null` when none were found. */
  way: Move[] | null;
  /** Every position was looked at: if there is no `way`, there is none. */
  sure: boolean;
  looked: number;
}

export interface Wish {
  /** One move of the way has to hand over this many at once. */
  chain?: number;
  /** The longest chain made already. */
  had?: number;
  /** Positions to look at before giving up. */
  most?: number;
  /** 1 finds the shortest way; more finds one sooner. */
  haste?: number;
}

const keyOf = ({ noses }: Parked, chain: number) => String.fromCharCode(chain, ...noses);

export function solve(
  lot: Lot,
  start: Parked,
  { chain = 0, had = 0, most = 200_000, haste = 1 }: Wish = {},
): Search {
  // Of the nodes with the same promise the last one goes first, which dives for the end.
  const open: Node[][] = [];
  const seen = new Map<string, number>();
  let looked = 0;
  let low = 0;
  const add = (node: Node) => {
    const key = keyOf(node.now, node.chain);
    const best = seen.get(key);
    if (best !== undefined && best <= node.moves) return;
    seen.set(key, node.moves);
    let left = 0;
    for (const nose of node.now.noses) if (nose >= 0) left++;
    const promise = Math.round((node.moves + left * haste) * 2);
    open[promise] ??= [];
    open[promise].push(node);
    low = Math.min(low, promise);
  };
  add({ now: start, move: null, from: null, moves: 0, chain: Math.min(chain, had) });
  low = 0;
  while (low < open.length) {
    const node = open[low]?.pop();
    if (!node) {
      low++;
      continue;
    }
    if ((seen.get(keyOf(node.now, node.chain)) ?? 0) < node.moves) continue;
    if (emptied(lot, node.now)) {
      if (node.chain < chain) continue;
      const way: Move[] = [];
      for (let at: Node | null = node; at?.move; at = at.from) way.unshift(at.move);
      return { way, sure: true, looked };
    }
    if (++looked > most) return { way: null, sure: false, looked };
    for (const { now, vehicle, dir, handed } of drives(lot, node.now))
      add({
        now,
        move: { vehicle, dir },
        from: node,
        moves: node.moves + 1,
        chain: Math.max(node.chain, Math.min(chain, handed.length)),
      });
  }
  return { way: null, sure: true, looked };
}
