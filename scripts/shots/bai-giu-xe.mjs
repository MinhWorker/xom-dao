/** The pictures of Bãi Giữ Xe's rules pages. */

/** Makes the next `n` moves of the way, each once the one before has been shown. */
async function go({ page, until }, n = 99) {
  const way = await page.evaluate((most) => window.baiGiuXe.way().slice(0, most), n);
  for (const move of way) {
    await until('the picture to catch up', () => page.evaluate(() => window.baiGiuXe.caught()));
    await page.evaluate((m) => window.baiGiuXe.drive(m), move);
    await page.waitForTimeout(80);
  }
}
const still = ({ page, until }) =>
  until('the picture to catch up', () => page.evaluate(() => window.baiGiuXe.caught()));

/** People say the same things every time from now on. */
const steady = (page, value = 0.3) =>
  page.evaluate((v) => {
    Math.random = () => v;
  }, value);

/** Stops the picture as soon as `test` holds in the page. */
const stopWhen = (page, test, after = 0) =>
  page.evaluate(
    ([source, ms]) =>
      new Promise((done) => {
        const holds = new Function(`return ${source}`);
        const look = () => {
          if (!holds()) return requestAnimationFrame(look);
          setTimeout(() => {
            window.requestAnimationFrame = () => 0;
            for (const a of document.getAnimations()) {
              a.pause();
              a.currentTime = 400;
            }
            done();
          }, ms);
        };
        look();
      }),
    [test, after],
  );

/** A player's helmets so far, instead of every level open. */
const solved = (page, n) =>
  page.evaluate((most) => {
    const { helmets } = window.baiGiuXe.state();
    helmets.forEach((_, i) => {
      helmets[i] = i < most ? [7, 7, 3, 7, 5, 7, 1][i % 7] : 0;
    });
  }, n);

export default [
  {
    name: 'bai',
    query: 'demo&level=59',
    hide: ['#bubble'],
  },
  {
    name: 'cham',
    query: 'demo&level=1',
    crop: { x: 154, y: 60, w: 700 },
  },
  {
    name: 'cho',
    query: 'demo&level=9',
    crop: { x: 294, y: 150, w: 560 },
    hide: ['#bubble'],
    play: async (it) => {
      await go(it, 2);
      await still(it);
      await it.sleep(300);
    },
  },
  {
    name: 'lien',
    query: 'demo&level=6',
    crop: { x: 334, y: 178, w: 520 },
    play: async (it) => {
      await go(it, 9);
      await still(it);
      await steady(it.page);
      await go(it, 1);
      await stopWhen(it.page, "document.getElementById('combo').textContent === '×4'", 260);
    },
  },
  {
    name: 'xe-dap',
    query: 'demo&level=13',
    crop: { x: 150, y: 90, w: 500 },
    hide: ['#bubble'],
    play: async (it) => {
      await go(it, 1);
      await still(it);
      const { x, y } = await it.page.evaluate(() => {
        const { vehicle } = window.baiGiuXe.way()[0];
        return window.baiGiuXe.at(vehicle);
      });
      await it.page.mouse.click(x, y);
      await it.sleep(500);
    },
  },
  {
    name: 'xich-lo',
    query: 'demo&level=28',
    crop: { x: 150, y: 60, w: 560 },
    hide: ['#bubble'],
    play: (it) => it.sleep(300),
  },
  {
    name: 'khoa',
    query: 'demo&level=43',
    crop: { x: 180, y: 70, w: 560 },
    hide: ['#bubble'],
    play: async (it) => {
      await go(it, 1);
      await still(it);
      await it.sleep(300);
    },
  },
  {
    name: 'ba-gac',
    query: 'demo&level=54',
    crop: { x: 150, y: 70, w: 560 },
    hide: ['#bubble'],
    play: async (it) => {
      await go(it, 4);
      await still(it);
      await go(it, 1);
      await it.sleep(130);
    },
  },
  {
    name: 'non',
    query: 'demo&level=3',
    crop: { x: 194, y: 60, w: 600 },
    play: async (it) => {
      await solved(it.page, 2);
      await steady(it.page);
      await go(it);
      await it.page.waitForSelector('#end:not([hidden])');
      await it.sleep(1500);
    },
  },
  {
    name: 'cac-bai',
    query: 'demo&level=30',
    play: async ({ page, sleep }) => {
      await solved(page, 29);
      await page.click('#list');
      await sleep(600);
    },
  },
];
