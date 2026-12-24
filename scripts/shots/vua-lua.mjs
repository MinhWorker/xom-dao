/** Vựa Lúa's rules pages. The computer plays the farm on to the moment of each. */
const skip = (page, seconds) => page.evaluate((s) => window.vuaLua.skip(s), seconds);
const press = (page, selector) => page.evaluate((s) => document.querySelector(s).click(), selector);
const HIDE = ['#toasts', '.scroll'];
const PHONE = { width: 800, height: 450 };

export default [
  {
    name: 'trang-trai',
    query: 'demo=4&auto',
    view: PHONE,
    hide: HIDE,
    async play({ page, sleep }) {
      await skip(page, 1500);
      await sleep(2500);
    },
  },
  {
    name: 'lam-ruong',
    query: 'demo=4',
    view: PHONE,
    crop: { x: 97, y: 60, w: 622 },
    hide: ['#toasts', '#guests', '#goods', '#top', '#dock', '#goal'],
    async play({ page, sleep }) {
      await page.evaluate(() => {
        const farm = window.vuaLua.state();
        const plot = farm.plots[0];
        const like = (more) => ({ ...plot, crop: 'te', soil: 70, work: 0, pest: false, ...more });
        farm.plots = [
          like({ stage: 'ripe', grown: 1, water: 60 }),
          like({ stage: 'ready', grown: 0 }),
          like({ stage: 'grow', grown: 0.45, water: 8 }),
          like({ stage: 'grow', grown: 0.7, water: 80, pest: true }),
          like({ stage: 'bare', grown: 0, water: 20 }),
          like({ stage: 'ripe', grown: 1, water: 60, crop: 'nep' }),
          like({ stage: 'grow', grown: 0.85, water: 90 }),
          like({ stage: 'grow', grown: 0.2, water: 90 }),
        ];
      });
      await sleep(700);
    },
  },
  {
    name: 'dat-tot',
    query: 'demo=4&auto',
    view: PHONE,
    hide: HIDE,
    async play({ page, sleep }) {
      await skip(page, 1500);
      const { x, y } = await page.evaluate(() => window.vuaLua.at({ plot: 1 }));
      await page.mouse.click(x, y);
      await page.keyboard.press('2');
      await sleep(500);
      await page.evaluate(() => document.querySelectorAll('.seed')[1]?.click());
      await sleep(700);
    },
  },
  {
    name: 'thoi-tiet',
    query: 'demo=4&auto',
    view: PHONE,
    hide: HIDE,
    async play({ page, sleep }) {
      await skip(page, 1500);
      for (let i = 0; i < 400; i++) {
        if ((await page.evaluate(() => window.vuaLua.state().weather)) === 'bao') break;
        await skip(page, 5);
      }
      await press(page, '#top .disk');
      await sleep(1500);
    },
  },
  {
    name: 'cay-nghe',
    query: 'demo=4&auto',
    view: { width: 960, height: 540 },
    hide: [...HIDE, '#fx'],
    async play({ page, sleep }) {
      await skip(page, 700);
      await press(page, '#dock [data-part="tree"]');
      await sleep(900);
      await press(page, '.whole');
      await press(page, '.node[data-node="nha-xay"]');
      await sleep(900);
    },
  },
  {
    name: 'drone',
    query: 'demo=4',
    view: PHONE,
    crop: { x: 97, y: 60, w: 622 },
    hide: ['#toasts', '.scroll', '#guests', '#goods', '#top', '#dock', '#goal', '#fx'],
    async play({ page, sleep }) {
      await page.evaluate(() => {
        const farm = window.vuaLua.state();
        const plot = farm.plots[0];
        const like = (more) => ({ ...plot, crop: 'te', soil: 70, work: 0, pest: false, ...more });
        const grow = (grown) => like({ stage: 'grow', grown, water: 90 });
        farm.level = 8;
        farm.cash = 900;
        farm.ups = {
          drone: 4,
          'drone-sau': 1,
          'drone-gieo': 1,
          'drone-gat': 1,
          'drone-cay': 1,
        };
        farm.plots = [
          grow(0.8),
          like({ stage: 'ripe', grown: 1, water: 60 }),
          grow(0.3),
          grow(0.9),
          like({ stage: 'bare', grown: 0, water: 40 }),
          grow(0.55),
          like({ stage: 'ready', grown: 0 }),
          grow(0.2),
          grow(0.7),
          grow(0.85),
          grow(0.4),
          like({ stage: 'grow', grown: 0.6, water: 5 }),
        ];
      });
      await sleep(1700);
    },
  },
  {
    name: 'xuong',
    query: 'demo=4&auto',
    view: PHONE,
    hide: HIDE,
    async play({ page, sleep }) {
      await skip(page, 3000);
      await press(page, '#dock [data-part="village"]');
      await sleep(1500);
      const { x, y } = await page.evaluate(() => window.vuaLua.at({ building: 'bep' }));
      await page.mouse.click(x, y - 12);
      await sleep(1800);
    },
  },
  {
    name: 'ban-hang',
    query: 'demo=4&auto',
    view: PHONE,
    hide: HIDE,
    async play({ page, sleep }) {
      await skip(page, 1900);
      await page.keyboard.press('1');
      await sleep(2000);
    },
  },
  {
    name: 'truyen-doi',
    query: 'demo=4&auto',
    view: { width: 854, height: 480 },
    hide: [...HIDE, '#fx'],
    async play({ page, sleep }) {
      await skip(page, 1200);
      await page.evaluate(() => {
        const state = window.vuaLua.state();
        state.born = 2;
        state.gold = 9;
        state.perks = { ...state.perks, dat: 2, thom: 1 };
      });
      await press(page, '#dock [data-part="tree"]');
      await sleep(900);
      await press(page, '.whole');
      await sleep(500);
      await page.mouse.move(300, 440);
      await page.mouse.wheel(0, -300);
      await page.mouse.down();
      await page.mouse.move(300, 300, { steps: 4 });
      await page.mouse.move(270, 70, { steps: 4 });
      await page.mouse.up();
      await sleep(600);
      await press(page, '.node[data-node="nghe"]');
      await sleep(900);
    },
  },
];
