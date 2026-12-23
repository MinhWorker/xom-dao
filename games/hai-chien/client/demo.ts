/**
 * Matches in the page with no server, for looking at the client. `?demo[=seed]`: two computers play,
 * or one against you with `&play`; `&skip=<n>` starts n moves in, `&level=<level>`, `&low`.
 * `?splash` stages the Hub's art from a set battle (`staged`).
 */
import type { BridgeSeat } from '@xomdao/bridge';
import { optionsSchema, seededRng, testGame } from '@xomdao/sdk';
import manifest from '../manifest.js';
import {
  cellsOf,
  clearAround,
  emptySea,
  index,
  isSunk,
  randomFleet,
} from '../server/game/fleet.js';
import { HaiChienGame } from '../server/game/HaiChienGame.js';
import {
  FLEET,
  Hit,
  type Mark,
  Miss,
  type Placement,
  type Sea,
  type View,
} from '../server/game/model.js';

export interface Push {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: View;
}

export const DEMO_SEATS: BridgeSeat[] = [
  { id: 'demo-0', name: 'Minh', bot: false },
  { id: 'demo-1', name: 'Máy', bot: true },
];

/** Plays a Match, handing each push to `show`; returns how the page sends its own moves. */
export function demo(query: URLSearchParams, show: (push: Push) => void) {
  const ids = DEMO_SEATS.map((s) => s.id) as [string, string];
  const game = testGame(new HaiChienGame(), ids, {
    options: optionsSchema(manifest).parse({ level: query.get('level') ?? 'hard' }),
    seed: Number(query.get('demo')) || 1,
    bots: ids,
  });
  const bots = query.has('play') ? ids.slice(1) : ids;
  const act = (id: string) => {
    const move = game.bot(id);
    if (move) game.send(id, move.event, move.payload as object);
    return !!move;
  };
  for (let i = Number(query.get('skip')) || 0; i > 0 && !game.result; i--) {
    if (!act(ids[0])) act(ids[1]);
  }
  const push = () => {
    const view = game.view(ids[0]) as View;
    show({ matchId: 'demo', status: 'playing', view });
    if (game.result) show({ matchId: 'demo', status: 'over' });
    else next();
  };
  let timer = 0;
  const next = () => {
    clearTimeout(timer);
    const id = bots.find((b) => game.bot(b));
    if (!id) return;
    timer = window.setTimeout(
      () => {
        act(id);
        push();
      },
      game.state.phase === 'setup' ? 2600 : (game.botDelay(id) ?? 0),
    );
  };
  push();
  return async (event: string, payload: object) => {
    game.send(ids[0], event, payload);
    push();
  };
}

/** A sea where `sunk` ships are down, `hurt` cells of others burn and `misses` shells fell wide. */
function battered(
  seed: number,
  ships: Placement[],
  sunk: number[],
  hurt: number[],
  misses: number,
) {
  const rng = seededRng(seed);
  const sea: Sea = { ...emptySea(1), ships, ready: true };
  let marks: Mark[] = [...sea.marks];
  for (const id of sunk) {
    for (const c of cellsOf(id, ships[id] as Placement)) marks[index(c)] = Hit;
    marks = clearAround(marks, ships, id);
  }
  const taken = new Set(ships.flatMap((at, id) => cellsOf(id, at).map(index)));
  for (const cell of hurt) marks[cell] = Hit;
  for (let i = 0; i < misses; i++) {
    const cell = Math.floor(rng() * marks.length);
    if (!marks[cell] && !taken.has(cell)) marks[cell] = Miss;
  }
  return { ...sea, marks };
}

/** A battle well under way, for the Hub's art. */
export function staged(): View {
  const ships: Placement[] = [
    { x: 1, y: 7, v: false },
    { x: 4, y: 2, v: false },
    { x: 8, y: 5, v: true },
    { x: 1, y: 1, v: true },
    { x: 2, y: 5, v: false },
  ];
  const seas = {
    'demo-0': battered(5, ships, [], [73, 24], 8),
    'demo-1': battered(9, randomFleet(seededRng(3)), [1], [], 14),
  };
  return {
    phase: 'battle',
    players: ['demo-0', 'demo-1'],
    seas: Object.fromEntries(
      Object.entries(seas).map(([id, sea]) => [
        id,
        {
          ...sea,
          ships: sea.ships.map((at, ship) => (id === 'demo-0' || isSunk(sea, ship) ? at : null)),
          sunk: FLEET.map((_, ship) => isSunk(sea, ship)),
        },
      ]),
    ),
    turn: 'demo-0',
    shots: 30,
    last: null,
    winner: null,
    wins: {},
  };
}
