/** The boats from above, bow to the right, in a square from -1 to 1 where 1 is half of their length. */
import {
  type Ctx,
  curve,
  dark,
  disc,
  hat,
  light,
  line,
  mirrored,
  round,
  solid,
  stroke,
  within,
} from './paint.js';

/** The boats' paint, as in the harbours of the coast. */
export const PAINT = {
  blue: '#1f83bd',
  red: '#d8392f',
  white: '#fbf7e9',
  yellow: '#f4c02f',
  green: '#2f9f6a',
  wood: '#b9824a',
  weave: '#c99a55',
};

/** A basket boat: woven bamboo inside a thick rim. */
function basket(c: Ctx, r: number, rim: string) {
  const inside = disc(0, 0, r);
  solid(c, inside, PAINT.weave, { form: -0.9, rim: 0 });
  within(c, inside, () => {
    const step = r * 0.19;
    for (let i = -6; i <= 6; i++)
      for (let j = -6; j <= 6; j++) {
        const flip = (i + j) & 1;
        c.fillStyle = flip ? 'rgb(120 78 30 / 0.55)' : 'rgb(255 236 178 / 0.4)';
        const [w, h] = flip ? [step * 0.92, step * 0.52] : [step * 0.52, step * 0.92];
        c.fillRect(i * step - w / 2, j * step - h / 2, w, h);
      }
    const deep = c.createRadialGradient(0, 0, r * 0.2, 0, 0, r);
    deep.addColorStop(0, 'rgb(40 22 8 / 0.05)');
    deep.addColorStop(1, 'rgb(40 22 8 / 0.55)');
    c.fillStyle = deep;
    c.fill(inside);
  });
  line(c, disc(0, 0, r), dark(rim, 0.55), r * 0.24);
  line(c, disc(0, 0, r), rim, r * 0.17);
  c.strokeStyle = 'rgb(255 255 255 / 0.4)';
  c.lineWidth = r * 0.04;
  c.beginPath();
  c.arc(0, 0, r * 1.02, Math.PI * 0.95, Math.PI * 1.6);
  c.stroke();
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8;
    stroke(
      c,
      [
        [Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92],
        [Math.cos(a + 0.07) * r * 1.08, Math.sin(a + 0.07) * r * 1.08],
      ],
      dark(rim, 0.4),
      r * 0.05,
    );
  }
}

const arm = (c: Ctx, points: readonly (readonly [number, number])[], shirt: string) => {
  stroke(c, points, dark(shirt, 0.55), 0.17);
  stroke(c, points, shirt, 0.12);
};

/** The mouth that sucks: a hose with a flared end. */
function mouth(c: Ctx, x: number, y: number, r: number) {
  solid(c, disc(x, y, r), PAINT.yellow, { rim: r * 0.2 });
  solid(c, disc(x, y, r * 0.62), '#1d3038', { form: -1, rim: 0 });
}

/** The eye painted on both sides of a bow, to find the way home. */
function eye(c: Ctx, x: number, y: number, r: number, turn: number) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.fillStyle = PAINT.white;
  c.fill(disc(0, 0, r * 1.7, r * 0.72));
  c.fillStyle = '#13212b';
  c.fill(disc(r * 0.2, 0, r * 0.55));
  c.restore();
}

const deckLines = (c: Ctx, from: number, to: number, half: number) => {
  for (let y = -half; y <= half; y += 0.055)
    stroke(
      c,
      [
        [from, y],
        [to, y],
      ],
      'rgb(72 40 14 / 0.35)',
      0.012,
    );
};

/** Each hull's length over its width, and its picture. */
export const BOATS: readonly { long: number; paint(c: Ctx): void }[] = [
  {
    long: 1,
    paint(c) {
      basket(c, 0.82, '#7a5530');
      solid(c, round(-0.62, -0.3, 0.2, 0.6, 0.04), PAINT.wood);
      arm(
        c,
        [
          [-0.1, -0.26],
          [0.26, -0.34],
          [0.52, -0.14],
        ],
        PAINT.blue,
      );
      arm(
        c,
        [
          [-0.1, 0.26],
          [0.26, 0.32],
          [0.52, 0.06],
        ],
        PAINT.blue,
      );
      solid(c, disc(-0.14, 0, 0.26, 0.36), PAINT.blue, { rim: 0.04 });
      hat(c, -0.08, 0, 0.33);
      mouth(c, 0.72, 0, 0.17);
    },
  },
  {
    long: 1,
    paint(c) {
      solid(c, round(-1, -0.2, 0.36, 0.4, 0.09), PAINT.red);
      solid(c, round(-0.94, -0.1, 0.18, 0.2, 0.05), '#23303a');
      basket(c, 0.8, PAINT.blue);
      stroke(
        c,
        [
          [-0.5, 0.1],
          [-0.16, 0.46],
          [0.36, 0.42],
          [0.7, 0.1],
        ],
        '#24323c',
        0.17,
      );
      stroke(
        c,
        [
          [-0.5, 0.1],
          [-0.16, 0.46],
          [0.36, 0.42],
          [0.7, 0.1],
        ],
        PAINT.green,
        0.12,
      );
      arm(
        c,
        [
          [-0.2, -0.2],
          [-0.5, -0.16],
        ],
        PAINT.red,
      );
      solid(c, disc(-0.1, -0.08, 0.25, 0.34), PAINT.red, { rim: 0.04 });
      hat(c, -0.04, -0.08, 0.32);
      mouth(c, 0.76, 0, 0.21);
    },
  },
  {
    long: 1.9,
    paint(c) {
      const hull = mirrored([
        [0.98, 0],
        [0.62, -0.3],
        [0.1, -0.44],
        [-0.6, -0.42],
        [-0.94, -0.26],
      ]);
      solid(c, hull, PAINT.blue, { rim: 0.05 });
      const deck = mirrored([
        [0.8, 0],
        [0.52, -0.21],
        [0.06, -0.33],
        [-0.58, -0.32],
        [-0.84, -0.2],
      ]);
      line(c, deck, PAINT.red, 0.07);
      solid(c, deck, PAINT.wood, { rim: 0.02, form: 0.7 });
      within(c, deck, () => deckLines(c, -0.9, 0.9, 0.36));
      solid(c, round(-0.3, -0.24, 0.62, 0.48, 0.03), '#6a4522', { form: -0.8, rim: 0.03 });
      solid(c, round(-0.84, -0.25, 0.4, 0.5, 0.12), PAINT.green, { rim: 0.03 });
      for (const x of [-0.75, -0.64, -0.53])
        stroke(
          c,
          [
            [x, -0.23],
            [x, 0.23],
          ],
          'rgb(255 255 255 / 0.4)',
          0.025,
        );
      eye(c, 0.7, -0.19, 0.055, 0.62);
      eye(c, 0.7, 0.19, 0.055, -0.62);
      hat(c, 0.45, 0, 0.13);
      hat(c, -0.38, -0.02, 0.13);
      mouth(c, 0.9, 0, 0.1);
    },
  },
  {
    long: 2.2,
    paint(c) {
      const hull = mirrored([
        [1, 0],
        [0.7, -0.24],
        [0.3, -0.37],
        [-0.7, -0.37],
        [-0.95, -0.27],
      ]);
      solid(c, hull, PAINT.red, { rim: 0.045 });
      const deck = mirrored([
        [0.86, 0],
        [0.6, -0.18],
        [0.24, -0.29],
        [-0.68, -0.29],
        [-0.86, -0.2],
      ]);
      line(c, deck, PAINT.white, 0.05);
      solid(c, deck, PAINT.wood, { rim: 0.02, form: 0.7 });
      within(c, deck, () => deckLines(c, -0.9, 0.9, 0.32));
      solid(c, round(-0.1, -0.21, 0.6, 0.42, 0.03), '#5f3d1e', { form: -0.8, rim: 0.03 });
      solid(c, round(-0.78, -0.22, 0.56, 0.44, 0.04), PAINT.blue, { rim: 0.03 });
      solid(c, round(-0.7, -0.17, 0.32, 0.34, 0.03), PAINT.white, { rim: 0.02 });
      solid(c, round(-0.32, -0.17, 0.06, 0.34, 0.02), '#1d3a48', { rim: 0.015 });
      stroke(
        c,
        [
          [-0.2, -0.33],
          [-0.2, 0.33],
        ],
        PAINT.yellow,
        0.035,
      );
      for (let i = -3; i <= 3; i++) solid(c, disc(-0.2, i * 0.1, 0.035), '#fff6c8', { rim: 0.012 });
      // The red flag with its star, at the stern.
      const flag = curve(
        [
          [-0.98, -0.1],
          [-0.72, -0.13],
          [-0.72, 0.05],
          [-0.98, 0.08],
        ],
        0.3,
      );
      solid(c, flag, '#da251d', { rim: 0.012 });
      star(c, -0.85, -0.025, 0.055);
      eye(c, 0.76, -0.16, 0.045, 0.66);
      eye(c, 0.76, 0.16, 0.045, -0.66);
      hat(c, 0.6, 0.02, 0.09);
      mouth(c, 0.93, 0, 0.075);
    },
  },
  {
    long: 2.3,
    paint(c) {
      const hull = mirrored(
        [
          [0.94, -0.12],
          [0.76, -0.3],
          [0.3, -0.36],
          [-0.86, -0.36],
          [-0.95, -0.28],
        ],
        0.6,
      );
      solid(c, hull, '#2a4a5a', { rim: 0.035 });
      line(c, hull, PAINT.yellow, 0.02);
      const deck = mirrored(
        [
          [0.84, -0.1],
          [0.7, -0.24],
          [0.28, -0.3],
          [-0.86, -0.29],
        ],
        0.5,
      );
      solid(c, deck, '#c4cdc8', { rim: 0.015, form: 0.6 });
      for (const y of [-1, 1]) {
        stroke(
          c,
          [
            [0.42, y * 0.2],
            [0.72, y * 0.44],
            [0.92, y * 0.44],
          ],
          '#24323c',
          0.1,
        );
        stroke(
          c,
          [
            [0.42, y * 0.2],
            [0.72, y * 0.44],
            [0.92, y * 0.44],
          ],
          PAINT.yellow,
          0.065,
        );
        mouth(c, 0.93, y * 0.42, 0.075);
      }
      solid(c, round(0.02, -0.21, 0.54, 0.42, 0.03), '#37535f', { form: -0.8, rim: 0.025 });
      for (let i = 0; i < 2; i++) {
        solid(c, disc(-0.2, i ? 0.13 : -0.13, 0.12), PAINT.green, { rim: 0.02 });
        line(c, disc(-0.2, i ? 0.13 : -0.13, 0.07), light(PAINT.green, 0.4), 0.02);
      }
      solid(c, round(-0.82, -0.24, 0.42, 0.48, 0.05), PAINT.white, { rim: 0.025 });
      solid(c, round(-0.48, -0.2, 0.07, 0.4, 0.02), '#1d3a48', { rim: 0.012 });
      solid(c, disc(-0.68, 0, 0.09), PAINT.red, { rim: 0.02 });
      star(c, -0.68, 0, 0.05);
      hat(c, 0.62, -0.06, 0.07);
      hat(c, -0.02, 0, 0.07);
    },
  },
  {
    long: 2.1,
    paint(c) {
      const hull = mirrored([
        [0.97, 0],
        [0.84, -0.2],
        [0.5, -0.4],
        [-0.8, -0.42],
        [-0.96, -0.3],
      ]);
      solid(c, hull, PAINT.white, { rim: 0.03 });
      line(
        c,
        mirrored([
          [0.9, 0],
          [0.78, -0.17],
          [0.47, -0.35],
          [-0.78, -0.37],
          [-0.91, -0.27],
        ]),
        PAINT.blue,
        0.035,
      );
      const deck = mirrored([
        [0.8, 0],
        [0.7, -0.13],
        [0.43, -0.3],
        [-0.76, -0.31],
        [-0.86, -0.22],
      ]);
      solid(c, deck, '#7fb8a4', { rim: 0.012, form: 0.6 });
      // A garden, sun panels and the great funnel.
      solid(c, disc(0.5, 0, 0.2), PAINT.yellow, { rim: 0.02 });
      solid(c, disc(0.5, 0, 0.155), '#1d3038', { form: -1, rim: 0 });
      for (let i = 0; i < 5; i++) {
        c.save();
        c.translate(0.5, 0);
        c.rotate((i * Math.PI * 2) / 5);
        c.fillStyle = 'rgb(160 200 204 / 0.8)';
        c.fill(
          curve([
            [0.02, 0],
            [0.09, -0.05],
            [0.14, 0],
            [0.08, 0.025],
          ]),
        );
        c.restore();
      }
      for (const y of [-0.27, 0.11]) {
        solid(c, round(-0.12, y, 0.38, 0.16, 0.015), '#22466e', { rim: 0.015 });
        for (let i = 1; i < 5; i++)
          stroke(
            c,
            [
              [-0.12 + i * 0.076, y + 0.01],
              [-0.12 + i * 0.076, y + 0.15],
            ],
            '#8fc0dc',
            0.008,
          );
      }
      for (const [x, y] of [
        [-0.24, -0.2],
        [-0.2, 0.22],
        [-0.28, 0.12],
        [-0.27, -0.09],
      ] as const)
        solid(c, disc(x, y, 0.06), '#3f8f4a', { rim: 0.012 });
      solid(c, round(-0.8, -0.23, 0.42, 0.46, 0.06), PAINT.white, { rim: 0.02 });
      solid(c, round(-0.72, -0.17, 0.28, 0.34, 0.04), PAINT.blue, { rim: 0.015 });
      solid(c, disc(-0.58, 0, 0.09), PAINT.red, { rim: 0.015 });
      star(c, -0.58, 0, 0.055);
      eye(c, 0.77, -0.16, 0.035, 0.6);
      eye(c, 0.77, 0.16, 0.035, -0.6);
      for (const [x, y] of [
        [0.2, -0.02],
        [0.04, 0.01],
        [-0.34, 0.02],
      ] as const)
        hat(c, x, y, 0.04);
    },
  },
];

function star(c: Ctx, x: number, y: number, r: number) {
  c.fillStyle = '#ffdf2b';
  c.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const far = i % 2 ? r * 0.4 : r;
    c.lineTo(x + Math.cos(a) * far, y + Math.sin(a) * far);
  }
  c.fill();
}

/** A neighbour's basket boat. */
export function helper(c: Ctx, shirt: string) {
  basket(c, 0.82, '#5e7f3a');
  arm(
    c,
    [
      [-0.1, -0.26],
      [0.3, -0.36],
      [0.62, -0.2],
    ],
    shirt,
  );
  arm(
    c,
    [
      [-0.1, 0.26],
      [0.3, 0.36],
      [0.62, 0.2],
    ],
    shirt,
  );
  solid(c, disc(-0.12, 0, 0.26, 0.36), shirt, { rim: 0.04 });
  hat(c, -0.06, 0, 0.34);
}
export const SHIRTS = ['#d8392f', '#8a5fb0', '#f4c02f', '#2f9f6a'];

/** The raft where trash is pressed and sold; Bà Sáu sits under the awning. */
export function raft(c: Ctx) {
  for (let i = 0; i < 6; i++)
    for (const y of [-0.84, 0.84])
      solid(c, round(-0.92 + i * 0.31, y - 0.12, 0.28, 0.24, 0.08), i % 2 ? '#2f6fb0' : '#2f8f8a', {
        rim: 0.02,
      });
  const floor = round(-0.94, -0.78, 1.88, 1.56, 0.04);
  solid(c, floor, PAINT.wood, { rim: 0.03, form: 0.6 });
  within(c, floor, () => {
    for (let y = -0.7; y < 0.8; y += 0.13)
      stroke(
        c,
        [
          [-1, y],
          [1, y],
        ],
        'rgb(72 40 14 / 0.5)',
        0.015,
      );
  });
  // The press, with its hungry mouth.
  solid(c, round(-0.36, -0.4, 0.8, 0.8, 0.07), PAINT.red, { rim: 0.03 });
  solid(c, round(-0.24, -0.28, 0.56, 0.56, 0.05), '#1d3038', { form: -1, rim: 0.02 });
  for (let i = 0; i < 4; i++) {
    stroke(
      c,
      [
        [-0.24 + i * 0.14, -0.28],
        [-0.17 + i * 0.14, -0.18],
        [-0.1 + i * 0.14, -0.28],
      ],
      '#c9d3d2',
      0.035,
    );
    stroke(
      c,
      [
        [-0.24 + i * 0.14, 0.28],
        [-0.17 + i * 0.14, 0.18],
        [-0.1 + i * 0.14, 0.28],
      ],
      '#c9d3d2',
      0.035,
    );
  }
  // Bales, tied up.
  [
    [0.66, -0.56, '#8fc4d8'],
    [0.66, -0.2, '#e3a24a'],
    [0.66, 0.16, '#a9cf92'],
  ].forEach(([x, y, colour]) => {
    solid(c, round(Number(x) - 0.16, Number(y) - 0.15, 0.34, 0.3, 0.03), String(colour), {
      rim: 0.02,
    });
    stroke(
      c,
      [
        [Number(x) - 0.04, Number(y) - 0.14],
        [Number(x) - 0.04, Number(y) + 0.14],
      ],
      '#fbf7e9',
      0.025,
    );
    stroke(
      c,
      [
        [Number(x) + 0.07, Number(y) - 0.14],
        [Number(x) + 0.07, Number(y) + 0.14],
      ],
      '#fbf7e9',
      0.025,
    );
  });
  // The awning of blue and white sailcloth.
  const awning = round(-0.9, -0.72, 0.44, 0.86, 0.03);
  solid(c, awning, PAINT.white, { rim: 0.02 });
  within(c, awning, () => {
    c.fillStyle = PAINT.blue;
    for (let i = 0; i < 4; i++) c.fillRect(-0.9, -0.72 + i * 0.24, 0.5, 0.12);
  });
  solid(c, disc(-0.66, 0.42, 0.13, 0.17), '#8a5fb0', { rim: 0.02 });
  hat(c, -0.64, 0.42, 0.16);
  // A jug of lemonade.
  solid(c, disc(-0.36, 0.6, 0.08), '#f7e27a', { rim: 0.02 });
  solid(c, disc(-0.18, 0.62, 0.045), '#f7e27a', { rim: 0.015 });
}
