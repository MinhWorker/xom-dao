import { seededRng, shuffle } from '@xomdao/sdk';
import manifest from '../../games/mat-chuoc/dist/manifest.js';
import { MatChuocGame } from '../../games/mat-chuoc/dist/server/game/MatChuocGame.js';
import {
  allTiles,
  isFlower,
  kindName,
  kindOf,
  sortTiles,
} from '../../games/mat-chuoc/dist/server/game/tiles.js';
import { arranged, sit } from './bai-cao.mjs';

const SUITS = { v: 'Vạn', s: 'Sách', w: 'Văn' };
const nameOf = (short) => (/^\d/.test(short) ? `${short[0]} ${SUITS[short[1]]}` : short);

/**
 * A hand well under way. Tiles are named "3v" (Vạn), "3s" (Sách), "3w" (Văn), "Đông" or "Trung":
 * `mine` is the player's rack, `drawn` what they just drew, `melds` what they took ("pong 5v 5v 5v"),
 * `thrown` how many tiles each has discarded, `give` a tile Nam, on their left, holds and has the
 * turn with. The others hold what `seed` leaves them.
 */
function table({ mine, drawn, melds = [], flowers = 'Mai', give, thrown = 7, seed = 1, more }) {
  const pool = allTiles();
  const take = (names) =>
    names.split(' ').map((short) => {
      const at = pool.findIndex((t) => kindName(kindOf(t)) === nameOf(short));
      if (at < 0) throw new Error(`No ${short} left`);
      return pool.splice(at, 1)[0];
    });
  const open = melds.map((meld) => {
    const [type, ...names] = meld.split(' ');
    const tiles = take(names.join(' '));
    return { type, tiles, from: 3, taken: tiles[0], hidden: false };
  });
  const rack = take(mine);
  const last = drawn ? take(drawn)[0] : null;
  const given = give ? take(give)[0] : null;
  const blooms = flowers ? take(flowers) : [];
  const rest = shuffle(seededRng(seed), pool);
  const plain = rest.filter((t) => !isFlower(t));
  const deal = (n) => plain.splice(0, n);
  const racks = [sortTiles([...rack, ...(last === null ? [] : [last])]), deal(13), deal(13)];
  racks.push(given === null ? deal(13) : sortTiles([...deal(13), given]));
  const discards = [0, 1, 2, 3].map(() => deal(thrown));
  const petals = rest.filter(isFlower);
  const game = arranged(MatChuocGame, manifest, {
    change: (state) => ({
      ...state,
      phase: 'turn',
      hand: 3,
      dealer: 1,
      turn: given === null ? 0 : 3,
      points: [18, -6, 4, -16],
      racks,
      drawn: last ?? given,
      melds: [open, [], [], []],
      flowers: [blooms, petals.splice(0, 1), petals.splice(0, 2), []],
      discards,
      wall: [...plain, ...petals],
      ...more,
    }),
  });
  return {
    game,
    throwGiven: () => game.send('p3', 'discard', { tile: given }),
  };
}

const WINNING = {
  mine: '2v 3v 4v 6v 6v 6v 3s 4s 5s 7w 8w 9w Đông',
  drawn: 'Đông',
};

/** The player calls Ù and the hand's sums are up. */
async function win({ page, sleep }, hand) {
  await sit(page, table(hand).game);
  await page.locator('#actions .win').click();
  await page.waitForSelector('#result:not([hidden])');
  await sleep(1800);
}

export default [
  {
    name: 'muc-tieu',
    play: async ({ page, sleep }) => {
      await sit(page, table(WINNING).game);
      await page.locator('#actions .win').click();
      await page.waitForSelector('#shouts .big');
      await sleep(750);
    },
  },
  {
    name: 'quan-bai',
    crop: { x: 0, y: 0, w: 854 },
    play: async ({ page, sleep }) => {
      await sit(
        page,
        table({
          mine: '1v 5v 9v 1s 5s 9s 1w 5w 9w Đông Nam Trung Phát',
          drawn: 'Bạch',
          flowers: 'Xuân Cúc',
        }).game,
      );
      await sleep(1500);
    },
  },
  {
    name: 'bo-va-doi',
    play: async ({ page, sleep }) => {
      await sit(
        page,
        table({ mine: '3v 4v 5v 7s 7s 7s 2w 3w 4w Trung Trung Trung 9w', drawn: '9w' }).game,
      );
      await sleep(1500);
    },
  },
  {
    name: 'luot-choi',
    play: async ({ page, sleep }) => {
      await sit(page, table({ mine: '2v 3v 4v 6v 7v 3s 4s 5s 5w 5w 7w 8w Bắc', drawn: '2s' }).game);
      await page.waitForFunction(() => window.matChuoc.ready());
      const tile = await page.evaluate(() => window.matChuoc.hand().find((t) => t.name === 'Bắc'));
      await page.mouse.move(tile.x, tile.y);
      await page.mouse.down();
      await page.mouse.move(tile.x - 60, tile.y - 130, { steps: 14 });
      await sleep(600);
    },
  },
  {
    name: 'an-phong-cong',
    play: async ({ page, sleep }) => {
      const { game, throwGiven } = table({
        mine: '3v 4v 5v 5v 5v 6v 2s 3s 4s 7w 8w 9w Trung',
        give: '5v',
      });
      const push = await sit(page, game);
      await sleep(1500);
      throwGiven();
      push();
      await page.waitForSelector('#actions button');
      await sleep(900);
    },
  },
  {
    name: 'u-bai',
    play: async ({ page, sleep }) => {
      const { game, throwGiven } = table({
        mine: '2v 3v 4v 6s 7s 8s 3w 4w 5w 5w',
        melds: ['pong Trung Trung Trung'],
        give: '2w',
      });
      const push = await sit(page, game);
      await sleep(1500);
      throwGiven();
      push();
      await page.waitForSelector('#actions .win');
      await sleep(900);
    },
  },
  {
    name: 'tra-diem',
    play: async ({ page, sleep }) => {
      const { game, throwGiven } = table({
        mine: '2v 3v 4v 6s 7s 8s 3w 4w 5w 5w',
        melds: ['pong Trung Trung Trung'],
        give: '2w',
        seed: 4,
      });
      const push = await sit(page, game);
      await sleep(1200);
      throwGiven();
      push();
      await page.locator('#actions .win').click();
      await page.waitForSelector('#result:not([hidden])');
      await sleep(1800);
    },
  },
  {
    name: 'phan-nho',
    play: (it) =>
      win(it, { mine: '1v 2v 3v 4v 5v 6v 3s 4s 5s 7w 8w 2s 2s', drawn: '9w', flowers: '' }),
  },
  {
    name: 'phan-lon',
    play: (it) =>
      win(it, { mine: '4s 4s 4s 7s 7s 7s 9s 9s 9s Nam', drawn: 'Nam', melds: ['pong 1s 1s 1s'] }),
  },
  {
    name: 'man',
    play: (it) =>
      win(it, { mine: '1v 9v 1s 9s 1w 9w Đông Nam Tây Bắc Trung Phát Bạch', drawn: 'Trung' }),
  },
];
