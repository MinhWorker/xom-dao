// The rules pictures of Đàn Kiến Tha Mồi. `?demo=<seed>` always lays the same floor; a scene lets the
// computer play on with `window.danKien.skip(seconds)` and changes `window.danKien.state()`.

const open = async ({ page, until }) =>
  until('the floor', () => page.evaluate(() => Boolean(window.danKien?.state())));

const scene = (name, query, play, more) => ({
  name,
  query,
  touch: false,
  play: async (tools) => {
    await open(tools);
    await play(tools);
  },
  ...more,
});

/** One of the book's pages. */
const page = (n) => (tools) =>
  tools.page
    .click('.big.nest')
    .then(() => tools.page.click(`#book nav button:nth-child(${n})`))
    .then(() => tools.sleep(500));

export default [
  scene('ca-dan', 'demo=5&zone=3&food=200000&auto', async ({ page, sleep }) => {
    await page.evaluate(() => window.danKien.skip(62));
    await sleep(1800);
  }),
  scene(
    'vet-mui',
    'demo=4',
    async ({ page, sleep }) => {
      const [nest, food] = await page.evaluate(() => [
        window.danKien.at(84, 320),
        window.danKien.at(330, 270),
      ]);
      await page.mouse.move(nest.x, nest.y);
      await page.mouse.down();
      await page.mouse.move((nest.x + food.x) / 2, nest.y + 14, { steps: 6 });
      await page.mouse.move(food.x, food.y, { steps: 6 });
      await page.mouse.up();
      await sleep(3600);
    },
    { crop: { x: 0, y: 84, w: 520 } },
  ),
  scene(
    'mon-to',
    'demo=6&zone=0&food=900',
    async ({ page, sleep, until }) => {
      await page.evaluate(() => {
        const { state, skip } = window.danKien;
        const { x, y } = state().morsels.find(({ trophy }) => trophy === 0);
        const from = window.danKien.at(84, 320);
        window.goal = { from, to: window.danKien.at(x, y) };
        skip(0, false);
      });
      const { from, to } = await page.evaluate(() => window.goal);
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 8 });
      await page.mouse.up();
      await until('the crew', () =>
        page.evaluate(() => {
          const m = window.danKien.state().morsels.find(({ trophy }) => trophy === 0);
          return m && m.crew > m.weight * 0.6;
        }),
      );
      await sleep(500);
    },
    { crop: { x: 294, y: 62, w: 560 } },
  ),
  scene('bong-dep', 'demo=8&zone=1&food=4000', async ({ page, sleep }) => {
    await page.evaluate(() => {
      window.danKien.skip(50);
      const s = window.danKien.state();
      s.foes = [];
      s.foeIn = s.foeIn.map(() => 999);
      s.stomp = null;
      s.stompIn = 0;
    });
    await sleep(2500);
  }),
  scene(
    'ke-thu',
    'demo=9&zone=2&food=40000&auto',
    async ({ page, sleep }) => {
      await page.evaluate(() => {
        const { skip, state } = window.danKien;
        skip(20);
        const s = state();
        s.foeIn = s.foeIn.map((_, i) => (i ? 999 : 0));
        s.stompIn = 999;
        const fight = () => state().foes.some(({ hp, max }) => hp < max * 0.75);
        for (let i = 0; i < 600 && !fight(); i++) skip(0.2);
      });
      await sleep(900);
    },
    { crop: { x: 150, y: 90, w: 520 } },
  ),
  scene('to-kien', 'demo=3&zone=2&food=30000', page(1)),
  scene('trong-nha', 'demo=3&zone=4&food=3000000', async (tools) => {
    await tools.page.evaluate(() => window.danKien.state().won.fill(1, 0, 4));
    await page(2)(tools);
  }),
  scene('doi-to', 'demo=3&zone=4&food=60000000', async (tools) => {
    await tools.page.evaluate(() => {
      Object.assign(window.danKien.state(), { jelly: 6, run: 9e7 });
    });
    await page(4)(tools);
  }),
];
