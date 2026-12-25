/** Taps a fence's place (`slotAt`) or a plot (`cellAt`) of the client. */
const tap = async (page, what, n) => {
  const at = await page.evaluate(([name, i]) => window.raoLang[name](i), [what, n]);
  await page.touchscreen.tap(at.x, at.y);
};

/** The Match of a seed, `skip` turns in, waiting for the player, who then places a fence. */
const waiting = (name, { seed, seats = 2, skip, slot }, extra = {}) => ({
  name,
  query: `demo=${seed}&seats=${seats}&skip=${skip}&play`,
  play: async ({ page, sleep, until }) => {
    await until('the turn', () => page.evaluate(() => window.raoLang.myTurn()));
    await sleep(900);
    if (slot !== undefined) await tap(page, 'slotAt', slot);
    await sleep(900);
  },
  ...extra,
});

export default [
  waiting('san-lang', { seed: 3, seats: 4, skip: 24 }),
  waiting('di', { seed: 5, skip: 20 }, { crop: { x: 300, y: 70, w: 400 } }),
  waiting('nhay', { seed: 2, skip: 12 }, { crop: { x: 260, y: 130, w: 400 } }),
  waiting('dung-rao', { seed: 5, skip: 20, slot: 74 }),
  waiting('chua-loi', { seed: 2, skip: 28, slot: 90 }),
  waiting('so-buoc', { seed: 3, seats: 3, skip: 15, slot: 75 }, { crop: { x: 0, y: 70, w: 600 } }),
  {
    name: 'thang',
    query: 'demo=7&seats=2&skip=36&play',
    play: async ({ page, sleep, until }) => {
      await until('the turn', () => page.evaluate(() => window.raoLang.myTurn()));
      await sleep(600);
      await tap(page, 'cellAt', 5);
      await sleep(1700);
    },
  },
];
