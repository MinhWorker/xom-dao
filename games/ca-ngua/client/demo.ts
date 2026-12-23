/**
 * Matches in the page with no server, for looking at the client. `?demo[=seed]`: computers play
 * every seat, or all but yours with `&play`; `&seats=<n>`, `&skip=<n>` starts n steps in, `&low`.
 * `?stage=<name>` plays one thing from a set position (`STAGES`), and `?splash` is the key art.
 */
import type { BridgeSeat } from '@xomdao/bridge';
import { optionsSchema, testGame } from '@xomdao/sdk';
import manifest from '../manifest.js';
import { CaNguaGame } from '../server/game/CaNguaGame.js';
import {
  applyMove,
  finishedCount,
  GATE,
  HORSES,
  type Last,
  legalMoves,
  type Move,
  STABLE,
  TOP,
  TURN_MS,
  type View,
} from '../server/game/model.js';

export interface Push {
  matchId: string;
  status: 'loading' | 'playing' | 'over';
  view?: View;
}

export interface Demo {
  seats: BridgeSeat[];
  me: string;
  send(event: string, payload: object): Promise<void>;
}

const NAMES = ['Minh', 'Long', 'Đăng', 'Nam'];
const seatsOf = (ids: string[]): BridgeSeat[] =>
  ids.map((id, i) => ({ id, name: NAMES[i] as string, bot: i > 0 }));

export function demo(query: URLSearchParams, show: (push: Push) => void): Demo {
  const ids = NAMES.slice(0, Number(query.get('seats')) || 4).map((_, i) => `demo-${i}`);
  const [me] = ids as [string];
  const bots = query.has('play') ? ids.slice(1) : ids;
  const game = testGame(new CaNguaGame(), ids, {
    options: optionsSchema(manifest).parse({}),
    seed: Number(query.get('demo')) || 1,
    bots: ids,
  });
  const turn = () => ids[game.state.turn] as string;
  const act = (id: string) => {
    const move = game.bot(id);
    if (move) game.send(id, move.event, move.payload as object);
  };
  for (let i = Number(query.get('skip')) || 0; i > 0 && !game.result; i--) act(turn());
  const push = () =>
    show({
      matchId: 'demo',
      status: game.result ? 'over' : 'playing',
      view: game.view(me) as View,
    });
  const think = () => {
    if (game.result || !bots.includes(turn())) return;
    const id = turn();
    window.setTimeout(() => {
      act(id);
      push();
      think();
    }, game.botDelay(id));
  };
  window.setTimeout(() => {
    push();
    think();
  });
  return {
    seats: seatsOf(ids),
    me,
    async send(event, payload) {
      const error = game.error(me, event, payload);
      if (error) throw new Error(error);
      game.send(me, event, payload);
      push();
      think();
    },
  };
}

const IDS = ['demo-0', 'demo-1', 'demo-2', 'demo-3'];

/** A Match well under way: horses racing, a kick lined up, one horse home. */
function stagedView(): View {
  return {
    players: IDS,
    colors: [0, 1, 2, 3],
    horses: [
      [8, 20, STABLE, TOP],
      [STABLE, 1, 30, STABLE],
      [17, STABLE, STABLE, GATE + 2],
      [STABLE, 40, 9, STABLE],
    ],
    turn: 0,
    phase: 'move',
    dice: 6,
    last: { kind: 'roll', seat: 0, value: 6, stuck: false },
    step: 40,
    rankings: [],
    winner: null,
    clock: TURN_MS,
  };
}

/** The key art: a horse has just been kicked, `ms` into the move. */
export function keyArt() {
  const horses = [
    [36, 20, STABLE, 4],
    [29, STABLE, 1, STABLE],
    [STABLE, 47, STABLE, GATE + 2],
    [STABLE, 34, STABLE, STABLE],
  ];
  const view: View = { ...stagedView(), horses };
  const move = legalMoves(view, 0, 6).find((m) => m.horse === 0) as Move;
  return { view, seat: 0, move, ms: 1340 };
}

type Step = { roll: number } | { horse: number };
const STAGES: Record<string, { horses?: number[][]; steps: Step[] }> = {
  kick: { steps: [{ horse: 0 }] },
  leave: { steps: [{ horse: 2 }] },
  roll: { steps: [{ roll: 6 }, { roll: 4 }, { roll: 2 }] },
  gate: { horses: [[46, 20, STABLE, TOP]], steps: [{ roll: 5 }, { horse: 0 }] },
  finish: { horses: [[GATE, 20, STABLE, TOP]], steps: [{ roll: 5 }, { horse: 0 }] },
  win: { horses: [[GATE, TOP - 1, TOP - 2, TOP]], steps: [{ roll: 3 }, { horse: 0 }] },
};

/** The staged Match and each step of a stage, a push of its own. */
export function stage(name: string, show: (push: Push) => void): Demo {
  const { horses = [], steps } = STAGES[name] ?? { steps: [] };
  const start = stagedView();
  let v: View = { ...start, horses: start.horses.map((team, i) => horses[i] ?? team) };
  window.setTimeout(() => show({ matchId: 'demo', status: 'playing', view: v }));
  const next = (last: Last, more: Partial<View>) => {
    v = { ...v, ...more, last, step: v.step + 1 };
    show({ matchId: 'demo', status: v.phase === 'over' ? 'over' : 'playing', view: v });
  };
  window.setTimeout(() => {
    for (const step of steps) {
      if ('roll' in step) {
        const stuck = !legalMoves(v, 0, step.roll).length;
        next(
          { kind: 'roll', seat: 0, value: step.roll, stuck },
          { phase: 'move', dice: step.roll },
        );
        continue;
      }
      const move = legalMoves(v, 0, v.dice ?? 0).find((m) => m.horse === step.horse) as Move;
      const moved = applyMove(v.horses, 0, move);
      const over = finishedCount(moved[0] ?? []) === HORSES;
      next(
        { kind: 'move', seat: 0, ...move },
        over
          ? { horses: moved, phase: 'over', dice: null, rankings: [0, 1, 2, 3], winner: 0 }
          : { horses: moved, phase: 'roll', dice: null },
      );
    }
  }, 900);
  return { seats: seatsOf(IDS), me: IDS[0] as string, send: async () => {} };
}
