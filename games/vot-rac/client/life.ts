/**
 * The creatures from above, nose to the right, in a square from -1 to 1 where 1 is half of their length;
 * the shader bends them as they swim.
 */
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

export interface Life {
  /** Length on the map, and width as a share of it. */
  long: number;
  wide: number;
  /** How many keep together. */
  count: number;
  speed: number;
  /** How far the tail swings, as a share of the length; `beat` its beats a second. */
  bend: number;
  beat: number;
  /** `sky`: over the water. `lead`: swims ahead of the boat. `pulse`: swells instead of bending. */
  way?: 'sky' | 'lead' | 'pulse' | 'crawl';
  paint(c: Ctx): void;
}

interface Fish {
  back: string;
  fin?: string;
  /** Half of its width at the thickest. */
  fat?: number;
  bands?: { at: readonly number[]; colour: string; w: number };
  /** Spots, rows along the body. */
  spots?: string;
  tail?: number;
  /** A line along the back. */
  stripe?: string;
  wing?: number;
}

function fish(
  c: Ctx,
  { back, fin = back, fat = 0.24, bands, spots, tail = 0.26, stripe, wing = 0.24 }: Fish,
) {
  solid(
    c,
    curve(
      [
        [-0.62, 0],
        [-0.8, -tail * 0.5],
        [-0.98, -tail],
        [-0.86, 0],
        [-0.98, tail],
        [-0.8, tail * 0.5],
      ],
      0.6,
    ),
    fin,
    { rim: 0.035 },
  );
  for (const y of [-1, 1])
    solid(
      c,
      curve([
        [0.34, y * fat * 0.7],
        [0.12, y * (fat + wing)],
        [-0.06, y * (fat + wing * 0.8)],
        [0.06, y * fat * 0.7],
      ]),
      fin,
      { rim: 0.03 },
    );
  const body = mirrored([
    [0.96, 0],
    [0.76, -fat * 0.62],
    [0.32, -fat],
    [-0.2, -fat * 0.8],
    [-0.66, -fat * 0.24],
    [-0.76, 0],
  ]);
  solid(c, body, back, { rim: 0.045 });
  within(c, body, () => {
    if (stripe)
      stroke(
        c,
        [
          [-0.8, 0],
          [0.7, 0],
        ],
        stripe,
        fat * 0.36,
      );
    for (const at of bands?.at ?? []) {
      c.strokeStyle = '#1b2530';
      c.lineWidth = (bands?.w ?? 0.1) + 0.05;
      c.beginPath();
      c.moveTo(at - 0.04, -0.6);
      c.quadraticCurveTo(at + 0.07, 0, at - 0.04, 0.6);
      c.stroke();
      c.strokeStyle = bands?.colour ?? '#fff';
      c.lineWidth = bands?.w ?? 0.1;
      c.stroke();
    }
    if (spots) {
      c.fillStyle = spots;
      for (let i = 0; i < 9; i++)
        for (const y of [-0.62, 0, 0.62])
          c.fill(disc(-0.52 + i * 0.13 + (y ? 0.05 : 0), y * fat, 0.022 + ((i * 7) % 3) * 0.008));
    }
  });
  for (const y of [-1, 1]) eyes(c, 0.68, y * fat * 0.6, 0.05);
}

function eyes(c: Ctx, x: number, y: number, r: number) {
  c.fillStyle = '#fbf7e9';
  c.fill(disc(x, y, r));
  c.fillStyle = '#10202e';
  c.fill(disc(x + r * 0.25, y, r * 0.6));
}

function turtle(c: Ctx, shell: string, skin: string, chipped = false) {
  for (const y of [-1, 1]) {
    solid(
      c,
      curve([
        [0.42, y * 0.3],
        [0.5, y * 0.66],
        [0.14, y * 0.96],
        [0.02, y * 0.86],
        [0.2, y * 0.4],
      ]),
      skin,
      { rim: 0.035 },
    );
    solid(
      c,
      curve([
        [-0.5, y * 0.24],
        [-0.78, y * 0.52],
        [-0.92, y * 0.5],
        [-0.72, y * 0.14],
      ]),
      skin,
      { rim: 0.035 },
    );
  }
  solid(
    c,
    mirrored([
      [0.96, 0],
      [0.88, -0.13],
      [0.66, -0.14],
      [0.5, -0.12],
    ]),
    skin,
    { rim: 0.035 },
  );
  for (const y of [-0.09, 0.09]) eyes(c, 0.82, y, 0.035);
  const back = mirrored([
    [0.6, 0],
    [0.46, -0.34],
    [0.06, -0.5],
    [-0.42, -0.36],
    [-0.74, 0],
  ]);
  solid(c, back, shell, { rim: 0.045 });
  within(c, back, () => {
    for (const x of [-0.44, -0.12, 0.2]) {
      const plate = curve(
        [
          [x - 0.17, 0],
          [x - 0.08, -0.17],
          [x + 0.1, -0.17],
          [x + 0.18, 0],
          [x + 0.1, 0.17],
          [x - 0.08, 0.17],
        ],
        0.25,
      );
      c.fillStyle = light(shell, 0.22);
      c.fill(plate);
      line(c, plate, dark(shell, 0.4), 0.03);
      for (const y of [-1, 1])
        stroke(
          c,
          [
            [x, y * 0.17],
            [x - 0.03, y * 0.6],
          ],
          dark(shell, 0.4),
          0.03,
        );
    }
  });
  if (chipped) {
    c.fillStyle = '#e9d7a8';
    c.fill(
      curve(
        [
          [-0.24, -0.5],
          [-0.02, -0.54],
          [-0.06, -0.36],
          [-0.17, -0.3],
        ],
        0.2,
      ),
    );
    stroke(
      c,
      [
        [-0.24, -0.46],
        [-0.17, -0.3],
        [-0.06, -0.36],
        [-0.02, -0.5],
      ],
      '#5b4020',
      0.035,
    );
  }
}

const dolphin = (c: Ctx, back: string, belly: string) => {
  solid(
    c,
    curve([
      [-0.72, 0],
      [-0.86, -0.24],
      [-0.98, -0.28],
      [-0.9, 0],
      [-0.98, 0.28],
      [-0.86, 0.24],
    ]),
    back,
    { rim: 0.03 },
  );
  for (const y of [-1, 1])
    solid(
      c,
      curve([
        [0.36, y * 0.16],
        [0.12, y * 0.42],
        [0.02, y * 0.4],
        [0.12, y * 0.14],
      ]),
      back,
      { rim: 0.03 },
    );
  const body = mirrored([
    [0.98, -0.02],
    [0.82, -0.06],
    [0.66, -0.16],
    [0.24, -0.22],
    [-0.3, -0.16],
    [-0.8, -0.04],
  ]);
  solid(c, body, back, { rim: 0.04 });
  stroke(
    c,
    [
      [0.5, -0.09],
      [-0.3, -0.08],
    ],
    belly,
    0.035,
  );
  solid(
    c,
    curve([
      [0.12, 0],
      [-0.12, -0.035],
      [-0.2, 0],
      [-0.12, 0.035],
    ]),
    dark(back, 0.3),
    { rim: 0.02 },
  );
  for (const y of [-0.13, 0.13]) eyes(c, 0.62, y, 0.028);
};

const whale = (c: Ctx, back: string, spots: string, fins: number) => {
  solid(
    c,
    curve([
      [-0.78, 0],
      [-0.88, -0.2],
      [-0.99, -0.27],
      [-0.94, 0],
      [-0.99, 0.27],
      [-0.88, 0.2],
    ]),
    back,
    { rim: 0.02 },
  );
  for (const y of [-1, 1])
    solid(
      c,
      curve([
        [0.44, y * 0.15],
        [0.3, y * (0.18 + fins)],
        [0.18, y * (0.2 + fins)],
        [0.26, y * 0.14],
      ]),
      dark(back, 0.1),
      { rim: 0.02 },
    );
  const body = mirrored([
    [0.98, 0],
    [0.92, -0.1],
    [0.62, -0.17],
    [0.1, -0.18],
    [-0.5, -0.09],
    [-0.85, -0.03],
  ]);
  solid(c, body, back, { rim: 0.025 });
  within(c, body, () => {
    c.fillStyle = spots;
    for (let i = 0; i < 46; i++)
      c.fill(disc(((i * 0.377) % 1.8) - 0.9, ((i * 0.231) % 0.34) - 0.17, 0.008 + (i % 4) * 0.005));
  });
  stroke(
    c,
    [
      [0.94, -0.03],
      [0.55, -0.1],
    ],
    dark(back, 0.4),
    0.012,
  );
  stroke(
    c,
    [
      [0.94, 0.03],
      [0.55, 0.1],
    ],
    dark(back, 0.4),
    0.012,
  );
  stroke(
    c,
    [
      [0.42, -0.015],
      [0.48, -0.015],
    ],
    '#10202e',
    0.016,
  );
  stroke(
    c,
    [
      [0.42, 0.015],
      [0.48, 0.015],
    ],
    '#10202e',
    0.016,
  );
  solid(
    c,
    curve([
      [-0.34, 0],
      [-0.46, -0.025],
      [-0.5, 0],
      [-0.46, 0.025],
    ]),
    dark(back, 0.3),
    { rim: 0.01 },
  );
};

const bird = (c: Ctx, body: string, tip: string, leg = false) => {
  for (const y of [-1, 1]) {
    const wing = curve([
      [0.3, y * 0.08],
      [0.36, y * 0.4],
      [0.02, y * 0.94],
      [-0.14, y * 0.92],
      [0, y * 0.5],
      [-0.2, y * 0.1],
    ]);
    solid(c, wing, body, { rim: 0.03 });
    within(c, wing, () => {
      c.fillStyle = tip;
      c.fillRect(-0.4, y > 0 ? 0.72 : -1, 1, 0.28);
    });
  }
  solid(
    c,
    curve(
      [
        [-0.3, 0],
        [-0.72, -0.14],
        [-0.78, 0],
        [-0.72, 0.14],
      ],
      0.4,
    ),
    body,
    { rim: 0.03 },
  );
  if (leg)
    stroke(
      c,
      [
        [-0.4, 0],
        [-0.98, 0.02],
      ],
      '#2b2f38',
      0.04,
    );
  solid(
    c,
    mirrored([
      [0.62, -0.03],
      [0.44, -0.12],
      [0, -0.15],
      [-0.46, -0.07],
    ]),
    body,
    { rim: 0.03 },
  );
  solid(
    c,
    curve(
      [
        [0.94, 0],
        [0.6, -0.05],
        [0.6, 0.05],
      ],
      0.1,
    ),
    leg ? '#e8b13a' : '#f08a2c',
    { rim: 0.02 },
  );
};

export const LIFE: Record<string, Life> = {
  nuc: {
    ...{ long: 1.15, wide: 0.6, count: 16, speed: 4.6, bend: 0.1, beat: 3.4 },
    paint: (c) =>
      fish(c, { back: '#3f8fb0', fin: '#e8d37a', fat: 0.19, stripe: '#a7e0dc', wing: 0.14 }),
  },
  muc: {
    ...{ long: 1.7, wide: 0.6, count: 5, speed: 3, bend: 0.05, beat: 1.4 },
    paint(c) {
      for (let i = 0; i < 6; i++) {
        const y = -0.13 + i * 0.052;
        stroke(
          c,
          [
            [-0.36, y],
            [-0.7, y * 1.9],
            [-0.96, y * 1.3],
          ],
          '#b0566a',
          0.06,
        );
        stroke(
          c,
          [
            [-0.36, y],
            [-0.7, y * 1.9],
            [-0.96, y * 1.3],
          ],
          '#f0a8b0',
          0.035,
        );
      }
      solid(
        c,
        curve([
          [0.9, 0],
          [0.5, -0.42],
          [0.3, -0.3],
          [0.3, 0.3],
          [0.5, 0.42],
        ]),
        '#e58796',
        { rim: 0.03 },
      );
      const body = mirrored([
        [0.98, 0],
        [0.6, -0.17],
        [0, -0.22],
        [-0.2, -0.17],
      ]);
      solid(c, body, '#f3b7b8', { rim: 0.04 });
      within(c, body, () => {
        c.fillStyle = 'rgb(176 60 90 / 0.5)';
        for (let i = 0; i < 24; i++)
          c.fill(disc(((i * 0.37) % 1.2) - 0.25, ((i * 0.19) % 0.4) - 0.2, 0.018));
      });
      solid(c, disc(-0.3, 0, 0.17, 0.16), '#f3b7b8', { rim: 0.035 });
      for (const y of [-0.12, 0.12]) eyes(c, -0.31, y, 0.055);
    },
  },
  haiau: {
    ...{ long: 1.9, wide: 1, count: 4, speed: 6, bend: 0, beat: 1.5, way: 'sky' },
    paint: (c) => bird(c, '#fbf9f1', '#39434e'),
  },
  heo: {
    ...{ long: 3.4, wide: 0.5, count: 3, speed: 8.5, bend: 0.06, beat: 1.8, way: 'lead' },
    paint: (c) => dolphin(c, '#5b87a6', '#c5dde6'),
  },
  doi: {
    ...{ long: 1.4, wide: 0.55, count: 14, speed: 4.6, bend: 0.1, beat: 3 },
    paint: (c) =>
      fish(c, { back: '#8fa7a4', fin: '#dfe8dc', fat: 0.2, stripe: '#d6e4de', wing: 0.13 }),
  },
  cua: {
    ...{ long: 1.5, wide: 1, count: 7, speed: 1.1, bend: 0, beat: 0, way: 'crawl' },
    paint(c) {
      for (const x of [-1, 1])
        for (let i = 0; i < 4; i++)
          stroke(
            c,
            [
              [x * 0.3, -0.1 + i * 0.13],
              [x * 0.68, -0.28 + i * 0.2],
              [x * 0.84, -0.04 + i * 0.24],
            ],
            '#3f6a4a',
            0.09,
          );
      for (const x of [-1, 1]) {
        stroke(
          c,
          [
            [x * 0.32, -0.24],
            [x * 0.62, -0.52],
          ],
          '#5a8f5c',
          0.14,
        );
        solid(
          c,
          curve([
            [x * 0.56, -0.44],
            [x * 0.84, -0.6],
            [x * 0.7, -0.92],
            [x * 0.62, -0.7],
            [x * 0.46, -0.84],
            [x * 0.44, -0.58],
          ]),
          '#e08a4a',
          { rim: 0.04 },
        );
      }
      solid(
        c,
        curve([
          [-0.42, -0.3],
          [0, -0.36],
          [0.42, -0.3],
          [0.5, 0.02],
          [0.24, 0.36],
          [-0.24, 0.36],
          [-0.5, 0.02],
        ]),
        '#5a8f5c',
        { rim: 0.05 },
      );
      for (const x of [-0.14, 0.14]) eyes(c, x, -0.34, 0.06);
    },
  },
  co: {
    ...{ long: 2.4, wide: 1, count: 4, speed: 5, bend: 0, beat: 1.1, way: 'sky' },
    paint: (c) => bird(c, '#ffffff', '#f3f1e6', true),
  },
  dugong: {
    ...{ long: 4.2, wide: 0.6, count: 2, speed: 2.2, bend: 0.06, beat: 0.7 },
    paint(c) {
      solid(
        c,
        curve([
          [-0.68, 0],
          [-0.86, -0.28],
          [-0.98, -0.26],
          [-0.9, 0],
          [-0.98, 0.26],
          [-0.86, 0.28],
        ]),
        '#8f8478',
        { rim: 0.03 },
      );
      for (const y of [-1, 1])
        solid(
          c,
          curve([
            [0.44, y * 0.24],
            [0.3, y * 0.48],
            [0.16, y * 0.44],
            [0.26, y * 0.2],
          ]),
          '#8f8478',
          { rim: 0.03 },
        );
      solid(
        c,
        mirrored([
          [0.94, -0.06],
          [0.86, -0.15],
          [0.66, -0.17],
          [0.3, -0.29],
          [-0.2, -0.28],
          [-0.7, -0.08],
        ]),
        '#a5998b',
        { rim: 0.04 },
      );
      for (const y of [-0.07, 0.07]) {
        c.fillStyle = '#3a332e';
        c.fill(disc(0.87, y * 0.7, 0.02));
        eyes(c, 0.7, y * 1.9, 0.026);
      }
      stroke(
        c,
        [
          [0.5, -0.12],
          [0.46, 0.12],
        ],
        'rgb(60 48 40 / 0.3)',
        0.02,
      );
    },
  },
  he: {
    ...{ long: 1.5, wide: 0.7, count: 9, speed: 3, bend: 0.12, beat: 3 },
    paint: (c) =>
      fish(c, {
        back: '#f27a24',
        fat: 0.28,
        bands: { at: [0.42, -0.04, -0.5], colour: '#fbf7e9', w: 0.13 },
        wing: 0.2,
      }),
  },
  buom: {
    ...{ long: 1.8, wide: 0.7, count: 8, speed: 2.8, bend: 0.1, beat: 2.4 },
    paint: (c) =>
      fish(c, {
        back: '#f7d23a',
        fin: '#fbf7e9',
        fat: 0.3,
        bands: { at: [0.58, -0.3], colour: '#26303c', w: 0.08 },
        wing: 0.16,
      }),
  },
  ngua: {
    ...{ long: 1.8, wide: 0.7, count: 6, speed: 1.2, bend: 0.05, beat: 1 },
    paint(c) {
      const body = curve([
        [0.92, 0.2],
        [0.66, 0.1],
        [0.62, -0.16],
        [0.4, -0.26],
        [0, -0.28],
        [-0.4, -0.12],
        [-0.7, 0.1],
        [-0.88, 0.02],
        [-0.8, -0.16],
        [-0.98, -0.06],
        [-0.92, 0.24],
        [-0.6, 0.28],
        [-0.2, 0.16],
        [0.2, 0.12],
        [0.46, 0.16],
        [0.6, 0.28],
        [0.92, 0.3],
      ]);
      solid(
        c,
        curve([
          [0.1, -0.24],
          [-0.1, -0.5],
          [-0.3, -0.4],
          [-0.26, -0.18],
        ]),
        '#f7d98a',
        { rim: 0.03 },
      );
      solid(c, body, '#e8a03c', { rim: 0.05 });
      within(c, body, () => {
        for (let i = 0; i < 9; i++)
          stroke(
            c,
            [
              [0.44 - i * 0.14, -0.4],
              [0.38 - i * 0.14, 0.4],
            ],
            'rgb(140 74 20 / 0.45)',
            0.03,
          );
      });
      eyes(c, 0.6, 0.08, 0.055);
    },
  },
  rua: {
    ...{ long: 3.6, wide: 1, count: 3, speed: 2.4, bend: 0.03, beat: 0.8 },
    paint: (c) => turtle(c, '#6f8f3f', '#8fae5a'),
  },
  sua: {
    ...{ long: 2.4, wide: 1, count: 9, speed: 0.9, bend: 0, beat: 0.6, way: 'pulse' },
    paint(c) {
      c.globalAlpha = 0.78;
      solid(c, disc(0, 0, 0.88), '#cfd8f2', { rim: 0.04 });
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + 0.7;
        c.strokeStyle = '#b07fc8';
        c.lineWidth = 0.09;
        c.stroke(disc(Math.cos(a) * 0.3, Math.sin(a) * 0.3, 0.19, 0.14, a + 1.57));
      }
      for (let i = 0; i < 28; i++) {
        const a = (i * Math.PI) / 14;
        stroke(
          c,
          [
            [Math.cos(a) * 0.72, Math.sin(a) * 0.72],
            [Math.cos(a) * 0.96, Math.sin(a) * 0.96],
          ],
          'rgb(244 246 255 / 0.8)',
          0.03,
        );
      }
      c.globalAlpha = 1;
    },
  },
  duoi: {
    ...{ long: 5.6, wide: 1, count: 3, speed: 3.6, bend: 0.03, beat: 0.6 },
    paint(c) {
      stroke(
        c,
        [
          [-0.3, 0],
          [-0.98, 0.04],
        ],
        '#2f4a63',
        0.045,
      );
      const body = mirrored([
        [0.6, -0.08],
        [0.5, -0.2],
        [0.3, -0.5],
        [-0.02, -0.96],
        [-0.16, -0.6],
        [-0.42, -0.12],
      ]);
      solid(c, body, '#46688a', { rim: 0.035 });
      within(c, body, () => {
        c.fillStyle = '#e8eef0';
        for (const [x, y, r] of [
          [0.2, -0.24, 0.05],
          [0.04, -0.5, 0.06],
          [0.16, 0.3, 0.06],
          [-0.06, 0.56, 0.05],
          [-0.1, 0.18, 0.045],
          [-0.08, -0.2, 0.05],
          [0.3, 0.06, 0.035],
          [0, 0, 0.035],
        ] as const)
          c.fill(disc(x, y, r));
      });
      for (const y of [-0.12, 0.12]) {
        solid(
          c,
          curve([
            [0.52, y],
            [0.76, y * 1.2],
            [0.72, y * 0.6],
          ]),
          '#46688a',
          { rim: 0.02 },
        );
        eyes(c, 0.46, y * 1.4, 0.035);
      }
    },
  },
  mu: {
    ...{ long: 4, wide: 0.7, count: 4, speed: 2, bend: 0.07, beat: 1 },
    paint: (c) => fish(c, { back: '#9a5a3c', fat: 0.31, spots: '#f2d9b0', tail: 0.22, wing: 0.18 }),
  },
  map: {
    ...{ long: 11, wide: 0.6, count: 1, speed: 3.4, bend: 0.07, beat: 0.5 },
    paint(c) {
      solid(
        c,
        curve(
          [
            [-0.7, 0],
            [-0.98, -0.26],
            [-0.88, 0],
            [-0.98, 0.2],
          ],
          0.7,
        ),
        '#4b6a7c',
        { rim: 0.02 },
      );
      for (const y of [-1, 1])
        solid(
          c,
          curve([
            [0.44, y * 0.17],
            [0.18, y * 0.5],
            [0.08, y * 0.48],
            [0.16, y * 0.16],
          ]),
          '#4b6a7c',
          { rim: 0.02 },
        );
      const body = mirrored(
        [
          [0.95, -0.13],
          [0.84, -0.19],
          [0.4, -0.23],
          [-0.2, -0.17],
          [-0.78, -0.04],
        ],
        0.8,
      );
      solid(c, body, '#567a8e', { rim: 0.03 });
      within(c, body, () => {
        for (let x = -0.7; x < 0.8; x += 0.14)
          stroke(
            c,
            [
              [x, -0.3],
              [x, 0.3],
            ],
            'rgb(232 242 240 / 0.35)',
            0.012,
          );
        c.fillStyle = '#eef5ee';
        for (let i = 0; i < 12; i++)
          for (let j = -2; j <= 2; j++)
            c.fill(disc(-0.63 + i * 0.14, j * 0.08 + (i % 2) * 0.03, 0.016));
      });
      for (const y of [-0.17, 0.17]) eyes(c, 0.84, y, 0.022);
    },
  },
  tuoc: {
    ...{ long: 4, wide: 1, count: 3, speed: 1.6, bend: 0.05, beat: 0.9 },
    paint(c) {
      for (let i = 0; i < 8; i++) {
        const a = Math.PI + (i - 3.5) * 0.36;
        const curl = i % 2 ? 0.34 : -0.34;
        const path = new Path2D();
        path.moveTo(0.1, 0);
        path.quadraticCurveTo(
          Math.cos(a) * 0.5,
          Math.sin(a) * 0.62,
          Math.cos(a + curl) * 0.94,
          Math.sin(a + curl) * 0.94,
        );
        line(c, path, '#7c2c3c', 0.16);
        line(c, path, '#d8586a', 0.11);
        c.setLineDash([0.001, 0.09]);
        line(c, path, '#f7c6bd', 0.05);
        c.setLineDash([]);
      }
      solid(
        c,
        curve([
          [0.94, 0],
          [0.74, -0.3],
          [0.34, -0.3],
          [0.06, -0.19],
          [0.06, 0.19],
          [0.34, 0.3],
          [0.74, 0.3],
        ]),
        '#d8586a',
        { rim: 0.045 },
      );
      for (const y of [-0.17, 0.17]) eyes(c, 0.18, y, 0.065);
      c.fillStyle = 'rgb(255 226 214 / 0.5)';
      for (const [x, y] of [
        [0.6, -0.12],
        [0.72, 0.06],
        [0.48, 0.12],
        [0.44, -0.04],
      ] as const)
        c.fill(disc(x, y, 0.045));
    },
  },
  mo: {
    ...{ long: 3.6, wide: 0.7, count: 9, speed: 3.4, bend: 0.09, beat: 1.7 },
    paint: (c) =>
      fish(c, {
        back: '#2fa79a',
        fin: '#f08fa8',
        fat: 0.25,
        stripe: '#8fe0c0',
        spots: '#f7d26a',
        wing: 0.2,
      }),
  },
  buomco: {
    ...{ long: 7.5, wide: 0.5, count: 3, speed: 13, bend: 0.06, beat: 2.2, way: 'lead' },
    paint(c) {
      stroke(
        c,
        [
          [0.5, 0],
          [0.99, 0],
        ],
        '#1c3a5c',
        0.03,
      );
      solid(
        c,
        curve(
          [
            [-0.74, 0],
            [-0.98, -0.32],
            [-0.84, 0],
            [-0.98, 0.32],
          ],
          0.6,
        ),
        '#1f4a7c',
        { rim: 0.02 },
      );
      for (const y of [-1, 1])
        solid(
          c,
          curve(
            [
              [0.28, y * 0.09],
              [0.02, y * 0.32],
              [0.12, y * 0.09],
            ],
            0.5,
          ),
          '#1f4a7c',
          { rim: 0.02 },
        );
      const body = mirrored([
        [0.6, -0.02],
        [0.4, -0.09],
        [0.1, -0.13],
        [-0.4, -0.09],
        [-0.8, -0.03],
      ]);
      solid(c, body, '#2f6fae', { rim: 0.03 });
      within(c, body, () => {
        for (let x = -0.6; x < 0.3; x += 0.11)
          stroke(
            c,
            [
              [x, -0.2],
              [x - 0.02, 0.2],
            ],
            'rgb(180 226 240 / 0.6)',
            0.02,
          );
      });
      solid(
        c,
        curve([
          [0.32, 0],
          [0, -0.035],
          [-0.34, 0],
          [0, 0.035],
        ]),
        '#15305a',
        { rim: 0.01 },
      );
      for (const y of [-0.075, 0.075]) eyes(c, 0.44, y, 0.025);
    },
  },
  gu: {
    ...{ long: 19, wide: 0.7, count: 1, speed: 3.6, bend: 0.035, beat: 0.28 },
    paint: (c) => whale(c, '#3c5266', 'rgb(220 232 232 / 0.6)', 0.34),
  },
  chuon: {
    ...{ long: 3, wide: 0.9, count: 12, speed: 11, bend: 0.05, beat: 3, way: 'lead' },
    paint(c) {
      for (const y of [-1, 1]) {
        const wing = curve(
          [
            [0.42, y * 0.1],
            [0.1, y * 0.78],
            [-0.12, y * 0.7],
            [0.1, y * 0.1],
          ],
          0.7,
        );
        c.globalAlpha = 0.85;
        solid(c, wing, '#cfe6ee', { rim: 0.03 });
        for (let i = 0; i < 4; i++)
          stroke(
            c,
            [
              [0.36 - i * 0.07, y * 0.1],
              [0.08 - i * 0.06, y * 0.68],
            ],
            '#5f8fa8',
            0.02,
          );
        c.globalAlpha = 1;
      }
      fish(c, {
        back: '#2f5f92',
        fin: '#8fb8cc',
        fat: 0.14,
        stripe: '#9fd0dc',
        wing: 0.05,
        tail: 0.24,
      });
    },
  },
  ngu: {
    ...{ long: 6, wide: 0.6, count: 8, speed: 9, bend: 0.06, beat: 2.4 },
    paint: (c) =>
      fish(c, {
        back: '#31507e',
        fin: '#e8c33a',
        fat: 0.23,
        stripe: '#6f94bc',
        tail: 0.34,
        wing: 0.14,
      }),
  },
  voi: {
    ...{ long: 34, wide: 0.6, count: 1, speed: 4.2, bend: 0.03, beat: 0.2 },
    paint: (c) => whale(c, '#4f83a6', 'rgb(190 220 232 / 0.55)', 0.12),
  },
  me: {
    ...{ long: 9, wide: 1, count: 1, speed: 4, bend: 0.03, beat: 0.6, way: 'lead' },
    paint: (c) => turtle(c, '#8a6f3a', '#a3a862', true),
  },
};

/** What grows on the bed: each dead and alive, from above. */
export const PLANTS: readonly { alive: string; paint(c: Ctx, colour: string): void }[] = [
  {
    alive: '#f0688a',
    paint(c, colour) {
      // Branching coral.
      const branch = (x: number, y: number, a: number, long: number, w: number) => {
        const [ex, ey] = [x + Math.cos(a) * long, y + Math.sin(a) * long];
        stroke(
          c,
          [
            [x, y],
            [ex, ey],
          ],
          dark(colour, 0.4),
          w + 0.06,
        );
        stroke(
          c,
          [
            [x, y],
            [ex, ey],
          ],
          colour,
          w,
        );
        if (w < 0.09) {
          c.fillStyle = light(colour, 0.6);
          c.fill(disc(ex, ey, w * 0.55));
          return;
        }
        for (const turn of [-0.5, 0.42]) branch(ex, ey, a + turn, long * 0.78, w * 0.7);
      };
      for (let i = 0; i < 6; i++) branch(0, 0, i * 1.05, 0.34, 0.15);
    },
  },
  {
    alive: '#f2a531',
    paint(c, colour) {
      // Brain coral.
      const dome = curve([
        [-0.86, 0.06],
        [-0.6, -0.62],
        [0.06, -0.82],
        [0.7, -0.52],
        [0.84, 0.14],
        [0.46, 0.7],
        [-0.3, 0.76],
      ]);
      solid(c, dome, colour);
      within(c, dome, () => {
        for (let i = -6; i < 7; i++) {
          c.beginPath();
          for (let x = -1; x <= 1; x += 0.08)
            c.lineTo(x, i * 0.15 + Math.sin(x * 7 + i * 1.7) * 0.07);
          c.strokeStyle = dark(colour, 0.32);
          c.lineWidth = 0.045;
          c.stroke();
        }
      });
    },
  },
  {
    alive: '#8a6ad0',
    paint(c, colour) {
      // A plate of tubes.
      for (let i = 0; i < 13; i++) {
        const a = i * 2.4;
        const far = Math.sqrt(i / 13) * 0.68;
        solid(c, disc(Math.cos(a) * far, Math.sin(a) * far, 0.24), colour, { rim: 0.035 });
        c.fillStyle = dark(colour, 0.6);
        c.fill(disc(Math.cos(a) * far, Math.sin(a) * far, 0.11));
      }
    },
  },
  {
    alive: '#4fae5c',
    paint(c, colour) {
      // Sea grass.
      for (let i = 0; i < 24; i++) {
        const a = i * 2.4;
        const far = 0.5 + ((i * 37) % 10) * 0.045;
        const path = new Path2D();
        path.moveTo(Math.cos(a) * 0.08, Math.sin(a) * 0.08);
        path.quadraticCurveTo(
          Math.cos(a + 0.5) * far * 0.6,
          Math.sin(a + 0.5) * far * 0.6,
          Math.cos(a + 0.25) * far,
          Math.sin(a + 0.25) * far,
        );
        line(c, path, dark(colour, 0.35), 0.11);
        line(c, path, i % 3 ? colour : light(colour, 0.3), 0.07);
      }
    },
  },
  {
    alive: '#34b3b8',
    paint(c, colour) {
      // An anemone.
      for (let ring = 3; ring > 0; ring--)
        for (let i = 0; i < ring * 8; i++) {
          const a = (i * Math.PI * 2) / (ring * 8) + ring;
          const far = ring * 0.27;
          stroke(
            c,
            [
              [Math.cos(a) * far * 0.5, Math.sin(a) * far * 0.5],
              [Math.cos(a) * far, Math.sin(a) * far],
            ],
            dark(colour, 0.12 * ring),
            0.09,
          );
          c.fillStyle = light(colour, 0.55);
          c.fill(disc(Math.cos(a) * far, Math.sin(a) * far, 0.06));
        }
      c.fillStyle = dark(colour, 0.4);
      c.fill(disc(0, 0, 0.12));
    },
  },
  {
    alive: '#e2574c',
    paint(c, colour) {
      // A starfish.
      const points: [number, number][] = [];
      for (let i = 0; i < 10; i++) {
        const a = (i * Math.PI) / 5;
        const far = i % 2 ? 0.27 : 0.86;
        points.push([Math.cos(a) * far, Math.sin(a) * far]);
      }
      solid(c, curve(points, 0.7), colour);
      c.fillStyle = light(colour, 0.6);
      for (let i = 0; i < 5; i++)
        for (let k = 1; k < 5; k++)
          c.fill(disc(Math.cos(i * 1.2566) * k * 0.16, Math.sin(i * 1.2566) * k * 0.16, 0.035));
    },
  },
];

/** A stone on the bed. */
export function stone(c: Ctx) {
  solid(
    c,
    curve([
      [-0.8, 0.1],
      [-0.5, -0.56],
      [0.2, -0.66],
      [0.78, -0.2],
      [0.66, 0.44],
      [0, 0.66],
      [-0.6, 0.5],
    ]),
    '#8d9a92',
  );
  stroke(
    c,
    [
      [-0.3, -0.3],
      [0.1, -0.1],
      [0.3, 0.24],
    ],
    'rgb(40 60 62 / 0.4)',
    0.05,
  );
}

/** A palm from above, for the coast. */
export function palm(c: Ctx) {
  for (let i = 0; i < 9; i++) {
    c.save();
    c.rotate(i * 0.698 + 0.2);
    const leaf = curve([
      [0, 0],
      [0.4, -0.17],
      [0.92, 0.04],
      [0.42, 0.13],
    ]);
    solid(c, leaf, i % 2 ? '#3f9a4a' : '#57ad4e', { rim: 0.025 });
    stroke(
      c,
      [
        [0.05, 0],
        [0.84, 0.03],
      ],
      '#cfe08a',
      0.02,
    );
    for (let k = 1; k < 7; k++)
      stroke(
        c,
        [
          [k * 0.13, 0],
          [k * 0.13 + 0.07, k % 2 ? -0.13 : 0.11],
        ],
        'rgb(18 66 38 / 0.5)',
        0.018,
      );
    c.restore();
  }
  for (const [x, y] of [
    [0.08, 0.02],
    [-0.07, 0.07],
    [-0.02, -0.09],
  ] as const)
    solid(c, disc(x, y, 0.09), '#c98f3c', { rim: 0.02 });
}

/** A fisherman's house from above. */
export function house(c: Ctx, roof: string) {
  c.fillStyle = 'rgb(12 28 48 / 0.3)';
  c.fill(round(-0.72, -0.5, 1.6, 1.24, 0.04));
  solid(c, round(-0.84, -0.62, 1.6, 0.62, 0.03), light(roof, 0.12), { rim: 0.03 });
  solid(c, round(-0.84, 0, 1.6, 0.62, 0.03), dark(roof, 0.18), { rim: 0.03 });
  for (let i = 1; i < 12; i++)
    stroke(
      c,
      [
        [-0.84 + i * 0.133, -0.6],
        [-0.84 + i * 0.133, 0.6],
      ],
      'rgb(20 26 36 / 0.22)',
      0.025,
    );
  stroke(
    c,
    [
      [-0.84, 0],
      [0.76, 0],
    ],
    light(roof, 0.5),
    0.05,
  );
}
