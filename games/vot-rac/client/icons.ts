/** The pictures on buttons and pages, painted like everything else. */
import { BAYS, CREATURES, FINDS, HULLS, TRASH, type UpgradeId } from '../server/game/content.js';
import { picture } from './atlas.js';
import { BOATS, helper, PAINT, raft, SHIRTS } from './boats.js';
import { bottle, can, FIND_ART } from './finds.js';
import { LIFE } from './life.js';
import { type Ctx, curve, dark, disc, hat, line, round, solid, stroke } from './paint.js';
import { TRASH_LOOKS } from './trash.js';

const spiral = (c: Ctx, colour: string, width: number) => {
  for (let arm = 0; arm < 3; arm++) {
    c.beginPath();
    for (let t = 0; t <= 1.001; t += 0.05) {
      const a = arm * 2.094 + t * 3.6;
      const r = 0.16 + t * 0.72;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.strokeStyle = colour;
    c.lineWidth = width;
    c.stroke();
  }
};

const UPGRADE_ART: Record<UpgradeId, (c: Ctx) => void> = {
  tank: can,
  thrift(c) {
    const drop = curve(
      [
        [0, -0.9],
        [0.44, -0.2],
        [0.6, 0.3],
        [0, 0.88],
        [-0.6, 0.3],
        [-0.44, -0.2],
      ],
      0.8,
    );
    solid(c, drop, PAINT.yellow, { rim: 0.09 });
    stroke(
      c,
      [
        [0, -0.2],
        [0, 0.46],
      ],
      '#24323c',
      0.15,
    );
    stroke(
      c,
      [
        [-0.24, 0.24],
        [0, 0.48],
        [0.24, 0.24],
      ],
      '#24323c',
      0.15,
    );
  },
  reach(c) {
    stroke(
      c,
      [
        [-0.9, 0.5],
        [-0.3, 0.5],
        [0.06, 0.1],
      ],
      '#24323c',
      0.44,
    );
    stroke(
      c,
      [
        [-0.9, 0.5],
        [-0.3, 0.5],
        [0.06, 0.1],
      ],
      PAINT.green,
      0.32,
    );
    solid(c, disc(0.26, -0.14, 0.54), PAINT.yellow, { rim: 0.09 });
    solid(c, disc(0.26, -0.14, 0.34), '#1d3038', { form: -1, rim: 0 });
  },
  pull(c) {
    solid(c, round(-0.72, -0.26, 1.1, 0.92, 0.12), PAINT.red, { rim: 0.08 });
    solid(c, disc(-0.18, 0.2, 0.3), PAINT.white, { rim: 0.06 });
    stroke(
      c,
      [
        [-0.18, 0.2],
        [-0.02, 0.02],
      ],
      PAINT.red,
      0.08,
    );
    stroke(
      c,
      [
        [-0.4, -0.28],
        [-0.4, -0.72],
        [0.3, -0.72],
      ],
      '#24323c',
      0.2,
    );
    solid(c, round(0.36, 0, 0.5, 0.4, 0.06), '#8c979d', { rim: 0.06 });
  },
  hold(c) {
    solid(c, disc(0, 0, 0.84), PAINT.weave, { form: -0.8, rim: 0 });
    for (let i = -4; i < 5; i++) {
      stroke(
        c,
        [
          [-0.8, i * 0.17],
          [0.8, i * 0.17],
        ],
        'rgb(110 70 26 / 0.5)',
        0.05,
      );
      stroke(
        c,
        [
          [i * 0.17, -0.8],
          [i * 0.17, 0.8],
        ],
        'rgb(110 70 26 / 0.5)',
        0.05,
      );
    }
    c.save();
    c.scale(0.42, 0.42);
    c.translate(-0.7, -0.4);
    TRASH_LOOKS.chai?.paint(c, '#8fd3e8');
    c.translate(1.4, 0.2);
    TRASH_LOOKS.lon?.paint(c, '#d8392f');
    c.translate(-0.7, 1);
    TRASH_LOOKS.dep?.paint(c, '#c79a5a');
    c.restore();
    line(c, disc(0, 0, 0.84), dark(PAINT.blue, 0.5), 0.2);
    line(c, disc(0, 0, 0.84), PAINT.blue, 0.14);
  },
  speed(c) {
    for (const [a, colour] of [
      [0.8, PAINT.wood],
      [2.34, PAINT.wood],
    ] as const) {
      c.save();
      c.rotate(a);
      stroke(
        c,
        [
          [-0.9, 0],
          [0.4, 0],
        ],
        dark(colour, 0.5),
        0.18,
      );
      stroke(
        c,
        [
          [-0.9, 0],
          [0.4, 0],
        ],
        colour,
        0.11,
      );
      solid(
        c,
        curve(
          [
            [0.24, 0],
            [0.42, -0.19],
            [0.92, -0.16],
            [0.96, 0],
            [0.92, 0.16],
            [0.42, 0.19],
          ],
          0.7,
        ),
        PAINT.red,
        { rim: 0.06 },
      );
      stroke(
        c,
        [
          [0.62, -0.14],
          [0.62, 0.14],
        ],
        PAINT.white,
        0.1,
      );
      c.restore();
    }
  },
  price(c) {
    solid(c, round(-0.8, -0.6, 1.6, 1.2, 0.12), '#8fc4d8', { rim: 0.08 });
    for (const [x, y, colour] of [
      [-0.5, -0.3, '#d8392f'],
      [0.1, -0.36, '#f4c02f'],
      [0.5, 0.1, '#2f9f6a'],
      [-0.2, 0.22, '#fbf7e9'],
      [-0.6, 0.34, '#4f93b8'],
      [0.3, 0.42, '#e8545a'],
    ] as const) {
      c.fillStyle = colour;
      c.fill(
        curve(
          [
            [x - 0.2, y],
            [x, y - 0.15],
            [x + 0.2, y + 0.04],
            [x, y + 0.14],
          ],
          0.4,
        ),
      );
    }
    for (const x of [-0.3, 0.3])
      stroke(
        c,
        [
          [x, -0.58],
          [x, 0.58],
        ],
        '#24323c',
        0.1,
      );
  },
  swirl(c) {
    c.fillStyle = '#17708a';
    c.fill(disc(0, 0, 0.94));
    spiral(c, '#7fdde0', 0.24);
    spiral(c, '#f4fffb', 0.12);
    c.fillStyle = '#0d3a4c';
    c.fill(disc(0, 0, 0.15));
  },
  fleet: (c) => helper(c, SHIRTS[0] ?? '#d8392f'),
  crew: (c) => hat(c, 0, 0, 0.84),
};

const once = new Map<string, string>();
const kept = (key: string, paint: (c: Ctx) => void, side = 112, room = 1.08) => {
  let src = once.get(key);
  if (!src) {
    src = picture(paint, side, room);
    once.set(key, src);
  }
  return src;
};

export const upgradePicture = (id: UpgradeId) => kept(`up:${id}`, UPGRADE_ART[id]);
export const hullPicture = (i: number) =>
  kept(
    `hull:${i}`,
    (c) => {
      c.rotate(i < 2 ? -Math.PI / 2 : -0.1);
      BOATS[i]?.paint(c);
    },
    240,
  );
export const creaturePicture = (i: number) =>
  kept(
    `life:${i}`,
    (c) => {
      const life = LIFE[CREATURES[i]?.id ?? ''];
      c.rotate(life?.way === 'crawl' ? 0 : -0.35);
      life?.paint(c);
    },
    200,
  );
export const findPicture = (i: number) =>
  kept(`find:${i}`, (c) => FIND_ART[FINDS[i]?.id ?? '']?.(c), 180);
export const raftPicture = () => kept('raft', raft, 300);
export const bottlePicture = () =>
  kept(
    'bottle',
    (c) => {
      c.rotate(-0.6);
      bottle(c);
    },
    160,
  );
export const trashPicture = (kind: number) => {
  const look = TRASH_LOOKS[TRASH[kind]?.id ?? ''];
  return kept(`trash:${kind}`, (c) => look?.paint(c, look.looks[0] ?? '#fff'));
};

export const canPicture = () => kept('can', can);

/** The three pages of the yard. */
export const doorPicture = (door: 'shop' | 'chart' | 'book') =>
  kept(
    `door:${door}`,
    (c) => {
      if (door === 'shop') {
        c.rotate(-0.6);
        BOATS[2]?.paint(c);
        c.rotate(0.6);
        solid(c, disc(0.52, 0.52, 0.4), PAINT.yellow, { rim: 0.07 });
        stroke(
          c,
          [
            [0.52, 0.76],
            [0.52, 0.32],
            [0.36, 0.48],
          ],
          '#24323c',
          0.11,
        );
        stroke(
          c,
          [
            [0.52, 0.32],
            [0.68, 0.48],
          ],
          '#24323c',
          0.11,
        );
      } else if (door === 'chart') {
        solid(
          c,
          curve(
            [
              [-0.86, -0.56],
              [-0.3, -0.72],
              [0.3, -0.54],
              [0.86, -0.7],
              [0.86, 0.56],
              [0.3, 0.72],
              [-0.3, 0.54],
              [-0.86, 0.7],
            ],
            0.05,
          ),
          '#f4e6be',
          { rim: 0.07 },
        );
        for (const x of [-0.3, 0.3])
          stroke(
            c,
            [
              [x, -0.6],
              [x, 0.6],
            ],
            'rgb(120 90 40 / 0.35)',
            0.05,
          );
        c.fillStyle = '#5fc0c4';
        c.fill(
          curve([
            [-0.7, 0],
            [-0.4, -0.3],
            [0, -0.1],
            [0.1, 0.3],
            [-0.4, 0.4],
          ]),
        );
        c.setLineDash([0.12, 0.12]);
        stroke(
          c,
          [
            [-0.5, 0.24],
            [-0.1, 0],
            [0.24, 0.24],
            [0.56, -0.24],
          ],
          PAINT.red,
          0.09,
        );
        c.setLineDash([]);
        stroke(
          c,
          [
            [0.42, -0.4],
            [0.7, -0.1],
          ],
          PAINT.red,
          0.12,
        );
        stroke(
          c,
          [
            [0.7, -0.4],
            [0.42, -0.1],
          ],
          PAINT.red,
          0.12,
        );
      } else {
        solid(c, round(-0.76, -0.84, 1.5, 1.7, 0.1), PAINT.green, { rim: 0.07 });
        solid(c, round(-0.76, -0.84, 0.26, 1.7, 0.08), dark(PAINT.green, 0.3), { rim: 0 });
        c.save();
        c.translate(0.14, -0.08);
        c.scale(0.56, 0.56);
        c.rotate(-0.8);
        LIFE.rua?.paint(c);
        c.restore();
      }
    },
    120,
  );

/** How many bays the chart draws in full before the open sea. */
export const NAMED = BAYS.length;
export const HULL_COUNT = HULLS.length;
