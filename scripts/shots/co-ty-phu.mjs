import { optionsSchema, testGame } from '@xomdao/sdk';
import manifest from '../../games/co-ty-phu/dist/manifest.js';
import { CoTyPhuGame } from '../../games/co-ty-phu/dist/server/game/CoTyPhuGame.js';
import { levelCost } from '../../games/co-ty-phu/dist/server/game/economy.js';
import { TUNING } from '../../games/co-ty-phu/dist/server/game/tuning.js';
import { sit } from './bai-cao.mjs';

/** Who owns what an hour in: tile → [seat, level]. */
const TOWN = {
  1: [1, 2],
  3: [1, 1],
  5: [2, 0],
  6: [2, 3],
  8: [2, 4],
  11: [3, 2],
  13: [3, 1],
  14: [3, 3],
  15: [0, 0],
  16: [1, 2],
  18: [2, 1],
  21: [0, 3],
  23: [0, 2],
  24: [0, 4],
  25: [0, 0],
  26: [3, 1],
  29: [1, 3],
  31: [1, 5],
  32: [1, 2],
  35: [3, 0],
  36: [2, 2],
  37: [3, 1],
};
const TILES = [33, 12, 27, 19];

/**
 * A Match well under way: `town` adds to who owns what, `me` and `more` alter the first player and
 * the state, `dice` are the rolls to come and `chance` the Cards on top of Cơ hội.
 */
function match({ town = {}, me, others = {}, more, dice = [], chance = [] } = {}) {
  const lots = Array(40).fill(null);
  for (const [tile, lot] of Object.entries({ ...TOWN, ...town }))
    if (lot)
      lots[tile] = {
        owner: lot[0],
        level: lot[1],
        built: Math.max(0, lot[1] - 1) * levelCost(TUNING, Number(tile)),
      };
  const game = new CoTyPhuGame({
    dice: (_, roll) => dice[roll - 40] ?? [2, 3],
    arrange: (state) => ({
      ...state,
      rolls: 40,
      players: state.players.map((player, s) => ({
        ...player,
        cash: [1240, 860, 1510, 690][s],
        tile: TILES[s],
        ...(s ? others[s] : me),
      })),
      lots,
      decks: {
        ...state.decks,
        chance: [...chance, ...state.decks.chance.filter((id) => !chance.includes(id))],
      },
      ...more,
    }),
  });
  return testGame(game, ['p0', 'p1', 'p2', 'p3'], { options: optionsSchema(manifest).parse({}) });
}

/** Opens the Match and waits until the first player may act on `selector`. */
async function open({ page, sleep }, game, selector = '#panel-buttons button') {
  const push = await sit(page, game);
  await page.waitForSelector(selector, { timeout: 40000 });
  await sleep(1200);
  return push;
}
const ROLL = '#roll:not([hidden])';
const hide = ['#roster', '.tools'];

export default [
  { name: 'muc-tieu', play: (it) => open(it, match(), ROLL) },
  {
    name: 'gieo-va-di',
    play: async (it) => {
      await open(it, match({ dice: [[5, 5]] }), ROLL);
      await it.page.locator('#roll').click();
      await it.sleep(2300);
    },
  },
  {
    name: 'mua-va-xay',
    crop: { x: 142, y: 160, w: 568 },
    hide,
    play: (it) =>
      open(
        it,
        match({
          town: { 36: null, 37: [0, 2], 39: [0, 1] },
          me: { tile: 36 },
          more: { phase: 'buy' },
        }),
      ),
  },
  {
    name: 'tien-thue',
    crop: { x: 107, y: 56, w: 640 },
    hide,
    play: async (it) => {
      const game = match({
        town: { 24: [0, 5] },
        others: { 1: { tile: 17, cash: 2900 } },
        dice: [[3, 4]],
        more: { turn: 1 },
      });
      const push = await sit(it.page, game);
      await it.page.waitForSelector('#roster > *');
      await it.sleep(5000);
      game.send('p1', 'roll', {});
      push();
      await it.page.waitForSelector('.bill', { timeout: 20000 });
      await it.sleep(900);
    },
  },
  {
    name: 'mua-lai',
    crop: { x: 142, y: 160, w: 568 },
    hide,
    play: (it) =>
      open(it, match({ town: { 13: [3, 3] }, me: { tile: 13 }, more: { phase: 'takeover' } })),
  },
  {
    name: 'san-bay-va-thue',
    crop: { x: 107, y: 50, w: 640 },
    hide,
    play: async (it) => {
      await open(it, match({ me: { tile: 20 }, more: { phase: 'fly' } }));
      await it.page.mouse.move(626, 270, { steps: 5 });
      await it.sleep(900);
    },
  },
  {
    name: 'nha-tu',
    crop: { x: 0, y: 129, w: 624 },
    play: (it) => open(it, match({ me: { tile: 10, jailed: true, jailTries: 1, jailCards: 1 } })),
  },
  {
    name: 'rut-the',
    crop: { x: 170, y: 95, w: 514 },
    play: async (it) => {
      await open(it, match({ me: { tile: 17 }, dice: [[2, 3]], chance: ['chance-quiz'] }), ROLL);
      await it.page.locator('#roll').click();
      await it.page.waitForSelector('.cardshow:not([hidden]) button.choice', { timeout: 20000 });
      await it.sleep(1500);
    },
  },
  {
    name: 'hieu-ung',
    crop: { x: 0, y: 294, w: 330 },
    play: (it) =>
      open(
        it,
        match({
          me: {
            effects: ['lucky', 'startup'].map((id) => ({ id, turns: 2, fresh: false })),
          },
        }),
        ROLL,
      ),
  },
  {
    name: 'no-va-pha-san',
    crop: { x: 82, y: 52, w: 744 },
    hide,
    play: async (it) => {
      const debt = { from: 0, to: 1, amount: 900, suggested: [{ tile: 24 }] };
      await open(it, match({ me: { tile: 31, cash: 180 }, more: { phase: 'debt', debt } }));
      for (const [x, taps] of [
        [405, 4],
        [296, 3],
        [369, 2],
      ])
        for (let i = 0; i < taps; i++) {
          await it.page.mouse.click(x, 83);
          await it.sleep(250);
        }
      await it.sleep(800);
    },
  },
];
