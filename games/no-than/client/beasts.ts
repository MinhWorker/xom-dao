/** The foes, sculpted in code: each looks along +x, its feet at 0. Sizes are in cells. */
import { type Joint, Model, type Three } from './model.js';

const leg = (at: Three, late: number, by = 0.75): Joint => ({ at, axis: 'z', by, late });
const jaw = (at: Three, by = 0.5): Joint => ({ at, axis: 'z', by, drive: 'bite' });
const idle = (at: Three, axis: 'x' | 'y' | 'z', by: number, late = 0): Joint => ({
  ...{ at, axis, by, late },
  drive: 'idle',
});
const SIDES = [-1, 1] as const;

/** Two eyes that shine in the dark. */
function eyes(m: Model, color: string, [x, y, z]: Three, r: number, more: { joint?: Joint } = {}) {
  for (const s of SIDES) {
    m.ball(color, [x, y, z * s], r, { glow: 1, ...more });
    m.ball('#1a0f12', [x + r * 0.75, y, z * s], [r * 0.35, r * 0.75, r * 0.35], more);
  }
}
/** Four legs, the near ones in step with the far ones across. */
function trot(
  m: Model,
  color: string | [string, string],
  x: number,
  z: number,
  r: number,
  tall: number,
  foot?: string,
) {
  for (const [i, front] of [x, -x].entries())
    for (const s of SIDES) {
      const joint = leg([front, tall, z * s], (i + (s > 0 ? 1 : 0)) * Math.PI);
      m.rod(color, [front, tall * 0.55, z * s], r, tall * 0.6, { joint });
      m.ball(foot ?? '#2a1c1a', [front + r * 0.4, r * 0.7, z * s], [r * 1.35, r * 0.8, r * 1.2], {
        joint,
      });
    }
}

function quy(m: Model) {
  const skin: [string, string] = ['#2f8a72', '#6fd09a'];
  for (const s of SIDES) {
    const joint = leg([0, 0.26, 0.11 * s], s > 0 ? Math.PI : 0, 0.8);
    m.rod(skin, [0, 0.15, 0.11 * s], 0.065, 0.12, { joint });
    m.ball('#24705d', [0.05, 0.045, 0.11 * s], [0.11, 0.05, 0.075], { joint });
  }
  m.ball(skin, [0, 0.38, 0], [0.19, 0.2, 0.2]);
  m.ball('#c9efb4', [0.07, 0.36, 0], [0.14, 0.15, 0.15]);
  m.lathe(
    ['#7a3a22', '#c0622f'],
    [0, 0.2, 0],
    [
      [0.21, 0],
      [0.2, 0.1],
      [0.17, 0.12],
    ],
  );
  m.ball(skin, [0.04, 0.66, 0], [0.21, 0.19, 0.22]);
  eyes(m, '#ffe14d', [0.2, 0.7, 0.085], 0.055);
  m.ball('#1b3b33', [0.21, 0.58, 0], [0.05, 0.035, 0.1]);
  for (const s of SIDES) {
    m.tube(['#fff0c4', '#e9b04c'], [0.02, 0.86, 0.13 * s], [0.05, 0, 0.2], {
      turn: [0.45 * s, 0, 0.1],
    });
    m.tube(skin, [-0.02, 0.7, 0.27 * s], [0.06, 0, 0.18], { turn: [1.35 * s, 0, 0], sides: 6 });
    m.rod(skin, [0.06, 0.4, 0.24 * s], 0.05, 0.14, {
      ...{ turn: [0.3 * s, 0, 0.5], joint: leg([0, 0.48, 0.2 * s], s > 0 ? 0 : Math.PI, 0.6) },
    });
  }
  // The club goes up and down with a bite.
  m.group({ joint: jaw([0.1, 0.36, 0.28], -1.5) }, () => {
    m.tube(['#6b4026', '#a8713c'], [0.16, 0.5, 0.3], [0.035, 0.085, 0.42], { turn: [0, 0, -0.35] });
    for (const a of [0, 2, 4])
      m.ball('#ffe9b0', [0.23 + Math.cos(a) * 0.05, 0.66, 0.3 + Math.sin(a) * 0.08], 0.026);
  });
}

function chuot(m: Model) {
  const fur: [string, string] = ['#6d5560', '#b69aa0'];
  trot(m, '#e79a96', 0.12, 0.09, 0.03, 0.12, '#e79a96');
  m.ball(fur, [-0.04, 0.2, 0], [0.24, 0.15, 0.15]);
  m.ball(fur, [0.2, 0.23, 0], [0.13, 0.1, 0.1]);
  m.ball('#ff8c8c', [0.33, 0.22, 0], 0.028);
  m.tube('#fff', [0.29, 0.15, 0], [0.02, 0.012, 0.05], { sides: 5 });
  eyes(m, '#ff4d3d', [0.27, 0.28, 0.055], 0.034);
  for (const s of SIDES) {
    m.ball('#8d7079', [0.13, 0.35, 0.095 * s], [0.03, 0.08, 0.075]);
    m.ball('#ffb0a8', [0.15, 0.35, 0.095 * s], [0.018, 0.055, 0.05]);
  }
  for (let i = 0; i < 6; i++)
    m.ball(
      '#e79a96',
      [-0.28 - i * 0.07, 0.17 + i * 0.012, 0],
      [0.05, 0.026 - i * 0.003, 0.026 - i * 0.003],
      { wave: 0.05 + i * 0.03 },
    );
}

function doi(m: Model) {
  const fur: [string, string] = ['#5a3d9c', '#a07be0'];
  m.ball(fur, [0, 0, 0], [0.17, 0.18, 0.15]);
  m.ball(fur, [0.13, 0.13, 0], [0.13, 0.13, 0.13]);
  eyes(m, '#ffd23f', [0.23, 0.16, 0.055], 0.036);
  for (const s of SIDES) {
    m.tube(fur, [0.09, 0.3, 0.08 * s], [0.055, 0, 0.17], { sides: 5, turn: [0.3 * s, 0, 0.1] });
    m.tube('#fff', [0.24, 0.05, 0.03 * s], [0.014, 0, 0.06], { sides: 5, turn: [Math.PI, 0, 0] });
    const joint = idle([0, 0.05, 0.1 * s], 'x', 0.75 * s);
    m.sheet(
      ['#3b2470', '#7a55c4'],
      [
        [0.1, 0.08, 0.1 * s],
        [0.13, 0.2, 0.42 * s],
        [0.02, 0.16, 0.72 * s],
        [-0.08, 0.04, 0.55 * s],
        [-0.07, 0.07, 0.42 * s],
        [-0.16, -0.02, 0.3 * s],
        [-0.12, 0, 0.1 * s],
      ],
      { joint },
    );
    m.rod('#a07be0', [0.12, 0.14, 0.26 * s], 0.017, 0.32, {
      joint,
      turn: [(Math.PI / 2 - 0.35) * s, 0, 0],
    });
  }
}

function heo(m: Model) {
  const hide: [string, string] = ['#4d2a22', '#a35f3c'];
  trot(m, '#5e3528', 0.24, 0.17, 0.065, 0.24);
  m.ball(hide, [-0.05, 0.42, 0], [0.42, 0.29, 0.27]);
  m.ball(hide, [0.33, 0.42, 0], [0.22, 0.2, 0.19]);
  m.tube(['#c97a5a', '#f0a884'], [0.55, 0.37, 0], [0.1, 0.09, 0.12], {
    turn: [0, 0, -Math.PI / 2],
    sides: 12,
  });
  for (const s of SIDES) {
    m.ball('#5a2417', [0.615, 0.38, 0.035 * s], [0.012, 0.025, 0.018]);
    m.tube(['#fff6d8', '#fff'], [0.5, 0.36, 0.13 * s], [0.035, 0, 0.24], {
      turn: [0.5 * s, 0, -0.35],
    });
    m.tube(hide, [0.24, 0.63, 0.13 * s], [0.07, 0, 0.16], { turn: [0.4 * s, 0, 0.3], sides: 5 });
  }
  eyes(m, '#ff5a2e', [0.46, 0.5, 0.11], 0.035);
  for (let i = 0; i < 8; i++)
    m.tube(
      ['#2b1512', '#5a2d20'],
      [0.26 - i * 0.09, 0.69 - Math.abs(i - 3) * 0.02, 0],
      [0.05, 0, 0.17],
      { sides: 4, turn: [0, 0, 0.5] },
    );
  m.rod('#5e3528', [-0.5, 0.5, 0], 0.02, 0.12, {
    turn: [0, 0, 0.8],
    joint: idle([-0.44, 0.47, 0], 'x', 0.5),
  });
}

function ran(m: Model) {
  const skin: [string, string] = ['#e8d15a', '#2fa85a'];
  for (let i = 0; i < 13; i++) {
    const thick = 0.115 * Math.min(1, (14 - i) / 8);
    m.ball(
      i % 3 === 1 ? ['#e8d15a', '#17693f'] : skin,
      [0.16 - i * 0.092, thick, 0],
      [0.085, thick, thick],
      { wave: 0.17 },
    );
  }
  m.rod(skin, [0.2, 0.24, 0], 0.09, 0.2, { turn: [0, 0, -0.35] });
  m.ball(skin, [0.33, 0.42, 0], [0.16, 0.095, 0.13]);
  m.sheet(
    ['#17693f', '#4fcf7a'],
    [
      [0.14, 0.2, 0],
      [0.17, 0.32, 0.2],
      [0.24, 0.5, 0.17],
      [0.26, 0.5, -0.17],
      [0.17, 0.32, -0.2],
    ],
  );
  eyes(m, '#ff4d3d', [0.4, 0.47, 0.075], 0.035);
  m.box('#ff3d5a', [0.53, 0.39, 0], [0.13, 0.012, 0.025], {
    joint: idle([0.46, 0.39, 0], 'z', 0.25),
  });
}

function coc(m: Model) {
  const skin: [string, string] = ['#e6a7b0', '#93355c'];
  m.ball(skin, [0, 0.24, 0], [0.3, 0.22, 0.27]);
  m.ball(skin, [0.18, 0.31, 0], [0.2, 0.15, 0.22]);
  for (const s of SIDES) {
    m.ball('#b04a74', [0.2, 0.46, 0.12 * s], 0.075);
    m.ball('#ffd23f', [0.235, 0.475, 0.135 * s], 0.058, { glow: 1 });
    m.box('#1a0f12', [0.285, 0.48, 0.145 * s], [0.02, 0.018, 0.06]);
    m.ball(skin, [-0.14, 0.17, 0.25 * s], [0.19, 0.13, 0.1], { turn: [0, 0.4 * s, 0.4] });
    m.ball('#93355c', [-0.02, 0.035, 0.32 * s], [0.16, 0.035, 0.07]);
    m.rod(skin, [0.21, 0.11, 0.2 * s], 0.045, 0.12);
    m.ball('#93355c', [0.27, 0.03, 0.22 * s], [0.09, 0.03, 0.07]);
  }
  m.box('#5e1b3a', [0.33, 0.27, 0], [0.12, 0.018, 0.3]);
  for (const [x, y, z] of [
    [-0.1, 0.44, 0.08],
    [-0.16, 0.38, -0.1],
    [0.02, 0.46, -0.06],
    [-0.24, 0.33, 0.04],
    [-0.05, 0.41, 0.18],
  ] as const)
    m.ball('#d06a94', [x, y, z], 0.035);
}

function cua(m: Model) {
  const shell: [string, string] = ['#4c5f78', '#a9bccb'];
  m.ball(shell, [0, 0.33, 0], [0.34, 0.19, 0.42], { flat: true });
  m.ball('#e9dcc0', [0.03, 0.26, 0], [0.32, 0.12, 0.38]);
  for (const [x, z, r] of [
    [-0.12, 0.12, 0.07],
    [0.02, -0.16, 0.085],
    [-0.16, -0.12, 0.05],
    [0.1, 0.1, 0.055],
  ] as const)
    m.ball('#6d8f6a', [x, 0.48, z], [r, r * 0.5, r], { flat: true });
  for (const s of SIDES) {
    for (let i = 0; i < 3; i++) {
      const x = 0.14 - i * 0.16;
      const joint: Joint = {
        at: [x, 0.3, 0.34 * s],
        axis: 'y',
        by: 0.45,
        late: i * 2 + (s > 0 ? 1.5 : 0),
      };
      m.rod('#7d93a8', [x, 0.3, 0.46 * s], 0.035, 0.2, { joint, turn: [1.1 * s, 0, 0] });
      m.tube('#5b6f86', [x, 0.13, 0.61 * s], [0.012, 0.035, 0.3], {
        joint,
        turn: [-0.25 * s, 0, 0],
        sides: 6,
      });
    }
    m.rod('#7d93a8', [0.32, 0.3, 0.34 * s], 0.06, 0.16, { turn: [0, 0.5 * s, 1.4] });
    m.ball(['#c4613f', '#f08a55'], [0.5, 0.33, 0.3 * s], [0.17, 0.11, 0.12]);
    m.tube(['#f08a55', '#ffd9b0'], [0.67, 0.29, 0.25 * s], [0.05, 0, 0.2], {
      turn: [0, 0.2 * s, -1.6],
      sides: 6,
    });
    m.tube(['#f08a55', '#ffd9b0'], [0.66, 0.4, 0.27 * s], [0.055, 0, 0.22], {
      turn: [0, 0.2 * s, -1.3],
      sides: 6,
      joint: jaw([0.55, 0.38, 0.28 * s], 0.7),
    });
    m.tube(shell, [0.26, 0.5, 0.1 * s], [0.02, 0.02, 0.14], { sides: 5 });
    m.ball('#ffe14d', [0.27, 0.58, 0.1 * s], 0.045, { glow: 1 });
  }
}

function mo(m: Model) {
  m.lathe(
    ['#1f2f6b', '#4a63c0'],
    [0, 0.02, 0],
    [
      [0.3, 0],
      [0.25, 0.12],
      [0.16, 0.45],
      [0.09, 0.6],
    ],
    { joint: { at: [0, 0.5, 0], axis: 'x', by: 0.1 } },
  );
  m.ring('#e9b04c', [0, 0.1, 0], 0.27, 0.022, { turn: [Math.PI / 2, 0, 0] });
  m.ring('#e9b04c', [0, 0.34, 0], 0.19, 0.018, { turn: [Math.PI / 2, 0, 0] });
  m.ball('#2c1d3a', [0, 0.72, 0], 0.15);
  // A long wooden mask.
  m.ball(['#8c2f22', '#e0563a'], [0.1, 0.71, 0], [0.09, 0.21, 0.14], { flat: true });
  m.box('#ffe9b0', [0.195, 0.6, 0], [0.03, 0.03, 0.12]);
  m.tube('#ffe9b0', [0.2, 0.7, 0], [0.03, 0.012, 0.12], { sides: 4 });
  eyes(m, '#7dffb0', [0.165, 0.77, 0.055], 0.032);
  for (let i = -2; i <= 2; i++)
    m.sheet(
      [i % 2 ? '#e0563a' : '#fff0c4', i % 2 ? '#ffb04d' : '#38b08a'],
      [
        [0, 0.84, i * 0.05 - 0.025],
        [0, 1.12 - Math.abs(i) * 0.05, i * 0.14 - 0.03],
        [0, 1.16 - Math.abs(i) * 0.05, i * 0.14 + 0.03],
        [0, 0.84, i * 0.05 + 0.025],
      ],
    );
  const joint = idle([0.1, 0.4, 0.26], 'z', 0.12);
  m.tube(['#6b4026', '#a8713c'], [0.17, 0.5, 0.28], [0.022, 0.028, 1], { joint });
  m.ball('#7dffb0', [0.17, 1.06, 0.28], 0.09, { glow: 1, joint });
  m.ring('#e9b04c', [0.17, 1.06, 0.28], 0.12, 0.016, { joint });
  m.rod('#4a63c0', [0.1, 0.5, 0.2], 0.05, 0.16, { joint, turn: [1, 0, 0.6] });
}

function cay(m: Model, face = '#ffb53d') {
  const bark: [string, string] = ['#3f2a22', '#8a5f3c'];
  m.tube(bark, [0, 0.5, 0], [0.26, 0.2, 0.72], { sides: 7, flat: true });
  for (const [i, a] of [0.5, 1.7, 2.8, 3.9, 5.2].entries())
    m.tube(bark, [Math.cos(a) * 0.26, 0.12, Math.sin(a) * 0.26], [0.09, 0.05, 0.36], {
      ...{ sides: 5, flat: true, turn: [Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9] },
      joint: { at: [0, 0.3, 0], axis: 'y', by: 0.3, late: i * 2.4 },
    });
  eyes(m, face, [0.19, 0.62, 0.09], 0.055);
  m.ball('#1a0f12', [0.225, 0.42, 0], [0.05, 0.075, 0.1]);
  m.ball(face, [0.215, 0.41, 0], [0.045, 0.05, 0.075], { glow: 0.8 });
  for (const s of SIDES) {
    const joint = jaw([0, 0.62, 0.18 * s], -0.9);
    m.tube(bark, [0.12, 0.66, 0.34 * s], [0.06, 0.035, 0.42], {
      joint,
      sides: 5,
      flat: true,
      turn: [1.1 * s, 0, -0.5],
    });
    for (const t of [-0.5, 0, 0.5])
      m.tube('#8a5f3c', [0.25, 0.8 + t * 0.12, 0.54 * s], [0.022, 0, 0.2], {
        joint,
        sides: 4,
        turn: [1.1 * s + t, 0, -0.6],
      });
  }
  const leaf: [string, string] = ['#2f5f33', '#7fae3f'];
  for (const [x, y, z, r] of [
    [0, 1.02, 0, 0.3],
    [-0.12, 0.92, 0.2, 0.2],
    [-0.12, 0.92, -0.2, 0.2],
    [0.14, 0.96, 0.12, 0.16],
    [0.12, 0.98, -0.14, 0.17],
  ] as const)
    m.ball(leaf, [x, y, z], [r, r * 0.8, r], { flat: true });
}

function fox(m: Model, tails: number, fur: [string, string], tip: string, eye: string) {
  trot(m, [tip, fur[1]], 0.17, 0.09, 0.035, 0.2, tip);
  m.ball(fur, [0, 0.32, 0], [0.27, 0.13, 0.13]);
  m.ball('#fff8ea', [0.14, 0.3, 0], [0.14, 0.13, 0.11]);
  m.ball(fur, [0.3, 0.47, 0], [0.13, 0.12, 0.13]);
  m.tube([fur[1], '#fff8ea'], [0.43, 0.44, 0], [0.07, 0.015, 0.15], { turn: [0, 0, -Math.PI / 2] });
  m.ball('#1a0f12', [0.51, 0.445, 0], 0.022);
  for (const s of SIDES) {
    m.tube([fur[1], tip], [0.26, 0.63, 0.075 * s], [0.055, 0, 0.17], {
      sides: 5,
      turn: [0.2 * s, 0, 0],
    });
    m.box('#d8392f', [0.385, 0.53, 0.07 * s], [0.06, 0.012, 0.02], { turn: [0, 0, 0.4] });
  }
  eyes(m, eye, [0.385, 0.49, 0.062], 0.03);
  for (let i = 0; i < tails; i++) {
    const side = tails === 1 ? 0 : (i / (tails - 1) - 0.5) * 2;
    const up = 0.75 + (1 - side * side) * 0.55;
    const joint = idle([-0.22, 0.34, 0], 'x', 0.16, i * 0.7);
    // A brush, thickest past its middle, with the tip in its own colour.
    const [dx, dy, dz] = [0.42, up * 0.62, side * 0.62];
    const long = Math.hypot(dx, dy, dz) * 1.12;
    const more = { joint, turn: [Math.atan2(dz, dy), 0, Math.asin((dx * 1.12) / long)] as const };
    const brush = (color: string | [string, string], rows: [number, number][]) =>
      m.lathe(
        color,
        [-0.22, 0.32, 0],
        rows.map(([r, y]) => [r, y * long]),
        { ...more, turn: [...more.turn] },
        9,
      );
    brush(fur, [
      [0.03, 0],
      [0.06, 0.2],
      [0.1, 0.42],
      [0.125, 0.62],
    ]);
    brush(tip, [
      [0.125, 0.615],
      [0.115, 0.75],
      [0.07, 0.9],
      [0, 1],
    ]);
  }
}

function ngu(m: Model) {
  const skin: [string, string] = ['#f2e2b0', '#1f7f8c'];
  trot(m, '#1b6672', 0.2, 0.2, 0.07, 0.16, '#f0a03c');
  m.ball(skin, [0.05, 0.42, 0], [0.5, 0.33, 0.34]);
  m.ball(skin, [0.42, 0.42, 0], [0.32, 0.29, 0.36]);
  m.ball('#7a1f2b', [0.63, 0.36, 0], [0.14, 0.07, 0.27]);
  m.ball(skin, [0.52, 0.24, 0], [0.28, 0.08, 0.3], { joint: jaw([0.3, 0.28, 0], -0.55) });
  for (let i = -3; i <= 3; i++) {
    m.tube('#fff', [0.72 - Math.abs(i) * 0.025, 0.4, i * 0.065], [0.024, 0, 0.09], {
      sides: 4,
      turn: [Math.PI, 0, 0],
    });
  }
  eyes(m, '#ffe14d', [0.6, 0.6, 0.21], 0.07);
  for (const s of SIDES) {
    m.sheet(
      ['#f0a03c', '#e0563a'],
      [
        [0.1, 0.4, 0.3 * s],
        [0.12, 0.62, 0.66 * s],
        [-0.1, 0.5, 0.74 * s],
        [-0.22, 0.32, 0.6 * s],
        [-0.1, 0.34, 0.3 * s],
      ],
      { joint: idle([0, 0.4, 0.3 * s], 'x', 0.3 * s) },
    );
    for (const t of [0, 1])
      m.rod('#f2e2b0', [0.76, 0.32 - t * 0.05, (0.3 + t * 0.06) * s], 0.014, 0.42, {
        turn: [0.9 * s, 0, 0.6],
        joint: idle([0.66, 0.34, 0.25 * s], 'x', 0.25, t),
      });
  }
  m.sheet(
    ['#1f7f8c', '#f0a03c'],
    [
      [0.3, 0.66, 0],
      [0.16, 1.02, 0],
      [0, 0.88, 0],
      [-0.12, 0.98, 0],
      [-0.24, 0.78, 0],
      [-0.32, 0.6, 0],
    ],
  );
  for (let i = 0; i < 5; i++)
    m.ball(skin, [-0.4 - i * 0.11, 0.42 + i * 0.02, 0], [0.12, 0.25 - i * 0.04, 0.2 - i * 0.036], {
      wave: 0.12,
    });
  m.sheet(
    ['#f0a03c', '#e0563a'],
    [
      [-0.88, 0.5, 0],
      [-1.2, 0.86, 0],
      [-1.1, 0.5, 0],
      [-1.2, 0.16, 0],
    ],
    { wave: 0.16 },
  );
  for (const [x, z] of [
    [0.1, 0.24],
    [-0.12, 0.2],
    [0.1, -0.24],
    [-0.12, -0.2],
    [0.3, 0.27],
    [0.3, -0.27],
  ] as const)
    m.ball('#5fc3c4', [x, 0.62, z], [0.075, 0.03, 0.06]);
}

function thuong(m: Model) {
  const skin: [string, string] = ['#d9f0c0', '#1d5fa8'];
  for (let i = 0; i < 15; i++) {
    const k = i / 14;
    const thick = 0.24 * (1 - k * 0.72);
    const x = 0.2 - i * 0.145;
    m.ball(skin, [x, thick + 0.02, 0], [0.15, thick, thick], { wave: 0.2 });
    m.tube(['#e0563a', '#ffb53d'], [x, thick * 2 + 0.05, 0], [0.05, 0, 0.18 * (1 - k * 0.6)], {
      sides: 4,
      wave: 0.2,
      turn: [0, 0, 0.4],
    });
  }
  m.rod(skin, [0.3, 0.44, 0], 0.19, 0.3, { turn: [0, 0, -0.5] });
  m.ball(skin, [0.52, 0.74, 0], [0.27, 0.17, 0.2]);
  m.ball(skin, [0.74, 0.7, 0], [0.17, 0.09, 0.14]);
  m.ball(['#d9f0c0', '#7a1f2b'], [0.66, 0.61, 0], [0.2, 0.05, 0.13], {
    joint: jaw([0.46, 0.62, 0], -0.6),
  });
  for (const s of SIDES) {
    m.tube(['#e9b04c', '#fff6d8'], [0.36, 1.0, 0.12 * s], [0.045, 0, 0.42], {
      turn: [0.35 * s, 0, 0.7],
    });
    m.tube(['#e9b04c', '#fff6d8'], [0.3, 0.98, 0.17 * s], [0.03, 0, 0.2], {
      turn: [0.9 * s, 0, 0.3],
    });
    m.rod('#ffb53d', [0.86, 0.66, 0.16 * s], 0.014, 0.5, {
      turn: [1.1 * s, 0, 0.5],
      joint: idle([0.82, 0.7, 0.1 * s], 'x', 0.35),
    });
    m.tube('#fff', [0.86, 0.62, 0.07 * s], [0.02, 0, 0.09], { sides: 4, turn: [Math.PI, 0, 0] });
    m.rod(skin, [0.06, 0.16, 0.26 * s], 0.055, 0.2, {
      turn: [0.5 * s, 0, 0],
      joint: leg([0.06, 0.26, 0.2 * s], s > 0 ? 0 : 3),
    });
    m.sheet(
      ['#e0563a', '#ffb53d'],
      [
        [0.36, 0.7, 0.16 * s],
        [0.22, 0.98, 0.34 * s],
        [0.12, 0.76, 0.38 * s],
        [0.08, 0.56, 0.3 * s],
        [0.26, 0.52, 0.18 * s],
      ],
    );
  }
  eyes(m, '#ffe14d', [0.68, 0.83, 0.11], 0.05);
}

function ke(m: Model) {
  const down: [string, string] = ['#d9d3e6', '#ffffff'];
  for (const s of SIDES) {
    const joint = leg([0, 0.36, 0.13 * s], s > 0 ? Math.PI : 0, 0.6);
    m.tube('#f0a03c', [0, 0.17, 0.13 * s], [0.03, 0.035, 0.34], { joint });
    for (const t of [-0.5, 0, 0.5])
      m.tube(['#f0a03c', '#ffe9b0'], [0.09, 0.025, (0.13 + t * 0.12) * s], [0.028, 0, 0.18], {
        joint,
        sides: 5,
        turn: [0, -t * s, -Math.PI / 2],
      });
  }
  m.ball(down, [0, 0.55, 0], [0.34, 0.27, 0.26]);
  m.ball(down, [0.2, 0.75, 0], [0.18, 0.27, 0.18], { turn: [0, 0, -0.3] });
  m.ball(down, [0.31, 1.02, 0], [0.15, 0.15, 0.14]);
  m.tube(['#f0a03c', '#ffe14d'], [0.49, 1.01, 0], [0.065, 0, 0.17], {
    turn: [0, 0, -Math.PI / 2 - 0.15],
    sides: 6,
  });
  m.ball('#e02f2f', [0.44, 0.88, 0], [0.045, 0.1, 0.04]);
  for (let i = 0; i < 4; i++)
    m.ball(
      '#e02f2f',
      [0.4 - i * 0.085, 1.18 + (i === 1 || i === 2 ? 0.05 : 0), 0],
      [0.055, 0.1, 0.035],
    );
  eyes(m, '#ff3d2e', [0.4, 1.06, 0.095], 0.038);
  for (const s of SIDES) {
    const joint = idle([0.08, 0.66, 0.22 * s], 'x', 0.3 * s);
    for (let i = 0; i < 4; i++)
      m.ball(
        i % 2 ? '#bfb4de' : down,
        [0.04 - i * 0.1, 0.56 - i * 0.03, (0.27 + i * 0.012) * s],
        [0.17, 0.12, 0.045],
        { joint, turn: [0, 0, 0.35] },
      );
  }
  const plume = ['#ffffff', '#c9b8f0', '#7d63c9', '#ffffff', '#c9b8f0', '#7d63c9', '#ffffff'];
  for (const [i, color] of plume.entries()) {
    const side = (i - 3) / 3;
    const joint = idle([-0.26, 0.62, 0], 'x', 0.09, i * 0.8);
    for (let j = 0; j < 6; j++) {
      const k = j / 5;
      m.ball(
        color,
        [
          -0.28 - Math.sin(k * 1.9) * 0.44,
          0.62 + Math.sin(k * 2.5) * (0.62 - Math.abs(side) * 0.16),
          side * k * 0.42,
        ],
        [0.075, 0.085, 0.045],
        { joint },
      );
    }
  }
}

/** By the foe's id: how it is made and how much larger than sculpted. */
export const BEASTS: Record<string, { make: (m: Model) => void; size: number }> = {
  quy: { make: quy, size: 1.05 },
  chuot: { make: chuot, size: 1.15 },
  doi: { make: doi, size: 1.1 },
  heo: { make: heo, size: 1.05 },
  ran: { make: ran, size: 1.15 },
  coc: { make: coc, size: 1.2 },
  cua: { make: cua, size: 1.05 },
  mo: { make: mo, size: 1.02 },
  cay: { make: (m) => cay(m), size: 1.15 },
  cao: { make: (m) => fox(m, 1, ['#e07a34', '#ffb060'], '#fff3dc', '#7de3ff'), size: 1.15 },
  ho: { make: (m) => fox(m, 9, ['#e9dff5', '#ffffff'], '#ff8a3d', '#ff3d5a'), size: 2.5 },
  ngu: { make: ngu, size: 1.7 },
  moc: { make: (m) => cay(m, '#ff5a2e'), size: 2.1 },
  thuong: { make: thuong, size: 1.7 },
  ke: { make: ke, size: 1.9 },
};
export const sculpt = (id: string) => {
  const model = new Model();
  BEASTS[id]?.make(model);
  return model.build();
};
