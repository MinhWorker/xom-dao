/** What lies in a cell of the ground, painted in a box of 1 by 1 with its middle at the origin. */
import { K } from '../server/game/content.js';
import { INK, strataOf } from './looks.js';
import {
  alpha,
  blend,
  box,
  type Ctx,
  fill,
  hash,
  lump,
  oval,
  placed,
  poly,
  stroke,
} from './paint.js';

const LINE = 0.045;

function nugget(ctx: Ctx, x: number, y: number, r: number, colour: string, seed: number) {
  placed(ctx, x, y, hash(seed, 1) * 6, 1, () => {
    lump(ctx, r, 6, seed);
    fill(ctx, colour, LINE);
    poly(ctx, [
      [-r * 0.55, -r * 0.1],
      [-r * 0.1, -r * 0.6],
      [r * 0.25, -r * 0.35],
      [-r * 0.15, r * 0.05],
    ]);
    fill(ctx, blend(colour, '#ffffff', 0.55));
  });
}

function nuggets(ctx: Ctx, colour: string, seed: number, n = 3) {
  const spots = [
    [-0.16, -0.12, 0.21],
    [0.18, 0.02, 0.18],
    [-0.08, 0.21, 0.16],
    [0.2, -0.26, 0.1],
  ] as const;
  spots.slice(0, n).forEach(([x, y, r], i) => {
    const flip = hash(seed, 2) < 0.5 ? -1 : 1;
    nugget(ctx, x * flip, y, r, colour, seed * 7 + i);
  });
}

/** A cut stone seen from the front. */
function gem(ctx: Ctx, r: number, colour: string) {
  const lit = blend(colour, '#ffffff', 0.55);
  const dim = blend(colour, INK, 0.3);
  poly(ctx, [
    [-r, -r * 0.25],
    [-r * 0.5, -r * 0.8],
    [r * 0.5, -r * 0.8],
    [r, -r * 0.25],
    [0, r],
  ]);
  fill(ctx, colour, LINE);
  poly(ctx, [
    [-r * 0.5, -r * 0.8],
    [r * 0.5, -r * 0.8],
    [r * 0.38, -r * 0.25],
    [-r * 0.38, -r * 0.25],
  ]);
  fill(ctx, lit);
  poly(ctx, [
    [r * 0.38, -r * 0.25],
    [r, -r * 0.25],
    [0, r],
  ]);
  fill(ctx, dim);
}

/** A shaft of crystal growing from the bottom of the cell. */
function shaft(ctx: Ctx, x: number, lean: number, w: number, h: number, colour: string) {
  placed(ctx, x, 0.4, lean, 1, () => {
    poly(ctx, [
      [-w, 0],
      [-w, -h * 0.72],
      [0, -h],
      [w, -h * 0.72],
      [w, 0],
    ]);
    fill(ctx, colour, LINE);
    poly(ctx, [
      [-w, 0],
      [-w, -h * 0.72],
      [0, -h],
      [-w * 0.1, -h * 0.62],
      [-w * 0.1, 0],
    ]);
    fill(ctx, blend(colour, '#ffffff', 0.5));
  });
}

const cluster = (ctx: Ctx, colour: string, seed: number) => {
  const flip = hash(seed, 4) < 0.5 ? -1 : 1;
  shaft(ctx, -0.2 * flip, -0.35 * flip, 0.1, 0.58, blend(colour, INK, 0.18));
  shaft(ctx, 0.22 * flip, 0.4 * flip, 0.09, 0.5, blend(colour, INK, 0.1));
  shaft(ctx, 0.02 * flip, 0.05 * flip, 0.15, 0.82, colour);
};

/** The two ores of each layer. */
const ORES: readonly (readonly [Painter, Painter])[] = [
  [
    (ctx, seed) => {
      for (const [x, y, r, turn] of [
        [-0.12, -0.12, 0.24, 0.5],
        [0.14, 0.17, 0.2, -0.4],
      ] as const)
        placed(ctx, x, y, turn + hash(seed, 1), 1, () => {
          oval(ctx, 0, 0, r * 1.25, r * 0.75);
          fill(ctx, '#b5476e', LINE);
          oval(ctx, -r * 0.3, -r * 0.25, r * 0.5, r * 0.18);
          fill(ctx, '#e08aa4');
        });
    },
    (ctx) => {
      ctx.beginPath();
      ctx.moveTo(-0.14, -0.28);
      ctx.quadraticCurveTo(0.02, -0.36, 0.14, -0.26);
      ctx.quadraticCurveTo(0.24, -0.02, 0.1, 0.08);
      ctx.quadraticCurveTo(0.2, 0.24, 0.26, 0.38);
      ctx.quadraticCurveTo(0.08, 0.3, 0.02, 0.14);
      ctx.quadraticCurveTo(-0.06, 0.3, -0.22, 0.36);
      ctx.quadraticCurveTo(-0.12, 0.2, -0.1, 0.06);
      ctx.quadraticCurveTo(-0.26, -0.06, -0.14, -0.28);
      fill(ctx, '#f6dfa2', LINE);
      for (const y of [-0.16, -0.06]) {
        poly(
          ctx,
          [
            [-0.12, y],
            [0.06, y + 0.02],
          ],
          false,
        );
        stroke(ctx, '#c79a55', 0.03);
      }
      for (const lean of [-0.5, 0, 0.5])
        placed(ctx, 0, -0.28, lean, 1, () => {
          oval(ctx, 0, -0.09, 0.05, 0.1);
          fill(ctx, '#6fae4c', 0.03);
        });
    },
  ],
  [
    (ctx, seed) => {
      placed(ctx, 0, 0.02, (hash(seed, 1) - 0.5) * 0.9, 1, () => {
        ctx.beginPath();
        ctx.moveTo(-0.1, 0.28);
        ctx.lineTo(-0.34, -0.06);
        ctx.quadraticCurveTo(-0.22, -0.34, 0, -0.32);
        ctx.quadraticCurveTo(0.22, -0.34, 0.34, -0.06);
        ctx.lineTo(0.1, 0.28);
        ctx.closePath();
        fill(ctx, '#f27a63', LINE);
        for (const x of [-0.2, -0.07, 0.07, 0.2]) {
          poly(
            ctx,
            [
              [x * 0.3, 0.22],
              [x, -0.24],
            ],
            false,
          );
          stroke(ctx, '#ffc7ad', 0.035);
        }
      });
    },
    (ctx) => {
      ctx.beginPath();
      ctx.ellipse(0, 0.12, 0.36, 0.2, 0, 0, Math.PI);
      ctx.quadraticCurveTo(0, 0.02, 0.36, 0.12);
      fill(ctx, '#8f7bb0', LINE);
      ctx.beginPath();
      ctx.moveTo(-0.36, 0.08);
      ctx.quadraticCurveTo(-0.3, -0.36, 0, -0.36);
      ctx.quadraticCurveTo(0.3, -0.36, 0.36, 0.08);
      ctx.quadraticCurveTo(0, -0.08, -0.36, 0.08);
      fill(ctx, '#b7a3d3', LINE);
      oval(ctx, 0, 0.07, 0.15);
      fill(ctx, '#fff8ee', LINE);
      oval(ctx, -0.05, 0.02, 0.05);
      fill(ctx, '#ffffff');
    },
  ],
  [(ctx, seed) => nuggets(ctx, '#e2783a', seed), (ctx, seed) => cluster(ctx, '#e9f3ee', seed)],
  [(ctx, seed) => nuggets(ctx, '#17141d', seed, 4), (ctx, seed) => nuggets(ctx, '#d5dce6', seed)],
  [
    (ctx) => {
      oval(ctx, 0, 0, 0.32);
      fill(ctx, '#3fae7f', LINE);
      oval(ctx, 0, 0, 0.23);
      stroke(ctx, '#8fdcb3', 0.045);
      oval(ctx, 0, 0, 0.1);
      fill(ctx, '#4a1a22', LINE);
    },
    (ctx, seed) => nuggets(ctx, '#ffc832', seed),
  ],
  [(ctx) => gem(ctx, 0.3, '#2f9be0'), (ctx) => gem(ctx, 0.34, '#dff6ff')],
  [(ctx) => gem(ctx, 0.31, '#ef2f55'), (ctx, seed) => nuggets(ctx, '#9fc3cf', seed)],
  [
    (ctx, seed) => nuggets(ctx, '#ff7a2a', seed),
    (ctx) => {
      star(ctx, 0.36);
      fill(ctx, '#fff3b0', LINE);
      star(ctx, 0.18);
      fill(ctx, '#ffffff');
    },
  ],
];

function star(ctx: Ctx, r: number) {
  poly(
    ctx,
    Array.from({ length: 10 }, (_, i) => {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const far = i % 2 ? r * 0.48 : r;
      return [Math.cos(a) * far, Math.sin(a) * far] as const;
    }),
  );
}

type Painter = (ctx: Ctx, seed: number, layer: number) => void;

const boulder: Painter = (ctx, seed, layer) => {
  const { dark } = strataOf(layer);
  const grey = blend('#8d8a94', dark, 0.35);
  placed(ctx, 0, 0.01, 0, 1, () => {
    const edge = lump(ctx, 0.44, 8, seed, 0.07);
    fill(ctx, grey, 0.055);
    const mid: [number, number] = [(hash(seed, 8) - 0.5) * 0.24, -0.08];
    edge.forEach((p, i) => {
      const q = edge[(i + 1) % edge.length] ?? p;
      const up = -(p[1] + q[1]) / 0.88;
      poly(ctx, [p, q, mid]);
      fill(ctx, up > 0 ? blend(grey, '#ffffff', up * 0.4) : blend(grey, INK, -up * 0.35));
    });
    lump(ctx, 0.44, 8, seed, 0.07);
    stroke(ctx, INK, 0.05);
  });
};

const oil: Painter = (ctx) => {
  box(ctx, -0.22, -0.16, 0.44, 0.48, 0.07);
  fill(ctx, '#d8402f', LINE);
  box(ctx, -0.22, 0.02, 0.44, 0.14);
  fill(ctx, '#f7e3b0');
  ctx.beginPath();
  ctx.moveTo(0, 0.03);
  ctx.quadraticCurveTo(0.1, 0.12, 0, 0.15);
  ctx.quadraticCurveTo(-0.1, 0.12, 0, 0.03);
  fill(ctx, '#d8402f');
  box(ctx, -0.14, -0.31, 0.16, 0.15, 0.03);
  fill(ctx, '#f0b13a', LINE);
  poly(
    ctx,
    [
      [0.1, -0.16],
      [0.26, -0.32],
    ],
    false,
  );
  stroke(ctx, INK, 0.09);
  poly(
    ctx,
    [
      [0.1, -0.16],
      [0.26, -0.32],
    ],
    false,
  );
  stroke(ctx, '#f0b13a', 0.04);
};

const chest: Painter = (ctx) => {
  box(ctx, -0.36, -0.06, 0.72, 0.36, 0.04);
  fill(ctx, '#a5552d', LINE);
  ctx.beginPath();
  ctx.moveTo(-0.38, -0.06);
  ctx.quadraticCurveTo(-0.38, -0.34, -0.14, -0.34);
  ctx.lineTo(0.14, -0.34);
  ctx.quadraticCurveTo(0.38, -0.34, 0.38, -0.06);
  ctx.closePath();
  fill(ctx, '#c9713a', LINE);
  for (const x of [-0.25, 0.25]) {
    box(ctx, x - 0.045, -0.34, 0.09, 0.64);
    fill(ctx, '#ffc832', 0.03);
  }
  box(ctx, -0.09, -0.14, 0.18, 0.2, 0.04);
  fill(ctx, '#ffe08a', LINE);
  oval(ctx, 0, -0.05, 0.03);
  fill(ctx, INK);
};

/** Something old, wrapped in the dirt of its layer: what it is shows only when it is out. */
const relic: Painter = (ctx) => {
  star(ctx, 0.46);
  fill(ctx, alpha('#ffe9a0', 0.5));
  placed(ctx, 0, 0.03, -0.12, 1, () => {
    box(ctx, -0.27, -0.24, 0.54, 0.5, 0.1);
    fill(ctx, '#f4ead2', LINE);
    poly(
      ctx,
      [
        [-0.27, 0.02],
        [0.27, 0.02],
      ],
      false,
    );
    stroke(ctx, '#e0453a', 0.07);
    poly(
      ctx,
      [
        [0, -0.24],
        [0, 0.26],
      ],
      false,
    );
    stroke(ctx, '#e0453a', 0.07);
    for (const s of [-1, 1]) {
      oval(ctx, s * 0.1, -0.04, 0.1, 0.055, s * 0.5);
      fill(ctx, '#e0453a', 0.03);
    }
  });
};

const barrel: Painter = (ctx) => {
  ctx.beginPath();
  ctx.moveTo(-0.24, -0.3);
  ctx.quadraticCurveTo(-0.36, 0.02, -0.24, 0.34);
  ctx.lineTo(0.24, 0.34);
  ctx.quadraticCurveTo(0.36, 0.02, 0.24, -0.3);
  ctx.closePath();
  fill(ctx, '#e0392d', LINE);
  for (const y of [-0.2, 0.22]) {
    poly(
      ctx,
      [
        [-0.27, y],
        [0.27, y],
      ],
      false,
    );
    stroke(ctx, INK, 0.07);
  }
  poly(ctx, [
    [0.03, -0.14],
    [-0.12, 0.04],
    [-0.01, 0.04],
    [-0.04, 0.17],
    [0.12, -0.02],
    [0.01, -0.02],
  ]);
  fill(ctx, '#ffe08a');
};

const gas: Painter = (ctx, seed) => {
  for (const [x, y, r] of [
    [-0.13, 0.08, 0.24],
    [0.17, -0.1, 0.2],
    [0.14, 0.24, 0.13],
    [-0.18, -0.24, 0.12],
  ] as const) {
    const flip = hash(seed, 6) < 0.5 ? -1 : 1;
    oval(ctx, x * flip, y, r);
    fill(ctx, '#9be05a', LINE, '#3c6a34');
    oval(ctx, x * flip - r * 0.3, y - r * 0.35, r * 0.28);
    fill(ctx, '#e9ffc4');
  }
};

const pot: Painter = (ctx) => {
  ctx.beginPath();
  ctx.moveTo(-0.13, -0.28);
  ctx.quadraticCurveTo(-0.4, -0.04, -0.17, 0.34);
  ctx.lineTo(0.17, 0.34);
  ctx.quadraticCurveTo(0.4, -0.04, 0.13, -0.28);
  ctx.closePath();
  fill(ctx, '#d9824a', LINE);
  box(ctx, -0.18, -0.36, 0.36, 0.1, 0.04);
  fill(ctx, '#f0a868', LINE);
  poly(
    ctx,
    Array.from({ length: 7 }, (_, i) => [-0.24 + i * 0.08, i % 2 ? 0.0 : 0.09] as const),
    false,
  );
  stroke(ctx, '#7c3a26', 0.04);
};

const goldBar: Painter = (ctx) => {
  for (const [x, y] of [
    [-0.17, 0.2],
    [0.17, 0.2],
    [0, -0.04],
  ] as const) {
    poly(ctx, [
      [x - 0.12, y - 0.1],
      [x + 0.12, y - 0.1],
      [x + 0.18, y + 0.12],
      [x - 0.18, y + 0.12],
    ]);
    fill(ctx, '#ffc832', LINE);
    poly(ctx, [
      [x - 0.1, y - 0.08],
      [x + 0.1, y - 0.08],
      [x + 0.11, y - 0.03],
      [x - 0.12, y - 0.03],
    ]);
    fill(ctx, '#fff0a6');
  }
};

export const CRYSTAL_COLOURS: Record<number, string> = {
  [K.cyan]: '#4fe3e8',
  [K.pink]: '#ff7ac2',
  [K.lime]: '#c8f25a',
};

const crystal =
  (kind: number): Painter =>
  (ctx, seed) =>
    cluster(ctx, CRYSTAL_COLOURS[kind] ?? '#ffffff', seed);

const PAINTERS: Partial<Record<number, Painter>> = {
  [K.rock]: boulder,
  [K.oil]: oil,
  [K.chest]: chest,
  [K.relic]: relic,
  [K.barrel]: barrel,
  [K.gas]: gas,
  [K.pot]: pot,
  [K.gold]: goldBar,
  [K.cyan]: crystal(K.cyan),
  [K.pink]: crystal(K.pink),
  [K.lime]: crystal(K.lime),
};

/** Paints what a cell of `kind` holds besides plain ground; nothing for the kinds that are ground. */
export function thing(ctx: Ctx, kind: number, layer: number, seed: number) {
  if (kind === K.oreA) ORES[layer]?.[0](ctx, seed, layer);
  else if (kind === K.oreB) ORES[layer]?.[1](ctx, seed, layer);
  else PAINTERS[kind]?.(ctx, seed, layer);
}

/** The colour its chips fly in. */
export function chipColour(kind: number, layer: number): string {
  const { base, light } = strataOf(layer);
  switch (kind) {
    case K.rock:
      return '#8d8a94';
    case K.oreA:
      return (
        ['#b5476e', '#f27a63', '#e2783a', '#3b3749', '#3fae7f', '#2f9be0', '#ef2f55', '#ff7a2a'][
          layer
        ] ?? light
      );
    case K.oreB:
      return (
        ['#f6dfa2', '#fff8ee', '#e9f3ee', '#d5dce6', '#ffc832', '#dff6ff', '#9fc3cf', '#fff3b0'][
          layer
        ] ?? light
      );
    case K.gold:
      return '#ffc832';
    case K.pot:
      return '#d9824a';
    case K.brick:
      return '#e58560';
    case K.gas:
      return '#9be05a';
    case K.barrel:
    case K.oil:
      return '#e0392d';
    case K.chest:
      return '#c9713a';
    case K.sand:
      return '#f7d989';
    case K.core:
      return '#ffe27a';
    default:
      return CRYSTAL_COLOURS[kind] ?? base;
  }
}
