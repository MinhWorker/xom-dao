// The rules pictures of Lò Pháo Hoa. `?demo=<seed>` always hangs the same sky; each scene stops the
// page's clock, shoots with the mouse and, where chance would decide, sets `window.phaoHoa.state()`.

/** Where a point of the first place's sky is kept: sixteenths of a unit. */
const FINE = 16;

/** Holds the clock with the night (or the workshop) on screen. */
async function open({ page, until }) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(100_000);
  await page.reload();
  await until('the sky', async () => {
    await page.clock.runFor(100);
    return page.evaluate(() => window.phaoHoa?.state());
  });
  await page.clock.runFor(500);
}

const set = (page, next) => page.evaluate((s) => Object.assign(window.phaoHoa.state(), s), next);

async function aim(page, x, y) {
  await page.mouse.move(x, y);
  await page.clock.runFor(50);
}

/** Shoots at a point of the window and goes on for `ms`. */
async function shoot(page, x, y, ms) {
  await aim(page, x, y);
  await page.mouse.down();
  await page.mouse.up();
  await page.clock.runFor(ms);
}

const shell = (id, k, x, y, more) => ({
  ...{ id, k, x: x * FINE, y: y * FINE, vx: 0, vy: 0, fuse: 0, by: -1, wet: 0, gold: false },
  ...{ safe: 0, next: 0, twice: false },
  ...more,
});
const scene = (name, query, play, more) => ({ name, query, touch: false, play, ...more });

export default [
  scene('troi-dem', 'demo=7&place=3&night=4&rich=70', async (tools) => {
    await open(tools);
    await shoot(tools.page, 640, 148, 2600);
  }),
  scene(
    'mot-phat',
    'demo=7',
    async (tools) => {
      await open(tools);
      await aim(tools.page, 655, 185);
    },
    { crop: { x: 374, y: 45, w: 480 } },
  ),
  scene('chuoi', 'demo=7&place=1&night=3&rich=45', async (tools) => {
    await open(tools);
    await shoot(tools.page, 632, 164, 2200);
  }),
  scene('moi-lua', 'demo=7&place=1&night=2&rich=26', async (tools) => {
    await open(tools);
    await shoot(tools.page, 164, 257, 200);
    await tools.until('the calm', async () => {
      await tools.page.clock.runFor(200);
      return tools.page.locator('#end').isVisible();
    });
    await aim(tools.page, 677, 153);
  }),
  scene(
    'loai-phao',
    'demo=7&night=1',
    async (tools) => {
      await open(tools);
      const row = [0, 1, 2, 3, 4];
      const at = [100, 270, 430, 610, 890];
      // Lit one after another, so that all five are at their best together.
      const fuses = [15, 5, 17, 2, 18];
      const shells = [
        ...row.map((k) => shell(k + 1, k, at[k], 130)),
        ...row.map((k) => shell(k + 11, k, at[k], 330, { fuse: fuses[k] })),
      ];
      await set(tools.page, { phase: 'fire', shells, nextId: 20 });
      // The upper row only shows what each looks like before: nothing may light it.
      for (let i = 0; i < 13; i++) {
        await tools.page.evaluate(() => {
          for (const s of window.phaoHoa.state().shells) s.safe = 4;
        });
        await tools.page.clock.runFor(70);
      }
    },
    { crop: { x: 0, y: 20, w: 780 }, hide: ['#aim', '#hud'] },
  ),
  scene(
    'vang-am-day',
    'demo=7&night=1',
    async (tools) => {
      await open(tools);
      const string = Array.from({ length: 6 }, (_, i) =>
        shell(i + 10, 0, 640 + i * 38, 200 + (1 - ((i / 5) * 2 - 1) ** 2) * 55, {
          next: i < 5 ? i + 11 : 0,
        }),
      );
      const shells = [
        shell(1, 0, 380, 200, { gold: true }),
        shell(2, 0, 520, 200, { wet: 1 }),
        ...string,
      ];
      await set(tools.page, { shells, nextId: 20 });
      await tools.page.clock.runFor(200);
    },
    { crop: { x: 238, y: 48, w: 410 }, hide: ['#aim', '#hud'] },
  ),
  scene('lo-phao', 'demo=7&place=1&night=3&rich=30&shop', async (tools) => {
    await open(tools);
    await set(tools.page, { cash: 6200, found: [0, 4] });
    await tools.page.mouse.click(350, 262);
    await tools.sleep(400);
  }),
  scene(
    'so-phoi',
    'demo=7&place=2&night=3&rich=62&shop',
    async (tools) => {
      await open(tools);
      await set(tools.page, { found: [0, 1, 2, 4, 5], best: 142, booms: 1830 });
      await tools.page.locator('.book').click();
      await tools.sleep(400);
    },
    { view: { width: 740, height: 416 } },
  ),
  scene('giao-thua', 'demo=7&place=0&night=7&rich=40', async (tools) => {
    await open(tools);
    await shoot(tools.page, 490, 195, 1500);
  }),
  scene(
    'bi-quyet',
    'demo=7&place=0&night=7&rich=40',
    async (tools) => {
      await open(tools);
      await shoot(tools.page, 490, 195, 3000);
      await set(tools.page, { clock: 30, count: 128 });
      await tools.until('the secrets', async () => {
        await tools.page.clock.runFor(400);
        return tools.page.locator('.secret').first().isVisible();
      });
      await tools.sleep(500);
    },
    { crop: { x: 17, y: 45, w: 820 } },
  ),
];
