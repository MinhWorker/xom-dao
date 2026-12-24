/** Where a cell such as `C4` is on the page: `enemy` is the large sea of the battle. */
const at = (s, side, cell) =>
  s.page.evaluate(
    ([where, x, y]) => window.haiChien.at(where, x, y),
    [side, cell.charCodeAt(0) - 65, Number(cell.slice(1)) - 1],
  );

const tap = async (s, cell) => {
  const { x, y } = await at(s, 'enemy', cell);
  await s.page.touchscreen.tap(x, y);
};

/** Lays the fleet out by a set of numbers instead of at random. */
const layOut = async (s, seed) => {
  await s.page.evaluate((from) => {
    const { random } = Math;
    let seed = from;
    Math.random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    Math.random();
    document.querySelector('#shuffle').click();
    Math.random = random;
  }, seed);
  await s.sleep(3500);
};

export default [
  { name: 'tran-danh', query: 'demo=3&play&skip=40', play: ({ sleep }) => sleep(1500) },
  {
    name: 'ham-doi',
    query: 'demo=1&play',
    crop: { x: 0, y: 127, w: 628 },
    play: async (s) => {
      await s.sleep(1200);
      await layOut(s, 7);
    },
  },
  {
    name: 'xep-tau',
    query: 'demo=1&play',
    crop: { x: 254, y: 142, w: 600 },
    touch: false,
    play: async (s) => {
      await s.sleep(1200);
      await layOut(s, 163);
      const from = await at(s, 'home', 'G7');
      const to = await at(s, 'home', 'G5');
      await s.page.mouse.move(from.x, from.y);
      await s.page.mouse.down();
      await s.page.mouse.move(to.x, to.y, { steps: 8 });
      await s.page.mouse.up();
      await s.sleep(900);
    },
  },
  {
    name: 'ban',
    query: 'demo=7&play&skip=50',
    crop: { x: 300, y: 115, w: 330 },
    play: ({ sleep }) => sleep(1500),
  },
  {
    name: 'chim',
    query: 'demo=7&play&skip=50',
    crop: { x: 250, y: 60, w: 604 },
    play: async (s) => {
      await s.sleep(1200);
      await tap(s, 'J8');
      await s.sleep(2000);
    },
  },
  {
    name: 'ra-da',
    query: 'demo=3&play&skip=13',
    crop: { x: 236, y: 170, w: 390 },
    play: async (s) => {
      await s.sleep(1200);
      await s.page.tap('#radar');
      await s.sleep(400);
      await tap(s, 'E8');
      await s.sleep(1500);
    },
  },
  { name: 'thang', query: 'demo=3&skip=51', play: ({ sleep }) => sleep(6500) },
];
