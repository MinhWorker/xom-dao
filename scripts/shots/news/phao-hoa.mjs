const shoot = async (page) => {
  const { x, y } = await page.evaluate(() => window.phaoHoa.best());
  await page.mouse.click(x, y);
};
const chain = (page) => page.evaluate(() => window.phaoHoa.state().chain);

export default [
  {
    name: 'chuoi',
    query: 'demo=7&place=4&night=5&rich=90',
    async play({ page, until }) {
      await shoot(page);
      await until('a long chain', async () => (await chain(page)) > 90);
    },
  },
  {
    name: 'giao-thua',
    query: 'demo=3&place=2&night=7&rich=120&auto&fast',
    hide: ['#aim'],
    async play({ page, until }) {
      await until(
        'the last seconds',
        () =>
          page.evaluate(() => {
            const { clock, chain } = window.phaoHoa.state();
            return clock > 0 && clock < 660 && chain > 60;
          }),
        60,
      );
    },
  },
  {
    name: 'lo',
    query: 'demo=5&place=1&night=4&rich=34&shop',
    async play({ page, sleep }) {
      // Buying one more thing shows the purse again, with what is left of a night's pay.
      await page.evaluate(() => {
        window.phaoHoa.state().cash = 38_400;
      });
      await page.locator('.label.can').first().click();
      await page.getByRole('button', { name: /Nâng|Mua/ }).click();
      await sleep(900);
    },
  },
  {
    name: 'rong',
    query: 'demo=11&place=5&night=6&rich=150&parts=500&slain=5',
    async play({ sleep }) {
      await sleep(8000);
    },
  },
  {
    name: 'ha-rong',
    query: 'demo=5&place=4&night=6&rich=170&parts=3000&slain=3&auto',
    hide: ['#aim'],
    async play({ page, until }) {
      await until('the first hits', () =>
        page.evaluate(() => {
          const { dragon } = window.phaoHoa.state();
          return dragon && dragon.down >= 6 && dragon.down < dragon.need;
        }),
      );
    },
  },
  {
    name: 'ban-drone',
    query: 'demo=5&place=3&night=4&rich=80&parts=400&slain=3&shop',
    async play({ page, sleep }) {
      await page.evaluate(() => {
        const state = window.phaoHoa.state();
        Object.assign(state, { cash: 64_000_000, parts: 58, found: [0, 1, 2, 4, 5, 7] });
        Object.assign(state.ups, { doan: 3, pin: 1, quay: 2, giap: 2, bung: 1 });
      });
      await page.locator('.tabs button').nth(1).click();
      await page.locator('[data-id="bung"].label').click();
      await sleep(500);
    },
  },
];
