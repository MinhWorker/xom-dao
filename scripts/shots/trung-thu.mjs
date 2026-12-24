// The rules pictures of Câu Cá Trung Thu. `?demo=<seed>` always plays the same Match, so each scene
// stops the page's clock at a chosen tick of a chosen seed.
const TICK_MS = 50;
/** The picture runs this long behind the Match, for the snapshots between which it moves. */
const BEHIND_MS = 150;
/** The camera's way in when the pond comes on screen. */
const OPENING_MS = 3000;

/** Plays the demo up to `tick` (and `more` ms) and holds it there. */
const at =
  (tick, more = 0) =>
  async ({ page, until }) => {
    await page.clock.install({ time: 0 });
    await page.clock.pauseAt(100_000);
    await page.reload();
    await until('the demo', () => page.evaluate(() => document.querySelectorAll('.seat').length));
    const ms = tick * TICK_MS + BEHIND_MS + more;
    const lead = Math.min(ms, OPENING_MS + more);
    await page.clock.fastForward(ms - lead);
    await page.clock.runFor(lead);
  };

export default [
  { name: 'ao-trang', query: 'demo=8', play: at(300), hide: ['#pull'] },
  {
    name: 'tha-cau',
    query: 'demo=8',
    touch: false,
    async play(tools) {
      await at(145)(tools);
      await tools.page.mouse.move(470, 200);
      await tools.page.clock.runFor(100);
    },
    hide: ['#labels'],
  },
  {
    name: 'ria-moi',
    query: 'demo=15',
    crop: { x: 330, y: 170, w: 420 },
    play: at(114),
    hide: ['#pull'],
  },
  { name: 'giat-can', query: 'demo=15', crop: { x: 214, y: 120, w: 640 }, play: at(121) },
  { name: 'ca-vang', query: 'demo=8', crop: { x: 0, y: 180, w: 533 }, play: at(1660) },
  {
    name: 'dep-rach',
    query: 'demo=20',
    crop: { x: 0, y: 120, w: 500 },
    play: at(1318),
    hide: ['#roster'],
  },
  { name: 'het-gio', query: 'demo=18', play: at(1875, 3400) },
];
