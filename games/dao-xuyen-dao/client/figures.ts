/** Who and what moves: the digger with each tool, the moles, the rigs and the bomb. A unit is a cell. */
import { INK } from './looks.js';
import { alpha, blend, box, type Ctx, fill, oval, placed, poly, stroke } from './paint.js';

const LINE = 0.045;
const SKIN = '#f2b184';
const SHIRT = '#2f9fd0';
const STEEL = '#cdd6de';
const WOOD = '#b9783f';

function shank(ctx: Ctx, from: number, to: number, colour: string, width: number) {
  poly(
    ctx,
    [
      [from, 0],
      [to, 0],
    ],
    false,
  );
  stroke(ctx, INK, width + LINE * 1.8);
  poly(
    ctx,
    [
      [from, 0],
      [to, 0],
    ],
    false,
  );
  stroke(ctx, colour, width);
}

/** A drill's cone along +x, whose thread runs as it turns. */
function bit(ctx: Ctx, from: number, to: number, r: number, colour: string, turn: number) {
  poly(ctx, [
    [from, -r],
    [to, 0],
    [from, r],
  ]);
  fill(ctx, colour, LINE);
  ctx.save();
  ctx.clip();
  for (let i = -1; i < 5; i++) {
    const x = from + ((i + (turn % 1)) * (to - from)) / 4;
    poly(
      ctx,
      [
        [x, -r],
        [x + 0.11, r],
      ],
      false,
    );
    stroke(ctx, blend(colour, INK, 0.45), 0.045);
  }
  poly(
    ctx,
    [
      [from, -r * 0.55],
      [to, -0.01],
    ],
    false,
  );
  stroke(ctx, alpha('#ffffff', 0.7), 0.035);
  ctx.restore();
}

/** Each tool, held at the origin and pointing along +x. */
const TOOLS: readonly ((ctx: Ctx, turn: number) => void)[] = [
  (ctx) => {
    shank(ctx, -0.24, 0.34, WOOD, 0.055);
    poly(ctx, [
      [0.3, -0.13],
      [0.5, -0.14],
      [0.64, -0.04],
      [0.6, 0.02],
      [0.63, 0.07],
      [0.5, 0.14],
      [0.3, 0.13],
    ]);
    fill(ctx, '#a08a78', LINE);
    oval(ctx, 0.44, 0.03, 0.05, 0.035);
    fill(ctx, '#c26a3a');
  },
  (ctx) => {
    shank(ctx, -0.26, 0.46, WOOD, 0.06);
    ctx.beginPath();
    ctx.moveTo(0.3, -0.36);
    ctx.quadraticCurveTo(0.6, -0.12, 0.56, 0);
    ctx.quadraticCurveTo(0.6, 0.12, 0.3, 0.36);
    ctx.quadraticCurveTo(0.44, 0.1, 0.4, 0);
    ctx.quadraticCurveTo(0.44, -0.1, 0.3, -0.36);
    fill(ctx, STEEL, LINE);
  },
  (ctx) => {
    shank(ctx, -0.28, 0.44, WOOD, 0.065);
    box(ctx, 0.34, -0.25, 0.28, 0.5, 0.05);
    fill(ctx, '#8c97a3', LINE);
    box(ctx, 0.34, -0.25, 0.28, 0.11, 0.04);
    fill(ctx, STEEL, LINE);
    box(ctx, 0.34, 0.14, 0.28, 0.11, 0.04);
    fill(ctx, STEEL, LINE);
  },
  (ctx, turn) => {
    shank(ctx, -0.2, 0.24, '#8c97a3', 0.06);
    const crank = Math.sin(turn * Math.PI * 2) * 0.17;
    poly(
      ctx,
      [
        [-0.02, 0],
        [-0.02, crank],
        [0.12, crank],
      ],
      false,
    );
    stroke(ctx, INK, 0.11);
    poly(
      ctx,
      [
        [-0.02, 0],
        [-0.02, crank],
        [0.12, crank],
      ],
      false,
    );
    stroke(ctx, '#e0453a', 0.05);
    bit(ctx, 0.2, 0.66, 0.12, STEEL, turn);
  },
  (ctx, turn) => {
    box(ctx, -0.2, -0.17, 0.44, 0.34, 0.08);
    fill(ctx, '#ffb92e', LINE);
    box(ctx, -0.12, -0.17, 0.1, 0.34);
    fill(ctx, INK);
    box(ctx, 0.2, -0.2, 0.1, 0.4, 0.03);
    fill(ctx, '#6d6673', LINE);
    bit(ctx, 0.3, 0.74, 0.18, STEEL, turn);
  },
  (ctx, turn) => {
    box(ctx, -0.24, -0.2, 0.46, 0.4, 0.1);
    fill(ctx, '#e0453a', LINE);
    box(ctx, -0.16, -0.08, 0.26, 0.16, 0.05);
    fill(ctx, '#ffe08a', LINE);
    box(ctx, 0.2, -0.25, 0.11, 0.5, 0.03);
    fill(ctx, STEEL, LINE);
    bit(ctx, 0.31, 0.82, 0.24, '#8fe8f5', turn);
  },
  (ctx, turn) => {
    for (const y of [-0.12, 0.12]) {
      poly(ctx, [
        [-0.26, y - 0.07],
        [-0.42 - (turn % 0.5) * 0.3, y],
        [-0.26, y + 0.07],
      ]);
      fill(ctx, '#ffc53d', 0.03);
    }
    box(ctx, -0.28, -0.22, 0.5, 0.44, 0.13);
    fill(ctx, '#6b4bd0', LINE);
    oval(ctx, -0.03, 0, 0.11);
    fill(ctx, '#fff3b0', LINE);
    box(ctx, 0.2, -0.29, 0.12, 0.58, 0.04);
    fill(ctx, '#ffc53d', LINE);
    bit(ctx, 0.32, 0.92, 0.28, '#ff7ac2', turn * 1.5);
  },
];

/** A tool on its own, for the shop. */
export function tool(ctx: Ctx, tier: number) {
  TOOLS[tier]?.(ctx, 0.3);
}

export interface Pose {
  tier: number;
  /** The way it heads. */
  face: readonly [number, number];
  /** Looks to the right, or to the left. */
  right: boolean;
  /** 1 right after a strike, down to 0. */
  hit: number;
  /** Steps walked, and whether it is walking or hanging on the rope. */
  walk: number;
  moving: boolean;
  time: number;
  glad?: boolean;
}

/** The digger, standing with its middle at the origin. */
export function digger(ctx: Ctx, { tier, face, right, hit, walk, moving, time, glad }: Pose) {
  const side = right ? 1 : -1;
  const [fx, fy] = face;
  const bob = moving ? Math.abs(Math.sin(walk * Math.PI)) * 0.05 : Math.sin(time * 2.4) * 0.012;
  const lean = fx * 0.05 * hit;
  placed(ctx, lean, 0.06 + fy * 0.06 * hit, 0, 0.93, () => {
    ctx.scale(side, 1);
    const swing = moving ? Math.sin(walk * Math.PI) * 0.09 : 0;
    for (const s of [-1, 1]) {
      const x = s * 0.1 + s * swing;
      poly(
        ctx,
        [
          [s * 0.08, 0.2],
          [x, 0.36],
        ],
        false,
      );
      stroke(ctx, INK, 0.16);
      poly(
        ctx,
        [
          [s * 0.08, 0.2],
          [x, 0.36],
        ],
        false,
      );
      stroke(ctx, '#3b3560', 0.09);
      ctx.beginPath();
      ctx.ellipse(x + 0.03, 0.385, 0.11, 0.065, 0, Math.PI, 0);
      ctx.closePath();
      fill(ctx, '#ffc53d', LINE);
    }
    placed(ctx, 0, -bob, 0, 1, () => {
      box(ctx, -0.19, -0.06, 0.38, 0.33, 0.12);
      fill(ctx, SHIRT, LINE);
      // The bag on its back.
      box(ctx, -0.31, -0.06, 0.15, 0.28, 0.06);
      fill(ctx, '#a5552d', LINE);
      const lag = -hit * 0.02;
      oval(ctx, 0.02, -0.17 + lag, 0.21, 0.19);
      fill(ctx, SKIN, LINE);
      const look = fy > 0 ? 0.035 : fy < 0 ? -0.04 : 0;
      const shut = time % 3.6 < 0.12;
      for (const x of [0.03, 0.15]) {
        if (shut || glad) {
          ctx.beginPath();
          ctx.arc(x, -0.13 + lag, 0.03, Math.PI, 0);
          stroke(ctx, INK, 0.03);
        } else {
          oval(ctx, x, -0.15 + look + lag, 0.026, 0.04);
          fill(ctx, INK);
        }
      }
      oval(ctx, 0.0, -0.075 + lag, 0.04, 0.025);
      fill(ctx, '#ef7f6a');
      oval(ctx, 0.18, -0.075 + lag, 0.03, 0.025);
      fill(ctx, '#ef7f6a');
      // The checked scarf.
      box(ctx, -0.17, -0.045, 0.34, 0.09, 0.045);
      fill(ctx, '#f4ead2', LINE);
      for (const x of [-0.1, 0, 0.1]) {
        poly(
          ctx,
          [
            [x, -0.03],
            [x, 0.03],
          ],
          false,
        );
        stroke(ctx, INK, 0.035);
      }
      // The hat, with its lamp.
      placed(ctx, 0.01, -0.25 + lag - bob * 0.4, 0, 1, () => {
        ctx.beginPath();
        ctx.moveTo(-0.37, 0.04);
        ctx.quadraticCurveTo(-0.12, -0.1, 0, -0.29);
        ctx.quadraticCurveTo(0.12, -0.1, 0.37, 0.04);
        ctx.quadraticCurveTo(0, 0.13, -0.37, 0.04);
        fill(ctx, '#f0d69a', LINE);
        for (const [y, w] of [
          [-0.02, 0.21],
          [-0.11, 0.12],
        ] as const) {
          ctx.beginPath();
          ctx.moveTo(-w, y);
          ctx.quadraticCurveTo(0, y + 0.06, w, y);
          stroke(ctx, '#c79a55', 0.025);
        }
        oval(ctx, 0.15, 0.0, 0.075);
        fill(ctx, '#fff6c8', LINE);
      });
    });
    // The tool turns about the hands; what is swung comes down with the strike.
    const swung = tier < 3;
    const angle = Math.atan2(fy, fx * side);
    const back = swung ? -(1 - hit) * 0.75 + 0.1 : 0;
    const thrust = swung ? 0.03 : 0.06 * hit + Math.sin(time * 90) * 0.012 * (hit > 0 ? 1 : 0);
    placed(ctx, 0.05, 0.1 - bob, angle + back, tier === 6 ? 0.86 : 0.95, () => {
      ctx.translate(thrust, 0);
      TOOLS[tier]?.(ctx, time * 2.2 * (hit > 0 || moving ? 3 : 0));
      for (const x of [-0.13, 0.08]) {
        oval(ctx, x, swung ? 0 : 0.14, 0.06);
        fill(ctx, SKIN, LINE);
      }
    });
  });
}

export function mole(
  ctx: Ctx,
  right: boolean,
  face: readonly [number, number],
  time: number,
  busy: boolean,
) {
  const turn = face[1] * 0.9;
  placed(ctx, 0, 0.12, 0, 1, () => {
    ctx.scale(right ? 1 : -1, 1);
    placed(ctx, 0, 0, turn, 1, () => {
      const beat = busy ? Math.sin(time * 26) * 0.05 : 0;
      ctx.beginPath();
      ctx.moveTo(-0.34, 0.02);
      ctx.quadraticCurveTo(-0.46, 0, -0.44, -0.1);
      stroke(ctx, INK, 0.09);
      stroke(ctx, '#ef9aa0', 0.04);
      oval(ctx, -0.04, 0, 0.31, 0.21);
      fill(ctx, '#6b4a4f', LINE);
      oval(ctx, -0.02, 0.09, 0.2, 0.08);
      fill(ctx, '#a07a74');
      oval(ctx, 0.29, 0.03, 0.065, 0.055);
      fill(ctx, '#ff8f9c', LINE);
      oval(ctx, 0.14, -0.05, 0.024);
      fill(ctx, INK);
      for (const [x, s] of [
        [0.13, 1],
        [-0.16, -1],
      ] as const) {
        oval(ctx, x + beat * s, 0.19, 0.085, 0.05);
        fill(ctx, '#ff8f9c', LINE);
      }
      ctx.beginPath();
      ctx.ellipse(0.04, -0.1, 0.17, 0.15, 0.12, Math.PI, 0);
      ctx.closePath();
      fill(ctx, '#ffc53d', LINE);
      oval(ctx, 0.17, -0.15, 0.04);
      fill(ctx, '#fff6c8', 0.03);
    });
  });
}

/** A pumping rig in its niche, three cells wide and three high; `beat` runs with time. */
export function rig(ctx: Ctx, level: number, beat: number, colour: string) {
  box(ctx, 0.05, 0.1, 2.9, 2.85, 0.5);
  fill(ctx, alpha(INK, 0.62), 0.09);
  poly(
    ctx,
    [
      [0.25, 2.72],
      [2.75, 2.72],
    ],
    false,
  );
  stroke(ctx, INK, 0.2);
  poly(
    ctx,
    [
      [0.25, 2.72],
      [2.75, 2.72],
    ],
    false,
  );
  stroke(ctx, WOOD, 0.1);
  const rock = Math.sin(beat) * 0.22;
  poly(
    ctx,
    [
      [1.05, 2.62],
      [1.5, 1.05],
      [1.95, 2.62],
    ],
    false,
  );
  stroke(ctx, INK, 0.21);
  poly(
    ctx,
    [
      [1.05, 2.62],
      [1.5, 1.05],
      [1.95, 2.62],
    ],
    false,
  );
  stroke(ctx, colour, 0.11);
  const drop = 0.55 + rock * 2;
  poly(
    ctx,
    [
      [2.5, 1.0 + rock],
      [2.5, 2.62],
    ],
    false,
  );
  stroke(ctx, STEEL, 0.06);
  placed(ctx, 1.5, 1.0, rock, 1, () => {
    box(ctx, -1.05, -0.09, 2.1, 0.18, 0.06);
    fill(ctx, '#ffc53d', 0.07);
    box(ctx, 0.85, -0.22, 0.26, 0.5, 0.08);
    fill(ctx, '#e0453a', 0.07);
    box(ctx, -1.15, -0.2, 0.36, 0.42, 0.06);
    fill(ctx, '#6d6673', 0.07);
  });
  oval(ctx, 0.62, 2.28, 0.28);
  fill(ctx, '#6d6673', 0.07);
  placed(ctx, 0.62, 2.28, beat, 1, () => {
    poly(
      ctx,
      [
        [0, 0],
        [0.18, 0],
      ],
      false,
    );
    stroke(ctx, STEEL, 0.08);
  });
  // A light for every five levels.
  for (let i = 0; i < Math.min(5, Math.floor(level / 5)); i++) {
    oval(ctx, 0.7 + i * 0.4, 0.42, 0.09);
    fill(ctx, '#ffe27a', 0.05);
  }
  return drop;
}

export function bomb(ctx: Ctx, time: number) {
  for (const x of [-0.13, 0, 0.13]) {
    box(ctx, x - 0.07, -0.2, 0.14, 0.42, 0.04);
    fill(ctx, '#e0392d', LINE);
  }
  box(ctx, -0.22, -0.05, 0.44, 0.1);
  fill(ctx, '#f4ead2', LINE);
  ctx.beginPath();
  ctx.moveTo(0, -0.2);
  ctx.quadraticCurveTo(0.02, -0.36, 0.16, -0.34);
  stroke(ctx, INK, 0.05);
  const spark = 0.09 + Math.sin(time * 60) * 0.03;
  oval(ctx, 0.17, -0.34, spark);
  fill(ctx, '#ffe27a');
  oval(ctx, 0.17, -0.34, spark * 0.5);
  fill(ctx, '#ffffff');
}

/** The core: a glowing heart five cells wide, cracked as far as it has been dug. */
export function core(ctx: Ctx, left: number, time: number, struck: number) {
  const beat = 1 + Math.max(0, Math.sin(time * 3.2)) ** 6 * 0.05 - struck * 0.03;
  placed(ctx, 0, 0, 0, beat, () => {
    for (let i = 3; i > 0; i--) {
      oval(ctx, 0, 0, 2.45 + i * 0.32);
      fill(ctx, alpha('#ffb02e', 0.13));
    }
    oval(ctx, 0, 0, 2.45);
    fill(ctx, '#ff7a2a', 0.12);
    ctx.save();
    ctx.clip();
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4 + time * 0.13;
      oval(ctx, Math.cos(a) * 1.5, Math.sin(a * 1.3) * 1.4, 0.95, 0.5, a);
      fill(ctx, i % 2 ? alpha('#ffc53d', 0.75) : alpha('#f2512b', 0.6));
    }
    oval(ctx, 0, 0, 1.25);
    fill(ctx, '#ffe27a');
    oval(ctx, 0, 0, 0.75);
    fill(ctx, '#fffbe0');
    const cracks = Math.ceil((1 - left) * 11);
    for (let i = 0; i < cracks; i++) {
      const a = i * 2.399 + 0.4;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      poly(
        ctx,
        [
          [c * 2.5, s * 2.5],
          [c * 1.9 - s * 0.22, s * 1.9 + c * 0.22],
          [c * 1.35 + s * 0.18, s * 1.35 - c * 0.18],
          [c * 0.7, s * 0.7],
        ],
        false,
      );
      stroke(ctx, INK, 0.13);
      stroke(ctx, '#ffffff', 0.05);
    }
    ctx.restore();
  });
}
