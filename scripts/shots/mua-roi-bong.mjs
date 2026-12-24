/** The pictures of Múa Rối Bóng's rules pages. */
import { STEPS } from '../../games/mua-roi-bong/dist/server/game/shadow.js';

const KEYS = { roll: ['e', 'q'], turn: ['a', 'd'], size: ['s', 'w'] };

/** Holds a thing the way its goal has it, but `off` from there, by keys and a drag of its shadow. */
export async function hold({ page, sleep }, item, off = {}) {
  const at = await page.evaluate((i) => {
    const it = window.muaRoiBong;
    const { goals } = it.level();
    const { slots } = it.state();
    const like = goals.findIndex((g, n) => g.thing === goals[i].thing && !slots.includes(n));
    return slots[i] < 0 && { goal: goals[like].pose, pose: it.poses()[i] };
  }, item);
  if (!at) return;
  await page.keyboard.press(`Digit${item + 1}`);
  for (const [dial, [less, more]] of Object.entries(KEYS)) {
    let by = at.goal[dial] + (off[dial] ?? 0) - at.pose[dial];
    if (dial !== 'size') by = ((by + STEPS * 1.5) % STEPS) - STEPS / 2;
    for (let i = 0; i < Math.abs(by); i++) await page.keyboard.press(by < 0 ? less : more);
  }
  await sleep(500);
  const { from, to } = await page.evaluate(
    ({ i, x, y }) => ({
      from: window.muaRoiBong.spot(i).shadow,
      to: window.muaRoiBong.wall(x, y),
    }),
    { i: item, x: at.goal.x + (off.x ?? 0), y: at.goal.y + (off.y ?? 0) },
  );
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 5 });
  await page.mouse.up();
  await sleep(300);
}

/** Puts things right, from the first, until only `left` are not. */
export async function fit(tools, left = 0) {
  const { page, sleep } = tools;
  const open = () =>
    page.evaluate(() => window.muaRoiBong.state().slots.flatMap((s, i) => (s < 0 ? [i] : [])));
  for (let tries = 0; tries < 20; tries++) {
    const items = await open();
    if (items.length <= left) break;
    await hold(tools, items[0]);
  }
  await sleep(700);
}

/** Waits for the card at a level's end, and a while more. */
export const card = async ({ page, sleep }, ms) => {
  await page.waitForSelector('#end:not([hidden])');
  await sleep(ms);
};

export default [
  {
    name: 'voi',
    query: 'demo&level=12',
    async play(tools) {
      await fit(tools, 1);
      await hold(tools, 2, { x: 0.7, y: -0.9 });
    },
  },
  {
    name: 'keo',
    query: 'demo&level=1',
    crop: { x: 330, y: 80, w: 500 },
    play: (tools) => fit(tools, 1),
  },
  {
    name: 'lat',
    query: 'demo&level=9',
    play: (tools) => hold(tools, 0, { turn: 2, x: 0.4, y: 1.4 }),
  },
  {
    name: 'gan-den',
    query: 'demo&level=17',
    async play(tools) {
      await hold(tools, 1, { size: 2, x: 0.5, y: -0.6 });
    },
  },
  {
    name: 'hai-den',
    query: 'demo&level=30',
    play: (tools) => fit(tools, 1),
  },
  {
    name: 'song-day',
    query: 'demo&level=7',
    crop: { x: 212, y: 116, w: 640 },
    hide: ['#end'],
    async play(tools) {
      await fit(tools);
      await card(tools, 200);
    },
  },
  {
    name: 'den',
    query: 'demo&level=3&solved=2',
    crop: { x: 0, y: 142, w: 420 },
    async play(tools) {
      await fit(tools);
      await card(tools, 1500);
    },
  },
  {
    name: 'goi-y',
    query: 'demo&level=11',
    crop: { x: 0, y: 0, w: 430 },
    async play(tools) {
      await tools.page.click('#hint');
      await tools.sleep(300);
    },
  },
  {
    name: 'phim',
    query: 'demo&level=10',
    async play(tools) {
      await fit(tools, 2);
      await tools.page.keyboard.press('Tab');
      await tools.sleep(400);
    },
  },
  {
    name: 'chuong',
    query: 'demo&level=18&solved=17',
    async play({ page, sleep }) {
      await page.click('#list');
      await page.evaluate(() => document.querySelector('#book').scrollBy(0, -170));
      await sleep(600);
    },
  },
];
