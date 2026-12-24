/** The top of the island: sky, sea, trees, the stall and the winch over the hole. A unit is a cell. */
import type { IslandId } from '../server/game/content.js';
import { INK, PAPER, SKIES, type Sky } from './looks.js';
import {
  alpha,
  blend,
  box,
  type Ctx,
  canvas,
  fill,
  hash,
  oval,
  placed,
  poly,
  stroke,
} from './paint.js';

/** Rows of sky painted above the ground. */
export const SKY = 10;
const LINE = 0.06;

function line(
  ctx: Ctx,
  points: readonly (readonly [number, number])[],
  colour: string,
  width: number,
) {
  poly(ctx, points, false);
  stroke(ctx, INK, width + LINE * 1.7);
  poly(ctx, points, false);
  stroke(ctx, colour, width);
}

function palm(ctx: Ctx, x: number, tall: number, lean: number, sky: Sky, nuts = true) {
  const top: [number, number] = [x + lean, -tall];
  const trunk = (width: number, colour: string) => {
    ctx.beginPath();
    ctx.moveTo(x, 0.1);
    ctx.quadraticCurveTo(x + lean * 0.15, -tall * 0.6, top[0], top[1]);
    stroke(ctx, colour, width);
  };
  trunk(0.34, INK);
  trunk(0.22, '#a9764a');
  for (let i = 0; i < 9; i++) {
    const a = -Math.PI / 2 + (i - 4) * 0.46;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const long = 1.5 + hash(i, Math.round(x * 10)) * 0.4;
    ctx.beginPath();
    ctx.moveTo(top[0], top[1]);
    ctx.quadraticCurveTo(
      top[0] + c * long * 0.7,
      top[1] + s * long * 0.8 - 0.35,
      top[0] + c * long * 1.05,
      top[1] + s * long * 0.55 + 0.75,
    );
    ctx.quadraticCurveTo(top[0] + c * long * 0.45, top[1] + s * long * 0.5, top[0], top[1]);
    fill(ctx, i % 2 ? sky.leaf : sky.leafDark, LINE);
  }
  if (nuts)
    for (const [dx, dy] of [
      [-0.14, 0.12],
      [0.16, 0.14],
      [0.02, 0.24],
    ] as const) {
      oval(ctx, top[0] + dx, top[1] + dy, 0.14);
      fill(ctx, '#a5552d', LINE * 0.8);
    }
}

function pine(ctx: Ctx, x: number, tall: number, sky: Sky) {
  line(
    ctx,
    [
      [x, 0.1],
      [x, -tall * 0.4],
    ],
    '#8a5a3a',
    0.2,
  );
  for (let i = 0; i < 3; i++) {
    const y = -tall * (0.25 + i * 0.24);
    const w = 0.95 - i * 0.22;
    poly(ctx, [
      [x - w, y],
      [x, y - tall * 0.42],
      [x + w, y],
    ]);
    fill(ctx, i % 2 ? sky.leaf : sky.leafDark, LINE);
    poly(ctx, [
      [x - w * 0.42, y - tall * 0.24],
      [x, y - tall * 0.42],
      [x + w * 0.42, y - tall * 0.24],
      [x, y - tall * 0.2],
    ]);
    fill(ctx, '#ffffff', LINE * 0.7);
  }
}

function blossom(ctx: Ctx, x: number, tall: number, sky: Sky) {
  line(
    ctx,
    [
      [x, 0.1],
      [x + 0.05, -tall * 0.6],
    ],
    '#7a4a3c',
    0.22,
  );
  line(
    ctx,
    [
      [x, -tall * 0.35],
      [x + 0.6, -tall * 0.7],
    ],
    '#7a4a3c',
    0.13,
  );
  for (const [dx, dy, r] of [
    [-0.55, -0.62, 0.62],
    [0.6, -0.7, 0.6],
    [0, -0.95, 0.78],
  ] as const) {
    oval(ctx, x + dx, tall * dy, r, r * 0.85);
    fill(ctx, dy < -0.9 ? sky.leaf : sky.leafDark, LINE);
  }
  for (let i = 0; i < 12; i++) {
    oval(ctx, x + (hash(i, 1) - 0.5) * 1.8, -tall * (0.6 + hash(i, 2) * 0.5), 0.06);
    fill(ctx, '#fff3f6');
  }
}

function cactus(ctx: Ctx, x: number, tall: number, sky: Sky) {
  const arm = (points: readonly (readonly [number, number])[]) => line(ctx, points, sky.leaf, 0.3);
  arm([
    [x, -tall * 0.4],
    [x + 0.6, -tall * 0.4],
    [x + 0.6, -tall * 0.72],
  ]);
  arm([
    [x, -tall * 0.25],
    [x - 0.55, -tall * 0.25],
    [x - 0.55, -tall * 0.55],
  ]);
  arm([
    [x, 0.1],
    [x, -tall],
  ]);
  for (let i = 0; i < 6; i++) {
    poly(
      ctx,
      [
        [x - 0.05, -0.3 - i * 0.3],
        [x + 0.05, -0.36 - i * 0.3],
      ],
      false,
    );
    stroke(ctx, sky.leafDark, 0.04);
  }
}

function tree(ctx: Ctx, id: IslandId, x: number, tall: number, lean: number, sky: Sky) {
  if (id === 'tuyet') pine(ctx, x, tall, sky);
  else if (id === 'hoa') blossom(ctx, x, tall, sky);
  else if (id === 'cat') cactus(ctx, x, tall * 0.75, sky);
  else palm(ctx, x, tall, lean, sky);
}

/** The stall where what is dug up is sold. */
function stall(ctx: Ctx, x: number) {
  for (const post of [x + 0.15, x + 2.85])
    line(
      ctx,
      [
        [post, 0],
        [post, -1.6],
      ],
      '#b9783f',
      0.13,
    );
  box(ctx, x, -0.85, 3, 0.85, 0.04);
  fill(ctx, '#d9824a', LINE);
  for (let i = 1; i < 6; i++) {
    poly(
      ctx,
      [
        [x + i * 0.5, -0.82],
        [x + i * 0.5, -0.03],
      ],
      false,
    );
    stroke(ctx, '#a5552d', 0.05);
  }
  box(ctx, x - 0.12, -0.98, 3.24, 0.17, 0.04);
  fill(ctx, '#f0b878', LINE);
  // Baskets of what sells.
  for (const [i, colour] of ['#b5476e', '#ffc832', '#4fe3e8'].entries()) {
    const bx = x + 0.6 + i * 0.9;
    for (const [dx, dy] of [
      [-0.17, 0],
      [0.02, -0.08],
      [0.19, 0.01],
    ] as const) {
      oval(ctx, bx + dx, -1.24 + dy, 0.13);
      fill(ctx, colour, LINE * 0.7);
    }
    poly(ctx, [
      [bx - 0.36, -1.22],
      [bx + 0.36, -1.22],
      [bx + 0.27, -0.97],
      [bx - 0.27, -0.97],
    ]);
    fill(ctx, '#e2b066', LINE);
  }
  // A striped awning.
  const top = -2.35;
  for (let i = 0; i < 7; i++) {
    const [a, b] = [i / 7, (i + 1) / 7];
    const [l, r] = [x - 0.35 + a * 3.7, x - 0.35 + b * 3.7];
    ctx.beginPath();
    ctx.moveTo(x + 0.15 + a * 2.7, top);
    ctx.lineTo(x + 0.15 + b * 2.7, top);
    ctx.lineTo(r, -1.62);
    ctx.quadraticCurveTo((l + r) / 2, -1.34, l, -1.62);
    ctx.closePath();
    fill(ctx, i % 2 ? PAPER : '#e0453a', LINE);
  }
}

/** The winch that lets the digger down. */
function winch(ctx: Ctx, x: number) {
  line(
    ctx,
    [
      [x - 1.15, 0.05],
      [x - 0.2, -2.3],
    ],
    '#b9783f',
    0.14,
  );
  line(
    ctx,
    [
      [x + 1.15, 0.05],
      [x + 0.2, -2.3],
    ],
    '#b9783f',
    0.14,
  );
  line(
    ctx,
    [
      [x - 0.72, -1.05],
      [x + 0.72, -1.05],
    ],
    '#b9783f',
    0.11,
  );
  oval(ctx, x, -2.25, 0.36);
  fill(ctx, '#6d6673', LINE);
  oval(ctx, x, -2.25, 0.2);
  fill(ctx, '#ffc53d', LINE);
  oval(ctx, x, -2.25, 0.05);
  fill(ctx, INK);
}

function extras(ctx: Ctx, id: IslandId) {
  if (id === 'phao')
    for (const x of [10.9, 11.6, 11.25]) {
      const y = x === 11.25 ? -0.72 : 0;
      box(ctx, x - 0.3, y - 0.72, 0.6, 0.72, 0.12);
      fill(ctx, '#e0392d', LINE);
      box(ctx, x - 0.32, y - 0.44, 0.64, 0.14);
      fill(ctx, '#ffe08a', LINE * 0.7);
    }
  else if (id === 'cuop') {
    line(
      ctx,
      [
        [10.4, 0],
        [10.4, -3.1],
      ],
      '#8a5a3a',
      0.12,
    );
    poly(ctx, [
      [10.45, -3],
      [12, -2.75],
      [11.75, -2.3],
      [12, -1.85],
      [10.45, -1.8],
    ]);
    fill(ctx, INK, LINE);
    oval(ctx, 11.1, -2.48, 0.27, 0.25);
    fill(ctx, PAPER);
    box(ctx, 10.97, -2.32, 0.26, 0.2, 0.05);
    fill(ctx, PAPER);
    for (const s of [-0.1, 0.1]) {
      oval(ctx, 11.1 + s, -2.48, 0.065);
      fill(ctx, INK);
    }
  } else if (id === 'tuyet') {
    for (const [y, r] of [
      [-0.45, 0.5],
      [-1.15, 0.36],
      [-1.68, 0.26],
    ] as const) {
      oval(ctx, 10.6, y, r);
      fill(ctx, '#ffffff', LINE);
    }
    poly(ctx, [
      [10.65, -1.7],
      [11.05, -1.6],
      [10.65, -1.58],
    ]);
    fill(ctx, '#ff7a2a', LINE * 0.7);
    oval(ctx, 10.7, -1.78, 0.04);
    fill(ctx, INK);
  }
}

/** Paints the surface as a picture `cols` cells wide, whose first column is `-side`. */
export function paintSurface(id: IslandId, name: string, cell: number, cols: number, side: number) {
  const sky = SKIES[id];
  const [el, ctx] = canvas(cols * cell, SKY * cell);
  ctx.scale(cell, cell);
  const air = ctx.createLinearGradient(0, 0, 0, SKY);
  air.addColorStop(0, sky.top);
  air.addColorStop(0.92, sky.low);
  ctx.fillStyle = air;
  ctx.fillRect(0, 0, cols, SKY);
  ctx.translate(side, SKY);
  const right = cols - side;

  // The sun, as a printer's rings.
  for (const [i, r] of [2.3, 1.75, 1.2].entries()) {
    oval(ctx, 11.2, -5.6, r);
    fill(ctx, alpha(sky.sun, [0.28, 0.4, 1][i] ?? 1));
  }
  for (let i = 0; i < 9; i++) {
    const x = -side + ((hash(i, 3) + i) / 9) * cols;
    const y = -4.2 - hash(i, 4) * 5;
    const w = 0.8 + hash(i, 5) * 1.3;
    ctx.fillStyle = alpha('#ffffff', 0.62);
    ctx.beginPath();
    ctx.roundRect(x, y, w * 2, 0.34, 0.17);
    ctx.roundRect(x + w * 0.4, y - 0.26, w, 0.4, 0.2);
    ctx.roundRect(x + w * 0.8, y + 0.22, w * 1.5, 0.26, 0.13);
    ctx.fill();
  }
  // Far islands and the sea.
  for (const [x, w, h] of [
    [-9, 3.4, 1.1],
    [-4.6, 1.5, 0.6],
    [18.5, 3, 1.3],
    [23, 1.8, 0.7],
  ] as const) {
    ctx.beginPath();
    ctx.ellipse(x, -0.5, w, h, 0, Math.PI, 0);
    fill(ctx, blend(sky.seaDark, sky.low, 0.55));
  }
  ctx.fillStyle = sky.sea;
  ctx.fillRect(-side, -0.6, cols, 0.7);
  for (let i = 0; i < cols * 1.4; i++) {
    const x = -side + hash(i, 6) * cols;
    poly(
      ctx,
      [
        [x, -0.5 + hash(i, 7) * 0.45],
        [x + 0.3 + hash(i, 8) * 0.6, -0.5 + hash(i, 7) * 0.45],
      ],
      false,
    );
    stroke(ctx, alpha('#ffffff', 0.45), 0.045);
  }
  poly(
    ctx,
    [
      [-side, -0.6],
      [right, -0.6],
    ],
    false,
  );
  stroke(ctx, alpha(INK, 0.55), 0.04);

  // A boat waits on the left.
  placed(ctx, -5.4, -0.05, 0, 1, () => {
    line(
      ctx,
      [
        [0, -0.3],
        [0, -2.3],
      ],
      '#b9783f',
      0.09,
    );
    poly(ctx, [
      [0.1, -2.2],
      [1.25, -0.65],
      [0.1, -0.6],
    ]);
    fill(ctx, '#e0453a', LINE);
    ctx.beginPath();
    ctx.moveTo(-1.3, -0.42);
    ctx.quadraticCurveTo(-0.9, 0.16, 0, 0.16);
    ctx.quadraticCurveTo(0.95, 0.16, 1.4, -0.46);
    ctx.closePath();
    fill(ctx, '#7a4630', LINE);
  });

  // The land's own hump, under all that stands on it.
  ctx.beginPath();
  ctx.moveTo(-3, 0.1);
  ctx.quadraticCurveTo(-2, -0.34, -0.6, -0.3);
  ctx.quadraticCurveTo(1, -0.26, 2.4, 0.1);
  fill(ctx, sky.grassDark, LINE);
  ctx.beginPath();
  ctx.moveTo(9.6, 0.1);
  ctx.quadraticCurveTo(12, -0.5, 14.4, -0.3);
  ctx.quadraticCurveTo(15.4, -0.2, 15.7, 0.1);
  fill(ctx, sky.grassDark, LINE);
  tree(ctx, id, -1.3, 3.9, -0.6, sky);
  tree(ctx, id, 13.6, 4.5, 0.8, sky);
  tree(ctx, id, 12, 3.2, -0.4, sky);
  stall(ctx, 0.9);
  winch(ctx, 6.5);
  extras(ctx, id);
  // The island's name on a board.
  placed(ctx, 8.75, 0, 0, 0.84, () => {
    ctx.font = '800 0.62px "Big Shoulders"';
    const w = Math.max(1.5, ctx.measureText(name).width + 0.5);
    line(
      ctx,
      [
        [0, 0],
        [0, -1.5],
      ],
      '#b9783f',
      0.12,
    );
    placed(ctx, 0, -1.45, -0.035, 1, () => {
      box(ctx, -w / 2, -0.45, w, 0.86, 0.06);
      fill(ctx, PAPER, LINE);
      ctx.fillStyle = INK;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, 0, 0.0);
    });
  });
  return el;
}
