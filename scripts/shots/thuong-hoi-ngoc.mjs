import { seededRng } from '@xomdao/sdk';
import manifest from '../../games/thuong-hoi-ngoc/dist/manifest.js';
import { choose } from '../../games/thuong-hoi-ngoc/dist/server/game/bot.js';
import { play } from '../../games/thuong-hoi-ngoc/dist/server/game/rules.js';
import { ThuongHoiNgocGame } from '../../games/thuong-hoi-ngoc/dist/server/game/ThuongHoiNgocGame.js';
import { arranged, sit } from './bai-cao.mjs';

/** A Match `rounds` rounds in, on the player's turn; `mine` alters their shop, `more` the rest. */
export function table(rounds, { mine = {}, more = {} } = {}) {
  return arranged(ThuongHoiNgocGame, manifest, {
    change: (start) => {
      const rng = seededRng(11);
      let state = { ...start, first: 0, turn: 0 };
      for (let i = 0; i < rounds * 4; i++)
        state = {
          ...play(state, choose(state, 'hard', rng)),
          turn: (state.turn + 1) % 4,
          step: state.step + 1,
        };
      const shops = state.shops.map((s, i) => (i ? s : { ...s, ...mine }));
      return { ...state, deed: null, shops, ...more };
    },
  });
}

/** Sits down and waits for the table; returns the `push` of `sit`. */
export async function open(page, game) {
  const push = await sit(page, game);
  await page.waitForSelector('body.ready .panel');
  await page.evaluate(() => document.fonts.ready);
  return push;
}

const card = (id) => `#table [data-card="${id}"]`;
/** What the player has bought: 2, 3, 1, 2 and 1 jewels of the gems in order. */
const CARDS = [0, 25, 1, 6, 11, 2, 3, 48, 4];
/** The market with a jewel of `id` on its first stall. */
const selling = (state, id, tier) => ({
  market: state.market.map((row, t) => (t === tier ? [id, ...row.slice(1)] : row)),
});

/** A guest coming to the player's shop. */
export async function guest({ page, sleep }) {
  const game = table(8, {
    mine: { cards: [0, 5, 1, 6, 2, 7, 3, 8, 4], held: [9], gems: [2, 2, 2, 2, 2, 0], points: 6 },
    more: { guests: [8, 0, 5, 9] },
  });
  const push = await open(page, game);
  game.send('p0', 'buy', { card: 9 });
  push();
  await page.waitForSelector('#banner.shown');
  await sleep(420);
}

export default [
  {
    name: 'muc-tieu',
    play: async ({ page, sleep }) => {
      await open(page, table(17, { mine: { points: 13 } }));
      await sleep(400);
    },
  },
  {
    name: 'mot-luot',
    play: async ({ page, sleep }) => {
      await open(page, table(3));
      await sleep(400);
    },
  },
  {
    name: 'lay-ngoc',
    play: async ({ page, sleep }) => {
      await open(page, table(0));
      await sleep(1100);
      for (const g of [0, 1, 4]) await page.click(`.pile.g${g}`);
      await sleep(400);
    },
  },
  {
    name: 'mua',
    play: async ({ page, sleep }) => {
      const game = table(5);
      const more = selling(game.state, 46, 1);
      const mine = { cards: [1, 6, 4], gems: [2, 1, 1, 0, 3, 1], points: 1 };
      await open(page, table(5, { mine, more }));
      await page.click(card(46));
      await sleep(500);
    },
  },
  {
    name: 're-hon',
    crop: { x: 0, y: 256, w: 398 },
    play: async ({ page, sleep }) => {
      await open(page, table(9, { mine: { cards: CARDS, gems: [1, 0, 2, 1, 0, 0], points: 4 } }));
      await sleep(400);
    },
  },
  {
    name: 'giu-cho',
    crop: { x: 0, y: 119, w: 640 },
    play: async ({ page, sleep }) => {
      const mine = { held: [70, 63], gems: [1, 0, 2, 1, 1, 2] };
      await open(page, table(6, { mine }));
      await sleep(400);
    },
  },
  { name: 'khach-quy', play: guest },
  {
    name: 'ba-hang',
    crop: { x: 160, y: 0, w: 692 },
    play: async ({ page, sleep }) => {
      await open(page, table(2));
      await sleep(400);
    },
  },
  {
    name: 'het-van',
    play: async ({ page, sleep }) => {
      const game = table(20, {
        mine: { cards: [...CARDS, 71], guests: [8], gems: [0, 0, 0, 0, 0, 0], points: 16 },
        more: { last: true, first: 1 },
      });
      const push = await open(page, game);
      const most = game.state.bank.indexOf(Math.max(...game.state.bank.slice(0, 5)));
      const gems = game.state.bank.map((_, g) => (g === most ? 1 : 0));
      game.send('p0', 'take', { gems, back: gems.map(() => 0) });
      push();
      await page.waitForSelector('#result:not([hidden])');
      await sleep(700);
    },
  },
];
