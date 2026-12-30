/**
 * `npm run simulate -w @xomdao/game-pha-dam -- [place] [level]`: finds a way to win every level and one that also
 * breaks the jar, and how often a rough player wins. `--data` prints the place as it stands in `server/game/data.ts`
 * (`npm run levels` makes all of them, about two minutes) and the report as errors.
 */
import { readLevel } from '../server/game/levels.js';
import { advance, wake } from '../server/game/physics.js';
import { shapeOf } from '../server/game/pieces.js';
import { DESIGNS } from './designs.js';
import { ease, type Shot, solve } from './solve.js';

const [place, only] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const data = process.argv.includes('--data');
const report = data ? console.error : console.log;

/** How far things move when everything is woken: a castle must stand by itself. */
export function sag(written: string): number {
  const level = readLevel(written);
  const world = { bodies: level.bodies.map((b) => ({ ...b })), touch: [] };
  world.bodies.forEach(wake);
  for (let i = 0; i < 600; i++) advance(world, level.ground, shapeOf, 1 / 120);
  return Math.max(
    ...world.bodies.map((b, i) => {
      const was = level.bodies[i] ?? b;
      return Math.max(Math.abs(b.x - was.x), Math.abs(b.y - was.y));
    }),
  );
}

const made: { written: string; par: number; way: Shot[] }[] = [];
for (const [id, levels] of Object.entries(DESIGNS)) {
  if (place && place !== id) continue;
  for (const [i, written] of levels.entries()) {
    if (only && Number(only) !== i + 1) continue;
    const level = readLevel(written);
    const moved = sag(written);
    const way = solve(level);
    const both = way && solve(level, { jar: true });
    const { won, used } = ease(level, i + 1);
    // One perfect shot is a lot to ask of a level with many fruit.
    const par = Math.max(way?.length ?? 0, level.fruits.length > 3 ? 2 : 1);
    made.push({ written, par, way: both ?? way ?? [] });
    report(
      [
        `${id} ${i + 1}`.padEnd(7),
        moved > 0.08 ? `SAGS ${moved.toFixed(2)}` : 'stands',
        way ? `par ${par} (${way.length})/${level.fruits.length}` : 'NO WAY',
        both ? `with jar ${both.length}` : 'NO JAR',
        `rough player ${Math.round(won * 100)}% in ${used.toFixed(1)}`,
        JSON.stringify(way),
      ].join('  '),
    );
  }
}
if (data) console.log(`${place}: ${JSON.stringify(made)},`);
