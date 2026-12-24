/** The beasts that eat the ore, one kind a layer. A unit is a cell; all look to the right. */
import { INK } from './looks.js';
import { box, type Ctx, fill, oval, placed, poly, stroke } from './paint.js';

const LINE = 0.045;

export interface BeastPose {
  time: number;
  /** Turned up or down, in radians, for those that climb head first. */
  turn: number;
  /** 0 hungry, 1 full. */
  fat: number;
  eating: boolean;
  scared: boolean;
  ball: boolean;
  /** Carries cash bitten out of a bag. */
  loot: boolean;
}

function line(ctx: Ctx, points: readonly (readonly [number, number])[], colour: string, w: number) {
  poly(ctx, points, false);
  stroke(ctx, INK, w + LINE * 1.7);
  poly(ctx, points, false);
  stroke(ctx, colour, w);
}

/** An eye that looks ahead, or is all white with fear. */
function eye(ctx: Ctx, x: number, y: number, r: number, { scared, time }: BeastPose) {
  if (time % 3.1 < 0.1 && !scared) {
    poly(
      ctx,
      [
        [x - r, y],
        [x + r, y],
      ],
      false,
    );
    stroke(ctx, INK, 0.035);
    return;
  }
  oval(ctx, x, y, r * (scared ? 1.25 : 1));
  fill(ctx, '#ffffff', 0.032);
  oval(ctx, x + (scared ? -r * 0.2 : r * 0.35), y + r * 0.1, r * (scared ? 0.34 : 0.55));
  fill(ctx, INK);
}

/** The jaws' beat while it eats. */
const chomp = ({ eating, time }: BeastPose) => (eating ? Math.abs(Math.sin(time * 13)) : 0);

function grub(ctx: Ctx, pose: BeastPose) {
  const { time } = pose;
  const bite = chomp(pose);
  const wave = (i: number) => Math.sin(time * 5 - i * 0.9) * 0.035;
  for (let i = 0; i < 4; i++) {
    const x = -0.32 + i * 0.15;
    line(
      ctx,
      [
        [x, 0.1],
        [x + 0.03, 0.27 + wave(i + 2)],
      ],
      '#c9803f',
      0.045,
    );
  }
  for (let i = 0; i < 5; i++) {
    const x = -0.36 + i * 0.13;
    const r = [0.15, 0.2, 0.23, 0.23, 0.2][i] ?? 0.2;
    oval(ctx, x, 0.03 + wave(i) - (i === 0 ? 0.05 : 0), r * 0.82, r);
    fill(ctx, i % 2 ? '#fbeecb' : '#f1d9a0', LINE);
    oval(ctx, x - 0.02, -0.07 + wave(i), r * 0.34, r * 0.2);
    fill(ctx, '#fffaf0');
  }
  for (const s of [-1, 1])
    placed(ctx, 0.42, 0.07, s * (0.25 + bite * 0.45), 1, () => {
      poly(ctx, [
        [-0.02, s * 0.03],
        [0.12, s * 0.07],
        [0.14, 0],
      ]);
      fill(ctx, '#5a2b1c', 0.03);
    });
  oval(ctx, 0.3, 0.03 + wave(5), 0.17, 0.18);
  fill(ctx, '#d9752f', LINE);
  eye(ctx, 0.33, -0.03 + wave(5), 0.06, pose);
}

function crab(ctx: Ctx, pose: BeastPose) {
  const { time, scared } = pose;
  const bite = chomp(pose);
  for (const s of [-1, 1])
    for (let i = 0; i < 3; i++) {
      const step = Math.sin(time * 16 + i * 2 + (s > 0 ? 1 : 0)) * 0.04;
      line(
        ctx,
        [
          [s * 0.18, 0.1],
          [s * (0.36 + i * 0.03), 0.06 + i * 0.07 + step],
          [s * (0.38 + i * 0.02), 0.24 + i * 0.05 - step],
        ],
        '#d9502f',
        0.05,
      );
    }
  for (const s of [-1, 1]) {
    const lift = scared ? -0.12 : Math.sin(time * 3 + s) * 0.02;
    line(
      ctx,
      [
        [s * 0.22, 0],
        [s * 0.36, -0.12 + lift],
      ],
      '#e8603c',
      0.07,
    );
    placed(ctx, s * 0.36, -0.22 + lift, s * 0.35, 1, () => {
      const open = 0.35 + bite * 0.5 + (scared ? 0.35 : 0);
      ctx.beginPath();
      ctx.arc(0, 0, 0.14, -Math.PI / 2 + open, Math.PI * 1.5 - open * 0.4);
      ctx.lineTo(0, 0.02);
      ctx.closePath();
      fill(ctx, '#f0734a', LINE);
    });
  }
  for (const s of [-1, 1]) {
    line(
      ctx,
      [
        [s * 0.09, -0.08],
        [s * 0.1, -0.24],
      ],
      '#e8603c',
      0.035,
    );
    eye(ctx, s * 0.1, -0.27, 0.065, pose);
  }
  ctx.beginPath();
  ctx.moveTo(-0.3, 0.02);
  ctx.bezierCurveTo(-0.3, -0.2, 0.3, -0.2, 0.3, 0.02);
  ctx.bezierCurveTo(0.28, 0.24, -0.28, 0.24, -0.3, 0.02);
  fill(ctx, '#ee6a42', LINE);
  oval(ctx, -0.1, -0.06, 0.08, 0.035, -0.2);
  fill(ctx, '#ffb08a');
  ctx.beginPath();
  ctx.arc(0, 0.05, 0.07, 0.2, Math.PI - 0.2);
  stroke(ctx, INK, 0.035);
}

/** A link of the centipede, on the way along +x. */
export function link(ctx: Ctx, i: number, time: number, last: boolean) {
  const step = Math.sin(time * 18 + i * 1.7) * 0.09;
  for (const s of [-1, 1])
    for (const x of [-0.22, 0.2])
      line(
        ctx,
        [
          [x, s * 0.12],
          [x + step * s, s * 0.34],
        ],
        '#ffc53d',
        0.045,
      );
  if (last)
    for (const s of [-1, 1])
      line(
        ctx,
        [
          [-0.38, s * 0.04],
          [-0.64, s * 0.16],
        ],
        '#ffc53d',
        0.04,
      );
  box(ctx, -0.45, -0.19, 0.9, 0.38, 0.18);
  fill(ctx, i % 2 ? '#a8324a' : '#8e2540', LINE);
  box(ctx, -0.3, -0.12, 0.6, 0.08, 0.04);
  fill(ctx, '#e06a78');
}

function centipede(ctx: Ctx, pose: BeastPose) {
  const { time } = pose;
  const bite = chomp(pose);
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0.16, s * 0.12);
    ctx.quadraticCurveTo(0.36, s * 0.34, 0.5, s * (0.26 + Math.sin(time * 9 + s) * 0.05));
    stroke(ctx, INK, 0.09);
    stroke(ctx, '#ffc53d', 0.035);
    placed(ctx, 0.24, s * 0.08, -s * (0.1 + bite * 0.4), 1, () => {
      poly(ctx, [
        [0, 0.05 * s],
        [0.16, 0.08 * s],
        [0.2, -0.04 * s],
        [0.08, -0.02 * s],
      ]);
      fill(ctx, '#ffe27a', 0.032);
    });
  }
  oval(ctx, 0.04, 0, 0.27, 0.24);
  fill(ctx, '#d8483a', LINE);
  for (const s of [-1, 1]) eye(ctx, 0.13, s * 0.1, 0.065, pose);
}

function pangolin(ctx: Ctx, pose: BeastPose) {
  const { time, ball } = pose;
  const scales = (rows: readonly (readonly [number, number, number])[]) => {
    for (const [x, y, r] of rows) {
      ctx.beginPath();
      ctx.arc(x, y, r, Math.PI * 0.55, Math.PI * 1.6);
      stroke(ctx, '#8a5a34', 0.035);
    }
  };
  if (ball) {
    placed(ctx, Math.sin(time * 40) * 0.012, 0.02, time * 1.5, 1, () => {
      oval(ctx, 0, 0, 0.36);
      fill(ctx, '#e0ad6c', LINE * 1.2);
      ctx.save();
      ctx.clip();
      for (let ring = 0; ring < 3; ring++)
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2 + ring * 0.45;
          const r = 0.34 - ring * 0.11;
          oval(ctx, Math.cos(a) * r, Math.sin(a) * r, 0.1);
          fill(ctx, ring % 2 ? '#cf9554' : '#f0c587', 0.028, '#8a5a34');
        }
      ctx.restore();
      oval(ctx, 0, 0, 0.36);
      stroke(ctx, INK, LINE * 1.2);
    });
    return;
  }
  const step = Math.sin(time * 12) * 0.05;
  for (const [x, s] of [
    [-0.12, 1],
    [0.14, -1],
  ] as const) {
    box(ctx, x - 0.05 + step * s, 0.1, 0.11, 0.2, 0.04);
    fill(ctx, '#b98a5a', LINE);
  }
  ctx.beginPath();
  ctx.moveTo(-0.14, -0.14);
  ctx.quadraticCurveTo(-0.42, -0.06, -0.5, 0.24);
  ctx.quadraticCurveTo(-0.34, 0.2, -0.1, 0.16);
  fill(ctx, '#d29a5a', LINE);
  ctx.beginPath();
  ctx.moveTo(0.2, -0.08);
  ctx.quadraticCurveTo(0.4, -0.08, 0.5, 0.1 + chomp(pose) * 0.03);
  ctx.quadraticCurveTo(0.36, 0.16, 0.18, 0.14);
  fill(ctx, '#f2c9a0', LINE);
  if (pose.eating)
    line(
      ctx,
      [
        [0.48, 0.1],
        [0.5 + chomp(pose) * 0.2, 0.14],
      ],
      '#ff8f9c',
      0.025,
    );
  ctx.beginPath();
  ctx.moveTo(-0.3, 0.16);
  ctx.bezierCurveTo(-0.34, -0.34, 0.26, -0.36, 0.27, 0.14);
  ctx.closePath();
  fill(ctx, '#e0ad6c', LINE);
  ctx.save();
  ctx.clip();
  scales([
    [0.1, -0.1, 0.1],
    [-0.06, -0.12, 0.1],
    [-0.2, -0.05, 0.1],
    [0.18, 0.04, 0.1],
    [0.02, 0.02, 0.1],
    [-0.13, 0.05, 0.1],
  ]);
  ctx.restore();
  eye(ctx, 0.31, 0.01, 0.05, pose);
}

function rat(ctx: Ctx, pose: BeastPose) {
  const { time, loot } = pose;
  const run = Math.sin(time * 20);
  ctx.beginPath();
  ctx.moveTo(-0.24, 0.1);
  ctx.bezierCurveTo(-0.44, 0.16, -0.36, -0.12, -0.52, -0.1 + run * 0.05);
  stroke(ctx, INK, 0.1);
  stroke(ctx, '#ffa3ac', 0.045);
  if (loot)
    placed(ctx, -0.2, -0.2, -0.25 + run * 0.06, 1, () => {
      oval(ctx, 0, 0, 0.17, 0.16);
      fill(ctx, '#c98f3a', LINE);
      poly(ctx, [
        [-0.07, -0.13],
        [0.07, -0.13],
        [0.1, -0.23],
        [-0.1, -0.23],
      ]);
      fill(ctx, '#e8b95c', LINE);
      oval(ctx, 0, 0.02, 0.07);
      fill(ctx, '#ffe27a', 0.03);
    });
  for (const [x, s] of [
    [-0.14, 1],
    [0.12, -1],
  ] as const) {
    oval(ctx, x + run * s * 0.06, 0.24, 0.08, 0.045);
    fill(ctx, '#ffa3ac', LINE);
  }
  ctx.beginPath();
  ctx.moveTo(-0.28, 0.14);
  ctx.bezierCurveTo(-0.32, -0.18, 0.04, -0.22, 0.18, -0.12);
  ctx.quadraticCurveTo(0.36, -0.06, 0.46, 0.07);
  ctx.quadraticCurveTo(0.34, 0.2, 0.14, 0.22);
  ctx.quadraticCurveTo(-0.24, 0.27, -0.28, 0.14);
  fill(ctx, '#9b92ab', LINE);
  oval(ctx, -0.02, 0.16, 0.17, 0.055);
  fill(ctx, '#cfc8d8');
  for (const [x, y, r] of [
    [0.04, -0.17, 0.09],
    [0.16, -0.18, 0.1],
  ] as const) {
    oval(ctx, x, y, r);
    fill(ctx, '#9b92ab', LINE);
    oval(ctx, x + 0.01, y + 0.01, r * 0.55);
    fill(ctx, '#ffa3ac');
  }
  eye(ctx, 0.25, -0.03, 0.055, pose);
  oval(ctx, 0.45, 0.06, 0.045);
  fill(ctx, '#ff7f8c', 0.03);
  const drop = chomp(pose) * 0.02;
  box(ctx, 0.31, 0.11 + drop, 0.08, 0.09, 0.015);
  fill(ctx, '#ffffff', 0.028);
}

function urchin(ctx: Ctx, pose: BeastPose) {
  const { time, scared } = pose;
  const step = Math.sin(time * 11) * 0.05;
  for (const [x, s] of [
    [-0.14, 1],
    [0.12, -1],
  ] as const) {
    oval(ctx, x + step * s, 0.25, 0.08, 0.05);
    fill(ctx, '#e8a6d8', LINE);
  }
  const spikes = 11;
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < spikes; i++) {
      const a = Math.PI * (0.94 + (i / (spikes - 1)) * 0.86) + row * 0.13;
      const long = (row ? 0.33 : 0.46) + (scared ? 0.07 : 0) + Math.sin(time * 4 + i * 2) * 0.012;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      poly(ctx, [
        [-0.05 + c * 0.14 - s * 0.07, 0.08 + s * 0.14 + c * 0.07],
        [-0.05 + c * long, 0.08 + s * long],
        [-0.05 + c * 0.14 + s * 0.07, 0.08 + s * 0.14 - c * 0.07],
      ]);
      fill(ctx, ['#7ff0f2', '#ff9ad4', '#d6f57a'][(i + row) % 3] ?? '', 0.034);
    }
  ctx.beginPath();
  ctx.moveTo(-0.3, 0.2);
  ctx.bezierCurveTo(-0.34, -0.12, 0.1, -0.16, 0.2, -0.03);
  ctx.quadraticCurveTo(0.34, 0.02, 0.42, 0.13);
  ctx.quadraticCurveTo(0.3, 0.26, 0.1, 0.25);
  ctx.quadraticCurveTo(-0.2, 0.28, -0.3, 0.2);
  fill(ctx, '#6d4fa0', LINE);
  oval(ctx, 0.16, 0.13, 0.13, 0.09);
  fill(ctx, '#e8d3f2');
  eye(ctx, 0.2, 0.05, 0.06, pose);
  oval(ctx, 0.41, 0.12 + chomp(pose) * 0.03, 0.045);
  fill(ctx, INK);
}

function salamander(ctx: Ctx, pose: BeastPose) {
  const { time } = pose;
  const sway = (x: number) => Math.sin(time * 9 - x * 7) * 0.05;
  const spine = Array.from({ length: 28 }, (_, i) => {
    const x = -0.38 + i * 0.022;
    return [x, sway(x) * (1 - i / 32) + 0.04, 0.045 + Math.sin((i / 27) * 1.9) * 0.085] as const;
  });
  for (const [x, s] of [
    [-0.16, 1],
    [0.1, -1],
  ] as const)
    for (const side of [-1, 1])
      line(
        ctx,
        [
          [x, 0.04],
          [x + 0.03, 0.04 + side * 0.2],
          [x + 0.09 + Math.sin(time * 14) * 0.06 * s * side, 0.04 + side * 0.27],
        ],
        '#e0453a',
        0.06,
      );
  for (const [x, y, r] of spine) {
    oval(ctx, x, y, r);
    stroke(ctx, INK, LINE * 1.8);
  }
  for (const [x, y, r] of spine) {
    oval(ctx, x, y, r);
    fill(ctx, '#e0453a');
  }
  for (const i of [9, 15, 21]) {
    const [x, y] = spine[i] ?? [0, 0];
    oval(ctx, x, y - 0.02, 0.035, 0.05);
    fill(ctx, '#ffc53d');
  }
  const [tail] = spine;
  if (tail)
    for (const [r, colour] of [
      [0.2, '#ff6a1c'],
      [0.13, '#ffc53d'],
      [0.06, '#fffbe0'],
    ] as const) {
      const f = 1 + Math.sin(time * 27 + r * 60) * 0.16;
      ctx.beginPath();
      ctx.moveTo(tail[0] + 0.05, tail[1] - r * 0.7);
      ctx.quadraticCurveTo(tail[0] - r, tail[1] - r, tail[0] - r * 1.3 * f, tail[1] - r * 1.5);
      ctx.quadraticCurveTo(tail[0] - r * 0.6, tail[1], tail[0] - r * 1.2 * f, tail[1] + r * 0.2);
      ctx.quadraticCurveTo(tail[0], tail[1] + r, tail[0] + 0.05, tail[1] + r * 0.6);
      ctx.closePath();
      fill(ctx, colour, r > 0.15 ? LINE : 0);
    }
  ctx.beginPath();
  ctx.moveTo(0.17, -0.1);
  ctx.bezierCurveTo(0.24, -0.24, 0.5, -0.12, 0.5, 0.04);
  ctx.bezierCurveTo(0.5, 0.2 + chomp(pose) * 0.06, 0.24, 0.28 + chomp(pose) * 0.05, 0.17, 0.17);
  ctx.quadraticCurveTo(0.12, 0.04, 0.17, -0.1);
  fill(ctx, '#f2602f', LINE);
  poly(
    ctx,
    [
      [0.48, 0.08],
      [0.28, 0.12 + chomp(pose) * 0.04],
    ],
    false,
  );
  stroke(ctx, INK, 0.035);
  eye(ctx, 0.27, -0.07, 0.065, pose);
}

const DRAWN = [grub, crab, centipede, pangolin, rat, urchin, salamander] as const;
/** Those that turn their whole body to where they climb; the others stay upright. */
const CLIMBS = [true, false, true, false, false, false, true] as const;

export function beast(ctx: Ctx, kind: number, pose: BeastPose) {
  const swell = 1 + pose.fat * 0.28;
  const gulp = pose.eating ? Math.sin(pose.time * 13) * 0.04 : 0;
  placed(ctx, 0, 0, CLIMBS[kind] ? pose.turn : 0, 1.08, () => {
    ctx.scale(1 + pose.fat * 0.1 - gulp, swell + gulp);
    DRAWN[kind]?.(ctx, pose);
  });
}

/** A beast on its own, for the pages. */
export function beastPortrait(ctx: Ctx, kind: number) {
  const calm = { eating: false, scared: false, ball: false, loot: false };
  const pose = { time: 1.2, turn: 0, fat: 0, ...calm };
  if (kind !== 2) return beast(ctx, kind, pose);
  placed(ctx, 0.28, -0.16, -0.3, 0.43, () => {
    for (let i = 2; i >= 0; i--)
      placed(ctx, -0.55 - i * 0.62, [0.04, 0.14, 0.4][i] ?? 0, -0.18 * i, 1, () =>
        link(ctx, i, 1.2, i === 2),
      );
    beast(ctx, kind, pose);
  });
}
