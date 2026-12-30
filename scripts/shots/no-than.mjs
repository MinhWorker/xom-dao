// The rules pictures of Nỏ Thần. `?demo=<seed>` starts with `&night=<n>&spend=<bronze the computer builds with>
// &cash=<n>&claws=<n>&arm=<no|da|lua|set>&play=<seconds of the night already played>`; with `&auto` the computer aims.

const scene = (name, query, run = () => {}, more = {}) => ({
  name,
  query: `${query}&still`,
  touch: false,
  hide: ['#banner', '#labels'],
  play: async ({ page, until, sleep }) => {
    await until('the field', () => page.evaluate(() => Boolean(window.noThan?.state())));
    await page.evaluate(run);
    await sleep(more.rest ?? 900);
  },
  ...more,
});

/** A press on a cell of the field. */
const press = ([x, y]) => {
  const at = window.noThan.at(x + 0.5, y + 0.5);
  const canvas = document.getElementById('view');
  const how = { bubbles: true, pointerId: 1, button: 0, clientX: at.x, clientY: at.y };
  canvas.setPointerCapture = () => {};
  canvas.dispatchEvent(new PointerEvent('pointerdown', how));
  canvas.dispatchEvent(new PointerEvent('pointerup', how));
};

export default [
  scene('giu-thanh', 'demo=4&night=17&spend=52000&play=14&auto'),
  scene('giuong-no', 'demo=2&night=7&spend=700&play=18&auto', undefined, {
    crop: { x: 0, y: 52, w: 730 },
  }),
  scene(
    'vu-khi-chinh',
    'demo=3&night=26&spend=260000&arm=lua',
    () => {
      const { noThan } = window;
      const state = noThan.state();
      for (const land of [...state.lands]) noThan.act({ act: 'raze', at: land.at });
      noThan.act({ act: 'night' });
      setTimeout(() => {
        for (let i = 0; i < 9; i++)
          state.foes.push({
            ...{
              id: 900 + i,
              k: i % 3 ? 0 : 8,
              x: 5.4 + (i % 4) * 0.7,
              y: 4.2 + (i % 5) * 0.8,
              hp: 1e6,
            },
            ...{ o: 0, slow: 0, stun: 0, burn: 60, hot: 1, cd: 9, t: 999, dash: 0 },
          });
        noThan.act({ act: 'aim', x: 64, y: 46 });
      }, 300);
    },
    { rest: 1500, crop: { x: 20, y: 70, w: 560 } },
  ),
  scene('dia-hinh', 'demo=5&night=9&spend=2600&cash=640', () => window.noThan.take('hao'), {
    play: async ({ page, until, sleep }) => {
      await until('the field', () => page.evaluate(() => Boolean(window.noThan?.state())));
      await page.evaluate(() => {
        window.noThan.state().ups.luy = 2;
        window.noThan.take('luy');
      });
      const [a, b] = await page.evaluate(() => [
        window.noThan.at(17.5, 1.5),
        window.noThan.at(17.5, 4.5),
      ]);
      await page.mouse.move(a.x, a.y);
      await page.mouse.down();
      await page.mouse.move(b.x, b.y, { steps: 6 });
      await sleep(700);
    },
  }),
  {
    ...scene('vu-khi-phu', 'demo=6&night=19&spend=90000&cash=7300'),
    play: async ({ page, until, sleep }) => {
      await until('the field', () => page.evaluate(() => Boolean(window.noThan?.state())));
      await page.evaluate(press, [6, 7]);
      await sleep(900);
    },
  },
  scene('trong-dong', 'demo=1&night=22&spend=120000&cash=5200', () => window.noThan.open('drum'), {
    view: { width: 1024, height: 576 },
    hide: ['#banner', '#labels', '.shut'],
  }),
  scene('trum', 'demo=1&night=20&spend=60000&play=20&auto'),
  scene(
    'van-tien',
    'demo=8&night=28&spend=300000&play=11&auto',
    () => {
      window.noThan.state().charge = 1;
      window.noThan.act({ act: 'storm' });
    },
    { rest: 1100 },
  ),
  scene(
    'rua-vang',
    'demo=1&night=37&spend=800000&claws=60',
    () => {
      const { act, open } = window.noThan;
      for (const id of ['tim', 'tim', 'kim', 'bung', 'mat', 'nhac', 'vay', 'mong', 'truoc'])
        act({ act: 'perk', id });
      open('shell');
    },
    { view: { width: 1024, height: 576 }, hide: ['#banner', '#labels', '.shut'] },
  ),
  scene('vang-mat', 'demo=1&night=45&spend=90000000'),
];
