/** The pictures of Đào Xuyên Đảo's rules pages. */
import { K } from '../../games/dao-xuyen-dao/dist/server/game/content.js';
import { coreHp } from '../../games/dao-xuyen-dao/dist/server/game/economy.js';

const WIDTH = 13;
const dive = (page) => page.evaluate(() => window.daoXuyenDao.state().dive);
const set = (page, next) =>
  page.evaluate((s) => Object.assign(window.daoXuyenDao.state(), s), next);
const setDive = (page, next) =>
  page.evaluate((s) => Object.assign(window.daoXuyenDao.state().dive, s), next);

/** Goes down, with the first dive's hint gone. */
async function down({ page, until }) {
  await set(page, { dives: 5 });
  await page.click('#go');
  await until('the dive', () => dive(page));
}

/** Puts kinds of ground around the digger: a line of text a row from the one under it, a letter a cell. */
async function lay(page, rows, letters) {
  const { top, digger, cells } = await dive(page);
  const from = Math.round(digger.y) + 1 - top;
  for (const [i, line] of rows.entries())
    for (const [x, letter] of [...line].entries())
      if (letters[letter] !== undefined) cells[(from + i) * WIDTH + x] = letters[letter];
  await setDive(page, { cells });
}

/** Digs down until the digger is this many rows under where it began. */
async function dig({ page, until }, rows) {
  const { digger } = await dive(page);
  await until(
    'the digger to get there',
    async () => (await dive(page)).digger.y >= digger.y + rows,
    40,
  );
}

const PATCHES = { '.': K.soil, p: K.pink, c: K.cyan, l: K.lime, d: K.oreB, a: K.oreA, r: K.rock };

export default [
  {
    name: 'xuyen-dao',
    query: 'demo=4&layer=5&tools=22',
    play: async (it) => {
      await down(it);
      await lay(
        it.page,
        [
          '.............',
          '...pp..ccc...',
          '..ppp...cc.d.',
          '..pp.........',
          '.d....lll..a.',
          'cc...llll....',
          'ccc...ll..ppp',
          '.c.a......pp.',
        ],
        PATCHES,
      );
      await dig(it, 3);
    },
  },
  {
    name: 'chuyen-dao',
    query: 'demo=6&layer=2&tools=10',
    play: async (it) => {
      await down(it);
      await setDive(it.page, { streak: 9, hot: 70, cash: 340 });
      await dig(it, 3);
    },
  },
  {
    name: 'tang-tren',
    query: 'demo=2&layer=3&tools=13',
    play: async (it) => {
      await down(it);
      await lay(
        it.page,
        [
          '.............',
          '....gggg.g...',
          '..a..a.ggg.a.',
          '.....g..g....',
          '.a...gg.gd...',
          '...d.....a...',
        ],
        { ...PATCHES, g: K.gas },
      );
      await it.until('the gas to go off', async () => {
        const { fuses } = await dive(it.page);
        return fuses.length > 0;
      });
      await it.sleep(520);
    },
  },
  {
    name: 'tang-duoi',
    query: 'demo=5&layer=6&tools=24',
    play: async (it) => {
      await down(it);
      await lay(
        it.page,
        [
          '.............',
          '.f.........f.',
          '.ff..a....ff.',
          'fff......fff.',
          '.f..d..a..ff.',
          '...ff.....f..',
          '..fff..d.....',
        ],
        { ...PATCHES, f: K.lava },
      );
      await dig(it, 3);
    },
  },
  {
    name: 'long-dat',
    query: 'demo=3&layer=1&tools=6',
    crop: { x: 177, y: 105, w: 500 },
    play: async (it) => {
      await down(it);
      await lay(it.page, ['.............', '...h.....R...', '......b......', '.............'], {
        ...PATCHES,
        h: K.chest,
        R: K.relic,
        b: K.barrel,
      });
      const { digger } = await dive(it.page);
      await setDive(it.page, { digger: { ...digger, swing: 6000 } });
      await it.sleep(2200);
    },
  },
  {
    name: 'trai',
    query: 'demo=8&layer=5&tools=18&cash=48000',
    play: async ({ page, sleep }) => {
      await set(page, { rigs: [9, 7, 5, 3, 0, 0, 0, 0] });
      await page.getByRole('button', { name: 'Giàn khoan' }).click();
      await sleep(900);
    },
  },
  {
    name: 'loi',
    query: 'demo=9&layer=7&tools=28',
    play: async (it) => {
      await set(it.page, {
        core: coreHp(await it.page.evaluate(() => window.daoXuyenDao.state())) * 0.6,
      });
      await down(it);
      await dig(it, 3);
      await it.sleep(1500);
    },
  },
  {
    name: 'co-vat',
    query: 'demo=9&layer=7&tools=28',
    play: async ({ page, sleep }) => {
      await set(page, { phase: 'gift', offer: ['trong', 'giay', 'set'] });
      await sleep(2500);
    },
  },
];
