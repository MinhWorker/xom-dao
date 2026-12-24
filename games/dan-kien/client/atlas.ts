/** All sprites in one picture, painted at the start. */
import { KINDS, type Kind } from '../server/game/content.js';
import {
  ant,
  type Caste,
  chick,
  gecko,
  glass,
  honeyDrop,
  mound,
  STEPS,
  sandal,
  spider,
  web,
} from './ants.js';
import { LOOKS } from './foods.js';
import type { Sprite } from './gl.js';
import { type Ctx, canvasOf, disc } from './paint.js';

export interface Atlas {
  canvas: HTMLCanvasElement;
  foods: Record<Kind, Sprite>;
  /** Each food's soft shadow, for what is carried or lies about whole. */
  shades: Partial<Record<Kind, Sprite>>;
  ants: Record<'tho' | 'linh' | 'lua', Sprite[]>;
  spider: Sprite[];
  gecko: Sprite[];
  chick: Sprite[];
  web: Sprite;
  sandal: Sprite;
  glass: Sprite;
  honey: Sprite;
  mound: Sprite;
  /** A soft round spot, a hard one, a ring and a white pixel, all to be coloured. */
  dot: Sprite;
  ball: Sprite;
  ring: Sprite;
  pixel: Sprite;
}

const SIDE = 2048;
const GAP = 6;

interface Order {
  /** Size on the map and dots of the atlas for each unit of it. */
  w: number;
  h: number;
  sharp: number;
  paint(c: Ctx): void;
  done(sprite: Sprite): void;
}

/** An ant's sprite is this much of the map for a length of 1. */
const ANT = { w: 1.32, h: 0.92 };

export function makeAtlas(): Atlas {
  const { canvas, ctx } = canvasOf(SIDE, SIDE);
  const atlas = {
    canvas,
    foods: {},
    shades: {},
    ants: { tho: [], linh: [], lua: [] },
    spider: [],
    gecko: [],
    chick: [],
  } as unknown as Atlas;
  const orders: Order[] = [];
  const add = (
    w: number,
    h: number,
    sharp: number,
    paint: (c: Ctx) => void,
    done: (s: Sprite) => void,
  ) => orders.push({ w, h, sharp, paint, done });

  for (const kind of KINDS) {
    const { rx, ry, paint } = LOOKS[kind];
    const room = kind === 'xoai' ? 1.86 : kind === 'ga' ? 1.4 : kind === 'mam' ? 1.02 : 1.3;
    const w = rx * 2 * room;
    const h = ry * 2 * room + 6;
    const sharp = kind === 'mam' ? 1.45 : rx < 12 ? 4.5 : rx < 50 ? 2.7 : 1.9;
    add(w, h, sharp, paint, (s) => {
      atlas.foods[kind] = s;
    });
    if (rx < 12 || kind === 'mam') continue;
    add(
      w + 24,
      h + 24,
      0.5,
      (c) => {
        // Only the shadow of the picture is wanted: the picture itself falls outside.
        const far = 4000;
        const scale = 0.5;
        c.shadowColor = '#000';
        c.shadowBlur = 4;
        c.shadowOffsetX = far * scale;
        c.translate(-far, 0);
        const { canvas: once, ctx: o } = canvasOf(w, h);
        o.translate(w / 2, h / 2);
        paint(o);
        c.drawImage(once, -w / 2, -h / 2);
      },
      (s) => {
        atlas.shades[kind] = s;
      },
    );
  }
  for (const caste of ['tho', 'linh', 'lua'] as const satisfies Caste[]) {
    for (let step = 0; step <= STEPS; step++) {
      add(
        ANT.w * 100,
        ANT.h * 100,
        1,
        (c) => ant(c, caste, step),
        (s) => {
          atlas.ants[caste][step] = { ...s, w: ANT.w, h: ANT.h };
        },
      );
    }
  }
  for (const step of [0, 1]) {
    add(
      160,
      140,
      1.4,
      (c) => spider(c, step),
      (s) => {
        atlas.spider[step] = s;
      },
    );
    add(
      236,
      104,
      1.4,
      (c) => gecko(c, step),
      (s) => {
        atlas.gecko[step] = s;
      },
    );
    add(
      180,
      90,
      1.4,
      (c) => chick(c, step),
      (s) => {
        atlas.chick[step] = s;
      },
    );
  }
  add(230, 230, 1.2, web, (s) => {
    atlas.web = s;
  });
  add(276, 134, 1.2, sandal, (s) => {
    atlas.sandal = s;
  });
  add(244, 244, 1, glass, (s) => {
    atlas.glass = s;
  });
  add(90, 80, 2.2, honeyDrop, (s) => {
    atlas.honey = s;
  });
  add(144, 144, 1.8, mound, (s) => {
    atlas.mound = s;
  });
  add(
    64,
    64,
    1,
    (c) => {
      const g = c.createRadialGradient(0, 0, 0, 0, 0, 31);
      g.addColorStop(0, '#fff');
      g.addColorStop(0.4, 'rgba(255,255,255,.55)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(-32, -32, 64, 64);
    },
    (s) => {
      atlas.dot = { ...s, w: 1, h: 1 };
    },
  );
  add(
    64,
    64,
    1,
    (c) => {
      c.fillStyle = '#fff';
      c.fill(disc(0, 0, 30));
    },
    (s) => {
      atlas.ball = { ...s, w: 1, h: 1 };
    },
  );
  add(
    200,
    200,
    1,
    (c) => {
      c.strokeStyle = '#fff';
      c.lineWidth = 7;
      c.stroke(disc(0, 0, 94));
    },
    (s) => {
      atlas.ring = { ...s, w: 1, h: 1 };
    },
  );
  add(
    12,
    12,
    1,
    (c) => {
      c.fillStyle = '#fff';
      c.fillRect(-6, -6, 12, 12);
    },
    (s) => {
      const u = (s.u0 + s.u1) / 2;
      const v = (s.v0 + s.v1) / 2;
      atlas.pixel = { u0: u, v0: v, u1: u, v1: v, w: 1, h: 1 };
    },
  );

  // Shelves, tallest first.
  orders.sort((a, b) => b.h * b.sharp - a.h * a.sharp);
  let x = GAP;
  let y = GAP;
  let shelf = 0;
  for (const { w, h, sharp, paint, done } of orders) {
    const pw = Math.ceil(w * sharp);
    const ph = Math.ceil(h * sharp);
    if (x + pw + GAP > SIDE) {
      x = GAP;
      y += shelf + GAP;
      shelf = 0;
    }
    if (y + ph + GAP > SIDE) throw new Error('the atlas is full');
    shelf = Math.max(shelf, ph);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, pw, ph);
    ctx.clip();
    ctx.translate(x + pw / 2, y + ph / 2);
    ctx.scale(sharp, sharp);
    paint(ctx);
    ctx.restore();
    done({
      u0: x / SIDE,
      v0: y / SIDE,
      u1: (x + pw) / SIDE,
      v1: (y + ph) / SIDE,
      w: pw / sharp,
      h: ph / sharp,
    });
    x += pw + GAP;
  }
  return atlas;
}
