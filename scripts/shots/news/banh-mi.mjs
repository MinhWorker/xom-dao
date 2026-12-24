const skip = (page, seconds) => page.evaluate((s) => window.banhMi.skip(s), seconds);

/** Pays for everything until `n` shops are open and the newest has its crew. */
async function open({ page, until }, n, cash) {
  await until(
    `${n} shops`,
    async () => {
      await page.evaluate((much) => {
        const { shops, cash: now } = window.banhMi.state();
        window.banhMi.edit({ cash: Math.max(now, much) });
        return shops.length;
      }, cash);
      await skip(page, 20);
      return page.evaluate((k) => {
        const { shops } = window.banhMi.state();
        return shops.length >= k && shops[k - 1].crew >= 3 && shops[k - 1].level >= 25;
      }, n);
    },
    90,
  );
}

const visit = (page, name) => async () => {
  const now = await page.evaluate(() => document.querySelector('#where')?.textContent ?? '');
  if (now.includes(name)) return true;
  await page.keyboard.press('ArrowLeft');
  return false;
};

const VIEW = { width: 1024, height: 576 };

export default [
  {
    name: 'mon-bi-mat',
    query: 'demo=4&auto',
    view: VIEW,
    async play(tools) {
      await open(tools, 6, 5e16);
      await tools.until('Hội An', visit(tools.page, 'Hội An'));
      const { page, until } = tools;
      await until(
        'a secret recipe',
        async () => {
          if (await page.getByText('Món bí mật!').isVisible()) return true;
          const other = page.locator('#sheet .go');
          if (await other.isVisible()) await other.click();
          return false;
        },
        90,
      );
      await tools.sleep(700);
    },
  },
  {
    name: 'kep',
    query: 'demo=2',
    view: VIEW,
    async play({ page, sleep }) {
      await skip(page, 1500);
      await sleep(400);
      await page.keyboard.press('2');
      await sleep(1200);
    },
  },
  {
    name: 'mat-trang',
    query: 'demo=4&auto',
    view: VIEW,
    async play(tools) {
      await open(tools, 10, 1e34);
      await tools.sleep(6000);
      const { page } = tools;
      await tools.until('the sheets closed', async () => {
        const card = page.locator('#sheet .go');
        if (!(await card.isVisible())) return true;
        await card.click();
        return false;
      });
      await tools.sleep(200);
    },
  },
];
