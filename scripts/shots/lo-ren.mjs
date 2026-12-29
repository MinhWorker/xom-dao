// The rules pictures of Lò Rèn Cuối Xóm. `window.loRen.work(ticks)` plays the open step with a steady
// hand; `mix` puts metals on the bench; `state()` is the run.

const run = (page) => page.evaluate(() => Boolean(window.loRen?.state()));

/** Forges `mix` up to the start of the step named `to`, or until the weapon is ready. */
async function forge({ page, until, sleep }, mix, to) {
  await page.click('[data-go="bench"]');
  await page.evaluate((it) => window.loRen.mix(it), mix);
  await page.click('[data-go="forge"]');
  for (const step of ['melt', 'shape', 'quench', 'edge']) {
    await until(step, () =>
      page.evaluate((s) => {
        const job = window.loRen.state().job;
        return job?.step === s && job.rest === 0;
      }, step),
    );
    if (step === to) return;
    await page.evaluate(() => window.loRen.work());
  }
  await until('the weapon', () => page.evaluate(() => window.loRen.state().weapon));
  await sleep(1500);
}

const scene = (name, query, play, more) => ({
  name,
  query: `demo=5&${query}`,
  touch: false,
  play: async (tools) => {
    await tools.until('the shop', () => run(tools.page));
    await play(tools);
    await tools.sleep(400);
  },
  ...more,
});

const RICH =
  'coins=186&scales=31&stock=dong:4,than:6,thiec:3,chi:2,bac:3,vang:1,lim:1,da-lua:1,noc-ran:2';
const STEEL = { metals: ['sat', 'sat', 'than'], grip: 'tre', charm: null };

export default [
  scene('lo-ren', 'level=1&coins=41&scales=6', async () => {}),
  scene('don-hang', `level=8&${RICH}`, async () => {}, { crop: { x: 132, y: 62, w: 722 } }),
  scene('vat-lieu', `level=9&tools=noi:1&alloys=thep,dong-thanh&${RICH}`, async ({ page }) => {
    await page.click('[data-go="bench"]');
    await page.evaluate(() =>
      window.loRen.mix({
        metals: ['sat', 'than', 'dong', 'thiec'],
        grip: 'lim',
        charm: 'noc-ran',
      }),
    );
  }),
  scene('hop-kim', `level=13&alloys=thep,dong-thanh,gang,dong-chi&${RICH}`, async ({ page }) => {
    await page.click('.nav:nth-child(3)');
  }),
  scene('ren', 'level=1&stock=than:9', async (tools) => {
    await forge(tools, STEEL, 'shape');
    await tools.page.evaluate(() => window.loRen.work());
    await tools.sleep(1500);
  }),
  scene('mai', 'level=1&stock=than:9', async (tools) => {
    await forge(tools, STEEL, 'edge');
    const from = await tools.page.evaluate(() => window.loRen.spot(80));
    const to = await tools.page.evaluate(() => window.loRen.spot(560));
    await tools.page.mouse.move(from.x, from.y);
    await tools.page.mouse.down();
    await tools.page.mouse.move(to.x, to.y, { steps: 60 });
    await tools.sleep(200);
  }),
  scene(
    'danh',
    'level=3&stock=than:9,da-lua:2',
    async (tools) => {
      await forge(tools, { ...STEEL, charm: 'da-lua' });
      await tools.page.click('[data-go="fight"]');
      await tools.sleep(2100);
    },
    { hide: ['#fight'] },
  ),
  scene('an', 'level=0&stock=than:9', async (tools) => {
    await forge(tools, STEEL);
    await tools.page.click('[data-go="fight"]');
    await tools.sleep(900);
    await tools.page.click('#skip');
    await tools.sleep(1200);
  }),
  scene(
    'nang-lo',
    'level=13&coins=186&scales=31&tools=be:2,bua:1,de:1,noi:1,phu:1',
    async ({ page }) => {
      await page.click('.nav:nth-child(2)');
    },
  ),
];
