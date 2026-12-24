/** The pictures of Dò San Hô's rules pages. */
import { levelAt } from '../../games/do-san-ho/dist/server/game/rules.js';

const SHOWN = 1;
const reef = (page) => page.evaluate(() => window.sanHo.state());

async function press(page, cell, button = 'left') {
  const { x, y } = await page.evaluate((i) => window.sanHo.at(i), cell);
  await page.mouse.click(x, y, { button });
}

/** Opens the cells without an urchin from the top left on, until this share of them is alive. */
async function open({ page, sleep }, share) {
  const { level } = await reef(page);
  const safe = levelAt(level).cells.flatMap((cell, i) => (cell.kind ? [i] : []));
  for (const cell of safe) {
    const { cells } = await reef(page);
    if (safe.filter((i) => cells[i] === SHOWN).length >= share * safe.length) break;
    if (cells[cell] === SHOWN) continue;
    await press(page, cell);
    await sleep(120);
  }
  await sleep(900);
}

/** Puts a buoy on the urchins that `test` picks. */
async function buoys({ page, sleep }, test = () => true) {
  const { level } = await reef(page);
  for (const [cell, { kind }] of levelAt(level).cells.entries()) {
    if (kind || !test(cell)) continue;
    await press(page, cell, 'right');
    await sleep(80);
  }
}

/** Points at an open creature, which lights up what it counts. */
async function point({ page, sleep }, kind, nth = 0) {
  const { level, cells } = await reef(page);
  const at = levelAt(level).cells.flatMap((c, i) =>
    c.kind === kind && cells[i] === SHOWN ? [i] : [],
  );
  const { x, y } = await page.evaluate((i) => window.sanHo.at(i), at[nth] ?? at[0]);
  await page.mouse.move(x, y);
  await sleep(700);
}

export default [
  {
    name: 'ran',
    query: 'demo&level=9',
    play: async (it) => {
      await open(it, 0.6);
      await it.page.mouse.move(840, 470);
      await it.sleep(500);
    },
  },
  {
    name: 'mo',
    query: 'demo&level=8',
    crop: { x: 268, y: 6, w: 380 },
    play: async (it) => {
      await open(it, 0.55);
      await point(it, 'coral', 1);
    },
  },
  {
    name: 'phao',
    query: 'demo&level=15',
    crop: { x: 0, y: 119, w: 640 },
    play: async (it) => {
      await open(it, 0.8);
      await it.page.click('#mark');
      await buoys(it);
      await it.sleep(900);
    },
  },
  {
    name: 'cua-ca',
    query: 'demo&level=37',
    crop: { x: 178, y: 30, w: 560 },
    play: async (it) => {
      await open(it, 0.6);
      await point(it, 'fish', 1);
    },
  },
  {
    name: 'sua',
    query: 'demo&level=24',
    crop: { x: 176, y: 14, w: 640 },
    play: async (it) => {
      await open(it, 0.5);
      await point(it, 'jelly', 1);
    },
  },
  {
    name: 'bach-tuoc',
    query: 'demo&level=42',
    crop: { x: 176, y: 95, w: 500 },
    play: async (it) => {
      await open(it, 0.6);
      await buoys(it);
      await point(it, 'octopus', 1);
    },
  },
  {
    name: 'ngoc',
    query: 'demo&level=44',
    crop: { x: 0, y: 119, w: 640 },
    play: async (it) => {
      await open(it, 1);
      await it.page.waitForSelector('#end:not([hidden])', { timeout: 60_000 });
      await it.sleep(1500);
    },
  },
  {
    name: 'ban-do',
    query: 'demo&level=16&solved=15',
    view: { width: 1024, height: 576 },
    play: async ({ page, sleep }) => {
      await page.click('#list');
      await page.evaluate(() => document.getElementById('chart').scrollBy(0, -210));
      await sleep(600);
    },
  },
];
