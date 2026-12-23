/**
 * Plays computer Matches with no server and prints how hands end, how long they are and what
 * they are worth, and the slowest move.
 *
 *   npm run simulate -w @xomdao/game-mat-chuoc -- [--games 50] [--min-fan 0]
 */
import { optionsSchema, testGame } from '@xomdao/sdk';
import manifest from '../manifest.js';
import { MatChuocGame } from '../server/game/MatChuocGame.js';
import type { State } from '../server/game/model.js';

const arg = (name: string, fallback: number) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? Number(process.argv[i + 1]) : fallback;
};
const ids = ['a', 'b', 'c', 'd'];
const games = arg('games', 50);
const minFan = arg('min-fan', 0);
let hands = 0;
let drawnOut = 0;
let self = 0;
let discards = 0;
let slowest = 0;
const fans = new Map<string, number>();
const totals = Array<number>(11).fill(0);
for (let g = 0; g < games; g++) {
  const game = testGame(new MatChuocGame(), ids, {
    options: optionsSchema(manifest).parse({ minFan, hands: 4 }),
    seed: g + 1,
    bots: ids,
  });
  while (!game.result) {
    const t = performance.now();
    const id = ids.find((x) => game.bot(x));
    const move = id ? game.bot(id) : null;
    slowest = Math.max(slowest, (performance.now() - t) / 2);
    if (id && move) {
      game.send(id, move.event, move.payload as object);
      if (move.event === 'discard') discards++;
    } else game.fireTimer();
  }
  for (const r of (game.state as State).results) {
    hands++;
    if (r.winner < 0) drawnOut++;
    else {
      if (r.from === null) self++;
      (totals[r.total] as number)++;
      for (const f of r.fans) fans.set(f.name, (fans.get(f.name) ?? 0) + 1);
    }
  }
}
const pct = (n: number) => `${Math.round((100 * n) / hands)}%`;
console.log(
  `${hands} hands: ${pct(drawnOut)} drawn out, ${pct(self)} self-drawn, ${(discards / hands).toFixed(1)} discards each; slowest move ${slowest.toFixed(1)} ms`,
);
console.log('phán:', totals.map((n, i) => `${i}:${pct(n)}`).join(' '));
console.log(
  [...fans]
    .sort((a, b) => b[1] - a[1])
    .map(([k, n]) => `${k} ${pct(n)}`)
    .join(', '),
);
