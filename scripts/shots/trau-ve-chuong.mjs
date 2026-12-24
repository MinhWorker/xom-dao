/** The pictures of Trâu Về Chuồng's rules pages. */
const KEYS = { U: 'ArrowUp', D: 'ArrowDown', L: 'ArrowLeft', R: 'ArrowRight' };

/** Swipes the shortest way home, `n` times or to the end. */
async function herd({ page, sleep }, n = 99, pause = 1200) {
  for (let i = 0; i < n; i++) {
    const way = await page.evaluate(() => window.trauVeChuong.way());
    if (!way?.length) return;
    await page.keyboard.press(KEYS[way[0]]);
    await sleep(pause);
  }
}

/** The herd says the same thing every time from now on. */
const steady = (page, value = 0.2) =>
  page.evaluate((v) => {
    Math.random = () => v;
  }, value);

/** Stops the picture once the pixel at (x, y) is nearly white: the hint's arrow fades in and out. */
const stillWhenBright = (page, x, y) =>
  page.evaluate(
    ([left, top]) =>
      new Promise((done) => {
        const from = document.querySelector('canvas');
        const pen = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
        const look = () => {
          const zoom = from.width / from.clientWidth;
          pen.drawImage(from, left * zoom, top * zoom, 1, 1, 0, 0, 1, 1);
          const [r, g, b] = pen.getImageData(0, 0, 1, 1).data;
          if (r < 235 || g < 220 || b < 195) return requestAnimationFrame(look);
          window.requestAnimationFrame = () => 0;
          done();
        };
        requestAnimationFrame(look);
      }),
    [x, y],
  );

/** A player's bells so far, instead of every field open. */
const solved = (page, n) =>
  page.evaluate((most) => {
    const { bells } = window.trauVeChuong.state();
    bells.forEach((_, i) => {
      bells[i] = i < most ? [3, 3, 2, 3, 2, 3, 1][i % 7] : 0;
    });
  }, n);

export default [
  {
    name: 'ruong',
    query: 'demo&level=10',
    hide: ['#bubble'],
    play: (it) => herd(it, 1),
  },
  {
    name: 'vuot',
    query: 'demo&level=1',
    play: async ({ page, sleep }) => {
      await sleep(800);
      await stillWhenBright(page, 440, 190);
    },
  },
  {
    name: 'nghe',
    query: 'demo&level=15',
    hide: ['#bubble'],
    crop: { x: 170, y: 86, w: 570 },
    play: (it) => herd(it, 1),
  },
  {
    name: 'rom',
    query: 'demo&level=33',
    crop: { x: 152, y: 70, w: 600 },
    play: async (it) => {
      await herd(it, 3);
      await it.sleep(1200);
      await steady(it.page);
      await herd(it, 1, 600);
    },
  },
  {
    name: 'muong',
    query: 'demo&level=42',
    hide: ['#bubble'],
    crop: { x: 150, y: 130, w: 500 },
    play: (it) => herd(it, 3),
  },
  {
    name: 'trau-li',
    query: 'demo&level=60',
    crop: { x: 230, y: 0, w: 600 },
    play: async (it) => {
      await herd(it, 2);
      await it.sleep(1200);
      await steady(it.page);
      await herd(it, 1, 900);
    },
  },
  {
    name: 'vit',
    query: 'demo&level=66',
    hide: ['#bubble'],
    crop: { x: 150, y: 22, w: 690 },
    play: (it) => herd(it, 1, 900),
  },
  {
    name: 'mo',
    query: 'demo&level=10',
    crop: { x: 176, y: 146, w: 590 },
    play: async (it) => {
      await solved(it.page, 9);
      await steady(it.page);
      await herd(it);
      await it.page.waitForSelector('#end:not([hidden])');
      await it.sleep(1500);
    },
  },
  {
    name: 'lang',
    query: 'demo&level=30',
    play: async ({ page, sleep }) => {
      await solved(page, 29);
      await page.click('#list');
      await sleep(600);
    },
  },
];
