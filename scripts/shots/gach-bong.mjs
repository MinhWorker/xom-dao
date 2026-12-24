/** The pictures of Gạch Bông's rules pages. */
import { levelAt } from '../../games/gach-bong/dist/server/game/rules.js';
import { cellsOf } from '../../games/gach-bong/dist/server/game/shapes.js';

/** Turns a piece in the crate and drags it over a spot, the level's answer by default, or `off` px from it. */
async function carry({ page, sleep }, n, i, spot, off = 0) {
  const { shape, lies, home } = levelAt(n).pieces[i];
  const [x, y, turn] = spot ?? home;
  const at = () => page.evaluate((p) => window.gachBong.piece(p), i);
  for (let t = lies; t % 4 !== turn; t++) {
    const { x: px, y: py } = await at();
    await page.mouse.click(px, py);
    await sleep(350);
  }
  const from = await at();
  const [u, v] = cellsOf(shape, turn)[0];
  const to = await page.evaluate(([a, b]) => window.gachBong.cell(a, b), [x + u, y + v]);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 6 });
  await page.mouse.move(to.x + off, to.y + off, { steps: 6 });
}

async function lay(it, n, i, spot) {
  await carry(it, n, i, spot);
  await it.page.mouse.up();
  await it.sleep(450);
}

export default [
  {
    name: 'nen',
    query: 'demo&level=22',
    play: async (it) => {
      await lay(it, 22, 0);
      await lay(it, 22, 1);
      await it.page.mouse.move(2, 478);
      await it.sleep(400);
    },
  },
  {
    name: 'so',
    query: 'demo&level=10',
    crop: { x: 166, y: 14, w: 454 },
    play: async (it) => {
      // Three tiles in the first column, which wants none.
      await lay(it, 10, 0, [0, 1, 1]);
      await lay(it, 10, 1);
      await it.page.mouse.move(2, 478);
      await it.sleep(400);
    },
  },
  {
    name: 'keo',
    query: 'demo&level=22',
    crop: { x: 176, y: 98, w: 678 },
    play: async (it) => {
      await lay(it, 22, 1);
      await carry(it, 22, 0, null, 34);
      await it.sleep(500);
    },
  },
  {
    name: 'mau',
    query: 'demo&level=52',
    crop: { x: 168, y: 2, w: 480 },
    play: async (it) => {
      await lay(it, 52, 0);
      await lay(it, 52, 1);
      await lay(it, 52, 2);
      await it.page.mouse.move(2, 478);
      await it.sleep(400);
    },
  },
  {
    name: 'o-dac-biet',
    query: 'demo&level=57',
    crop: { x: 166, y: 80, w: 688 },
  },
  {
    name: 'bong',
    query: 'demo&level=22',
    crop: { x: 176, y: 2, w: 678 },
    play: async (it) => {
      for (const i of [0, 1, 2]) await lay(it, 22, i);
      await it.page.waitForSelector('#end:not([hidden])', { timeout: 30_000 });
      await it.sleep(1200);
    },
  },
  {
    name: 'nha',
    query: 'demo&level=31&solved=30',
    play: async ({ page, sleep }) => {
      await page.click('#list');
      await sleep(600);
    },
  },
];
