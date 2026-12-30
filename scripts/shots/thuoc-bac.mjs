/** The pictures of Tiệm Thuốc Bắc's rules pages. */
const item = (id) => `[data-item="${id}"]`;

/** Puts ingredients in from the shelf and sets the base and the fire. */
export async function fill({ page, sleep }, base, fire, items) {
  await page.waitForSelector('.drawer[data-item]');
  await page.evaluate(() => document.fonts.ready);
  for (const id of items) {
    const tab = (await page.locator(item(id)).count())
      ? null
      : page.locator('.tab:not([aria-selected="true"])');
    await tab?.click();
    await page.click(item(id));
  }
  await page.click(`[data-base="${base}"]`);
  await page.click(`[data-fire="${fire}"]`);
  await sleep(700);
}

/** Drags an ingredient from the shelf and holds it over the pot. */
export async function hold({ page, sleep }, id) {
  const middle = async (selector) => {
    const { x, y, width, height } = await page.locator(selector).boundingBox();
    return [x + width / 2, y + height / 2];
  };
  const [x, y] = await middle(item(id));
  const [px, py] = await middle('#pot .aim');
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move((x + px) / 2, (y + py) / 2, { steps: 4 });
  await page.mouse.move(px + 14, py - 26, { steps: 4 });
  await sleep(400);
}

/** Cooks until the incense is at its `mark`, `more` ms into it. */
export async function cook({ page, sleep }, mark, more = 400) {
  await page.click('#cook');
  await page.waitForSelector(`#incense[data-mark="${mark}"]`, { state: 'attached' });
  await sleep(more);
}

export async function find(it, base, fire, mark, items) {
  await fill(it, base, fire, items);
  await cook(it, mark, 200);
  await it.page.click('#cook');
  await it.page.waitForSelector('#card:not([hidden])');
  await it.sleep(1200);
}

const openBook = async ({ page, sleep }, recipe) => {
  await page.waitForSelector('.drawer[data-item]');
  await page.click('#open-book');
  await page.click(`[data-recipe="${recipe}"]`);
  await sleep(300);
};

export default [
  {
    name: 'tiem',
    query: 'demo&found=26',
    play: (it) => fill(it, 'nuoc', 2, ['gung', 'tao-do']),
  },
  {
    name: 'nau',
    query: 'demo&found=3',
    play: async (it) => {
      await fill(it, 'nuoc', 3, ['gung', 'tao-do', 'cam-thao']);
      await cook(it, 1);
    },
  },
  {
    name: 'nhan',
    query: 'demo&found=30',
    play: async (it) => {
      await fill(it, 'nuoc', 1, ['ky-tu']);
      await hold(it, 'cuc');
    },
  },
  {
    name: 'lau',
    query: 'demo&found=26',
    crop: { x: 0, y: 48, w: 480 },
    play: async (it) => {
      await fill(it, 'ruou', 0, ['ky-tu']);
      await cook(it, 1, 720);
    },
  },
  {
    name: 'mach',
    query: 'demo&found=3',
    crop: { x: 0, y: 48, w: 480 },
    play: async (it) => {
      await fill(it, 'nuoc', 3, ['gung', 'tao-do', 'cam-thao']);
      await cook(it, 1, 100);
      await it.page.click('#cook');
      await it.sleep(450);
    },
  },
  {
    name: 'da-che',
    query: 'demo&found=50',
    play: async (it) => {
      await fill(it, 'nuoc', 1, ['hong-sam', 'thuc-dia']);
    },
  },
  {
    name: 'hang-moi',
    query: 'demo&found=3',
    play: (it) => find(it, 'nuoc', 2, 2, ['gung', 'tao-do', 'cam-thao']),
  },
  { name: 'so', query: 'demo&found=26', play: (it) => openBook(it, 'gung-mat') },
  {
    name: 'goi-y',
    query: 'demo&found=26',
    crop: { x: 342, y: 96, w: 512 },
    play: async (it) => {
      await openBook(it, 'ruou-sam');
      for (let i = 0; i < 3; i++) {
        await it.page.click('.ask-hint');
        await it.sleep(150);
      }
      await it.sleep(200);
    },
  },
];
