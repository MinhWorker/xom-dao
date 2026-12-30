// The rules pictures of Vớt Rác Biển. `?demo=<seed>` starts with `&bay=<n>&hull=<n>&clean=<share>&levels=<n>
// &fleet=<n>&cash=<n>&fuel=<share>&left=<s>&yard`; a scene changes `window.votRac.state()` and lets the computer steer with `skip(seconds)`.

const scene = (name, query, play = () => {}, more = {}) => ({
  name,
  query,
  touch: false,
  hide: ['#banner', '#labels'],
  play: async (tools) => {
    const { page, until, sleep } = tools;
    await until('the sea', () => page.evaluate(() => Boolean(window.votRac?.state())));
    await play(tools);
    await sleep(more.rest ?? 900);
  },
  ...more,
});
const js =
  (run) =>
  ({ page }) =>
    page.evaluate(run);
/** Puts the boat this far from something of the bay. */
const beside =
  (what, dx, dy) =>
  ({ page }) =>
    page.evaluate(
      ([what, dx, dy]) => {
        const { x, y } = window.votRac.spot(what);
        window.votRac.put(x + dx, y + dy);
      },
      [what, dx, dy],
    );

export default [
  scene(
    'ra-khoi',
    'demo=4&bay=2&hull=2&clean=0.4&levels=8&auto',
    js(() => window.votRac.skip(16)),
    {
      rest: 1500,
    },
  ),
  scene(
    'hut-rac',
    'demo=2&levels=1&auto',
    js(() => window.votRac.skip(5)),
    {
      rest: 1100,
      crop: { x: 120, y: 60, w: 620 },
    },
  ),
  scene(
    'xang',
    'demo=5&levels=3&clean=0.25&fuel=0.24&left=41',
    js(() => {
      const s = window.votRac.state();
      window.votRac.put(9, 10);
      s.hold = 90;
      s.cans = [{ x: 15.5, y: 6.5 }];
    }),
  ),
  scene('ve-be', 'demo=2&levels=1&clean=0.1', async (tools) => {
    await beside('raft', 15, 14)(tools);
    await js(() => {
      window.votRac.state().hold = 1e6;
    })(tools);
  }),
  scene(
    'xoay-nuoc',
    'demo=6&bay=3&hull=3&clean=0.2&levels=8&auto',
    js(() => {
      window.votRac.skip(12);
      window.votRac.state().charge = 1;
      window.votRac.act({ act: 'swirl' });
    }),
    { rest: 250 },
  ),
  scene(
    'ben-tau',
    'demo=3&bay=1&hull=1&clean=0.2&levels=6&cash=1240&auto',
    js(() => {
      window.votRac.skip(30);
      window.votRac.open('shop');
    }),
  ),
  scene('song-lai', 'demo=1&bay=2&hull=2&clean=0.93&levels=5', beside('raft', 14, 8), {
    rest: 4200,
  }),
  scene('mac-luoi', 'demo=1&bay=1&hull=1&clean=0.7&levels=5', beside('net', 6.5, 2), {
    crop: { x: 60, y: 50, w: 600 },
  }),
  scene(
    'hai-do',
    'demo=1&bay=3&hull=3&clean=0.36&levels=5&cash=48000&auto',
    js(() => {
      window.votRac.skip(40);
      window.votRac.open('chart');
    }),
  ),
  scene(
    'doi-thung',
    'demo=8&bay=4&hull=4&clean=0.25&levels=8&fleet=8&auto',
    js(() => window.votRac.skip(9)),
    {
      rest: 1400,
    },
  ),
];
