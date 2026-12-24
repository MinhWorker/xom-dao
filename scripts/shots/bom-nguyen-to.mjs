// The rules pictures of Bom Nguyên Tố. `?demo=<seed>` always plays the same Match, so each scene
// stops the page's clock at a chosen tick of a chosen seed.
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

const PADS = ['#pad', '#acts'];

export default [
  { name: 'khu-vuon', query: 'demo=12', play: at(227), hide: PADS },
  { name: 'chon-ban', query: 'demo=7&pick=12', play: at(40) },
  {
    name: 'dieu-khien',
    query: 'demo=15',
    view: { width: 740, height: 416 },
    play: at(421),
  },
  {
    name: 'bom',
    query: 'demo=45',
    crop: { x: 140, y: 75, w: 350 },
    play: at(862),
    hide: PADS,
  },
  { name: 'lua-nuoc-set', query: 'demo=5', play: at(225), hide: PADS },
  {
    name: 'bang-gio',
    query: 'demo=18',
    crop: { x: 75, y: 205, w: 400 },
    play: at(1261),
    hide: PADS,
  },
  {
    name: 'vat-pham',
    query: 'demo=1',
    crop: { x: 265, y: 65, w: 300 },
    play: at(403),
    hide: PADS,
  },
  { name: 'da-ong', query: 'demo=4&skip=112', play: at(440), hide: PADS },
  {
    name: 'thang-doi',
    query: 'demo=33&teams',
    crop: { x: 80, y: 50, w: 720 },
    play: at(1063, 4200),
    hide: ['.hud', ...PADS],
  },
];
