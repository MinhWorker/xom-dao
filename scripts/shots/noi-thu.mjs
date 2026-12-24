/** The pictures of Nối Thú Chợ Nổi's rules pages. */
import { linkOf, pairsOf } from '../../games/noi-thu/dist/server/game/rules.js';

const river = (page) => page.evaluate(() => window.noiThu.state());

async function tap(page, cell) {
  const { x, y } = await page.evaluate((c) => window.noiThu.at(c), cell);
  await page.mouse.click(x, y);
}

/** Pairs `n` times, as quickly as a run needs, each time the pair that `best` puts first. */
async function pair({ page, sleep }, n, best = () => 0) {
  for (let i = 0; i < n; i++) {
    const state = await river(page);
    if (state.phase !== 'play') return;
    const [first] = pairsOf(state).sort((a, b) => best(b, state) - best(a, state));
    for (const cell of first) await tap(page, cell);
    if (i < n - 1) await sleep(420);
  }
}

/** Longer ropes with more bends come first. */
const long = (cells, state) => {
  const path = linkOf(state, ...cells);
  const far = path
    .slice(1)
    .reduce((sum, [x, y], i) => sum + Math.abs(x - path[i][0]) + Math.abs(y - path[i][1]), 0);
  return path.length * 100 + far;
};

/** Stops the picture this long after what just happened. */
const freeze = (page, ms) =>
  page.evaluate(
    (wait) =>
      new Promise((done) => {
        setTimeout(() => {
          window.requestAnimationFrame = () => 0;
          done();
        }, wait);
      }),
    ms,
  );

/** Pairs `n` times once the boats have rowed in, and waits for the river to settle. */
async function play(it, n) {
  await it.sleep(1500);
  await pair(it, n);
  await it.sleep(1300);
}

export default [
  { name: 'cho', query: 'demo=7&level=4', play: (it) => play(it, 5) },
  {
    name: 'day',
    query: 'demo=5&level=3',
    crop: { x: 384, y: 86, w: 470 },
    play: async (it) => {
      await play(it, 8);
      await pair(it, 1, long);
      await freeze(it.page, 60);
    },
  },
  {
    name: 'dong',
    query: 'demo=3&level=33',
    crop: { x: 0, y: 60, w: 740 },
    play: (it) => play(it, 8),
  },
  {
    name: 'vat-can',
    query: 'demo=3&level=31',
    crop: { x: 200, y: 122, w: 606 },
    play: (it) => play(it, 8),
  },
  {
    name: 'tu-va',
    query: 'demo=3&level=6',
    crop: { x: 310, y: 164, w: 290 },
    play: async (it) => {
      await play(it, 5);
      await it.sleep(1200);
    },
  },
  {
    name: 'sao',
    query: 'demo=3&level=2',
    crop: { x: 118, y: 66, w: 620 },
    play: async (it) => {
      await it.sleep(1500);
      await pair(it, 40);
      await it.page.waitForSelector('#card:not([hidden])');
      await it.sleep(1500);
    },
  },
  {
    name: 'goi-y',
    query: 'demo=3&level=14',
    play: async (it) => {
      await play(it, 5);
      await it.page.click('#hint');
      await it.sleep(500);
    },
  },
  {
    name: 'cac-cho',
    query: 'demo=3&level=20',
    play: async ({ page, sleep }) => {
      await page.evaluate(() => {
        const { stars, coins } = window.noiThu.state();
        stars.forEach((n, i) => {
          if (!n) return;
          stars[i] = [3, 3, 2, 3, 2, 3, 1][i % 7];
          coins[i] = 900 + i * 90;
        });
      });
      await page.click('#list');
      await sleep(600);
    },
  },
];
