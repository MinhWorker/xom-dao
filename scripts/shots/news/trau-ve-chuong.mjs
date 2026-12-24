/** Swipes the shortest way home until `left` swipes remain. */
async function herd({ page, sleep }, left) {
  for (;;) {
    const way = await page.evaluate(() => window.trauVeChuong.way());
    if (!way || way.length <= left) return way?.[0];
    await swipe(page, way[0]);
    await sleep(1500);
  }
}

const KEYS = { U: 'ArrowUp', R: 'ArrowRight', D: 'ArrowDown', L: 'ArrowLeft' };
const swipe = (page, dir) => page.keyboard.press(KEYS[dir]);

export default [
  {
    name: 'truot',
    query: 'demo&level=57',
    async play(tools) {
      const next = await herd(tools, 3);
      await swipe(tools.page, next);
      await tools.sleep(260);
    },
  },
  {
    name: 'vit',
    query: 'demo&level=70',
    async play(tools) {
      const next = await herd(tools, 4);
      await swipe(tools.page, next);
      await tools.sleep(420);
    },
  },
  {
    name: 've-chuong',
    query: 'demo&level=33',
    async play(tools) {
      const next = await herd(tools, 1);
      await swipe(tools.page, next);
      await tools.sleep(1050);
    },
  },
];
