/** `npm run simulate -w @xomdao/game-tam-quoc-sat -- [--games 200] [--mode than-phan|doi]`: computer
 * Matches with no server; prints how long they last and who wins, by role and by general. */
import { optionsSchema, testGame } from '@xomdao/sdk';
import manifest from '../manifest.js';
import { DECK } from '../server/game/cards.js';
import { GENERAL_IDS, type GeneralId, generalOf } from '../server/game/generals.js';
import { ROLE_NAMES, type Role, type State } from '../server/game/model.js';
import { TamQuocSatGame } from '../server/game/TamQuocSatGame.js';

const arg = (name: string, fallback: string) => {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? fallback : (process.argv[at + 1] ?? fallback);
};
const games = Number(arg('games', '200'));
const mode = arg('mode', 'than-phan');
const ids = ['a', 'b', 'c', 'd'];
const roles = new Map<Role, [number, number]>();
const generals = new Map<GeneralId, [number, number]>();
const lengths: number[] = [];
const minutes: number[] = [];
const count = <K>(map: Map<K, [number, number]>, key: K, won: boolean) => {
  const [n, w] = map.get(key) ?? [0, 0];
  map.set(key, [n + 1, w + (won ? 1 : 0)]);
};
let slowest = 0;

for (let seed = 1; seed <= games; seed++) {
  const game = testGame(new TamQuocSatGame(), ids, {
    options: optionsSchema(manifest).parse({ mode }),
    seed,
    bots: ids,
  });
  let ms = 0;
  for (let moves = 0; !game.result; moves++) {
    if (moves > 5000) throw new Error(`Seed ${seed} never ends`);
    const began = performance.now();
    const id = ids.find((x) => game.bot(x));
    const move = id && game.bot(id);
    if (!id || !move) throw new Error(`Seed ${seed}: nobody can move`);
    ms += game.botDelay(id);
    game.send(id, move.event, move.payload as object);
    slowest = Math.max(slowest, performance.now() - began);
  }
  const state = game.state as State;
  const cards = [
    ...state.deck,
    ...state.pile,
    ...state.table,
    ...state.open,
    ...state.fighters.flatMap((f) => [
      ...f.hand,
      ...f.fates,
      ...Object.values(f.gear).filter((c) => c !== null),
    ]),
  ];
  if (new Set(cards).size !== cards.length || cards.length !== DECK.length)
    throw new Error(`Seed ${seed}: ${cards.length} cards`);
  lengths.push(state.turns);
  minutes.push(ms / 60000);
  for (const [seat, f] of state.fighters.entries()) {
    const won = state.winners.includes(seat);
    count(roles, f.role as Role, won);
    count(generals, f.general as GeneralId, won);
  }
}
const mid = (list: number[]) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0;
const share = ([n, w]: [number, number]) => `${((100 * w) / n).toFixed(0)}% of ${n}`;
console.log(
  `${lengths.length} Matches, ${mid(lengths)} turns (1 in 10 over ${[...lengths].sort((a, b) => b - a)[Math.floor(lengths.length / 10)]}, longest ${Math.max(...lengths)}), ${mid(minutes).toFixed(1)} min with computers alone (longest ${Math.max(...minutes).toFixed(1)}); slowest move ${slowest.toFixed(1)} ms`,
);
for (const [role, it] of roles) console.log(`  ${ROLE_NAMES[role].padEnd(12)} ${share(it)}`);
for (const id of GENERAL_IDS)
  console.log(`  ${generalOf(id).name.padEnd(18)} ${share(generals.get(id) ?? [1, 0])}`);
