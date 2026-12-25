/**
 * Plays computer Matches with no server and prints how long they last, how often a call is right
 * and how high claims go.
 *
 *   npm run simulate -w @xomdao/game-xuc-xac-noi-doi -- [--games 200] [--seats 2,4,6] [--dice 5]
 */
import { optionsSchema, testGame } from '@xomdao/sdk';
import manifest from '../manifest.js';
import { PACE, revealMs } from '../server/game/model.js';
import { XucXacNoiDoiGame } from '../server/game/XucXacNoiDoiGame.js';

const arg = (name: string, fallback: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? (process.argv[i + 1] ?? fallback) : fallback;
};
const games = Number(arg('games', '200'));
const dice = Number(arg('dice', '5'));

for (const wild of [true, false])
  for (const seats of arg('seats', '2,4,6').split(',').map(Number)) {
    const sum = { rounds: 0, claims: 0, caught: 0, ms: 0, opening: 0 };
    const wins = Array(seats).fill(0) as number[];
    for (let g = 0; g < games; g++) {
      const ids = Array.from({ length: seats }, (_, i) => `p${i}`);
      const game = testGame(new XucXacNoiDoiGame(), ids, {
        options: optionsSchema(manifest).parse({ dice, wild }),
        bots: ids,
        seed: g + 1,
      });
      while (!game.result) {
        const { phase, turn, verdict, bids } = game.state;
        if (phase === 'reveal' && verdict) {
          sum.rounds++;
          sum.claims += bids.length;
          sum.opening += bids[0]?.count ?? 0;
          if (!verdict.honest) sum.caught++;
          sum.ms += PACE.roll + revealMs(verdict.total) + (bids.length + 1) * 2600;
          game.fireTimer();
          continue;
        }
        const id = ids[turn] as string;
        const move = game.bot(id);
        if (!move) throw new Error('the computer has no move');
        game.send(id, move.event, move.payload as object);
      }
      const winner = game.result.seats.findIndex((s) => s.place === 1);
      wins[winner] = (wins[winner] ?? 0) + 1;
    }
    const per = (n: number, by: number) => (n / by).toFixed(2);
    console.log(
      `${wild ? 'wild ' : 'plain'} ${seats} seats: ${per(sum.rounds, games)} rounds, ` +
        `${per(sum.claims, sum.rounds)} claims a round from ${per(sum.opening, sum.rounds)}, ` +
        `calls right ${per(sum.caught * 100, sum.rounds)}%, ${per(sum.ms / 60000, games)} min, wins ${wins}`,
    );
  }
