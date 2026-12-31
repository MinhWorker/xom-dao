/** A computer player, for the simulator, demos and pictures. */
import { around, layoutOf } from './bays.js';
import { HULLS, SPAN, TRASH, UPGRADE_IDS } from './content.js';
import {
  cleanOf,
  costOf,
  holdOf,
  hullOf,
  reachOf,
  seaOf,
  speedOf,
  tankOf,
  topOf,
} from './economy.js';
import { FULL, type Input, type State } from './model.js';
import { clearAt, isGone, sizeOf } from './sea.js';
import { OPENS, RAFT } from './tuning.js';

/** The push towards a place, around the raft and the rocks on the way. */
function toward(state: State, x: number, y: number): Input {
  const { boat } = state;
  const { raft, rocks } = layoutOf(state.bay);
  const { r } = hullOf(state);
  const dx = x - boat.x;
  const dy = y - boat.y;
  const far = Math.max(0.01, Math.sqrt(dx * dx + dy * dy));
  let ux = dx / far;
  let uy = dy / far;
  for (const rock of [{ ...raft, r: RAFT.r * 0.8 }, ...rocks]) {
    const ox = rock.x - boat.x;
    const oy = rock.y - boat.y;
    const ahead = ox * ux + oy * uy;
    const aside = ox * uy - oy * ux;
    const room = rock.r + r * 0.8 + 0.4;
    if (ahead <= 0 || ahead > Math.min(far, room + 5) || Math.abs(aside) >= room) continue;
    const gap = Math.max(0.01, Math.sqrt(ox * ox + oy * oy));
    const side = aside >= 0 ? -1 : 1;
    ux = (oy / gap) * side - (ox / gap) * 0.1;
    uy = (-ox / gap) * side - (oy / gap) * 0.1;
    break;
  }
  const push = Math.min(1, 0.3 + far / (speedOf(state) * 0.7)) * FULL;
  return { act: 'go', x: Math.round(ux * push), y: Math.round(uy * push) };
}

/** Where a hold-full lies best: heavy, close and thick. */
function richest(state: State): { x: number; y: number } | null {
  const layout = layoutOf(state.bay);
  const sea = seaOf(state);
  const { boat } = state;
  const reach = reachOf(state);
  let best: { x: number; y: number } | null = null;
  let most = 0;
  for (const far of [reach * 4, layout.r * 2]) {
    const worth = new Map<number, number>();
    const key = (v: number) => Math.round(v / reach);
    around(state.bay, boat.x, boat.y, far, (i) => {
      const size = sizeOf(layout, i);
      if (size > state.hull || isGone(sea, i)) return;
      const at = key(layout.x[i] ?? 0) * 1000 + key(layout.y[i] ?? 0);
      worth.set(at, (worth.get(at) ?? 0) + (TRASH[layout.kind[i] ?? 0]?.kg ?? 1) ** 0.8);
    });
    for (const [at, kg] of worth) {
      const cx = Math.round(at / 1000);
      const x = cx * reach;
      const y = (at - cx * 1000) * reach;
      const way = Math.sqrt((x - boat.x) ** 2 + (y - boat.y) ** 2);
      const score = kg / (way + reach * 1.5);
      if (score > most) {
        most = score;
        best = { x, y };
      }
    }
    if (best) return best;
  }
  return best;
}

/** What to steer for now. Asked a few times a second. */
export function steer(state: State): Input[] {
  const layout = layoutOf(state.bay);
  const sea = seaOf(state);
  const { boat } = state;
  const inputs: Input[] = [];
  if (state.phase === 'yard') return [];
  if (state.work >= 0) return [{ act: 'go', x: 0, y: 0 }];
  const near = reachOf(state) * 3;
  if (state.charge >= 1 && !sea.done) inputs.push({ act: 'swirl' });
  // Short of petrol, a can comes first; a close one is always worth the way.
  const share = state.fuel / tankOf(state);
  const can = state.cans
    .map((at) => ({ at, way: Math.sqrt((at.x - boat.x) ** 2 + (at.y - boat.y) ** 2) }))
    .sort((a, b) => a.way - b.way)[0];
  if (can && share < 0.8 && (share < 0.45 || can.way < near))
    return [...inputs, toward(state, can.at.x, can.at.y)];
  const wanted = [
    ...layout.nets.filter((_, i) => !((sea.nets >> i) & 1)),
    ...layout.finds.filter((f, i) => !((sea.finds >> i) & 1) && clearAt(state, f.x, f.y)),
    ...(layout.letter && !sea.letter && clearAt(state, layout.letter.x, layout.letter.y)
      ? [layout.letter]
      : []),
  ].find(({ x, y }) => sea.done || Math.abs(x - boat.x) + Math.abs(y - boat.y) < near);
  if (wanted) return [...inputs, toward(state, wanted.x, wanted.y)];
  const unloading =
    state.hold > 0 &&
    Math.abs(boat.x - layout.raft.x) + Math.abs(boat.y - layout.raft.y) < 9 + hullOf(state).r;
  if (state.swirl <= 0 && (state.hold >= holdOf(state) * 0.98 || unloading))
    return [...inputs, toward(state, layout.raft.x, layout.raft.y)];
  const goal = richest(state) ?? layout.raft;
  return [...inputs, toward(state, goal.x, goal.y)];
}

/** Between two trips: one thing to buy, a bay to go to, or off again. During one, nothing but the way home. */
export function shop(state: State): Input | null {
  if (state.phase === 'yard') return purchase(state) ?? { act: 'out' };
  const sea = seaOf(state);
  const { finds, nets } = layoutOf(state.bay);
  const all = sea.finds === 2 ** finds.length - 1 && sea.nets === 2 ** nets.length - 1;
  return sea.done && all ? { act: 'home' } : null;
}

function purchase(state: State): Input | null {
  const next = HULLS[state.hull + 1];
  if (next && state.cash >= next.cost) return { act: 'hull' };
  const farther = state.reached > state.bay;
  // A bay is left when little there is light enough for this boat.
  if (farther && (seaOf(state).done || (cleanOf(state, state.bay) > OPENS && !worthStaying(state))))
    return { act: 'sail', bay: state.reached };
  let best: { cost: number; input: Input } | null = null;
  for (const id of UPGRADE_IDS) {
    if (state.ups[id] >= topOf(state, id)) continue;
    const cost = costOf(state, id);
    if (!best || cost < best.cost) best = { cost, input: { act: 'buy', id } };
  }
  if (!best || state.cash < best.cost) return null;
  // Close to the next hull, everything goes there.
  if (next && state.cash > next.cost * 0.45 && best.cost > next.cost * 0.12) return null;
  return best.input;
}

function worthStaying(state: State): boolean {
  const layout = layoutOf(state.bay);
  const sea = seaOf(state);
  let light = 0;
  let heavy = 0;
  for (let i = 0; i < layout.n; i++) {
    if (isGone(sea, i)) continue;
    const size = sizeOf(layout, i);
    if (size > state.hull) heavy++;
    else light += SPAN[size] ?? 1;
  }
  return heavy === 0 || light > layout.n * 0.2;
}
