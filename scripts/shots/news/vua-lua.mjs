const skip = (page, seconds) => page.evaluate((s) => window.vuaLua.skip(s), seconds);

async function grow({ page, until }, to) {
  await until(
    `level ${to}`,
    async () => {
      await skip(page, 120);
      return (await page.evaluate(() => window.vuaLua.state().level)) >= to;
    },
    90,
  );
}

export default [
  {
    name: 'mua-gat',
    query: 'demo=3&auto',
    async play(tools) {
      await grow(tools, 9);
      await tools.sleep(4000);
    },
  },
  {
    name: 'cay-ky-nang',
    query: 'demo=3&auto',
    async play(tools) {
      await grow(tools, 8);
      await tools.page.getByRole('button', { name: 'Sổ nhà' }).click();
      await tools.page.getByRole('button', { name: 'Sắm sửa' }).click();
      await tools.sleep(900);
    },
  },
  {
    name: 'lang',
    query: 'demo=5&auto',
    async play(tools) {
      await grow(tools, 12);
      await tools.page.getByRole('button', { name: 'Vào làng' }).click();
      await tools.sleep(4000);
    },
  },
];
