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
];
