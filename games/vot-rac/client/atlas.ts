/** All sprites in one picture, painted at the start. */
import { FINDS, SPAN, TRASH } from '../server/game/content.js';
import { BOATS, helper, raft, SHIRTS } from './boats.js';
import { bottle, can, FIND_ART, net } from './finds.js';
import type { Sprite } from './gl.js';
import { house, LIFE, PLANTS, palm, stone } from './life.js';
import { type Ctx, canvasOf, disc, round, solid, stroke } from './paint.js';
import { TRASH_LOOKS } from './trash.js';

export interface Atlas {
  canvas: HTMLCanvasElement;
  /** By place in `TRASH`, then by look; sizes on the map. */
  trash: Sprite[][];
  boats: Sprite[];
  helpers: Sprite[];
  raft: Sprite;
  /** By creature; their size is 1 long. */
  life: Record<string, Sprite>;
  finds: Sprite[];
  bottle: Sprite;
  can: Sprite;
  net: Sprite;
  /** Dead and alive, 1 across. */
  plants: [Sprite, Sprite][];
  stone: Sprite;
  palm: Sprite;
  houses: Sprite[];
  buoy: Sprite;
  /** To be coloured, 1 across: a soft spot, a hard one, a ring, a spark, an arrow. */
  dot: Sprite;
  ball: Sprite;
  ring: Sprite;
  spark: Sprite;
  arrow: Sprite;
}

const W = 4096;
const H = 2048;
const GAP = 6;

interface Order {
  px: number;
  tall: number;
  w: number;
  h: number;
  paint(c: Ctx): void;
  done(sprite: Sprite): void;
}

export function makeAtlas(): Atlas {
  const { canvas, ctx } = canvasOf(W, H);
  const atlas = {
    ...{ canvas, trash: [], boats: [], helpers: [], life: {}, finds: [], plants: [], houses: [] },
  } as unknown as Atlas;
  const orders: Order[] = [];
  /** A picture `px` dots and `size` units across; `paint` has -1 to 1 for its longer side. */
  const add = (
    size: number,
    px: number,
    paint: (c: Ctx) => void,
    done: (s: Sprite) => void,
    wide = 1,
  ) => {
    // A little room for rims that go past the edge.
    const room = 1.12;
    orders.push({
      px: px * room,
      tall: px * room * wide,
      w: size * room,
      h: size * room * wide,
      paint,
      done,
    });
  };
  const one = (name: keyof Atlas, size: number, px: number, paint: (c: Ctx) => void, wide = 1) =>
    add(size, px, paint, (s) => Object.assign(atlas, { [name]: s }), wide);

  const PX = [92, 128, 170, 210, 250, 330];
  TRASH.forEach(({ id, size }, i) => {
    atlas.trash[i] = [];
    const look = TRASH_LOOKS[id];
    for (const colour of look?.looks ?? [])
      add(
        SPAN[size] ?? 1,
        PX[size] ?? 100,
        (c) => look?.paint(c, colour),
        (s) => atlas.trash[i]?.push(s),
      );
  });
  BOATS.forEach(({ long, paint }, i) => {
    add(
      2 * long,
      i < 2 ? 260 : 420,
      paint,
      (s) => {
        atlas.boats[i] = s;
      },
      i < 2 ? 1 : 1.12 / long,
    );
  });
  SHIRTS.forEach((shirt, i) => {
    add(
      2,
      130,
      (c) => helper(c, shirt),
      (s) => {
        atlas.helpers[i] = s;
      },
    );
  });
  one('raft', 9, 440, raft);
  for (const [id, { long, wide, paint }] of Object.entries(LIFE))
    add(
      1,
      Math.min(420, 90 + long * 22),
      paint,
      (s) => {
        atlas.life[id] = s;
      },
      wide,
    );
  FINDS.forEach(({ id }, i) => {
    add(
      1.7,
      110,
      (c) => FIND_ART[id]?.(c),
      (s) => {
        atlas.finds[i] = s;
      },
    );
  });
  one('bottle', 1.5, 110, bottle);
  one('can', 1, 130, can);
  one('net', 1, 200, net);
  PLANTS.forEach(({ alive, paint }, i) => {
    const pair: Sprite[] = [];
    add(
      1,
      110,
      (c) => paint(c, '#a9ab9c'),
      (s) => {
        pair[0] = s;
      },
    );
    add(
      1,
      110,
      (c) => paint(c, alive),
      (s) => {
        pair[1] = s;
        atlas.plants[i] = pair as [Sprite, Sprite];
      },
    );
  });
  one('stone', 1, 110, stone);
  one('palm', 1, 240, palm);
  ['#c8462f', '#4f93b8', '#e0a02c'].forEach((roof, i) => {
    add(
      1,
      190,
      (c) => house(c, roof),
      (s) => {
        atlas.houses[i] = s;
      },
    );
  });
  one('buoy', 1, 60, (c) => {
    solid(c, disc(0, 0, 0.8), '#f08a2c', { rim: 0.12 });
    solid(c, disc(0, 0, 0.36), '#fbf7e9', { rim: 0.08 });
  });
  one('dot', 1, 64, (c) => {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, 'rgb(255 255 255 / 1)');
    g.addColorStop(0.4, 'rgb(255 255 255 / 0.62)');
    g.addColorStop(1, 'rgb(255 255 255 / 0)');
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
  });
  one('ball', 1, 48, (c) => {
    c.fillStyle = '#fff';
    c.fill(disc(0, 0, 0.94));
  });
  one('ring', 1, 160, (c) => {
    c.strokeStyle = '#fff';
    c.lineWidth = 0.08;
    c.stroke(disc(0, 0, 0.93));
  });
  one('spark', 1, 64, (c) => {
    c.fillStyle = '#fff';
    c.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 ? 0.2 : 1;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.fill();
  });
  one('arrow', 1, 96, (c) => {
    c.fillStyle = '#10303f';
    c.fill(round(-0.95, -0.95, 1.9, 1.9, 0.95));
    stroke(
      c,
      [
        [-0.42, 0],
        [0.44, 0],
      ],
      '#f4c02f',
      0.24,
    );
    stroke(
      c,
      [
        [0.06, -0.42],
        [0.48, 0],
        [0.06, 0.42],
      ],
      '#f4c02f',
      0.24,
    );
  });

  orders.sort((a, b) => b.tall - a.tall);
  let [x, y, row] = [GAP, GAP, 0];
  for (const { px, tall, w, h, paint, done } of orders) {
    if (x + px + GAP > W) {
      x = GAP;
      y += row + GAP;
      row = 0;
    }
    if (y + tall > H) throw new Error('the atlas is full');
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, px, tall);
    ctx.clip();
    ctx.translate(x + px / 2, y + tall / 2);
    ctx.scale(px / 2.24, px / 2.24);
    paint(ctx);
    ctx.restore();
    done({ u0: x / W, v0: y / H, u1: (x + px) / W, v1: (y + tall) / H, w, h });
    x += Math.ceil(px) + GAP;
    row = Math.max(row, Math.ceil(tall));
  }
  return atlas;
}

/** A picture on its own, for the pages. */
export function picture(paint: (c: Ctx) => void, side = 128, room = 1.08): string {
  const { canvas, ctx } = canvasOf(side, side);
  ctx.translate(side / 2, side / 2);
  ctx.scale(side / 2 / room, side / 2 / room);
  paint(ctx);
  return canvas.toDataURL();
}
