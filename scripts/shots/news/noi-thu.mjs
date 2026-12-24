import { linkOf, pairsOf } from '../../../games/noi-thu/dist/server/game/rules.js';

const longest = (state) => {
  const reach = ([a, b]) => {
    const path = linkOf(state, a, b) ?? [];
    return path.reduce(
      (sum, [x, y], i) => sum + (i ? Math.hypot(x - path[i - 1][0], y - path[i - 1][1]) : 0),
      0,
    );
  };
  return pairsOf(state, 40).sort((a, b) => reach(b) - reach(a))[0];
};

/** Joins `n` pairs, then the two farthest apart and stops while their rope is out. */
async function join({ page, sleep }, n) {
  for (let i = 0; i <= n; i++) {
    const state = await page.evaluate(() => window.noiThu.state());
    const pair = i === n ? longest(state) : pairsOf(state, 1)[0];
    for (const cell of pair) {
      const { x, y } = await page.evaluate((c) => window.noiThu.at(c), cell);
      await page.mouse.click(x, y);
      if (cell === pair[0]) await sleep(90);
    }
    if (i < n) await sleep(i === n - 1 ? 1500 : 650);
  }
}

const scene = (name, level, n) => ({
  name,
  query: `demo=4&level=${level}`,
  play: (tools) => join(tools, n),
});

export default [scene('binh-minh', 6, 8), scene('hoang-hon', 38, 8), scene('dem-ram', 46, 11)];
