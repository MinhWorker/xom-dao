/** The trash, from above. Each is painted in a square from -1 to 1; `looks` are its colourings. */
import {
  type Ctx,
  chance,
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

interface Paint {
  looks: readonly string[];
  paint(c: Ctx, colour: string): void;
}

const shine = (c: Ctx, points: readonly (readonly [number, number])[], width = 0.07) =>
  stroke(c, points, 'rgb(255 255 255 / 0.65)', width);

export const TRASH_LOOKS: Record<string, Paint> = {
  tui: {
    looks: ['#f3f1ec', '#e8545a', '#3f7fcf', '#2f2f38'],
    paint(c, colour) {
      const body = curve([
        [-0.62, -0.42],
        [-0.2, -0.6],
        [0.34, -0.52],
        [0.74, -0.2],
        [0.66, 0.36],
        [0.22, 0.68],
        [-0.36, 0.6],
        [-0.72, 0.18],
      ]);
      c.globalAlpha = 0.9;
      for (const y of [-0.72, -0.44])
        line(c, disc(0.72 + y * 0.1, y * 0.7 - 0.12, 0.24, 0.13, -0.7), dark(colour, 0.2), 0.12);
      solid(c, body, colour, { form: 0.8 });
      for (const [a, b, d] of [
        [-0.4, -0.3, 0.3],
        [-0.1, 0.42, 0.2],
        [0.36, 0.1, -0.3],
      ] as const)
        stroke(
          c,
          [
            [a, b],
            [a + 0.24, b + d * 0.5],
            [a + 0.36, b + d],
          ],
          dark(colour, 0.3),
          0.05,
        );
      shine(c, [
        [-0.44, -0.12],
        [-0.3, -0.34],
        [0, -0.42],
      ]);
      c.globalAlpha = 1;
    },
  },
  chai: {
    looks: ['#8fd3e8', '#7cc48c', '#d9e8ea'],
    paint(c, colour) {
      solid(c, round(0.66, -0.15, 0.24, 0.3, 0.06), colour === '#8fd3e8' ? '#2f6fd0' : '#d8392f');
      const body = mirrored([
        [0.68, -0.12],
        [0.46, -0.16],
        [0.24, -0.34],
        [-0.72, -0.34],
        [-0.86, -0.22],
      ]);
      c.globalAlpha = 0.92;
      solid(c, body, colour);
      c.globalAlpha = 1;
      within(c, body, () => {
        c.fillStyle = '#f7f3e6';
        c.fillRect(-0.44, -0.4, 0.5, 0.8);
        c.fillStyle = '#d8392f';
        c.fillRect(-0.44, -0.12, 0.5, 0.22);
      });
      shine(c, [
        [-0.72, -0.2],
        [0.2, -0.2],
      ]);
    },
  },
  ly: {
    looks: ['#e9dcc6', '#f2a9b8', '#a9d49a'],
    paint(c, colour) {
      stroke(
        c,
        [
          [0.3, -0.1],
          [0.92, -0.36],
        ],
        '#d8392f',
        0.13,
      );
      const cup = mirrored(
        [
          [0.44, -0.46],
          [-0.7, -0.3],
        ],
        0.2,
      );
      solid(c, cup, colour);
      within(c, cup, () => {
        c.fillStyle = '#b57c4a';
        c.fillRect(-0.8, -0.5, 0.62, 1);
        c.fillStyle = '#3a2418';
        for (const [x, y] of [
          [-0.56, -0.12],
          [-0.42, 0.1],
          [-0.6, 0.18],
          [-0.3, -0.1],
          [-0.28, 0.16],
        ] as const)
          c.fill(disc(x, y, 0.07));
      });
      solid(c, round(0.36, -0.54, 0.16, 1.08, 0.07), '#fbfaf5');
      shine(c, [
        [-0.5, -0.24],
        [0.2, -0.32],
      ]);
    },
  },
  lon: {
    looks: ['#d8392f', '#2f8f57', '#e8b13a'],
    paint(c, colour) {
      const can = round(-0.66, -0.36, 1.3, 0.72, 0.12);
      solid(c, can, '#cfd6da');
      within(c, can, () => {
        c.fillStyle = colour;
        c.fillRect(-0.5, -0.4, 0.98, 0.8);
        c.fillStyle = '#fbfaf5';
        c.beginPath();
        c.moveTo(-0.5, 0.1);
        c.quadraticCurveTo(0, -0.24, 0.48, 0.06);
        c.lineTo(0.48, 0.2);
        c.quadraticCurveTo(0, -0.08, -0.5, 0.24);
        c.fill();
      });
      line(c, disc(0.62, 0, 0.09, 0.34), '#7d888e', 0.05);
      shine(c, [
        [-0.54, -0.22],
        [0.46, -0.22],
      ]);
    },
  },
  dep: {
    looks: ['#e8dcc0', '#c79a5a', '#e58a34'],
    paint(c, colour) {
      const sole = curve([
        [0.86, -0.06],
        [0.62, -0.36],
        [0.16, -0.36],
        [-0.3, -0.24],
        [-0.76, -0.28],
        [-0.9, 0],
        [-0.74, 0.28],
        [-0.28, 0.26],
        [0.2, 0.4],
        [0.66, 0.34],
      ]);
      solid(c, sole, colour);
      // The honeycomb strap.
      const strap = curve(
        [
          [0.62, -0.42],
          [0.1, -0.46],
          [0.02, 0],
          [0.12, 0.46],
          [0.62, 0.42],
          [0.7, 0],
        ],
        0.7,
      );
      solid(c, strap, light(colour, 0.12));
      within(c, strap, () => {
        c.fillStyle = dark(colour, 0.55);
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 6; j++)
            c.fill(disc(0.14 + i * 0.15, -0.36 + j * 0.15 + (i % 2) * 0.07, 0.045));
      });
    },
  },
  hop: {
    looks: ['#fbfaf5', '#f1ece0'],
    paint(c, colour) {
      solid(c, round(-0.72, -0.6, 1.44, 1.2, 0.14), colour);
      line(c, round(-0.56, -0.44, 1.12, 0.88, 0.1), 'rgb(90 110 130 / 0.4)', 0.05);
      stroke(
        c,
        [
          [0, -0.44],
          [0, 0.06],
          [0.56, 0.06],
        ],
        'rgb(90 110 130 / 0.4)',
        0.05,
      );
      c.fillStyle = 'rgb(214 120 40 / 0.55)';
      c.fill(disc(-0.28, 0.08, 0.2, 0.26));
      c.fillStyle = 'rgb(180 40 30 / 0.5)';
      c.fill(disc(0.28, -0.2, 0.12));
    },
  },
  lop: {
    looks: ['#33353d'],
    paint(c, colour) {
      c.lineWidth = 0.4;
      c.strokeStyle = dark(colour, 0.6);
      c.stroke(disc(0, 0, 0.7));
      c.lineWidth = 0.32;
      c.strokeStyle = colour;
      c.stroke(disc(0, 0, 0.7));
      for (let i = 0; i < 22; i++) {
        const a = (i * Math.PI) / 11;
        stroke(
          c,
          [
            [Math.cos(a) * 0.74, Math.sin(a) * 0.74],
            [Math.cos(a + 0.1) * 0.87, Math.sin(a + 0.1) * 0.87],
          ],
          '#17181d',
          0.06,
        );
      }
      c.strokeStyle = 'rgb(255 255 255 / 0.3)';
      c.lineWidth = 0.07;
      c.beginPath();
      c.arc(0, 0, 0.66, Math.PI * 0.95, Math.PI * 1.6);
      c.stroke();
    },
  },
  can: {
    looks: ['#f0b429', '#3f7fcf', '#e8e4d8'],
    paint(c, colour) {
      solid(c, round(0.5, -0.5, 0.34, 0.3, 0.06), '#d8392f');
      solid(c, round(-0.8, -0.58, 1.38, 1.16, 0.2), colour);
      solid(c, round(-0.02, -0.3, 0.4, 0.6, 0.14), dark(colour, 0.35), { form: 0.3 });
      for (const x of [-0.56, -0.36, -0.16])
        stroke(
          c,
          [
            [x, -0.36],
            [x, 0.36],
          ],
          dark(colour, 0.28),
          0.06,
        );
    },
  },
  thung: {
    looks: ['#fbfaf5', '#dfeaf0'],
    paint(c, colour) {
      solid(c, round(-0.86, -0.64, 1.72, 1.28, 0.1), colour);
      solid(c, round(-0.66, -0.44, 1.32, 0.88, 0.06), dark(colour, 0.24), { form: -0.6 });
      stroke(
        c,
        [
          [-0.86, -0.1],
          [0.86, -0.1],
        ],
        '#3f7fcf',
        0.14,
      );
      const rest = chance(5);
      c.fillStyle = 'rgb(90 110 130 / 0.35)';
      for (let i = 0; i < 26; i++)
        c.fill(disc(rest() * 1.5 - 0.75, rest() * 1.1 - 0.55, 0.02 + rest() * 0.03));
    },
  },
  ghe: {
    looks: ['#d8392f', '#3f7fcf', '#2f9f8a'],
    paint(c, colour) {
      for (const [x, y] of [
        [-0.62, -0.62],
        [0.62, -0.62],
        [-0.62, 0.62],
        [0.62, 0.62],
      ] as const)
        solid(c, disc(x, y, 0.15), dark(colour, 0.3));
      solid(c, round(-0.62, -0.62, 1.24, 1.24, 0.24), colour);
      solid(c, disc(0, 0, 0.42), dark(colour, 0.25), { form: -0.5, rim: 0.03 });
      c.fillStyle = dark(colour, 0.7);
      c.fill(disc(0, 0, 0.13));
    },
  },
  luoi: {
    looks: ['#2f9f8a', '#5b8f3a'],
    paint(c, colour) {
      const heap = curve([
        [-0.9, -0.1],
        [-0.56, -0.62],
        [0.02, -0.52],
        [0.5, -0.78],
        [0.9, -0.24],
        [0.7, 0.34],
        [0.24, 0.5],
        [-0.12, 0.82],
        [-0.68, 0.52],
      ]);
      c.globalAlpha = 0.86;
      solid(c, heap, dark(colour, 0.35));
      c.globalAlpha = 1;
      within(c, heap, () => {
        for (let i = -9; i < 10; i++) {
          for (const lean of [1, -1]) {
            c.beginPath();
            for (let t = -1; t <= 1.01; t += 0.2) {
              const x = t;
              const y = i * 0.17 + lean * t * 0.8 + Math.sin(t * 5 + i) * 0.06;
              if (t === -1) c.moveTo(x, y);
              else c.lineTo(x, y);
            }
            c.strokeStyle = light(colour, 0.25);
            c.lineWidth = 0.035;
            c.stroke();
          }
        }
      });
      for (const [x, y] of [
        [-0.56, -0.56],
        [0.44, -0.7],
        [0.82, -0.1],
        [0.2, 0.52],
        [-0.62, 0.46],
      ] as const)
        solid(c, disc(x, y, 0.13), '#f0b429');
    },
  },
  phuy: {
    looks: ['#2f6fb0', '#c8462f', '#3f7f4a'],
    paint(c, colour) {
      const drum = round(-0.86, -0.56, 1.72, 1.12, 0.14);
      solid(c, drum, colour);
      for (const x of [-0.46, 0, 0.46]) {
        stroke(
          c,
          [
            [x, -0.54],
            [x, 0.54],
          ],
          dark(colour, 0.45),
          0.1,
        );
        stroke(
          c,
          [
            [x - 0.05, -0.5],
            [x - 0.05, 0.3],
          ],
          light(colour, 0.35),
          0.03,
        );
      }
      within(c, drum, () => {
        c.fillStyle = 'rgb(140 74 32 / 0.7)';
        c.fill(
          curve([
            [0.5, 0.6],
            [0.6, 0.24],
            [0.86, 0.1],
            [0.95, 0.6],
          ]),
        );
        c.fill(disc(-0.7, -0.4, 0.2, 0.13));
      });
    },
  },
  tivi: {
    looks: ['#5a4636', '#4c5560'],
    paint(c, colour) {
      stroke(
        c,
        [
          [-0.1, -0.6],
          [-0.5, -0.96],
        ],
        '#39424c',
        0.06,
      );
      stroke(
        c,
        [
          [-0.1, -0.6],
          [0.34, -0.94],
        ],
        '#39424c',
        0.06,
      );
      solid(c, round(-0.92, -0.64, 1.84, 1.36, 0.14), colour);
      const glass = round(-0.76, -0.48, 1.12, 1.04, 0.2);
      solid(c, glass, '#6f8f8a', { form: 1.3 });
      stroke(
        c,
        [
          [-0.5, -0.3],
          [-0.2, 0.02],
          [-0.34, 0.12],
          [0.1, 0.5],
        ],
        '#e6f1ea',
        0.04,
      );
      for (const y of [-0.28, 0.08]) solid(c, disc(0.64, y, 0.13), '#d9d2c0');
      for (const y of [0.36, 0.48])
        stroke(
          c,
          [
            [0.5, y],
            [0.78, y],
          ],
          '#1d2329',
          0.05,
        );
    },
  },
  nem: {
    looks: ['#e9c9d0', '#cfdcec'],
    paint(c, colour) {
      const pad = curve(
        [
          [-0.92, -0.56],
          [0, -0.62],
          [0.92, -0.54],
          [0.94, 0.58],
          [0.1, 0.62],
          [-0.94, 0.56],
        ],
        0.35,
      );
      solid(c, pad, colour);
      within(c, pad, () => {
        c.fillStyle = 'rgb(150 104 50 / 0.35)';
        c.fill(disc(0.36, 0.2, 0.34, 0.24));
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 3; j++) {
            c.fillStyle = dark(colour, 0.45);
            c.fill(disc(-0.66 + i * 0.44, -0.36 + j * 0.36, 0.045));
          }
        for (const x of [-0.8, -0.44, 0, 0.44, 0.8])
          stroke(
            c,
            [
              [x, -0.7],
              [x, 0.7],
            ],
            'rgb(200 60 70 / 0.2)',
            0.05,
          );
      });
    },
  },
  tulanh: {
    looks: ['#f1f3ee', '#a9cfc4', '#e2b7a0'],
    paint(c, colour) {
      solid(c, round(-0.95, -0.52, 1.9, 1.04, 0.1), colour);
      stroke(
        c,
        [
          [0.28, -0.5],
          [0.28, 0.5],
        ],
        dark(colour, 0.55),
        0.045,
      );
      for (const x of [0.16, 0.4])
        stroke(
          c,
          [
            [x, -0.36],
            [x, -0.04],
          ],
          '#6e7a82',
          0.07,
        );
      c.fillStyle = 'rgb(140 74 32 / 0.55)';
      c.fill(disc(-0.78, 0.36, 0.16, 0.1));
      solid(c, round(-0.62, -0.18, 0.2, 0.26, 0.02), '#f0b429', { rim: 0.02 });
      solid(c, round(-0.34, -0.3, 0.18, 0.18, 0.02), '#d8392f', { rim: 0.02 });
    },
  },
  xemay: {
    looks: ['#d8392f', '#2f6fb0', '#2f8f57'],
    paint(c, colour) {
      solid(c, round(0.56, -0.13, 0.42, 0.26, 0.12), '#26282f');
      solid(c, round(-0.98, -0.14, 0.44, 0.28, 0.12), '#26282f');
      const body = mirrored([
        [0.7, -0.1],
        [0.44, -0.3],
        [0.18, -0.16],
        [-0.2, -0.24],
        [-0.72, -0.2],
        [-0.84, -0.06],
      ]);
      solid(c, body, colour);
      solid(
        c,
        mirrored([
          [0.02, -0.14],
          [-0.3, -0.2],
          [-0.74, -0.12],
        ]),
        '#2c2422',
      );
      stroke(
        c,
        [
          [0.5, -0.56],
          [0.42, -0.2],
          [0.42, 0.2],
          [0.5, 0.56],
        ],
        '#8c979d',
        0.08,
      );
      for (const y of [-0.56, 0.56]) {
        stroke(
          c,
          [
            [0.52, y],
            [0.4, y * 1.24],
          ],
          '#26282f',
          0.13,
        );
        solid(c, disc(0.62, y * 1.08, 0.11, 0.08), '#c9d6dc');
      }
      solid(c, disc(0.6, 0, 0.1, 0.14), '#f7efc8');
    },
  },
  be: {
    looks: ['#c79a4e'],
    paint(c, colour) {
      const sizes = [0.86, 0.95, 0.72, 0.9, 0.8, 0.94, 0.6];
      sizes.forEach((w, i) => {
        const y = -0.66 + i * 0.22;
        const x = i % 2 ? -0.06 : 0.04;
        solid(c, round(x - w, y - 0.11, w * 2, 0.21, 0.09), i % 3 ? colour : '#b08440');
        for (let k = -2; k < 3; k++)
          stroke(
            c,
            [
              [x + k * 0.36, y - 0.09],
              [x + k * 0.36, y + 0.09],
            ],
            '#7d5a26',
            0.035,
          );
      });
      for (const x of [-0.5, 0.42])
        stroke(
          c,
          [
            [x, -0.8],
            [x + 0.05, 0.78],
          ],
          '#e9dcc0',
          0.09,
        );
    },
  },
  oto: {
    looks: ['#e8b13a', '#4f93b8', '#b8483a'],
    paint(c, colour) {
      for (const [x, y] of [
        [-0.56, -0.5],
        [0.56, -0.5],
        [-0.56, 0.5],
        [0.56, 0.5],
      ] as const)
        solid(c, round(x - 0.16, y - 0.09, 0.32, 0.18, 0.05), '#24262d');
      const body = mirrored(
        [
          [0.96, -0.3],
          [0.72, -0.48],
          [-0.78, -0.48],
          [-0.96, -0.34],
        ],
        0.6,
      );
      solid(c, body, colour, { rim: 0.04 });
      const glass = mirrored(
        [
          [0.42, -0.34],
          [-0.56, -0.38],
          [-0.66, -0.28],
        ],
        0.4,
      );
      solid(c, glass, '#31505c', { rim: 0.03 });
      solid(c, round(-0.42, -0.33, 0.56, 0.66, 0.08), light(colour, 0.15), { rim: 0.025 });
      stroke(
        c,
        [
          [0.5, -0.4],
          [0.86, -0.28],
        ],
        dark(colour, 0.35),
        0.03,
      );
      stroke(
        c,
        [
          [0.5, 0.4],
          [0.86, 0.28],
        ],
        dark(colour, 0.35),
        0.03,
      );
      for (const y of [-0.32, 0.32]) {
        solid(c, disc(0.9, y, 0.05, 0.09), '#fdf3c4', { rim: 0.02 });
        solid(c, round(-0.96, y - 0.07, 0.06, 0.14, 0.02), '#d8392f', { rim: 0.02 });
      }
      c.fillStyle = 'rgb(70 120 60 / 0.7)';
      c.fill(disc(-0.76, 0.3, 0.17, 0.12));
      c.fill(disc(0.3, -0.44, 0.13, 0.05));
    },
  },
  cano: {
    looks: ['#f4f1e6', '#7fc4c0'],
    paint(c, colour) {
      const hull = mirrored([
        [0.98, 0],
        [0.6, -0.34],
        [0, -0.44],
        [-0.86, -0.4],
        [-0.94, -0.2],
      ]);
      solid(c, hull, colour, { rim: 0.045 });
      const deck = mirrored(
        [
          [0.5, -0.12],
          [0.3, -0.28],
          [-0.76, -0.28],
        ],
        0.6,
      );
      solid(c, deck, '#8a5a34', { form: -0.7, rim: 0.03 });
      for (const x of [-0.56, -0.2])
        solid(c, round(x, -0.26, 0.17, 0.52, 0.03), '#c98f52', { rim: 0.025 });
      // The hole in its side.
      const hole = curve(
        [
          [0.2, 0.5],
          [0.14, 0.2],
          [0.3, 0.26],
          [0.36, 0.1],
          [0.52, 0.24],
          [0.62, 0.4],
        ],
        0.1,
      );
      c.fillStyle = '#1c4350';
      c.fill(hole);
      stroke(
        c,
        [
          [0.62, -0.28],
          [0.9, -0.06],
        ],
        '#d8392f',
        0.08,
      );
      stroke(
        c,
        [
          [0.66, 0.24],
          [0.9, 0.06],
        ],
        '#d8392f',
        0.08,
      );
      solid(c, round(-1, -0.13, 0.2, 0.26, 0.05), '#3a4048', { rim: 0.03 });
    },
  },
  cont: {
    looks: ['#c8462f', '#2f6fb0', '#2f8f6a', '#e0a02c'],
    paint(c, colour) {
      const box = round(-0.98, -0.44, 1.96, 0.88, 0.03);
      solid(c, box, colour, { rim: 0.045 });
      for (let i = 0; i < 17; i++) {
        const x = -0.88 + i * 0.11;
        stroke(
          c,
          [
            [x, -0.38],
            [x, 0.38],
          ],
          i % 2 ? dark(colour, 0.35) : light(colour, 0.18),
          0.03,
        );
      }
      c.fillStyle = 'rgb(255 251 232 / 0.85)';
      c.font = '700 0.3px "Saira Stencil One", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('XD 40', 0.1, 0.02);
      within(c, box, () => {
        c.fillStyle = 'rgb(120 62 28 / 0.75)';
        c.fill(
          curve([
            [-1, 0.5],
            [-0.96, 0.1],
            [-0.8, 0.2],
            [-0.66, 0.34],
            [-0.5, 0.5],
          ]),
        );
        c.fill(disc(0.86, -0.38, 0.18, 0.12));
      });
    },
  },
  xac: {
    looks: ['#7c4a36', '#4d6068'],
    paint(c, colour) {
      const hull = mirrored([
        [0.98, 0],
        [0.7, -0.24],
        [0.2, -0.33],
        [-0.8, -0.3],
        [-0.96, -0.18],
      ]);
      solid(c, hull, colour, { rim: 0.03 });
      within(c, hull, () => {
        const rest = chance(9);
        for (let i = 0; i < 26; i++) {
          c.fillStyle = i % 3 ? 'rgb(178 92 42 / 0.5)' : 'rgb(40 60 50 / 0.5)';
          c.fill(
            disc(
              rest() * 1.9 - 0.95,
              rest() * 0.7 - 0.35,
              0.03 + rest() * 0.09,
              0.02 + rest() * 0.05,
            ),
          );
        }
        for (let x = -0.9; x < 0.8; x += 0.09)
          stroke(
            c,
            [
              [x, -0.34],
              [x, 0.34],
            ],
            'rgb(20 26 32 / 0.25)',
            0.012,
          );
      });
      solid(c, round(-0.78, -0.2, 0.44, 0.4, 0.03), '#cfc6ae', { rim: 0.02 });
      for (let i = 0; i < 3; i++)
        solid(c, round(-0.42, -0.15 + i * 0.12, 0.05, 0.07, 0.01), '#26343c', { rim: 0 });
      solid(c, disc(-0.64, 0, 0.09), '#b8483a', { rim: 0.02 });
      for (const [x, w] of [
        [-0.2, 0.26],
        [0.16, 0.26],
      ] as const)
        solid(c, round(x, -0.17, w, 0.34, 0.02), '#1f2b30', { form: -0.6, rim: 0.02 });
      stroke(
        c,
        [
          [-0.26, 0.02],
          [0.62, 0.3],
        ],
        '#a8763c',
        0.03,
      );
      stroke(
        c,
        [
          [0.52, -0.06],
          [0.62, 0.06],
          [0.72, -0.02],
        ],
        '#cfc6ae',
        0.025,
      );
    },
  },
  gian: {
    looks: ['#e8892c'],
    paint(c, colour) {
      const legs = [
        [-0.66, -0.66],
        [0.66, -0.66],
        [-0.66, 0.66],
        [0.66, 0.66],
      ] as const;
      for (const [x, y] of legs)
        stroke(
          c,
          [
            [x, y],
            [-x, y],
          ],
          '#6a727a',
          0.12,
        );
      for (const [x, y] of legs)
        stroke(
          c,
          [
            [x, y],
            [x, -y],
          ],
          '#6a727a',
          0.12,
        );
      for (const [x, y] of legs) solid(c, disc(x, y, 0.27), colour, { rim: 0.04 });
      for (const [x, y] of legs) solid(c, disc(x, y, 0.13), '#f7efc8', { rim: 0.03 });
      solid(c, round(-0.44, -0.44, 0.88, 0.88, 0.05), '#9aa6a8', { rim: 0.035 });
      for (let i = -3; i < 4; i++)
        stroke(
          c,
          [
            [i * 0.12, -0.42],
            [i * 0.12, 0.42],
          ],
          'rgb(30 44 52 / 0.3)',
          0.02,
        );
      line(c, disc(0, 0, 0.28), '#f7efc8', 0.05);
      c.fillStyle = '#f7efc8';
      c.font = '700 0.36px "Saira Stencil One", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('H', 0, 0.02);
    },
  },
};
