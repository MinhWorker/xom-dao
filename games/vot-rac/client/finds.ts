/** The odd things of the sea bed and the letter in its bottle, in a square from -1 to 1. */
import { BOATS, PAINT } from './boats.js';
import { LIFE } from './life.js';
import {
  type Ctx,
  curve,
  dark,
  disc,
  light,
  line,
  mirrored,
  round,
  solid,
  stroke,
  within,
} from './paint.js';

const words = (c: Ctx, text: string, x: number, y: number, size: number, colour: string) => {
  c.font = `700 ${size}px "Saira Stencil One", sans-serif`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = colour;
  c.fillText(text, x, y);
};
const GOLD = '#e8b13a';

export const FIND_ART: Record<string, (c: Ctx) => void> = {
  chuong(c) {
    solid(c, round(-0.66, 0.36, 1.32, 0.24, 0.1), '#7d888e');
    solid(
      c,
      curve(
        [
          [-0.7, 0.34],
          [-0.6, -0.3],
          [0, -0.68],
          [0.6, -0.3],
          [0.7, 0.34],
        ],
        0.8,
      ),
      '#cfd8dc',
    );
    solid(c, disc(0, -0.62, 0.12), '#d8392f');
    stroke(
      c,
      [
        [0.5, 0.24],
        [0.92, 0.02],
      ],
      '#7d888e',
      0.13,
    );
    stroke(
      c,
      [
        [-0.44, 0],
        [-0.3, -0.3],
      ],
      '#fff',
      0.09,
    );
  },
  kinh(c) {
    for (const x of [-0.46, 0.46]) {
      c.fillStyle = 'rgb(170 220 232 / 0.8)';
      c.fill(disc(x, 0.06, 0.36, 0.33));
      line(c, disc(x, 0.06, 0.36, 0.33), '#8a5f14', 0.14);
      line(c, disc(x, 0.06, 0.36, 0.33), GOLD, 0.08);
      stroke(
        c,
        [
          [x - 0.16, 0.06],
          [x - 0.02, -0.12],
        ],
        '#fff',
        0.06,
      );
    }
    stroke(
      c,
      [
        [-0.1, 0],
        [0, -0.07],
        [0.1, 0],
      ],
      GOLD,
      0.08,
    );
    for (const x of [-1, 1])
      stroke(
        c,
        [
          [x * 0.82, 0],
          [x * 0.95, -0.42],
          [x * 0.72, -0.62],
        ],
        GOLD,
        0.08,
      );
  },
  noi(c) {
    solid(c, disc(0, 0, 0.86), '#e9eef0');
    line(c, disc(0, 0, 0.66), '#9fb0b8', 0.05);
    solid(c, round(-0.24, -0.14, 0.48, 0.28, 0.1), '#3a4048');
    for (let i = 0; i < 3; i++)
      stroke(
        c,
        [
          [-0.2 + i * 0.2, -0.36],
          [-0.14 + i * 0.2, -0.5],
        ],
        '#9fb0b8',
        0.06,
      );
    c.fillStyle = 'rgb(216 57 47 / 0.8)';
    c.fill(disc(0.42, 0.36, 0.09));
  },
  nhan(c) {
    line(c, disc(0, 0.16, 0.56, 0.5), '#2f5f2f', 0.3);
    line(c, disc(0, 0.16, 0.56, 0.5), '#7fb04a', 0.2);
    for (let i = 0; i < 14; i++) {
      const a = i * 0.449;
      stroke(
        c,
        [
          [Math.cos(a) * 0.46, 0.16 + Math.sin(a) * 0.4],
          [Math.cos(a + 0.2) * 0.66, 0.16 + Math.sin(a + 0.2) * 0.6],
        ],
        '#cfe08a',
        0.04,
      );
    }
    solid(c, disc(0, -0.44, 0.24), '#f7a8c0');
    for (let i = 0; i < 5; i++)
      solid(
        c,
        disc(Math.cos(i * 1.2566) * 0.22, -0.44 + Math.sin(i * 1.2566) * 0.22, 0.14),
        '#fbe3ea',
        { rim: 0.025 },
      );
    c.fillStyle = GOLD;
    c.fill(disc(0, -0.44, 0.09));
  },
  guong(c) {
    solid(c, round(-0.13, 0.3, 0.26, 0.64, 0.1), '#b0566a');
    solid(c, disc(0, -0.2, 0.66), '#e58796');
    solid(c, disc(0, -0.2, 0.5), '#cfe6ea', { form: 1.4 });
    stroke(
      c,
      [
        [-0.24, -0.06],
        [-0.12, 0.06],
        [0.12, 0.06],
        [0.24, -0.06],
      ],
      '#5f8f98',
      0.06,
    );
    stroke(
      c,
      [
        [-0.3, -0.3],
        [-0.06, -0.54],
      ],
      '#fff',
      0.07,
    );
  },
  dt(c) {
    solid(c, round(-0.4, -0.9, 0.8, 1.8, 0.2), '#2b3a55');
    solid(c, round(-0.27, -0.62, 0.54, 0.44, 0.05), '#a9cf6a');
    for (const x of [-0.16, -0.06]) c.fillRect(x, -0.54, 0.06, 0.1);
    c.fillStyle = '#26331c';
    c.fillRect(-0.18, -0.54, 0.06, 0.12);
    c.fillRect(-0.08, -0.54, 0.06, 0.12);
    solid(c, round(-0.12, -0.08, 0.24, 0.13, 0.05), '#8fa4c0', { rim: 0.02 });
    for (let i = 0; i < 12; i++)
      solid(
        c,
        round(-0.27 + (i % 3) * 0.19, 0.14 + Math.floor(i / 3) * 0.16, 0.15, 0.1, 0.03),
        '#dfe6ee',
        { rim: 0.015 },
      );
  },
  vo(c) {
    solid(c, round(-0.62, -0.82, 1.24, 1.64, 0.05), '#f2f6ee');
    c.fillStyle = '#4f93b8';
    c.fillRect(-0.62, -0.82, 0.18, 1.64);
    for (let i = 0; i < 6; i++)
      stroke(
        c,
        [
          [-0.32, -0.3 + i * 0.17],
          [0.48, -0.3 + i * 0.17],
        ],
        '#a9cbe0',
        0.035,
      );
    words(c, '4', 0.32, -0.54, 0.4, '#d8392f');
    line(c, disc(0.32, -0.55, 0.22), '#d8392f', 0.04);
    c.fillStyle = 'rgb(255 255 255 / 0.4)';
    c.fill(
      curve(
        [
          [-0.6, 0.2],
          [0.6, -0.8],
          [0.6, -0.4],
          [-0.6, 0.6],
        ],
        0,
      ),
    );
  },
  dan(c) {
    solid(
      c,
      curve(
        [
          [-0.9, 0.3],
          [0.82, 0.12],
          [0.86, 0.34],
          [-0.9, 0.62],
        ],
        0.2,
      ),
      '#8a4f2a',
    );
    stroke(
      c,
      [
        [-0.76, 0.3],
        [0.7, -0.66],
      ],
      '#2b2f38',
      0.05,
    );
    stroke(
      c,
      [
        [0.72, 0.2],
        [0.68, -0.4],
        [0.52, -0.82],
      ],
      '#5a3418',
      0.09,
    );
    solid(c, disc(0.68, -0.32, 0.17, 0.2), '#d9a24a');
    stroke(
      c,
      [
        [-0.76, 0.42],
        [0.68, -0.3],
      ],
      '#fbf7e9',
      0.025,
    );
    for (const x of [-0.4, 0.1]) solid(c, disc(x, 0.38, 0.09, 0.05), '#f3e3c0', { rim: 0.02 });
  },
  vit(c) {
    solid(
      c,
      curve([
        [-0.86, -0.02],
        [-0.5, 0],
        [0, -0.06],
        [0.6, 0.04],
        [0.66, 0.5],
        [0.1, 0.78],
        [-0.56, 0.62],
      ]),
      '#f7d23a',
    );
    solid(c, disc(0.36, -0.34, 0.38), '#f7d23a');
    solid(
      c,
      curve([
        [0.66, -0.44],
        [0.96, -0.32],
        [0.94, -0.16],
        [0.66, -0.18],
      ]),
      '#f08a2c',
    );
    c.fillStyle = '#10202e';
    c.fill(disc(0.44, -0.42, 0.07));
    words(c, '4', -0.08, 0.38, 0.42, '#1f83bd');
  },
  may(c) {
    solid(c, round(-0.88, -0.44, 1.76, 1.08, 0.12), '#2b2f38');
    solid(c, round(-0.88, -0.44, 1.76, 0.3, 0.1), '#cfd6da');
    solid(c, round(-0.3, -0.64, 0.6, 0.26, 0.06), '#cfd6da');
    solid(c, disc(0, 0.16, 0.4), '#4a525c');
    solid(c, disc(0, 0.16, 0.25), '#4f93b8', { form: 1.5 });
    c.fillStyle = '#fff';
    c.fill(disc(-0.09, 0.06, 0.07));
    solid(c, disc(-0.64, -0.5, 0.11, 0.07), '#d8392f', { rim: 0.02 });
  },
  co(c) {
    solid(c, disc(0, 0.08, 0.8), '#c98f4c');
    solid(c, disc(0, 0, 0.78), '#efd9a4');
    line(c, disc(0, 0, 0.62), '#d8392f', 0.05);
    stroke(
      c,
      [
        [-0.3, -0.24],
        [0.3, -0.24],
      ],
      '#d8392f',
      0.09,
    );
    stroke(
      c,
      [
        [0, -0.42],
        [0, 0.4],
      ],
      '#d8392f',
      0.09,
    );
    stroke(
      c,
      [
        [-0.36, 0.02],
        [0.36, 0.02],
      ],
      '#d8392f',
      0.09,
    );
    stroke(
      c,
      [
        [-0.28, 0.4],
        [0.28, 0.4],
      ],
      '#d8392f',
      0.09,
    );
  },
  mu(c) {
    const shell = curve(
      [
        [-0.86, 0.4],
        [-0.8, -0.2],
        [-0.3, -0.72],
        [0.4, -0.62],
        [0.84, 0],
        [0.86, 0.4],
      ],
      0.9,
    );
    solid(c, shell, '#d8392f');
    solid(c, round(0.06, 0, 0.84, 0.44, 0.14), '#26343c', { form: 1.2 });
    c.save();
    c.translate(0.5, 0.2);
    c.scale(0.34, 0.34);
    LIFE.he?.paint(c);
    c.restore();
    stroke(
      c,
      [
        [-0.6, -0.12],
        [-0.2, -0.5],
      ],
      '#fff',
      0.07,
    );
  },
  neo(c) {
    stroke(
      c,
      [
        [0, -0.5],
        [0, 0.7],
      ],
      '#5f6a70',
      0.24,
    );
    stroke(
      c,
      [
        [0, -0.5],
        [0, 0.7],
      ],
      '#aeb8b8',
      0.17,
    );
    const hook = new Path2D();
    hook.arc(0, 0.06, 0.64, 0.12 * Math.PI, 0.88 * Math.PI);
    line(c, hook, '#5f6a70', 0.26);
    line(c, hook, '#aeb8b8', 0.18);
    stroke(
      c,
      [
        [-0.36, -0.28],
        [0.36, -0.28],
      ],
      '#aeb8b8',
      0.14,
    );
    line(c, disc(0, -0.68, 0.17), '#5f6a70', 0.12);
    words(c, 'NẶNG', 0, 0.2, 0.2, '#d8392f');
  },
  ca(c) {
    for (const x of [-1, 1]) line(c, disc(x * 0.5, -0.3, 0.2, 0.24), '#9a5f2a', 0.1);
    solid(
      c,
      curve(
        [
          [-0.5, -0.72],
          [0.5, -0.72],
          [0.42, -0.08],
          [0, 0.24],
          [-0.42, -0.08],
        ],
        0.5,
      ),
      '#d08a4a',
    );
    solid(c, round(-0.08, 0.16, 0.16, 0.36, 0.03), '#b0703a');
    solid(c, round(-0.4, 0.5, 0.8, 0.3, 0.05), '#5a3a22');
    words(c, '3', 0, -0.34, 0.5, '#fbf7e9');
  },
  tuong(c) {
    solid(
      c,
      curve(
        [
          [-0.72, 0.76],
          [-0.66, 0.1],
          [0, -0.1],
          [0.66, 0.1],
          [0.72, 0.76],
        ],
        0.7,
      ),
      '#d8392f',
    );
    solid(c, disc(0, 0.42, 0.42, 0.34), '#f2c49a');
    c.fillStyle = '#8a4a2a';
    c.fill(disc(0, 0.46, 0.04));
    solid(c, disc(0, -0.36, 0.42, 0.4), '#f2c49a');
    solid(
      c,
      curve([
        [-0.4, -0.5],
        [0, -0.92],
        [0.4, -0.5],
        [0, -0.62],
      ]),
      '#26303c',
    );
    for (const x of [-0.16, 0.16])
      stroke(
        c,
        [
          [x - 0.08, -0.38],
          [x, -0.44],
          [x + 0.08, -0.38],
        ],
        '#5a2a1a',
        0.045,
      );
    c.fillStyle = '#a02c2c';
    c.fill(
      curve(
        [
          [-0.18, -0.24],
          [0.18, -0.24],
          [0, -0.04],
        ],
        0.6,
      ),
    );
    for (const x of [-0.28, 0.28]) {
      c.fillStyle = 'rgb(232 90 84 / 0.5)';
      c.fill(disc(x, -0.26, 0.08));
    }
  },
  dongho(c) {
    solid(c, round(-0.24, -0.96, 0.48, 1.92, 0.08), '#7a4a2a');
    solid(c, disc(0, 0, 0.58), GOLD);
    solid(c, disc(0, 0, 0.46), '#fbf7e9', { form: 0.4 });
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6;
      stroke(
        c,
        [
          [Math.cos(a) * 0.37, Math.sin(a) * 0.37],
          [Math.cos(a) * 0.42, Math.sin(a) * 0.42],
        ],
        '#26303c',
        0.035,
      );
    }
    stroke(
      c,
      [
        [0, 0],
        [-0.22, -0.16],
      ],
      '#26303c',
      0.06,
    );
    stroke(
      c,
      [
        [0, 0],
        [0.04, -0.33],
      ],
      '#26303c',
      0.045,
    );
    stroke(
      c,
      [
        [0.2, 0.14],
        [0.06, 0.26],
        [-0.14, 0.22],
        [-0.08, 0.14],
      ],
      '#d8392f',
      0.04,
    );
  },
  ruong(c) {
    solid(c, round(-0.86, -0.06, 1.72, 0.8, 0.06), '#8a5530');
    solid(
      c,
      curve(
        [
          [-0.88, -0.02],
          [-0.8, -0.56],
          [0, -0.74],
          [0.8, -0.56],
          [0.88, -0.02],
        ],
        0.5,
      ),
      '#a3683a',
    );
    for (const x of [-0.56, 0.56])
      stroke(
        c,
        [
          [x, -0.6],
          [x, 0.7],
        ],
        GOLD,
        0.12,
      );
    solid(c, round(-0.15, -0.16, 0.3, 0.34, 0.04), GOLD);
    c.fillStyle = '#3a2418';
    c.fill(disc(0, 0, 0.055));
    solid(
      c,
      curve(
        [
          [0.1, -0.1],
          [0.34, -0.24],
          [0.5, 0.18],
          [0.24, 0.3],
        ],
        0,
      ),
      '#fbf7e9',
      { rim: 0.02 },
    );
  },
  binh(c) {
    const body = curve(
      [
        [-0.2, -0.82],
        [0.2, -0.82],
        [0.18, -0.52],
        [0.56, -0.1],
        [0.46, 0.5],
        [0.26, 0.8],
        [-0.26, 0.8],
        [-0.46, 0.5],
        [-0.56, -0.1],
        [-0.18, -0.52],
      ],
      0.8,
    );
    solid(c, body, '#eef2ec');
    within(c, body, () => {
      stroke(
        c,
        [
          [-0.7, -0.4],
          [0.7, -0.4],
        ],
        '#2f5fa0',
        0.05,
      );
      stroke(
        c,
        [
          [-0.7, 0.52],
          [0.7, 0.52],
        ],
        '#2f5fa0',
        0.07,
      );
      for (const x of [-0.24, 0.2]) {
        for (let i = 0; i < 6; i++) {
          c.fillStyle = '#2f5fa0';
          c.fill(disc(x + Math.cos(i * 1.047) * 0.13, 0.06 + Math.sin(i * 1.047) * 0.13, 0.065));
        }
        c.fillStyle = '#eef2ec';
        c.fill(disc(x, 0.06, 0.05));
      }
    });
  },
  la(c) {
    solid(c, disc(0, 0, 0.86), GOLD);
    solid(c, disc(0, 0, 0.68), '#f4ecd2', { form: 0.5 });
    words(c, 'Đ', 0.48, 0.02, 0.26, '#d8392f');
    for (const [x, y] of [
      [-0.5, 0],
      [0, -0.5],
      [0, 0.5],
    ] as const) {
      c.fillStyle = '#26303c';
      c.fill(disc(x, y, 0.045));
    }
    solid(
      c,
      curve(
        [
          [0.4, 0],
          [0, -0.13],
          [0, 0.13],
        ],
        0,
      ),
      '#d8392f',
      { rim: 0.02 },
    );
    solid(
      c,
      curve(
        [
          [-0.4, 0],
          [0, -0.13],
          [0, 0.13],
        ],
        0,
      ),
      '#26303c',
      { rim: 0.02 },
    );
  },
  den(c) {
    c.strokeStyle = '#6a727a';
    c.lineWidth = 0.08;
    c.stroke(disc(0, -0.36, 0.46, 0.56));
    solid(c, round(-0.44, 0.44, 0.88, 0.36, 0.08), '#2f8f57');
    solid(
      c,
      curve(
        [
          [-0.3, 0.44],
          [-0.42, 0.06],
          [-0.2, -0.34],
          [0.2, -0.34],
          [0.42, 0.06],
          [0.3, 0.44],
        ],
        0.7,
      ),
      '#fdf0c0',
      { form: 0.6 },
    );
    solid(
      c,
      curve([
        [0, -0.2],
        [0.13, 0.12],
        [0, 0.32],
        [-0.13, 0.12],
      ]),
      '#f08a2c',
      { rim: 0.02 },
    );
    solid(c, round(-0.26, -0.56, 0.52, 0.24, 0.06), '#2f8f57');
  },
  gau(c) {
    for (const x of [-0.44, 0.44]) solid(c, disc(x, -0.68, 0.2), '#b57a44');
    for (const [x, y] of [
      [-0.56, 0.18],
      [0.56, 0.18],
      [-0.34, 0.76],
      [0.34, 0.76],
    ] as const)
      solid(c, disc(x, y, 0.2), '#b57a44');
    solid(c, disc(0, 0.38, 0.5, 0.46), '#c98f56');
    solid(c, disc(0, -0.34, 0.52, 0.46), '#c98f56');
    solid(c, disc(0, -0.2, 0.22, 0.17), '#f0d9b0', { rim: 0.02 });
    c.fillStyle = '#26303c';
    for (const x of [-0.2, 0.2]) c.fill(disc(x, -0.42, 0.055));
    c.fill(disc(0, -0.27, 0.06, 0.045));
    solid(c, round(0.04, 0.26, 0.28, 0.24, 0.02), '#fbf7e9', { rim: 0.02 });
  },
  bang(c) {
    for (const x of [-0.6, 0.6]) solid(c, round(x - 0.06, -0.2, 0.12, 1.1, 0.03), '#8a5a34');
    solid(
      c,
      curve(
        [
          [-0.94, -0.62],
          [0.92, -0.7],
          [0.95, 0.22],
          [-0.9, 0.3],
        ],
        0.05,
      ),
      PAINT.blue,
    );
    words(c, 'HÒN NGƯ', 0, -0.32, 0.36, PAINT.white);
    c.font = '500 0.2px "Saira Semi Condensed", sans-serif';
    c.fillStyle = PAINT.yellow;
    c.fillText('nhà của Sáu', 0, 0.06);
  },
  dieu(c) {
    stroke(
      c,
      [
        [0, 0.5],
        [0.2, 0.72],
        [-0.1, 0.84],
        [0.1, 0.98],
      ],
      '#d8392f',
      0.05,
    );
    const kite = curve(
      [
        [0, -0.9],
        [0.66, -0.2],
        [0, 0.6],
        [-0.66, -0.2],
      ],
      0.06,
    );
    solid(c, kite, '#4f93b8');
    within(c, kite, () => {
      for (const [x, y, colour] of [
        [-0.3, -0.36, '#f4c02f'],
        [0.24, -0.12, '#d8392f'],
        [-0.08, 0.22, '#2f9f6a'],
      ] as const) {
        c.fillStyle = colour;
        c.fillRect(x - 0.17, y - 0.15, 0.34, 0.3);
        c.setLineDash([0.05, 0.04]);
        line(c, round(x - 0.14, y - 0.12, 0.28, 0.24, 0.01), '#fbf7e9', 0.025);
        c.setLineDash([]);
      }
    });
    stroke(
      c,
      [
        [0, -0.88],
        [0, 0.58],
      ],
      '#7a4a2a',
      0.04,
    );
    stroke(
      c,
      [
        [-0.64, -0.2],
        [0.64, -0.2],
      ],
      '#7a4a2a',
      0.04,
    );
  },
  thung(c) {
    c.save();
    c.beginPath();
    c.rect(-1, -1, 2, 2);
    c.clip();
    BOATS[0]?.paint(c);
    c.restore();
  },
};

/** The bottle with a letter in it. */
export function bottle(c: Ctx) {
  solid(c, round(0.62, -0.13, 0.26, 0.26, 0.05), '#b98a56');
  const glass = mirrored([
    [0.68, -0.13],
    [0.42, -0.16],
    [0.16, -0.36],
    [-0.78, -0.36],
    [-0.88, -0.24],
  ]);
  c.globalAlpha = 0.72;
  solid(c, glass, '#6fb89a');
  c.globalAlpha = 1;
  solid(c, round(-0.66, -0.2, 0.86, 0.4, 0.09), '#fbf0d2', { rim: 0.03 });
  stroke(
    c,
    [
      [-0.2, -0.2],
      [-0.2, 0.2],
    ],
    '#d8392f',
    0.08,
  );
  stroke(
    c,
    [
      [-0.74, -0.25],
      [0.1, -0.25],
    ],
    'rgb(255 255 255 / 0.8)',
    0.06,
  );
}

/** A net with something caught in it: the strings only, drawn over the creature. */
/** A petrol can, seen from the side. */
export function can(c: Ctx) {
  stroke(
    c,
    [
      [-0.38, -0.56],
      [-0.38, -0.84],
      [0.2, -0.84],
      [0.2, -0.56],
    ],
    '#7d1c17',
    0.2,
  );
  solid(c, round(0.34, -0.88, 0.34, 0.4, 0.08), '#ffc933', { rim: 0.07 });
  solid(c, round(-0.72, -0.62, 1.44, 1.52, 0.2), '#e0402f', { rim: 0.09 });
  for (const [from, to] of [
    [-1, 1],
    [1, -1],
  ] as const)
    stroke(
      c,
      [
        [0.42 * from, -0.32],
        [0.42 * to, 0.6],
      ],
      '#fbf7e9',
      0.17,
    );
}

export function net(c: Ctx) {
  const edge = curve([
    [-0.9, 0.1],
    [-0.6, -0.68],
    [0.1, -0.88],
    [0.76, -0.5],
    [0.9, 0.24],
    [0.4, 0.8],
    [-0.44, 0.78],
  ]);
  within(c, edge, () => {
    for (let i = -8; i < 9; i++)
      for (const lean of [1, -1]) {
        c.beginPath();
        for (let x = -1; x <= 1.01; x += 0.2)
          c.lineTo(x, i * 0.24 + lean * x * 0.9 + Math.sin(x * 4 + i) * 0.05);
        c.strokeStyle = '#e8dcc0';
        c.lineWidth = 0.05;
        c.stroke();
      }
  });
  line(c, edge, dark('#e8dcc0', 0.5), 0.1);
  line(c, edge, light('#e8dcc0', 0.1), 0.06);
  for (const [x, y] of [
    [-0.84, -0.2],
    [-0.26, -0.82],
    [0.5, -0.72],
    [0.88, -0.04],
    [0.68, 0.56],
    [0, 0.82],
    [-0.7, 0.5],
  ] as const)
    solid(c, disc(x, y, 0.12), PAINT.red);
}
