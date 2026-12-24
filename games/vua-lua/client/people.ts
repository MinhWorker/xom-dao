/** The living things: farmers in their cone hats, the buffalo, ducks, a boat. Feet at (0, 0). */

import type { Job } from '../server/game/model.js';
import { INK } from './icons.js';
import { type Ctx, Iso } from './iso.js';

export type Pose = 'walk' | 'stand' | 'hoe' | 'bend' | 'pour' | 'work';
export const FRAMES = 4;
/** Shirts, by whose turn it was to be hired. */
export const SHIRTS = ['#6b3a22', '#35597a', '#b93c28', '#3f7f74', '#7a5a86', '#a9822f'];

function limb(
  c: Ctx,
  points: readonly (readonly [number, number])[],
  color: string,
  width: number,
) {
  const trace = () => {
    c.beginPath();
    for (const [i, [x, y]] of points.entries()) i ? c.lineTo(x, y) : c.moveTo(x, y);
  };
  trace();
  c.lineWidth = width + 2.4;
  c.strokeStyle = INK;
  c.stroke();
  trace();
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}
const SKIN = '#e0a878';
const HAT = 'M-13 0Q-5 -4 0 -12Q5 -4 13 0Q0 5 -13 0Z';

/** A farmer about 40 px tall facing right; `frame` is 0 to 3. */
export function paintFarmer(c: Ctx, pose: Pose, frame: number, shirt: string) {
  const iso = new Iso(c, 1.4);
  const swing = [1, 0.2, -1, -0.2][frame] ?? 0;
  const beat = [0, 0.5, 1, 0.5][frame] ?? 0;
  const pants = '#33302e';
  const bent =
    pose === 'bend'
      ? 1
      : pose === 'hoe'
        ? 0.35 + beat * 0.3
        : pose === 'pour'
          ? 0.25
          : pose === 'work'
            ? 0.3 * beat
            : 0;
  const stride = pose === 'walk' ? swing * 5 : 3.4;
  limb(
    c,
    [
      [0, -13],
      [-stride, -1],
    ],
    pants,
    4,
  );
  limb(
    c,
    [
      [0, -13],
      [stride, -1],
    ],
    pants,
    4,
  );
  const [hx, hy] = [bent * 13, -29 + bent * 9];
  const sx = hx * 0.72;
  const sy = hy + 4;
  // The far arm, the body, then the tool and the near arm.
  const reach: Record<Pose, readonly [number, number]> = {
    walk: [swing * -5 + 1, -15],
    stand: [4, -15],
    hoe: [15 + beat * 3, -24 + beat * 13],
    bend: [18 + beat * 2, -6 - beat * 3],
    pour: [15, -19 + beat * 3],
    work: [13, -20 + beat * 6],
  };
  const hand = reach[pose];
  if (pose === 'hoe') {
    const [x, y] = [hand[0] + 13, hand[1] - 13 + beat * 27];
    limb(
      c,
      [
        [hand[0] - 9, hand[1] + 6 - beat * 5],
        [x, y],
      ],
      '#c98d4a',
      1.8,
    );
    iso.shape('M-2 -2L6 1L3 9L-4 5Z', '#a39a8a', x, y, 1.3);
  }
  iso.shape(
    `M-6 -11Q${sx - 9} ${sy + 6} ${sx - 6} ${sy}Q${sx} ${sy - 4} ${sx + 6} ${sy}Q${sx + 8} ${sy + 8} 6 -11Q0 -8 -6 -11Z`,
    shirt,
  );
  limb(
    c,
    [
      [sx + 1, sy + 2],
      [(sx + hand[0]) / 2 + 1, Math.max(sy, hand[1]) + 1],
      [hand[0], hand[1]],
    ],
    shirt,
    3.6,
  );
  iso.oval(hand[0], hand[1], 2.3, 2.3, SKIN, 1.2);
  if (pose === 'bend') {
    iso.shape('M0 0Q9 -2 9 -10Q6 -4 0 -3Z', '#cfd3cc', hand[0], hand[1], 1.2);
  } else if (pose === 'pour') {
    iso.shape('M-2 -4H9L7 5H0Z', '#c98d4a', hand[0], hand[1], 1.3);
  }
  iso.oval(hx, hy - 4, 5.2, 5.6, SKIN, 1.4);
  iso.shape(HAT, '#f0cf72', hx + bent * 1.5, hy - 7);
  iso.shape('M-8 -3Q0 1 8 -3', null, hx + bent * 1.5, hy - 7, 0.9);
}

/** The buffalo and its plough, facing right, about 60 px long. */
export function paintBuffalo(c: Ctx, frame: number) {
  const iso = new Iso(c, 1.5);
  const s = [1, 0, -1, 0][frame] ?? 0;
  for (const [x, d] of [
    [-15, 1],
    [12, -1],
    [-9, -1],
    [17, 1],
  ] as const)
    limb(
      c,
      [
        [x, -12],
        [x + s * d * 3.6, -1],
      ],
      '#4a4541',
      4.4,
    );
  iso.shape('M-23 -14Q-26 -31 -8 -31Q6 -34 18 -29Q26 -22 20 -13Q0 -6 -23 -14Z', '#5c5753');
  iso.shape('M-23 -24Q-30 -20 -28 -10', null, 0, 0, 2);
  iso.shape('M15 -30Q24 -36 32 -30Q41 -22 38 -17Q30 -14 25 -19Q17 -20 15 -30Z', '#6b6561');
  iso.shape('M24 -33Q18 -44 6 -43Q13 -39 19 -31ZM30 -32Q38 -42 47 -40Q40 -36 34 -29Z', '#d9cbb0');
  iso.oval(30, -25, 1.1, 1.1, INK, 0);
}

export function paintTractor(c: Ctx, frame: number) {
  const iso = new Iso(c, 1.5);
  const hop = frame % 2;
  c.translate(0, -hop);
  iso.shape('M-24 -14H-2V-38H-22Z', '#a9c2cf');
  iso.shape('M-26 -38H1V-42H-26Z', '#8c3a26');
  iso.shape('M-26 -10H26V-24H-2V-14H-26Z', '#b93c28');
  iso.shape('M16 -24V-37', null, 0, 0, 4);
  c.translate(0, hop);
  for (const [x, r] of [
    [-14, 12],
    [18, 8],
  ] as const) {
    iso.oval(x, -r, r, r, '#4c4540');
    iso.oval(x, -r, r * 0.42, r * 0.42, '#e3a62c');
    const a = (frame * Math.PI) / 6;
    c.beginPath();
    for (let i = 0; i < 3; i++) {
      const b = a + (i * Math.PI) / 3;
      c.moveTo(x - Math.cos(b) * r * 0.85, -r - Math.sin(b) * r * 0.85);
      c.lineTo(x + Math.cos(b) * r * 0.85, -r + Math.sin(b) * r * 0.85);
    }
    iso.ink(1.2, '#8d8178');
  }
}

export function paintDuck(c: Ctx, frame: number) {
  const iso = new Iso(c, 1.3);
  const nod = [0, 1, 2, 1][frame] ?? 0;
  iso.shape('M-9 -4Q-12 -8 -10 -11Q-4 -8 2 -10Q8 -8 6 -2Q0 2 -9 -4Z', '#fdf8ea');
  iso.shape('M-6 -5Q0 -2 4 -6', null, 0, 0, 1);
  iso.oval(6, -13 + nod, 3.4, 3.4, '#fdf8ea', 1.3);
  iso.shape('M9 -14L14 -12.4L9 -11Z', '#e3a62c', 0, nod, 1.1);
  iso.oval(6.8, -13.8 + nod, 0.8, 0.8, INK, 0);
}

/** The drone in the air, facing the player: rotors, a red body, a cone hat, and its tool. */
export function paintDrone(c: Ctx, frame: number, tool: Job | null) {
  const iso = new Iso(c, 1.4);
  const turn = [1, 0.55, 0.2, 0.55][frame] ?? 1;
  const rotor = (x: number, y: number) => {
    iso.shape('M0 0V-5', null, x, y, 2);
    c.globalAlpha = 0.72;
    iso.oval(x, y - 5.5, 11, 2.8, '#e4efe9', 1);
    c.globalAlpha = 1;
    iso.shape(`M${-10 * turn} -5.5H${10 * turn}`, null, x, y, 1.5);
  };
  for (const s of [-1, 1]) {
    iso.shape(`M0 -9L${s * 15} -13`, null, 0, 0, 3);
    rotor(s * 15, -13);
  }
  if (tool === 'gat') {
    iso.shape('M0 -1V6', null, 0, 0, 2.2);
    iso.shape('M-13 5Q0 17 15 5Q10 12 0 12Q-9 12 -13 5Z', '#cfd3cc', frame % 2 ? 2 : -2, 0, 1.2);
  } else if (tool === 'cay') {
    iso.shape('M0 -1V7', null, 0, 0, 2.2);
    iso.shape('M-6 6H6L3 14L0 17L-3 14Z', '#a39a8a', 0, frame % 2, 1.2);
  } else if (tool === 'gieo') iso.shape('M-9 -1H9L6 5H-6Z', '#c98d4a', 0, 0, 1.2);
  else if (tool) iso.shape('M-13 1H13M-11 1V4M0 -1V4M11 1V4', null, 0, 0, 1.8);
  for (const s of [-1, 1]) iso.shape(`M${s * 6} -3L${s * 9} 4`, null, 0, 0, 1.6);
  iso.shape('M-11 -11Q0 -15 11 -11L8 -2Q0 2 -8 -2Z', '#b93c28');
  iso.oval(0, -5.6, 2.8, 2.8, '#f0cf72', 1.1);
  for (const s of [-1, 1]) {
    iso.shape(`M${s * 8} -8L${s * 21} -5`, null, 0, 0, 3);
    rotor(s * 21, -5);
  }
  iso.shape(HAT, '#f0cf72', 0, -12);
}

/** The mat a drone lands on. */
export function paintMat(c: Ctx) {
  const iso = new Iso(c, 1.2);
  iso.shape('M-15 -4H17L15 5H-17Z', '#c25638');
  iso.shape('M-11 -2H13L12 3H-12Z', '#ecc766', 0, 0, 0.8);
}

/** A white egret on the wing. */
export function paintEgret(c: Ctx, frame: number) {
  const iso = new Iso(c, 1.2);
  const up = [-11, -4, 6, -2][frame] ?? 0;
  iso.shape(`M-3 0Q-9 ${up} -17 ${up * 0.7}Q-9 ${up * 0.4 + 5} 2 2Z`, '#fffdf4');
  iso.shape('M-11 1Q0 -4 11 -1L18 -3L11 1Q0 5 -11 1Z', '#fffdf4');
  iso.shape(`M1 0Q4 ${up * 1.2} 14 ${up}Q9 ${up * 0.4 + 4} 5 2Z`, '#fffdf4');
}

/** The sampan that takes the orders away. */
export function paintBoat(c: Ctx) {
  const iso = new Iso(c, 1.8);
  iso.shape('M-62 -12Q-40 6 0 7Q40 6 66 -16Q56 12 34 18H-32Q-52 14 -62 -12Z', '#9a5c35');
  iso.shape('M-54 -4Q0 16 58 -6', null, 0, 0, 1.3);
  iso.shape('M-30 4Q-32 -26 -4 -27Q24 -26 22 4Q-4 10 -30 4Z', '#ecc766');
  iso.shape('M-18 6Q-20 -20 -8 -27M8 6Q10 -20 2 -27M-30 -8Q-4 -2 23 -8', null, 0, 0, 1.1);
  c.save();
  c.translate(44, 2);
  paintFarmer(c, 'stand', 0, SHIRTS[1] as string);
  c.restore();
  limb(
    c,
    [
      [50, -22],
      [36, 26],
    ],
    '#c98d4a',
    2,
  );
}
