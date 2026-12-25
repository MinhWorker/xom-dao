/**
 * Plays computer Matches with no server, one level against another, and prints how often each
 * wins, how the Matches end, their length and the longest a move took to think.
 *
 *   npm run simulate -w @xomdao/game-o-an-quan -- [--games 20] [--levels hard,normal] [--young taken]
 */
import { seededRng } from '@xomdao/sdk';
import { botMove } from '../server/game/bot.js';
import type { BotLevel, State } from '../server/game/model.js';
import { afterMove } from '../server/game/OAnQuanGame.js';
import { pointsOf, startBoard } from '../server/game/rules.js';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};

const games = Number(arg('games', '20'));
const levels = arg('levels', 'hard,normal').split(',') as [BotLevel, BotLevel];
const wins = [0, 0];
const endings: Record<string, number> = {};
let [drawn, firstWins, turns, seconds, slowest, longest] = [0, 0, 0, 0, 0, 0];
for (let g = 0; g < games; g++) {
  const rng = seededRng(g + 1);
  /** Which of `levels` plays players[side]. */
  const who = (side: number) => (side + g) % 2;
  let state: State = {
    board: startBoard(),
    players: ['a', 'b'],
    taken: [
      { dan: 0, quan: 0 },
      { dan: 0, quan: 0 },
    ],
    turn: 0,
    last: null,
    turns: 0,
    quiet: 0,
    young: arg('young', 'spared') === 'taken',
    phase: 'play',
    winner: null,
    ending: null,
  };
  for (;;) {
    const side = state.turn;
    const [a, b] = state.taken.map(pointsOf) as [number, number];
    const t = performance.now();
    const level = levels[who(side)] as BotLevel;
    const move = botMove(state.board, side, side ? b - a : a - b, state.young, rng, level);
    slowest = Math.max(slowest, performance.now() - t);
    if (!move) throw new Error(`no move in ${JSON.stringify(state)}`);
    const after = afterMove(state, move.square, move.dir);
    state = after.state;
    longest = Math.max(longest, state.last?.ms ?? 0);
    seconds += (state.last?.ms ?? 0) / 1000;
    if (!after.ending) continue;
    endings[after.ending] = (endings[after.ending] ?? 0) + 1;
    break;
  }
  turns += state.turns;
  const [a, b] = state.taken.map(pointsOf) as [number, number];
  if (a + b !== 70 && state.board.quan.length === 0) throw new Error(`${a} + ${b} is not 70`);
  if (a === b) drawn++;
  else {
    const winner = a > b ? 0 : 1;
    if (winner === 0) firstWins++;
    wins[who(winner)] = (wins[who(winner)] ?? 0) + 1;
  }
}
console.log(
  `${levels[0]} ${wins[0]} – ${levels[1]} ${wins[1]}, ${drawn} drawn; who moved first won ${firstWins}; ` +
    `${Math.round(turns / games)} turns and ${Math.round(seconds / games)} s of play a Match; ` +
    `longest move ${longest} ms, slowest thought ${Math.round(slowest)} ms; ${JSON.stringify(endings)}`,
);
