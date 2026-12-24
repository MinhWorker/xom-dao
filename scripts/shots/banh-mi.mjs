/** The pictures of Xe Bánh Mì's rules pages. */

/** Lets the computer play this many seconds, the same way each time. */
const skip = (page, seconds) =>
  page.evaluate((s) => {
    let seed = 7;
    Math.random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    window.banhMi.skip(s);
  }, seconds);
const edit = (page, change) => page.evaluate((c) => window.banhMi.edit(c), change);

/** Nobody comes and nothing drives by while the picture is set up. */
const quiet = { guest: null, nextGuest: 999, van: 0, nextVan: 999, rush: null };

/** Puts fillings on the board, by name. */
async function fill({ page, sleep }, ...names) {
  const clear = page.locator('#body .clear');
  if (await clear.count()) await clear.click();
  for (const name of names) {
    await page.locator('#body .fill', { hasText: name }).click();
    await sleep(120);
  }
  await sleep(700);
}

const street = { x: 0, y: 92, w: 536 };
const panel = { x: 420, y: 60, w: 434 };

export default [
  {
    name: 'xe',
    query: 'demo=5',
    crop: street,
    play: async ({ page, sleep }) => {
      await skip(page, 7200);
      await edit(page, quiet);
      await sleep(4000);
    },
  },
  {
    name: 'ban',
    query: 'demo=5',
    play: async ({ page, sleep }) => {
      await edit(page, { ...quiet, cash: 95, run: 140, all: 140, goal: 4 });
      await page.evaluate(() => {
        const { shops, counts } = window.banhMi.state();
        shops[0].level = 8;
        counts.ban = 40;
      });
      await sleep(1500);
      const at = await page.evaluate(() => window.banhMi.at('stall'));
      for (let i = 0; i < 9; i++) {
        await page.mouse.click(at.x, at.y);
        await sleep(110);
      }
      await sleep(250);
    },
  },
  {
    name: 'nhan',
    query: 'demo=5',
    play: async (it) => {
      await skip(it.page, 300);
      await edit(it.page, { ...quiet, book: [0, 2] });
      await it.page.keyboard.press('2');
      await it.sleep(700);
      await fill(it, 'Trứng', 'Ớt');
      await it.page.click('#bench .taste');
      await it.sleep(900);
    },
  },
  {
    name: 'mon-bi-mat',
    query: 'demo=5',
    crop: { x: 92, y: 50, w: 670 },
    play: async (it) => {
      await skip(it.page, 300);
      await edit(it.page, { ...quiet, book: [0, 2] });
      await it.page.keyboard.press('2');
      await it.sleep(700);
      await fill(it, 'Trứng', 'Ớt', 'Dưa leo');
      await it.page.click('#bench .taste');
      await it.sleep(1500);
    },
  },
  {
    name: 'so-mon',
    query: 'demo=5',
    crop: panel,
    play: async ({ page, sleep }) => {
      await skip(page, 300);
      await edit(page, { ...quiet, book: [0, 2, 1], hints: { 3: 1 << 7 } });
      await page.keyboard.press('2');
      await sleep(400);
      await page.click('#body .switch .book');
      await sleep(700);
    },
  },
  {
    name: 'khau-vi',
    query: 'demo=5',
    crop: panel,
    play: async ({ page, sleep }) => {
      await skip(page, 3600);
      await edit(page, quiet);
      await page.keyboard.press('3');
      await sleep(700);
    },
  },
  {
    name: 'tho',
    query: 'demo=5',
    play: async ({ page, sleep }) => {
      await skip(page, 300);
      await edit(page, quiet);
      await page.evaluate(() => {
        Object.assign(window.banhMi.state().shops[2], { level: 24, crew: 2 });
      });
      await sleep(2500);
    },
  },
  {
    name: 'khach',
    query: 'demo=5',
    play: async (it) => {
      await skip(it.page, 300);
      await edit(it.page, {
        ...quiet,
        guest: {
          id: 99,
          who: 'ba-tu',
          wishes: [
            { k: 'no', tag: 'gion' },
            { k: 'tag', tag: 'beo', n: 2 },
          ],
          line: 0,
          left: 88,
          wait: 120,
        },
      });
      await it.sleep(1500);
      await it.page.locator('#say b').click();
      await it.sleep(800);
      await fill(it, 'Bơ', 'Trứng');
    },
  },
  {
    name: 'xe-loa',
    query: 'demo=5',
    crop: { ...street, y: 179 },
    hide: ['#where'],
    play: async ({ page, sleep }) => {
      await skip(page, 60);
      await edit(page, { ...quiet, van: 7 });
      await sleep(1500);
    },
  },
  {
    name: 'nhuong-quyen',
    query: 'demo=5',
    crop: panel,
    play: async ({ page, sleep }) => {
      await skip(page, 3600);
      await edit(page, { ...quiet, marks: 3, allMarks: 12 });
      await page.keyboard.press('5');
      await sleep(700);
    },
  },
];
