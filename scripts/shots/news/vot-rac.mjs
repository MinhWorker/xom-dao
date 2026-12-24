const play =
  (run = () => {}, rest = 1300) =>
  async ({ page, until, sleep }) => {
    await until('the sea', () => page.evaluate(() => Boolean(window.votRac?.state())));
    await page.evaluate(run);
    await sleep(rest);
  };
const sea = { touch: false, hide: ['#banner', '#labels'] };

export default [
  {
    ...sea,
    name: 'dao-rac',
    query: 'demo=5&bay=5&hull=5&clean=0.3&levels=8&fleet=6&auto',
    play: play(() => window.votRac.skip(9)),
  },
  {
    ...sea,
    name: 'ran-san-ho',
    query: 'demo=5&bay=2&hull=2&clean=0.98&levels=8',
    play: play(undefined, 4200),
  },
  {
    ...sea,
    name: 'la-thu',
    query: 'demo=5&bay=2&hull=2&clean=0.98&levels=8',
    play: play(() => window.votRac.letter(0)),
  },
];
