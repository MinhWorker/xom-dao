import manifest from '../../games/xuc-xac-noi-doi/dist/manifest.js';
import { XucXacNoiDoiGame } from '../../games/xuc-xac-noi-doi/dist/server/game/XucXacNoiDoiGame.js';
import { arranged, sit } from './bai-cao.mjs';

/** A round under way with this dice, `bids` made as `[seat, count, face]` and `turn` to play. */
export const round = (dice, bids, turn = 0, more = {}) =>
  arranged(XucXacNoiDoiGame, manifest, {
    change: (state) => ({
      ...state,
      step: 1,
      round: 3,
      dice,
      bids: bids.map(([seat, count, face]) => ({ seat, count, face })),
      turn,
      ...more,
    }),
  });

const DICE = [
  [1, 1, 3, 5, 5],
  [2, 3, 4, 6],
  [2, 2, 5, 6, 6],
  [3, 4, 4, 6, 6],
];
const CLAIMS = [
  [1, 3, 5],
  [2, 5, 2],
  [3, 7, 5],
];

/** Seats the page before a claim to be answered. */
export async function claimed(page, game, sleep) {
  const push = await sit(page, game);
  await page.waitForSelector('#panel:not([hidden])');
  await sleep(700);
  return push;
}

/** Stops the page's own waits once `selector` says `words`, so the picture is taken right there. */
const hold = (page, selector, words) =>
  page.evaluate(
    ([selector, words]) => {
      const wait = window.setTimeout.bind(window);
      window.setTimeout = (run, ms) => {
        window.held ||= !!document.querySelector(selector)?.textContent.startsWith(words);
        return window.held ? 0 : wait(run, ms);
      };
    },
    [selector, words],
  );

/** Calls the last claim and lets the page play on until `selector` says `words`. */
export async function called(page, selector, words, sleep) {
  await hold(page, selector, words);
  await page.click('#call');
  await page.waitForFunction(() => window.held, null, { timeout: 30_000 });
  await sleep(700);
}

export default [
  {
    name: 'muc-tieu',
    play: async ({ page, sleep }) => {
      await claimed(page, round(DICE, CLAIMS), sleep);
      await called(page, '#verdict', 'Nam nói dối', sleep);
    },
  },
  {
    name: 'xuc-xac-cua-ban',
    crop: { x: 0, y: 178, w: 530 },
    play: async ({ page, sleep }) => {
      await claimed(page, round(DICE, [], 2), sleep);
    },
  },
  {
    name: 'doan',
    crop: { x: 494, y: 277, w: 360 },
    play: async ({ page, sleep }) => {
      await claimed(page, round(DICE, []), sleep);
      await page.click('[data-face="5"]');
      await sleep(400);
    },
  },
  {
    name: 'doan-cao-hon',
    play: async ({ page, sleep }) => {
      await claimed(page, round(DICE, CLAIMS), sleep);
    },
  },
  {
    name: 'mat-1',
    crop: { x: 142, y: 140, w: 560 },
    play: async ({ page, sleep }) => {
      await claimed(page, round(DICE, [[3, 4, 5]]), sleep);
      await called(page, '#verdict', 'Nam nói thật', sleep);
    },
  },
  {
    name: 'noi-doi',
    play: async ({ page, sleep }) => {
      const game = round(DICE, [[0, 6, 5]], 1);
      const push = await claimed(page, game, sleep);
      await hold(page, '#who', 'Bạn đoán');
      game.send('p1', 'call', {});
      push();
      await page.waitForSelector('#shout.shown', { state: 'attached' });
      await page.evaluate(() => {
        for (const motion of document.querySelector('#shout').getAnimations()) {
          motion.pause();
          motion.currentTime = 600;
        }
      });
      await sleep(500);
    },
  },
  {
    name: 'dem',
    play: async ({ page, sleep }) => {
      await claimed(page, round(DICE, [[3, 6, 5]]), sleep);
      await called(page, '#sum', '4', sleep);
    },
  },
  {
    name: 'het-van',
    play: async ({ page, sleep }) => {
      const game = round([[3, 5], [], [4], []], [[2, 3, 6]], 0, { out: [1, 3], round: 14 });
      const push = await claimed(page, game, sleep);
      await page.click('#call');
      await sleep(400);
      game.fireTimer();
      push();
      await page.waitForSelector('#banner.shown', { timeout: 30_000 });
      await sleep(1100);
    },
  },
];
