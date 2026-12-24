/** The six floors, and what stands on them, painted once for the window. */
import { type Block, MAP, NEST, ZONES } from '../server/game/content.js';
import type { Layout } from './layout.js';
import {
  body,
  type Ctx,
  canvasOf,
  casting,
  curve,
  type Dye,
  dice,
  disc,
  gloss,
  line,
  lump,
  oval,
  setLight,
  slab,
  specks,
} from './paint.js';

/** The floor goes on past the map, to the window's edges. */
const FAR = { x: 1500, y: 1500 };

const mixed = (roll: () => number, colors: readonly string[]) =>
  colors[Math.floor(roll() * colors.length)] as string;

/** Fine grain over everything, so that no surface is flat. */
function dust(c: Ctx, seed: number, n: number, colors: readonly string[], size: number) {
  const roll = dice(seed);
  for (let i = 0; i < n; i++) {
    c.fillStyle = mixed(roll, colors);
    const s = size * (0.4 + roll());
    c.fillRect(roll() * 1900 - 350, roll() * 1500 - 430, s, s);
  }
}

/** Square tiles with sunk joints. `paint` fills one around its middle. */
function tiles(
  c: Ctx,
  size: number,
  joint: string,
  paint: (x: number, y: number, roll: () => number, i: number, j: number) => void,
) {
  const roll = dice(size);
  c.fillStyle = joint;
  c.fillRect(-FAR.x, -FAR.y, FAR.x * 3, FAR.y * 3);
  for (let j = -4; j * size < MAP.h + 520; j++)
    for (let i = -4; i * size < MAP.w + 460; i++) {
      c.save();
      c.translate((i + 0.5) * size, (j + 0.5) * size);
      paint((i + 0.5) * size, (j + 0.5) * size, roll, i, j);
      c.restore();
    }
}

const kitchen = (c: Ctx) => {
  tiles(c, 200, '#8fa39b', (_x, _y, roll) => {
    const tone = roll();
    const tile = slab(-97, -97, 194, 194, 5);
    const g = c.createLinearGradient(-97, -97, 97, 97);
    g.addColorStop(0, tone > 0.5 ? '#eef3ea' : '#e6eee6');
    g.addColorStop(1, tone > 0.5 ? '#d3dfd4' : '#cbd9d0');
    c.fillStyle = g;
    c.fill(tile);
    c.save();
    c.clip(tile);
    // Clouds in the glaze.
    for (let i = 0; i < 7; i++) {
      c.fillStyle = roll() > 0.5 ? 'rgba(255,255,255,.1)' : 'rgba(150,180,166,.06)';
      c.fill(lump(roll() * 200 - 100, roll() * 200 - 100, 20 + roll() * 50, 0.4, i + tone * 99, 8));
    }
    c.restore();
    line(c, 'rgba(255,255,255,.9)', 2, -93, 92, -93, -93, 92, -93);
    line(c, 'rgba(90,116,104,.35)', 2, -92, 95, 95, 95, 95, -92);
  });
  dust(c, 3, 1500, ['rgba(120,96,64,.25)', 'rgba(255,255,255,.4)'], 2.4);
};

const underTable = (c: Ctx) => {
  tiles(c, 160, '#6e3f2a', (_x, _y, roll) => {
    const tile = slab(-76, -76, 152, 152, 4);
    const [a, b] = mixed(roll, [
      '#e29a70|#c97a50',
      '#d98e64|#be6e47',
      '#e8a57c|#cf8259',
      '#d5875d|#b96a44',
    ]).split('|') as [string, string];
    const g = c.createLinearGradient(-76, -76, 76, 76);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    c.fillStyle = g;
    c.fill(tile);
    c.save();
    c.clip(tile);
    specks(c, roll() * 9999, 26, 100, ['rgba(96,40,20,.28)', 'rgba(255,210,170,.25)'], [1, 3.4]);
    c.restore();
    line(c, 'rgba(255,220,190,.4)', 2, -73, 72, -73, -73, 72, -73);
  });
  // The table's own shade over the middle of the room.
  c.fillStyle = 'rgba(52,18,14,.2)';
  c.fillRect(330, 82, 640, 480);
  c.fillStyle = 'rgba(52,18,14,.1)';
  c.fillRect(318, 70, 664, 504);
  dust(c, 5, 1300, ['rgba(70,26,12,.3)', 'rgba(255,226,190,.35)'], 2.2);
};

const livingRoom = (c: Ctx) => {
  const roll = dice(41);
  c.fillStyle = '#8a5a30';
  c.fillRect(-FAR.x, -FAR.y, FAR.x * 3, FAR.y * 3);
  for (let j = -6; j < 16; j++) {
    let x = -420 - roll() * 300;
    while (x < 1700) {
      const w = 330 + roll() * 260;
      const plank = slab(x + 1.4, j * 68 + 1.4, w - 2.8, 65.2, 2);
      const [a, b] = mixed(roll, [
        '#dfae70|#cb9656',
        '#d6a262|#bf874a',
        '#e6b87c|#d29f61',
        '#cd985a|#b67d43',
      ]).split('|') as [string, string];
      const g = c.createLinearGradient(0, j * 68, 0, j * 68 + 66);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      c.fillStyle = g;
      c.fill(plank);
      c.save();
      c.clip(plank);
      const bend = roll() * 30;
      for (let i = 0; i < 11; i++) {
        const y = j * 68 + 3 + i * 6.2;
        c.strokeStyle = `rgba(116,66,24,${0.1 + roll() * 0.2})`;
        c.lineWidth = 0.8 + roll() * 1.3;
        c.beginPath();
        c.moveTo(x, y);
        c.bezierCurveTo(x + w * 0.3, y - bend * 0.3, x + w * 0.6, y + bend * 0.4, x + w, y + 2);
        c.stroke();
      }
      if (roll() > 0.62) {
        const kx = x + 40 + roll() * (w - 80);
        const ky = j * 68 + 20 + roll() * 26;
        for (let k = 4; k > 0; k--) {
          c.strokeStyle = 'rgba(104,54,18,.4)';
          c.lineWidth = 1.4;
          c.stroke(oval(kx, ky, k * 5, k * 2.6));
        }
        c.fillStyle = 'rgba(84,40,12,.6)';
        c.fill(oval(kx, ky, 5, 3));
      }
      c.restore();
      line(c, 'rgba(255,232,190,.4)', 1.4, x + 3, j * 68 + 2.6, x + w - 3, j * 68 + 2.6);
      x += w;
    }
  }
  // Late sun through the window bars.
  c.fillStyle = 'rgba(255,240,190,.22)';
  for (let i = 0; i < 4; i++)
    c.fill(
      curve(
        `M${560 + i * 120} -300 L${650 + i * 120} -300 L${250 + i * 120} 900 L${160 + i * 120} 900 Z`,
      ),
    );
  dust(c, 8, 900, ['rgba(255,246,220,.4)', 'rgba(90,50,20,.25)'], 2.2);
};

const yard = (c: Ctx) => {
  const roll = dice(52);
  c.fillStyle = '#8d8067';
  c.fillRect(-FAR.x, -FAR.y, FAR.x * 3, FAR.y * 3);
  // Bricks in a herringbone: pairs of 2 by 1, turned about.
  const s = 52;
  c.save();
  c.translate(600, 320);
  c.rotate(Math.PI / 4);
  for (let j = -26; j < 26; j++)
    for (let i = -26; i < 26; i++) {
      const k = (((i - j) % 4) + 4) % 4;
      if (k !== 0 && k !== 3) continue;
      const lying = k === 0;
      const [x, y, w, h] = lying ? [i * s, j * s, s * 2, s] : [i * s, j * s, s, s * 2];
      if (Math.hypot(x, y) > 1050) continue;
      const brick = slab(x + 2.2, y + 2.2, w - 4.4, h - 4.4, 5);
      const [a, b] = mixed(roll, [
        '#dcc2a4|#c4a585',
        '#d2b494|#b99775',
        '#e4cdb2|#cbaf90',
        '#cfa88c|#b58a6e',
        '#d9c4ae|#bda48b',
      ]).split('|') as [string, string];
      const g = c.createLinearGradient(x, y, x + w * 0.5, y + h);
      g.addColorStop(0, a);
      g.addColorStop(1, b);
      c.fillStyle = g;
      c.fill(brick);
      c.save();
      c.translate(x + w / 2, y + h / 2);
      specks(
        c,
        roll() * 9999,
        10,
        40,
        ['rgba(90,40,24,.3)', 'rgba(255,226,200,.28)'],
        [1, 3.2],
        0.6,
      );
      c.restore();
    }
  c.restore();
  // Moss in the joints and leaves that fell.
  for (let i = 0; i < 210; i++) {
    const x = roll() * 1900 - 350;
    const y = roll() * 1400 - 400;
    const near = Math.min(1, Math.abs(y - 320) / 420);
    if (roll() > 0.2 + near * 0.8) continue;
    c.fillStyle = mixed(roll, [
      'rgba(110,140,58,.5)',
      'rgba(84,116,46,.45)',
      'rgba(140,164,80,.4)',
    ]);
    c.fill(lump(x, y, 4 + roll() * 15, 0.45, i, 7));
  }
  for (const [x, y, a, dye] of [
    [250, 560, 0.5, ['#f0c65a', '#c98a26', '#7e4d10']],
    [980, 300, 2.2, ['#c9a14c', '#96652a', '#553312']],
    [330, 60, 4, ['#b9cf62', '#7f9a34', '#465a18']],
    [1150, 330, 1.1, ['#f0c65a', '#c98a26', '#7e4d10']],
    [700, 610, 3.4, ['#b9cf62', '#7f9a34', '#465a18']],
  ] as [number, number, number, Dye][])
    leaf(c, x, y, a, 1, dye);
  dust(c, 12, 1300, ['rgba(70,40,24,.3)', 'rgba(255,240,214,.35)'], 2.4);
};

function leaf(c: Ctx, x: number, y: number, turn: number, size: number, dye: Dye) {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(size, size);
  casting(c, 6, 4, 5, 0.4, () =>
    body(c, curve('M-34 0 C-18 -19 14 -17 36 0 C14 17 -18 19 -34 0 Z'), 0, 0, 32, dye),
  );
  line(c, 'rgba(60,34,8,.5)', 1.6, -44, 2, -30, 0, 33, 0);
  for (let i = -2; i < 3; i++)
    for (const s of [-1, 1]) line(c, 'rgba(60,34,8,.3)', 1, i * 11 - 4, 0, i * 11 + 6, 10 * s);
  c.restore();
}

const counter = (c: Ctx) => {
  // Speckled stone, with a wooden board's edge out of sight.
  const g = c.createLinearGradient(0, -200, 1200, 840);
  g.addColorStop(0, '#d9dedd');
  g.addColorStop(0.5, '#c5cdce');
  g.addColorStop(1, '#b2bdc0');
  c.fillStyle = g;
  c.fillRect(-FAR.x, -FAR.y, FAR.x * 3, FAR.y * 3);
  const roll = dice(99);
  for (let i = 0; i < 60; i++) {
    c.fillStyle = roll() > 0.5 ? 'rgba(255,255,255,.07)' : 'rgba(110,130,136,.05)';
    c.fill(lump(roll() * 1800 - 300, roll() * 1300 - 330, 40 + roll() * 110, 0.4, i, 9));
  }
  for (let i = 0; i < 5200; i++) {
    c.fillStyle = mixed(roll, [
      'rgba(74,88,94,.5)',
      'rgba(255,255,255,.8)',
      'rgba(150,120,100,.45)',
      'rgba(110,124,130,.45)',
      'rgba(38,48,54,.45)',
    ]);
    const s = 0.9 + roll() ** 3 * 5;
    c.beginPath();
    c.ellipse(roll() * 1900 - 350, roll() * 1500 - 430, s, s * 0.7, roll() * 3, 0, 7);
    c.fill();
  }
  // Flour someone spilt.
  for (let i = 0; i < 26; i++) {
    c.fillStyle = 'rgba(255,253,246,.2)';
    c.fill(lump(1080 + roll() * 150, 390 + roll() * 170, 18 + roll() * 44, 0.4, i + 70, 9));
  }
};

const mat = (c: Ctx) => {
  c.fillStyle = '#e3cd92';
  c.fillRect(-FAR.x, -FAR.y, FAR.x * 3, FAR.y * 3);
  const roll = dice(7);
  // Sedge laid across, bound by the warp.
  for (let y = -450; y < 1100; y += 7) {
    c.fillStyle = mixed(roll, ['#ecd9a2', '#e2ca8c', '#d9bf80', '#e8d298', '#dfc688']);
    c.fillRect(-400, y, 2100, 6);
    c.fillStyle = 'rgba(120,84,30,.22)';
    c.fillRect(-400, y + 5.6, 2100, 1.4);
  }
  // Red woven flowers and borders, as on a wedding mat.
  const red = '#c23a30';
  const weave = (paint: () => void) => {
    c.save();
    paint();
    c.restore();
  };
  weave(() => {
    c.fillStyle = red;
    for (const y of [-70, 700]) {
      c.fillRect(-400, y, 2100, 14);
      c.fillRect(-400, y + 24, 2100, 6);
    }
    for (let i = -4; i < 20; i++)
      for (const y of [-34, 672]) {
        c.fillStyle = i % 2 ? '#3f7f4c' : red;
        c.fill(curve(`M${i * 84} ${y - 20} l20 20 l-20 20 l-20 -20 Z`));
      }
    for (const [x, y] of [
      [190, 130],
      [190, 510],
      [600, 320],
      [1010, 130],
      [1010, 510],
    ] as const) {
      c.save();
      c.translate(x, y);
      for (let i = 0; i < 8; i++) {
        c.rotate(Math.PI / 4);
        c.fillStyle = i % 2 ? red : '#d9612f';
        c.fill(curve('M14 0 C28 -18 52 -16 62 0 C52 16 28 18 14 0 Z'));
      }
      c.fillStyle = '#3f7f4c';
      c.fill(disc(0, 0, 13));
      c.restore();
    }
  });
  c.fillStyle = 'rgba(236,214,154,.34)';
  for (let y = -450; y < 1100; y += 14) c.fillRect(-400, y, 2100, 3.4);
  for (let x = -400; x < 1700; x += 34) {
    c.fillStyle = 'rgba(122,86,34,.3)';
    c.fillRect(x, -450, 1.8, 1600);
    c.fillStyle = 'rgba(255,244,206,.4)';
    c.fillRect(x + 1.8, -450, 1.2, 1600);
  }
};

export const FLOORS = [kitchen, underTable, livingRoom, yard, counter, mat];

const WOOD: Dye = ['#c98b52', '#8a5228', '#472410'];

/** What stands on the floor, by the `art` of a `Block`. */
const STUFF: Record<string, (c: Ctx, b: Required<Block>, i: number) => void> = {
  chai(c, { x, y, r }) {
    casting(c, 26, 26, 30, 0.45, () =>
      body(c, disc(x, y, r), x, y, r, ['#c4703a', '#6d2a10', '#2c0e05']),
    );
    c.strokeStyle = 'rgba(255,214,170,.5)';
    c.lineWidth = 3;
    c.stroke(disc(x, y, r * 0.86));
    casting(c, 10, 8, 9, 0.5, () =>
      body(c, disc(x, y, r * 0.48), x, y, r * 0.48, ['#ff8a6a', '#d3321f', '#7a100a']),
    );
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2;
      line(
        c,
        'rgba(110,12,8,.5)',
        2,
        x + Math.cos(a) * r * 0.4,
        y + Math.sin(a) * r * 0.4,
        x + Math.cos(a) * r * 0.47,
        y + Math.sin(a) * r * 0.47,
      );
    }
    c.fillStyle = '#ffe9b8';
    c.fill(disc(x, y, r * 0.24));
    c.fillStyle = '#d3321f';
    c.fill(curve(`M${x - 9} ${y + 1} q9 -11 18 0 q-9 11 -18 0 Z`));
    gloss(c, x - r * 0.55, y - r * 0.6, 20, 7, -0.7, 0.8);
  },
  nuoc(c, { x, y, r }, i) {
    const pool = lump(x, y, r * 1.03, 0.07, i + 5, 11);
    casting(c, 7, 3, 4, 0.4, () => {
      c.fillStyle = 'rgba(150,196,206,.6)';
      c.fill(pool);
    });
    c.save();
    c.clip(pool);
    const g = c.createLinearGradient(x - r, y - r, x + r, y + r);
    g.addColorStop(0, 'rgba(236,250,252,.7)');
    g.addColorStop(0.45, 'rgba(140,196,210,.12)');
    g.addColorStop(1, 'rgba(40,110,132,.42)');
    c.fillStyle = g;
    c.fill(pool);
    c.lineWidth = 7;
    c.strokeStyle = 'rgba(30,86,106,.35)';
    c.stroke(pool);
    c.translate(3, 4);
    c.lineWidth = 3;
    c.strokeStyle = 'rgba(255,255,255,.85)';
    c.stroke(pool);
    c.restore();
    gloss(c, x - r * 0.35, y - r * 0.42, r * 0.36, r * 0.13, -0.6, 1);
    gloss(c, x + r * 0.4, y + r * 0.45, r * 0.18, r * 0.06, -0.6, 0.7);
  },
  hu(c, { x, y, r }) {
    casting(c, 20, 18, 22, 0.42, () =>
      body(c, disc(x, y, r), x, y, r, ['#ffffff', '#e7e4d8', '#a5a294']),
    );
    c.strokeStyle = '#3568a8';
    c.lineWidth = 4;
    c.stroke(disc(x, y, r * 0.84));
    body(c, disc(x, y, r * 0.7), x, y, r * 0.7, ['#8d959b', '#d9dee0', '#ffffff'], 0);
    c.save();
    c.clip(disc(x, y, r * 0.66));
    c.fillStyle = '#fbfbf7';
    c.fill(disc(x, y, r * 0.66));
    c.translate(x, y);
    specks(c, 5, 190, r * 0.66, ['#ffffff', '#dfe3e4', '#c5ccd0'], [1, 2.8]);
    c.restore();
    c.strokeStyle = 'rgba(70,84,92,.4)';
    c.lineWidth = 5;
    c.beginPath();
    c.arc(x, y, r * 0.66, Math.PI * 0.95, Math.PI * 1.75);
    c.stroke();
  },
  nap(c, { x, y, r }) {
    const cap = new Path2D();
    for (let i = 0; i < 42; i++) {
      const a = (i / 42) * Math.PI * 2;
      const k = r * (i % 2 ? 1 : 0.92);
      if (i) cap.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
      else cap.moveTo(x + k, y);
    }
    cap.closePath();
    casting(c, 10, 8, 10, 0.45, () => body(c, cap, x, y, r, ['#8fe0a4', '#2b9a55', '#0f5229']));
    c.fillStyle = '#f7f2dd';
    c.fill(disc(x, y, r * 0.6));
    c.fillStyle = '#c92a24';
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const k = r * (i % 2 ? 0.2 : 0.48);
      c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
    c.fill();
    gloss(c, x - r * 0.4, y - r * 0.45, 12, 4, -0.7, 0.7);
  },
  chan(c, { x, y, r }) {
    const k = r * 1.62;
    const leg = slab(x - k / 2, y - k / 2, k, k, 9);
    casting(c, 30, 34, 38, 0.55, () => body(c, leg, x, y, r, WOOD));
    c.save();
    c.clip(leg);
    for (let i = 1; i < 7; i++) {
      c.strokeStyle = 'rgba(60,26,8,.35)';
      c.lineWidth = 1.6;
      c.stroke(oval(x + 5, y + 4, i * 6, i * 5));
    }
    c.restore();
  },
  ghe(c, { x, y, r }) {
    casting(c, 22, 24, 28, 0.5, () =>
      body(c, disc(x, y, r), x, y, r, ['#f0705a', '#b8281c', '#5e0c08']),
    );
    body(c, disc(x, y, r * 0.55), x, y, r * 0.55, ['#4d0f0a', '#350806', '#1c0302'], 0);
  },
  dep(c, { x, y, x2, y2 }) {
    along(c, x, y, x2, y2, (long) => {
      const sole = curve(
        `M${-34} 0 C-36 -30 -8 -36 20 -28 C50 -22 74 -34 ${long + 4} -33 C${long + 36} -30 ${long + 38} 26 ${long + 6} 32 C76 36 50 22 20 28 C-10 34 -34 28 -34 0 Z`,
      );
      casting(c, 14, 10, 13, 0.45, () =>
        body(c, sole, long / 2, 0, 74, ['#ffe08a', '#e6a82a', '#96600c']),
      );
      c.strokeStyle = 'rgba(120,74,8,.5)';
      c.lineWidth = 3;
      c.stroke(sole);
      casting(c, 6, 4, 6, 0.5, () => {
        for (const s of [-1, 1]) {
          c.strokeStyle = '#2d6f9f';
          c.lineWidth = 13;
          c.lineCap = 'round';
          c.stroke(
            new Path2D(
              `M${long - 6} 0 C${long - 24} ${10 * s} ${long - 48} ${20 * s} ${long - 62} ${29 * s}`,
            ),
          );
        }
      });
      body(c, disc(long - 4, 0, 8), long - 4, 0, 8, ['#8ccdf0', '#2d6f9f', '#123c5c']);
    });
  },
  xe(c, { x, y, x2, y2 }) {
    along(c, x, y, x2, y2, (long) => {
      const m = long / 2;
      for (const wx of [m - 46, m + 44])
        for (const s of [-1, 1])
          casting(c, 8, 8, 9, 0.5, () =>
            body(c, slab(wx - 17, s > 0 ? 30 : -46, 34, 16, 6), wx, 38 * s, 15, [
              '#5d5d64',
              '#2a2a30',
              '#0f0f12',
            ]),
          );
      const car = curve(
        `M${m - 84} -26 C${m - 84} -40 ${m - 70} -42 ${m - 50} -42 L${m + 52} -40 C${m + 82} -38 ${m + 88} -20 ${m + 88} 0 C${m + 88} 20 ${m + 82} 38 ${m + 52} 40 L${m - 50} 42 C${m - 70} 42 ${m - 84} 40 ${m - 84} 26 Z`,
      );
      casting(c, 18, 14, 18, 0.45, () => body(c, car, m, 0, 82, ['#ff8d6e', '#de3a24', '#82140b']));
      c.fillStyle = '#fff2d6';
      c.fillRect(m - 82, -8, 168, 16);
      body(c, slab(m - 44, -29, 68, 58, 13), m - 10, 0, 40, ['#d6f0f7', '#6fa9bf', '#234c60']);
      body(c, slab(m - 30, -26, 38, 52, 9), m - 10, 0, 34, ['#ff9e80', '#e2442d', '#94190e']);
      for (const s of [-1, 1])
        body(c, oval(m + 80, 26 * s, 6, 9), m + 80, 26 * s, 8, ['#fffbe0', '#ffe27a', '#c08d1c']);
      gloss(c, m + 44, -24, 24, 5, 0.05, 0.7);
    });
  },
  dieukhien(c, { x, y, x2, y2 }) {
    along(c, x, y, x2, y2, (long) => {
      const box = slab(-30, -30, long + 60, 60, 18);
      casting(c, 14, 11, 14, 0.5, () =>
        body(c, box, long / 2, 0, 90, ['#6c6f78', '#33353d', '#15161a']),
      );
      body(c, disc(long + 6, 0, 10), long + 6, 0, 10, ['#ff8f78', '#d93423', '#7c0f08']);
      for (let i = 0; i < 6; i++)
        for (const k of [-14, 0, 14])
          body(c, disc(i * 17 - 6, k, 5.6), i * 17 - 6, k, 5.6, ['#ffffff', '#c9ccd2', '#7e828b']);
      body(c, oval(long - 28, 0, 13, 20), long - 28, 0, 18, ['#9aa0aa', '#565a64', '#26282e']);
    });
  },
  bong(c, { x, y, r }) {
    casting(c, 24, 18, 24, 0.5, () =>
      body(c, disc(x, y, r), x, y, r, ['#ffffff', '#f3f0ea', '#a9a398']),
    );
    c.save();
    c.clip(disc(x, y, r));
    const five = (px: number, py: number, k: number, a: number) => {
      c.beginPath();
      for (let i = 0; i < 5; i++) {
        const t = a + (i / 5) * Math.PI * 2;
        c.lineTo(px + Math.cos(t) * k, py + Math.sin(t) * k);
      }
      c.closePath();
      c.fillStyle = '#2f3440';
      c.fill();
    };
    five(x - 3, y - 3, r * 0.36, -0.3);
    for (let i = 0; i < 5; i++) {
      const a = -0.3 + (i / 5) * Math.PI * 2;
      const [ax, ay] = [Math.cos(a), Math.sin(a)];
      line(
        c,
        '#3a3f4b',
        2,
        x + ax * r * 0.36,
        y + ay * r * 0.36,
        x + ax * r * 0.7,
        y + ay * r * 0.7,
      );
      five(x + ax * r * 0.97, y + ay * r * 0.97, r * 0.3, a + Math.PI);
    }
    c.restore();
    gloss(c, x - r * 0.4, y - r * 0.5, 16, 7, -0.7, 0.9);
  },
  but(c, { x, y, x2, y2 }) {
    along(c, x, y, x2, y2, (long) => {
      casting(c, 7, 6, 8, 0.45, () => {
        body(c, slab(0, -10, long, 20, 2), long / 2, 0, 80, ['#ffe27a', '#f0b020', '#a86c08']);
        body(c, curve(`M${long} -10 L${long + 28} 0 L${long} 10 Z`), long + 8, 0, 12, [
          '#ffe9c4',
          '#e3bd86',
          '#a97f46',
        ]);
      });
      c.fillStyle = '#3d2a1a';
      c.fill(curve(`M${long + 18} -3.6 L${long + 28} 0 L${long + 18} 3.6 Z`));
      c.fillStyle = 'rgba(255,248,200,.6)';
      c.fillRect(0, -6, long, 3);
      c.fillStyle = 'rgba(130,80,6,.35)';
      c.fillRect(0, 4, long, 3);
      body(c, slab(-22, -11, 16, 22, 6), -14, 0, 11, ['#ffb0ae', '#e2706e', '#a23c3c']);
      c.fillStyle = '#b9bec4';
      c.fillRect(-8, -10.5, 11, 21);
    });
  },
  chau(c, { x, y, r }) {
    casting(c, 34, 26, 32, 0.5, () =>
      body(c, disc(x, y, r), x, y, r, ['#efa77f', '#c2663d', '#73310f']),
    );
    body(c, disc(x, y, r * 0.82), x, y, r * 0.82, ['#3d2416', '#4b2d1b', '#6d4428'], 0);
    c.save();
    c.translate(x, y);
    specks(c, 6, 90, r * 0.78, ['#2e1a0f', '#75502f', '#a07a4e'], [1.6, 4]);
    c.restore();
    const roll = dice(23);
    for (let i = 0; i < 15; i++) {
      const a = i * 2.4;
      const d = 18 + (i % 5) * 9;
      leaf(
        c,
        x + Math.cos(a) * d,
        y + Math.sin(a) * d,
        a,
        0.72 + roll() * 0.4,
        i % 3 ? ['#a8d068', '#5f9434', '#2b5516'] : ['#c6e07e', '#7fae42', '#3f691c'],
      );
    }
    for (const [dx, dy] of [
      [8, -12],
      [-26, 18],
      [30, 24],
    ] as const) {
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        body(
          c,
          oval(x + dx + Math.cos(a) * 8, y + dy + Math.sin(a) * 8, 8, 6, a),
          x + dx,
          y + dy,
          13,
          ['#ffd0e2', '#ee5f96', '#a5255a'],
        );
      }
      c.fillStyle = '#ffe07a';
      c.fill(disc(x + dx, y + dy, 4));
    }
  },
  da(c, { x, y, r }, i) {
    casting(c, 16, 12, 15, 0.45, () =>
      body(c, lump(x, y, r, 0.1, i + 20, 9), x, y, r, ['#e2ded4', '#a8a397', '#5f5b52']),
    );
    c.save();
    c.translate(x, y);
    specks(c, i, 34, r * 0.75, ['rgba(70,66,58,.3)', 'rgba(255,255,250,.4)'], [1, 2.6]);
    c.restore();
  },
  choi(c, { x, y, x2, y2 }) {
    along(c, x, y, x2, y2, (long) => {
      casting(c, 10, 8, 10, 0.45, () => {
        line(c, '#b88a4c', 17, 40, 0, long + 330, 0);
        line(c, '#e4be80', 7, 40, -4, long + 330, -4);
      });
      const roll = dice(31);
      for (let i = 0; i < 90; i++) {
        const a = (roll() - 0.5) * 0.62;
        line(
          c,
          mixed(roll, ['#d9b25e', '#b98a38', '#f0d184', '#9c7028']),
          2.2,
          62,
          a * 26,
          62 - Math.cos(a) * 100,
          Math.sin(a) * 100,
        );
      }
      for (const k of [44, 54, 64]) line(c, '#b53326', 4, k, -14, k, 14);
    });
  },
  dao(c, { x, y, x2, y2 }) {
    along(c, x, y, x2, y2, (long) => {
      const blade = curve(
        `M70 -30 L${long + 10} -26 C${long + 26} -14 ${long + 26} 12 ${long + 8} 24 L70 26 Z`,
      );
      casting(c, 10, 7, 9, 0.45, () =>
        body(c, blade, long / 2 + 40, 0, 110, ['#ffffff', '#cfd6da', '#84919a']),
      );
      c.fillStyle = 'rgba(255,255,255,.7)';
      c.fill(curve(`M70 14 L${long + 12} 13 L${long + 8} 24 L70 26 Z`));
      c.fillStyle = 'rgba(96,110,120,.35)';
      c.fill(curve(`M160 -28 L190 -28 L160 22 L130 22 Z`));
      casting(c, 10, 7, 9, 0.45, () => body(c, slab(-24, -17, 98, 34, 11), 24, 0, 50, WOOD));
      for (const k of [0, 28, 56])
        body(c, disc(k - 4, 0, 4.6), k - 4, 0, 4.6, ['#fff3cc', '#cfa94e', '#7d5a16']);
    });
  },
  bat(c, { x, y, r }) {
    casting(c, 20, 15, 19, 0.42, () =>
      body(c, disc(x, y, r), x, y, r, ['#ffffff', '#f1efe8', '#a9a89f']),
    );
    c.strokeStyle = '#2f5fa6';
    c.lineWidth = r * 0.05;
    c.stroke(disc(x, y, r * 0.93));
    const g = c.createRadialGradient(x + r * 0.2, y + r * 0.24, r * 0.1, x, y, r * 0.85);
    g.addColorStop(0, '#fdfcf8');
    g.addColorStop(0.6, '#e6e4da');
    g.addColorStop(1, '#bdbbb0');
    c.fillStyle = g;
    c.fill(disc(x, y, r * 0.85));
    // Dipping sauce with chilli.
    body(
      c,
      disc(x + 2, y + 3, r * 0.6),
      x + 2,
      y + 3,
      r * 0.6,
      ['#ffc766', '#d97a1c', '#96420a'],
      0.4,
    );
    c.save();
    c.translate(x + 2, y + 3);
    specks(c, 9, 15, r * 0.5, ['#d3261b', '#f04a2c', '#fff3d2'], [r * 0.03, r * 0.075]);
    c.restore();
    gloss(c, x - r * 0.2, y - r * 0.24, r * 0.2, r * 0.07, -0.6, 0.85);
  },
  dua(c, { x, y, x2, y2 }) {
    along(c, x, y, x2, y2, (long) => {
      for (const s of [-1, 1])
        casting(c, 5, 4, 5, 0.45, () =>
          body(
            c,
            curve(`M0 ${s * 6 - 4} L${long} ${s * 9 - 3} L${long} ${s * 9 + 3} L0 ${s * 6 + 4} Z`),
            long / 2,
            s * 7,
            90,
            ['#d98a5a', '#8c3b1e', '#4a1509'],
          ),
        );
    });
  },
};

/** Paints with x running from one end of a rod to the other. */
function along(
  c: Ctx,
  x: number,
  y: number,
  x2: number,
  y2: number,
  paint: (long: number) => void,
) {
  c.save();
  c.translate(x, y);
  c.rotate(Math.atan2(y2 - y, x2 - x));
  paint(Math.hypot(x2 - x, y2 - y));
  c.restore();
}

/** Tall things hide what is carried past under them. */
export const TALL = new Set(['chan', 'ghe', 'chai', 'chau']);

/** One place, `dpr` dots to a pixel, as large as the window. */
export function paintFloor(zone: number, layout: Layout, dpr: number): HTMLCanvasElement {
  const { w, h, tall, scale, cx, cy } = layout;
  const { canvas, ctx } = canvasOf(w * dpr, h * dpr);
  setLight(scale * dpr, tall);
  ctx.scale(dpr, dpr);
  ctx.translate(cx, cy);
  if (tall) ctx.rotate(-Math.PI / 2);
  ctx.scale(scale, scale);
  ctx.translate(-MAP.w / 2, -MAP.h / 2);
  FLOORS[zone]?.(ctx);
  for (const [i, b] of (ZONES[zone]?.blocks ?? []).entries())
    STUFF[b.art]?.(ctx, { x2: b.x, y2: b.y, ...b }, i);
  // Darker towards the edges, warmer around the nest.
  const g = ctx.createRadialGradient(MAP.w / 2, MAP.h / 2, 380, MAP.w / 2, MAP.h / 2, 1050);
  g.addColorStop(0, 'rgba(40,16,6,0)');
  g.addColorStop(1, 'rgba(40,16,6,.42)');
  ctx.fillStyle = g;
  ctx.fillRect(-FAR.x, -FAR.y, FAR.x * 3, FAR.y * 3);
  ctx.save();
  ctx.translate(NEST.x, NEST.y);
  specks(
    ctx,
    77,
    160,
    118,
    ['rgba(120,74,40,.6)', 'rgba(170,112,66,.6)', 'rgba(80,46,24,.5)'],
    [1, 3.6],
  );
  ctx.restore();
  return canvas;
}
