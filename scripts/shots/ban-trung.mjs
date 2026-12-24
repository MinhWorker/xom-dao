// The rules pictures of Bắn Trứng. Each scene stops the page's clock, hangs its own eggs in the box
// (`window.banTrung.state()` is the running state) and shoots with the mouse.

/** Rows from the top: a kind from 0 to 7, `.` for none; `*` after it is a firecracker, `@` a clock. */
const eggs = (rows) =>
  rows.map((row) =>
    [...row.matchAll(/([\d.])([*@]?)/g)].map(([, kind, sticker]) =>
      kind === '.' ? -1 : Number(kind) + 8 * ['', '*', '@'].indexOf(sticker),
    ),
  );

/** Holds the clock and starts a run that looks as given. */
async function stage({ page, until }, { rows, ...rest }) {
  await page.clock.install({ time: 0 });
  await page.clock.pauseAt(100_000);
  await page.reload();
  await until('the run', async () => {
    await page.clock.runFor(100);
    return page.evaluate(() => window.banTrung?.state());
  });
  await page.evaluate((next) => Object.assign(window.banTrung.state(), next), {
    rows: eggs(rows),
    top: 9,
    y: 0.45,
    ...rest,
  });
  await page.clock.runFor(1000);
}

/** A point of the box, in eggs from its top left corner. */
const point = (page, x, y) => page.evaluate((at) => window.banTrung.at(...at), [x, y]);

async function aim(page, x, y, held = true) {
  const at = await point(page, x, y);
  await page.mouse.move(at.x, at.y);
  if (held) await page.clock.runFor(100);
}

/** Shoots at a point and goes on until `ms` after the shot has landed. */
async function shoot({ page, until }, x, y, ms) {
  await aim(page, x, y);
  await page.mouse.down();
  await page.mouse.up();
  await page.clock.runFor(50);
  await until('the shot to land', async () => {
    await page.clock.runFor(16);
    return page.evaluate(() => !window.banTrung.state().shot);
  });
  await page.clock.runFor(ms);
}

const HANG = [
  '0011233440015',
  '2001123345501',
  '2233011244533',
  '.2300112.4533',
  '..300.12..50.',
  '...0...1...0.',
];
const scene = (name, play, more) => ({ name, touch: false, hide: ['#hint'], play, ...more });

export default [
  scene('thung-trung', async (tools) => {
    await stage(tools, { rows: HANG, loaded: 0, next: 3, level: 4, score: 6420, toward: 31 });
    await aim(tools.page, 3.4, 6.2);
  }),
  scene('ngam-ban', async (tools) => {
    await stage(tools, { rows: HANG.slice(0, 4), loaded: 5, next: 2, score: 1280, toward: 12 });
    await aim(tools.page, 0.6, 7.6);
  }),
  scene(
    'doi-qua',
    async (tools) => {
      await stage(tools, { rows: HANG, loaded: 2, next: 0 });
      await aim(tools.page, 6.75, 7);
    },
    { crop: { x: 262, y: 292, w: 330 } },
  ),
  scene(
    'roi',
    async (tools) => {
      const rows = [
        '0112233440015',
        '2011334455011',
        '2230.44.15533',
        '.33..44......',
        '....311......',
        '....5101.....',
        '.....33......',
      ];
      await stage(tools, { rows, loaded: 4, next: 1, level: 5, score: 7310, toward: 20 });
      // Off the right side of the box and into the pineapples from there.
      await shoot(tools, 13, 7.05, 330);
      await tools.sleep(250);
    },
    { crop: { x: 165, y: 0, w: 524 } },
  ),
  scene(
    'tinh-diem',
    async (tools) => {
      await stage(tools, { rows: HANG, loaded: 1, next: 4, level: 4, score: 6420, toward: 10 });
      await shoot(tools, 7.4, 6, 90);
      await tools.sleep(250);
    },
    { crop: { x: 0, y: 0, w: 560 } },
  ),
  scene(
    'he-so',
    async (tools) => {
      const rest = { loaded: 0, next: 3, level: 4, score: 6420, toward: 5, streak: 11 };
      await stage(tools, { rows: HANG, ...rest });
      await shoot(tools, 3.4, 6.2, 90);
      await tools.sleep(250);
    },
    { crop: { x: 0, y: 0, w: 480 } },
  ),
  scene(
    'dac-biet',
    async (tools) => {
      const rows = ['0112233440015', '2011334455011', '223044*4@15533', '.33004411.53.'];
      await stage(tools, { rows, loaded: 4, next: 1 });
      await aim(tools.page, 7, 6);
    },
    { crop: { x: 330, y: 20, w: 240 } },
  ),
  scene('len-cap', async (tools) => {
    const rows = HANG.map((row) => row.replace(/[45]/g, '3'));
    await stage(tools, { rows, loaded: 0, next: 3, level: 2, score: 2310, toward: 42 });
    await shoot(tools, 3.4, 6.2, 400);
    await tools.sleep(400);
  }),
  scene(
    'thu-thach',
    async ({ page, sleep, until }) => {
      await until('the run', () => page.evaluate(() => window.banTrung?.state()));
      await aim(page, 9.6, 6.4, false);
      await sleep(400);
    },
    { query: 'demo=25' },
  ),
  scene('het-luot', async (tools) => {
    const rows = [...HANG.slice(0, 3), ...HANG.slice(0, 3), ...HANG.slice(1, 5), '...0.........'];
    await stage(tools, { rows, y: 0.45, loaded: 2, next: 5, level: 6, score: 11840 });
    await tools.until('the end', async () => {
      await tools.page.clock.runFor(200);
      return tools.page.evaluate(() => window.banTrung.state().over);
    });
    await tools.page.clock.runFor(350);
    await tools.sleep(500);
  }),
];
