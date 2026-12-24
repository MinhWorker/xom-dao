import { seededRng, shuffle } from '@xomdao/sdk';
import manifest from '../../games/mau-binh/dist/manifest.js';
import { bestRows } from '../../games/mau-binh/dist/server/game/arrange.js';
import { MauBinhGame } from '../../games/mau-binh/dist/server/game/MauBinhGame.js';
import { arranged, sit } from './bai-cao.mjs';

const RANKS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
/** Three rows by their cards' names, chi 1 first: "2♠ 3♠ 4♠ 5♠ 6♠ / ... / ...". */
const rowsOf = (names) =>
  names
    .split(' / ')
    .map((row) =>
      row.split(' ').map((c) => RANKS.indexOf(c.slice(0, -1)) * 4 + '♠♣♦♥'.indexOf(c.at(-1))),
    );

/** A round being arranged: the player has laid `mine` down, `others` get theirs or, by `seed`, what is left. */
function round(mine, { others = [], seed = 1, seats = 3, more } = {}) {
  const given = [mine, ...others].map(rowsOf);
  const used = new Set(given.flat(2));
  const deck = shuffle(
    seededRng(seed),
    Array.from({ length: 52 }, (_, i) => i).filter((c) => !used.has(c)),
  );
  const hands = Array.from({ length: seats }, (_, s) =>
    (given[s]?.flat() ?? deck.splice(0, 13)).sort((a, b) => a - b),
  );
  return arranged(MauBinhGame, manifest, {
    seats,
    options: { rounds: 5 },
    change: (state) => ({
      ...state,
      phase: 'arrange',
      round: 3,
      points: [7, -4, -9, 6].slice(0, seats),
      hands,
      rows: hands.map((hand, s) => given[s] ?? (s ? bestRows(hand) : null)),
      ...more,
    }),
  });
}

/** The player's own rows, open to be changed. */
async function arranging(page, mine, options) {
  const game = round(mine, options);
  await sit(page, game, game.state.hands.length);
  await page.locator('#undo').click();
  await page.waitForSelector('#rows:not([hidden]) .row');
}

/** Everyone is done: the rows are shown, up to the `chi`th one weighed (4: the sums). */
async function show({ page, sleep, until }, mine, chi, options) {
  const game = round(mine, options);
  const { rows } = game.state;
  const push = await sit(page, game, rows.length);
  await page.waitForSelector('#undo:not([hidden])');
  game.send('p0', 'submit', { rows: rows[0] });
  push();
  const seats = rows.length;
  await until('the reveal', () =>
    page
      .locator('#tags .chi')
      .count()
      .then((n) => n >= Math.min(chi, 3) * seats),
  );
  if (chi > 3) await page.waitForSelector('.delta.shown');
  await sleep(700);
}

export default [
  {
    name: 'muc-tieu',
    play: (it) =>
      show(it, '7♥ 8♠ 9♦ 10♣ J♥ / K♠ K♦ 5♣ 5♥ 2♠ / A♦ A♣ 9♠', 3, { seats: 4, seed: 44 }),
  },
  {
    name: 'ba-chi',
    play: async ({ page, sleep }) => {
      await arranging(page, '4♥ 7♥ 9♥ J♥ K♥ / 8♠ 8♦ 5♣ 5♠ 2♦ / A♦ A♣ 10♠');
      await sleep(800);
    },
  },
  {
    name: 'xep-bai',
    play: async ({ page, sleep }) => {
      await arranging(page, '5♥ 7♥ 9♥ J♥ 5♦ / Q♠ 10♦ 6♣ K♥ 2♦ / 9♣ 8♦ 4♠');
      await sleep(1200);
      const at = (row, i) => page.evaluate(([r, k]) => window.mauBinh.slotScreen(r, k), [row, i]);
      const [from, to] = [await at(1, 3), await at(0, 4)];
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x - 30, to.y - 45, { steps: 14 });
      await sleep(700);
    },
  },
  {
    name: 'binh-lung',
    play: async ({ page, sleep }) => {
      await arranging(page, '9♠ 9♦ J♣ 6♠ 3♥ / Q♥ Q♣ Q♦ 7♠ 4♣ / K♦ 10♥ 5♠');
      await sleep(800);
    },
  },
  {
    name: 'bo-nho',
    play: async ({ page, sleep }) => {
      await arranging(page, '5♠ 6♥ 7♣ 8♦ 9♠ / J♥ J♣ 4♦ 4♠ K♣ / Q♦ Q♠ 2♥');
      await sleep(800);
    },
  },
  {
    name: 'bo-lon',
    play: async ({ page, sleep }) => {
      await arranging(page, '6♠ 7♠ 8♠ 9♠ 10♠ / J♥ J♣ J♦ 4♦ 4♣ / K♦ K♣ K♥');
      await sleep(800);
    },
  },
  {
    name: 'so-chi',
    play: (it) => show(it, '4♥ 7♥ 9♥ J♥ K♥ / A♠ A♦ 5♣ 5♠ 2♦ / Q♦ Q♣ 10♠', 2, { seed: 7 }),
  },
  {
    name: 'thang-lon',
    play: (it) => show(it, '9♥ 9♠ 9♣ 9♦ K♥ / 6♠ 6♦ 6♣ 3♠ 3♦ / A♦ A♣ A♠', 3, { seed: 2 }),
  },
  {
    name: 'toi-trang',
    play: async ({ page, sleep }) => {
      const game = round('10♥ J♠ Q♦ K♣ A♥ / 5♥ 6♠ 7♦ 8♣ 9♥ / 2♠ 3♦ 4♣');
      const push = await sit(page, game, 3);
      await page.waitForSelector('#undo:not([hidden])');
      game.send('p0', 'submit', { rows: game.state.rows[0] });
      push();
      await page.waitForSelector('#banner.won.shown');
      await sleep(1000);
    },
  },
];
