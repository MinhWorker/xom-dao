// The rules pictures of Đặt Bom. `?demo=<seed>` always plays the same Match, so each scene stops the
// page's clock at a chosen tick of a chosen seed.
const TICK_MS = 50;
/** The picture runs this long behind the Match, for the snapshots between which it moves. */
const BEHIND_MS = 150;

/** Plays the demo up to `tick` (and `more` ms) and holds it there. */
const at =
  (tick, more = 0) =>
  async ({ page, until }) => {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(100_000);
    await page.reload();
    await until('the demo', () => page.evaluate(() => document.querySelectorAll('.seat').length));
    const ms = tick * TICK_MS + BEHIND_MS + more;
    const lead = Math.min(ms, 1000 + more);
    await page.clock.fastForward(ms - lead);
    await page.clock.runFor(lead);
  };

const PADS = ['#pad', '#bomb'];

export default [
  { name: 'san-dau', query: 'demo=23', play: at(365), hide: ['#hurt', ...PADS] },
  { name: 'bon-goc', query: 'demo=1', play: at(56), hide: PADS },
  {
    name: 'dat-bom',
    query: 'demo=4',
    view: { width: 740, height: 416 },
    play: at(83),
  },
  { name: 'vu-no', query: 'demo=10', crop: { x: 250, y: 165, w: 440 }, play: at(391) },
  {
    name: 'day-chuyen',
    crop: { x: 110, y: 10, w: 400 },
    harness: { bots: 1 },
    hide: ['#hurt', '.hud', '#banner', ...PADS],
    // The computer never puts a bomb near another, so the page lays two by hand in its corner.
    async play({ page, sleep, until }) {
      const banner = () => page.locator('#banner').textContent();
      await until('the start', async () => (await banner()).startsWith('Bắt đầu'));
      const walk = async (key, ms) => {
        await page.keyboard.down(key);
        await sleep(ms);
        await page.keyboard.up(key);
      };
      await walk('ArrowRight', 800);
      await page.keyboard.press('Space');
      await walk('ArrowLeft', 800);
      await page.keyboard.press('Space');
      await walk('ArrowDown', 800);
      await until('the blast', () =>
        page.evaluate(() => document.querySelectorAll('.stock .used').length === 0),
      );
    },
  },
  {
    name: 'trung-bom',
    query: 'demo=22',
    crop: { x: 0, y: 0, w: 480 },
    play: at(625),
    hide: ['#pad'],
  },
  { name: 'thang', query: 'demo=35', play: at(767, 2650) },
];
