/** Vựa Lúa's pictures for the Hub's news panel. */
const skip = (page, seconds) => page.evaluate((s) => window.vuaLua.skip(s), seconds);
const press = (page, selector) => page.evaluate((s) => document.querySelector(s).click(), selector);

export default [
  {
    name: 'cay-ky-nang',
    query: 'demo=4&auto',
    view: { width: 1200, height: 675 },
    hide: ['#toasts', '.scroll', '#fx'],
    async play({ page, sleep }) {
      await skip(page, 2000);
      await press(page, '#dock [data-part="tree"]');
      await sleep(900);
      await press(page, '.whole');
      await sleep(900);
    },
  },
  {
    name: 'nong-trai',
    query: 'demo=4&auto',
    view: { width: 854, height: 480 },
    hide: ['#toasts', '.scroll'],
    async play({ page, sleep, until }) {
      await skip(page, 3300);
      await sleep(1500);
      const ripe = () => window.vuaLua.state().plots.filter((p) => p.stage === 'ripe').length;
      await until('a harvest', async () => {
        if ((await page.evaluate(ripe)) > 2) return true;
        await skip(page, 1);
        return false;
      });
      const spots = await page.evaluate(() =>
        window.vuaLua
          .state()
          .plots.flatMap((p, plot) => (p.stage === 'ripe' ? [window.vuaLua.at({ plot })] : [])),
      );
      await page.mouse.move(spots[0].x, spots[0].y);
      await page.mouse.down();
      for (const { x, y } of spots) {
        await page.mouse.move(x, y);
        await sleep(90);
      }
      await page.mouse.up();
      await sleep(260);
    },
  },
  {
    name: 'lang',
    query: 'demo=4&auto',
    view: { width: 854, height: 480 },
    hide: ['#toasts', '.scroll'],
    async play({ page, sleep }) {
      await skip(page, 5200);
      await press(page, '#dock [data-part="village"]');
      await sleep(3600);
    },
  },
];
