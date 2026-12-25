/**
 * Plays computer Matches with no server and prints how often each seat (or level) wins, the
 * longest a move took to think, the average Match length and the fences built.
 *
 *   npm run simulate -w @xomdao/game-rao-lang -- [--games 10] [--levels hard,normal]
 *
 * `--levels` names the level of each seat, so it also says how many play; with two levels the seats
 * swap every Match.
 */
import { optionsSchema, testGame } from '@xomdao/sdk';
import manifest from '../manifest.js';
import type { BotLevel, State } from '../server/game/model.js';
import { RaoLangGame } from '../server/game/RaoLangGame.js';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};

const games = Number(arg('games', '10'));
const levels = arg('levels', 'hard,normal').split(',') as BotLevel[];
const ids = levels.map((_, i) => `p${i}`);
const wins = new Map<string, number>();
let slowest = 0;
let plies = 0;
let fences = 0;
for (let g = 0; g < games; g++) {
  const seated = levels.map((_, i) => levels[(i + g) % levels.length] as BotLevel);
  const tables = seated.map((level) =>
    testGame(new RaoLangGame(), ids, {
      options: optionsSchema(manifest).parse({ level }),
      bots: ids,
      seed: g + 1,
    }),
  );
  const game = tables[0] as (typeof tables)[number];
  while (!game.result) {
    const { turn } = game.state as State;
    const id = ids[turn] as string;
    const t = performance.now();
    const move = tables[turn]?.bot(id);
    slowest = Math.max(slowest, performance.now() - t);
    if (!move) break;
    for (const table of tables) table.send(id, move.event, move.payload as object);
  }
  const state = game.state as State;
  plies += state.plies;
  fences += state.fences.length;
  const seat = state.runners.findIndex((r) => r.id === state.winner);
  const won = seat < 0 ? 'nobody' : `${seated[seat]} in seat ${seat + 1}`;
  wins.set(won, (wins.get(won) ?? 0) + 1);
}
for (const [who, n] of [...wins].sort()) console.log(`${who}: ${n}`);
console.log(
  `slowest move ${Math.round(slowest)} ms; ${Math.round(plies / games)} turns and ${Math.round(fences / games)} fences a Match`,
);
