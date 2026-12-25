/** The pictures of Tìm Cún Con's rules pages. */
const KEYS = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' };

const caught = ({ page, until }) =>
  until('the picture to catch up', () => page.evaluate(() => window.timCun.caught()));

/** Goes the shortest way until `stop(state, before)` holds, or to the end; the last key pressed. */
async function go(it, stop = () => false) {
  let key = null;
  let before = null;
  for (;;) {
    const state = await it.page.evaluate(() => window.timCun.state());
    if (state.done || (before && stop(state, before))) return key;
    const way = await it.page.evaluate(() => window.timCun.way());
    if (!way?.length) return key;
    before = state;
    key = KEYS[way[0]];
    await it.page.keyboard.press(key);
    await it.sleep(60);
    await caught(it);
  }
}
/** Presses a key and stops the picture `ms` later. */
async function freeze({ page, sleep }, key, ms) {
  await page.evaluate((after) => {
    addEventListener(
      'keydown',
      () =>
        setTimeout(() => {
          window.requestAnimationFrame = () => 0;
        }, after),
      { once: true },
    );
  }, ms);
  await page.keyboard.press(key);
  await sleep(ms + 200);
}
/** Goes to the push `which` tells, takes it back and stops in the middle of it. */
async function inPush(it, which, ms) {
  const key = await go(it, which);
  await it.page.keyboard.press('KeyZ');
  await it.sleep(100);
  await caught(it);
  await it.sleep(500);
  await freeze(it, key, ms);
}
const pushes = (n) => (state) => state.moves.replace(/[a-z]/g, '').length >= n;

/** A player's bones so far, instead of every yard open. */
const solved = (page, n) =>
  page.evaluate((most) => {
    const { bones } = window.timCun.state();
    bones.forEach((_, i) => {
      bones[i] = i < most ? [3, 3, 2, 3, 2, 3, 1][i % 7] : 0;
    });
  }, n);

export default [
  { name: 'san', query: 'demo&level=45', hide: ['#bubble'] },
  {
    name: 'day',
    query: 'demo&level=3',
    hide: ['#bubble'],
    crop: { x: 190, y: 40, w: 560 },
    play: async (it) => {
      await inPush(it, ({ moves }) => /[LR]$/.test(moves), 170);
    },
  },
  {
    name: 'di',
    query: 'demo&level=5',
    hide: ['#bubble'],
    crop: { x: 170, y: 30, w: 600 },
    play: async (it) => {
      const { x, y } = await it.page.evaluate(() => {
        addEventListener(
          'pointerup',
          () =>
            setTimeout(() => {
              window.requestAnimationFrame = () => 0;
            }, 230),
          { once: true },
        );
        return window.timCun.at(3);
      });
      await it.page.mouse.click(x, y);
      await it.sleep(500);
    },
  },
  {
    name: 'nuoc',
    query: 'demo&level=14',
    hide: ['#bubble'],
    crop: { x: 180, y: 40, w: 580 },
    play: async (it) => {
      await go(it, ({ yard }) => yard.filled.includes(yard.kid));
      await it.sleep(700);
    },
  },
  {
    name: 'nut',
    query: 'demo&level=30',
    hide: ['#bubble'],
    crop: { x: 170, y: 30, w: 620 },
    play: async (it) => {
      await go(it, pushes(10));
      await it.sleep(700);
    },
  },
  {
    name: 'phuy',
    query: 'demo&level=38',
    hide: ['#bubble'],
    crop: { x: 180, y: 40, w: 580 },
    play: async (it) => {
      const far = (a, b) =>
        a.yard.boxes.some((at, i) => at >= 0 && Math.abs(at - b.yard.boxes[i]) === 4);
      await inPush(it, far, 330);
    },
  },
  {
    name: 'dan',
    query: 'demo&level=49',
    hide: ['#bubble'],
    crop: { x: 180, y: 40, w: 580 },
    play: async (it) => {
      await go(it, ({ yard }) => yard.found.length > 0);
      await it.sleep(1500);
      for (let i = 0; i < 2; i++) {
        const way = await it.page.evaluate(() => window.timCun.way());
        await it.page.keyboard.press(KEYS[way[0]]);
        await it.sleep(400);
      }
    },
  },
  {
    name: 'xuong',
    query: 'demo&level=4',
    crop: { x: 170, y: 120, w: 640 },
    play: async (it) => {
      await solved(it.page, 3);
      await it.page.evaluate(() => {
        Math.random = () => 0.4;
      });
      await go(it);
      await it.page.waitForSelector('#end:not([hidden])');
      await it.sleep(1200);
    },
  },
  {
    name: 'xom',
    query: 'demo&level=20',
    play: async ({ page, sleep }) => {
      await solved(page, 19);
      await page.click('#list');
      await sleep(600);
    },
  },
];
