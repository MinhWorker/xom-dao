/**
 * Plays computer Matches with no server and prints how long they last, who wins by seat and by
 * level, how often guests come and jewels are put aside, and the slowest move.
 *
 *   npm run simulate -w @xomdao/game-thuong-hoi-ngoc -- [--games 100] [--levels hard,normal] [--target 15] [--seats 2,3,4]
 */
import { optionsSchema, seededRng, testGame } from '@xomdao/sdk';
import manifest from '../manifest.js';
import { choose } from '../server/game/bot.js';
import { KINDS } from '../server/game/cards.js';
import type { BotLevel } from '../server/game/model.js';
import { ThuongHoiNgocGame } from '../server/game/ThuongHoiNgocGame.js';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};
const games = Number(arg('games', '100'));
const target = Number(arg('target', '15'));
const levels = arg('levels', 'hard,hard').split(',') as BotLevel[];

for (const seats of arg('seats', '2,3,4').split(',').map(Number)) {
  const ids = Array.from({ length: seats }, (_, i) => `p${i}`);
  const wins: Record<string, number> = {};
  const byOrder = Array(seats).fill(0);
  const kinds = Array(KINDS.length).fill(0);
  let [turns, guests, holds, passes, slowest, longest, bought] = [0, 0, 0, 0, 0, 0, 0];
  for (let g = 0; g < games; g++) {
    const game = testGame(new ThuongHoiNgocGame(), ids, {
      options: optionsSchema(manifest).parse({ target }),
      seed: g + 1,
    });
    const rng = seededRng(g + 1000);
    const levelOf = (seat: number) => levels[(seat + g) % levels.length] as BotLevel;
    let n = 0;
    while (!game.result && n++ < 1000) {
      const t = performance.now();
      const move = choose(game.state, levelOf(game.state.turn), rng);
      slowest = Math.max(slowest, performance.now() - t);
      if (move.event === 'hold') holds++;
      if (move.event === 'pass') passes++;
      game.send(ids[game.state.turn] as string, move.event, move.payload);
    }
    turns += n / seats;
    longest = Math.max(longest, n / seats);
    for (const { cards, guests: come } of game.state.shops) {
      guests += come.length;
      bought += cards.length;
      for (const id of cards) kinds[Math.floor(id / 5)]++;
    }
    for (const [seat, s] of (game.result?.seats ?? []).entries())
      if (s.place === 1) {
        wins[levelOf(seat)] = (wins[levelOf(seat)] ?? 0) + 1;
        byOrder[(seat - game.state.first + seats) % seats]++;
      }
  }
  const per = (n: number) => (n / games).toFixed(1);
  console.log(
    `${seats} players: ${per(turns)} rounds (longest ${longest.toFixed(0)}), jewels ${per(bought / seats)} each, guests ${per(guests)}, put aside ${per(holds)}, passes ${passes}, slowest ${slowest.toFixed(1)} ms`,
  );
  console.log('  wins', wins, 'by order', byOrder.join(' '));
  console.log('  bought', KINDS.map((k, i) => `${k.name} ${per(kinds[i])}`).join(', '));
}
