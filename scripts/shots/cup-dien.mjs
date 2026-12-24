/** The pictures of Cúp Điện's rules pages. */
import { flow } from '../../games/cup-dien/dist/server/game/circuit.js';

const look = (page) =>
  page.evaluate(() => ({
    state: window.cupDien.state(),
    level: window.cupDien.level(),
    hint: window.cupDien.hint(),
  }));

async function tap(page, cell) {
  const { x, y } = await page.evaluate((i) => window.cupDien.at(i), cell);
  await page.mouse.click(x, y);
}

/** Turns boxes the way the answer has them until `enough(flow)` or the level is solved. */
async function light({ page, sleep }, enough = () => false) {
  for (let i = 0; i < 90; i++) {
    const { state, level, hint } = await look(page);
    if (state.solved || !hint || enough(flow(level, state.turns))) break;
    await tap(page, hint.cell);
    await sleep(60);
  }
  await sleep(1200);
}
const houses = (n) => (now) => now.lit.filter(Boolean).length >= n && !now.faults.length;

export default [
  { name: 'xom', query: 'demo&level=12', play: (it) => light(it, houses(3)) },
  {
    name: 'xoay',
    query: 'demo&level=3',
    crop: { x: 170, y: 36, w: 610 },
    play: (it) => light(it, houses(1)),
  },
  {
    name: 'chap',
    query: 'demo&level=16',
    crop: { x: 190, y: 14, w: 560 },
    play: async (it) => {
      await light(it, houses(2));
      await tap(it.page, 3);
      await it.sleep(250);
    },
  },
  {
    name: 'hai-day',
    query: 'demo&level=30',
    crop: { x: 126, y: 0, w: 728 },
    play: (it) => light(it, houses(3)),
  },
  {
    name: 'boc-nhua',
    query: 'demo&level=33',
    crop: { x: 300, y: 170, w: 330 },
    play: (it) => light(it, houses(2)),
  },
  {
    name: 'banh-rang',
    query: 'demo&level=40',
    crop: { x: 230, y: 10, w: 430 },
    play: (it) => light(it, houses(2)),
  },
  {
    name: 'bong',
    query: 'demo&level=10',
    crop: { x: 146, y: 165, w: 560 },
    play: async (it) => {
      await light(it);
      await it.page.waitForSelector('#win:not([hidden])');
      await it.sleep(1500);
    },
  },
  {
    name: 'goi-y',
    query: 'demo&level=10',
    crop: { x: 0, y: 134, w: 600 },
    play: async (it) => {
      await light(it, houses(1));
      await it.page.click('#hint');
      await it.sleep(300);
    },
  },
  {
    name: 'khu',
    query: 'demo&level=20',
    play: async ({ page, sleep }) => {
      // A player's way so far, instead of every level open.
      await page.evaluate(() => {
        const { bulbs } = window.cupDien.state();
        bulbs.forEach((_, i) => {
          bulbs[i] = i < 19 ? ([7, 7, 3, 7, 5, 7, 1][i % 7] ?? 7) : 0;
        });
      });
      await page.click('#address');
      await sleep(500);
    },
  },
];
