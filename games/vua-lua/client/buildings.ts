/** The village's buildings: each workshop at its three sizes, the farmhouse, the barn, the market. */
import type { StationId } from '../server/game/content.js';
import { INK } from './icons.js';
import { type Ctx, type House, house, Iso, isoX, isoY, post, scatter } from './iso.js';

export type BuildingId = StationId | 'nha' | 'kho' | 'cho';

/** The same three stages of getting richer, for every workshop. */
const STAGES: readonly Pick<House, 'roof' | 'wall' | 'chimney'>[] = [
  { roof: 'rom', wall: 'tre' },
  { roof: 'ngoi', wall: 'gach' },
  { roof: 'ngoi', wall: 'voi', chimney: true },
];

const JAR = 'M-6 0Q-11 -8 -7 -16H7Q11 -8 6 0Q0 3 -6 0Z';
function jar(iso: Iso, u: number, v: number, fill = '#9a5c35', scale = 1) {
  iso.shape(JAR, fill, isoX(u, v), isoY(u, v), iso.line, scale);
  iso.shape(
    'M-7.5 -16Q0 -13 7.5 -16Q8 -20 0 -20Q-8 -20 -7.5 -16Z',
    '#b93c28',
    isoX(u, v),
    isoY(u, v),
    iso.line,
    scale,
  );
}
function basket(iso: Iso, u: number, v: number, heap: string, scale = 1) {
  const [x, y] = [isoX(u, v), isoY(u, v)];
  iso.shape('M-11 -7Q-6 -17 0 -18Q6 -17 11 -7Z', heap, x, y, iso.line, scale);
  iso.shape('M-13 -8H13Q12 0 6 1H-6Q-12 0 -13 -8Z', '#c98d4a', x, y, iso.line, scale);
}
function sack(iso: Iso, u: number, v: number, band = '#e3a62c') {
  const [x, y] = [isoX(u, v), isoY(u, v)];
  iso.shape(
    'M-7 -14Q-11 -4 -8 1Q0 4 8 1Q11 -4 7 -14Q9 -18 4 -19H-4Q-9 -18 -7 -14Z',
    '#fbf4e2',
    x,
    y,
  );
  iso.shape('M-9.4 -8Q0 -5 9.4 -8L9.4 -3Q0 0 -9.4 -3Z', band, x, y, 1.2);
}
function mat(iso: Iso, u: number, v: number, w: number, d: number, grain: string | null) {
  iso.poly(
    [
      [u - w, v - d, 1],
      [u + w, v - d, 1],
      [u + w, v + d, 1],
      [u - w, v + d, 1],
    ],
    '#c98d4a',
  );
  if (!grain) return;
  const k = 0.8;
  iso.poly(
    [
      [u - w * k, v - d * k, 3],
      [u + w * k, v - d * k, 3],
      [u + w * k, v + d * k, 3],
      [u - w * k, v + d * k, 3],
    ],
    grain,
    1,
  );
  const rows: [[number, number, number], [number, number, number]][] = [];
  for (let i = -2; i <= 2; i++)
    rows.push([
      [u - w * 0.65, v + (d * i) / 3.4, 3],
      [u + w * 0.65, v + (d * i) / 3.4, 3],
    ]);
  iso.lines(rows, '#a9741d', 1);
}
function firewood(iso: Iso, u: number, v: number) {
  const [x, y] = [isoX(u, v), isoY(u, v)];
  for (const [dx, dy] of [
    [-7, 0],
    [0, 0],
    [7, 0],
    [-3.5, -6],
    [3.5, -6],
    [0, -12],
  ] as const)
    iso.oval(x + dx, y + dy - 4, 3.8, 3.8, '#c98d4a', 1.4);
}

/** Paints a building standing with the middle of its lot at (0, 0). `tier` is 0 to 2. */
export function paintBuilding(c: Ctx, id: BuildingId, tier: number) {
  const iso = new Iso(c);
  const stage = STAGES[tier] ?? (STAGES[0] as (typeof STAGES)[number]);
  const grow = 1 + tier * 0.09;
  const main = (h: Partial<House>, u = 0, v = -0.35) => {
    c.save();
    c.translate(isoX(u, v), isoY(u, v));
    house(iso, { w: 1.9 * grow, d: 1.35 * grow, h: 27 * grow, rise: 26 * grow, ...stage, ...h });
    c.restore();
  };
  switch (id) {
    case 'san-phoi': {
      const floor = ['#c9a672', '#c67a56', '#d9c4a0'][tier] as string;
      const e = 1.3;
      iso.box([-e, -e, e, e], -4, 0, ['#9c7748', '#7d5c36', floor]);
      if (tier) {
        const lines: [[number, number, number], [number, number, number]][] = [];
        for (let i = -5; i < 6; i++) {
          lines.push(
            [
              [-e, i * 0.23, 0],
              [e, i * 0.23, 0],
            ],
            [
              [i * 0.23, -e, 0],
              [i * 0.23, e, 0],
            ],
          );
        }
        iso.lines(lines, tier === 1 ? '#a35d3f' : '#bba47c', 0.8);
      }
      for (const [u, v] of [
        [-0.62, -0.62],
        [0.62, -0.62],
        [-0.62, 0.62],
        [0.62, 0.62],
      ] as const)
        mat(iso, u, v, 0.5, 0.5, '#e3b23c');
      iso.shape('M0 0L26 -44M20 -47L33 -41', null, isoX(1.2, 0.5), isoY(1.2, 0.5), 3);
      iso.shape('M0 0L26 -44M20 -47L33 -41', null, isoX(1.2, 0.5), isoY(1.2, 0.5), 1.2);
      if (tier === 2) {
        for (const [u, v] of [
          [-1.2, -1.2],
          [1.2, -1.2],
          [-1.2, 1.2],
        ] as const)
          post(iso, u, v, 58);
        iso.poly(
          [
            [-1.35, -1.35, 56],
            [1.35, -1.35, 56],
            [1.35, 0.1, 68],
            [-1.35, 0.1, 68],
          ],
          'rgba(226,238,228,.62)',
        );
        iso.lines(
          [-0.8, -0.27, 0.27, 0.8].map(
            (u) =>
              [
                [u, -1.35, 56],
                [u, 0.1, 68],
              ] as const,
          ),
          INK,
          1,
        );
      }
      break;
    }
    case 'nha-xay': {
      main({ open: tier === 0, door: 0.45, window: true });
      if (tier === 0) {
        iso.drum(0.05, 0.75, 0, 13, 13, '#8f8576', '#6b6257');
        iso.shape('M-30 -20L14 -30', null, isoX(0.05, 0.75), isoY(0.05, 0.75), 6.5);
        iso.shape('M10 -44L15 -12', null, isoX(0.05, 0.75), isoY(0.05, 0.75), 6);
        iso.lines(
          [
            [
              [-0.55, 0.95, 24],
              [0.2, 0.4, 24],
            ],
          ],
          '#c98d4a',
          3,
        );
      } else if (tier === 1) {
        iso.drum(-0.4, 0.85, 0, 19, 11, '#a39a8a', '#c7bfae');
        iso.drum(-0.4, 0.85, 11, 15, 12, '#b8af9e', '#d8d1c1');
        iso.shape('M4 -26L36 -38', null, isoX(-0.4, 0.85), isoY(-0.4, 0.85), 5);
      } else {
        iso.box([-0.95, 0.5, -0.05, 1.15], 0, 26, ['#3f7f74', '#2c5b53', '#5b998d']);
        iso.shape('M-12 -24L-19 -41H15L8 -24Z', '#c7bfae', isoX(-0.5, 0.8), isoY(-0.5, 0.8));
        iso.oval(isoX(-0.5, 1.15), isoY(-0.5, 1.15, 12), 7, 8, '#e3a62c');
      }
      sack(iso, 0.75, 0.95);
      sack(iso, 1.05, 0.75, '#3f7f74');
      break;
    }
    case 'bep': {
      main({ open: tier === 0, door: -0.4, window: true, chimney: true });
      const pots = [1, 2, 3][tier] ?? 1;
      for (let i = 0; i < pots; i++) {
        const [u, v] = [-0.55 + i * 0.62, 0.85];
        const [x, y] = [isoX(u, v), isoY(u, v)];
        iso.shape('M-13 2L-9 -9H9L13 2Z', '#a5633c', x, y);
        iso.shape('M-6 1Q-5 -6 0 -9Q5 -6 6 1Z', '#e3a62c', x, y, 1.2);
        iso.shape('M-13 -21H13Q13 -9 6 -8H-6Q-13 -9 -13 -21Z', '#5f564f', x, y);
        iso.oval(x, y - 21, 13, 5, i % 2 ? '#f2d064' : '#fffdf4');
      }
      firewood(iso, 1.05, 0.55);
      break;
    }
    case 'chuong-vit': {
      const [x, y] = [isoX(0.1, 0.75), isoY(0.1, 0.75)];
      iso.oval(x, y, 62, 25, '#b98f50');
      iso.oval(x, y - 1, 56, 21, '#5f9a94');
      iso.shape('M-34 -2q5 -4 10 0t10 0M4 7q5 -4 10 0t10 0M-8 -11q5 -4 10 0t10 0', null, x, y, 1.2);
      c.save();
      c.translate(isoX(-0.15, -0.75), isoY(-0.15, -0.75));
      house(iso, {
        ...stage,
        chimney: false,
        w: 1.4 * grow,
        d: 0.95 * grow,
        h: 17 * grow,
        rise: 19 * grow,
        door: 0.2,
      });
      c.restore();
      break;
    }
    case 'nha-nam': {
      c.save();
      c.translate(isoX(-0.05, -0.45), isoY(-0.05, -0.45));
      house(iso, {
        ...stage,
        chimney: false,
        w: 2.1 * grow,
        d: 1.1 * grow,
        h: 18 * grow,
        rise: 30 * grow,
        door: 0.5,
      });
      c.restore();
      for (let i = 0; i < 2 + tier; i++) {
        const u = -0.95 + i * 0.52;
        const [x, y] = [isoX(u, 0.75), isoY(u, 0.75)];
        iso.shape('M-13 3Q-14 -10 0 -13Q14 -10 13 3Q0 8 -13 3Z', '#e3bd5c', x, y);
        for (const [dx, dy, s] of [
          [-7, -3, 0.9],
          [3, -8, 1.1],
          [8, 0, 0.8],
        ] as const) {
          iso.shape('M-2 3V-2H2V3Z', '#fbf4e2', x + dx, y + dy, 1.1, s);
          iso.shape('M-6 -1Q-5 -8 0 -8Q5 -8 6 -1Q0 1 -6 -1Z', '#a08767', x + dx, y + dy, 1.3, s);
        }
      }
      break;
    }
    case 'coi-bot': {
      main({ door: 0.5, window: true });
      if (tier === 1) {
        const [x, y] = [isoX(-1.05, 0.5), isoY(-1.05, 0.5)];
        iso.oval(x, y - 22, 21, 24, '#8a5a35');
        iso.oval(x, y - 22, 14, 16, '#c98d4a');
        iso.shape('M-21 -22H21M0 -46V2M-15 -39L15 -5M15 -39L-15 -5', null, x, y, 2);
      }
      iso.drum(-0.35, 0.95, 0, 20, 7, '#9a5c35', '#c98d4a');
      iso.drum(-0.35, 0.95, 7, 13, 11, '#a39a8a', '#c7bfae');
      iso.shape('M4 -19L30 -29', null, isoX(-0.35, 0.95), isoY(-0.35, 0.95), 4.6);
      basket(iso, 0.75, 1, '#fffdf6', 0.95);
      if (tier === 2) sack(iso, 1.15, 0.7, '#35597a');
      break;
    }
    case 'lo-banh': {
      main({ door: -0.45, window: true, chimney: tier > 0 });
      // Rice sheets drying on bamboo racks.
      for (let i = 0; i <= tier; i++) {
        const u = -0.3 + i * 0.56;
        iso.poly(
          [
            [u - 0.24, 0.55, 4],
            [u + 0.24, 0.55, 4],
            [u + 0.24, 1.35, 15],
            [u - 0.24, 1.35, 15],
          ],
          '#c98d4a',
        );
        for (const t of [0.7, 0.96, 1.22]) {
          iso.oval(isoX(u, t), isoY(u, t, 4 + (t - 0.55) * 13.7), 9, 5, '#fffaf0', 1.2);
        }
      }
      const [x, y] = [isoX(-1, 0.75), isoY(-1, 0.75)];
      iso.shape('M-13 2L-10 -13H10L13 2Q0 7 -13 2Z', '#6d625a', x, y);
      iso.oval(x, y - 13, 12, 5, '#fffdf6');
      break;
    }
    case 'lo-ruou': {
      main({ door: 0.5, window: true, chimney: tier > 0 });
      const [x, y] = [isoX(-0.45, 0.85), isoY(-0.45, 0.85)];
      iso.shape('M-15 3L-12 -7H12L15 3Q0 8 -15 3Z', '#a5633c', x, y);
      iso.shape('M-12 -7Q-17 -21 -7 -26H7Q17 -21 12 -7Q0 -3 -12 -7Z', '#c4703a', x, y);
      iso.shape('M-7 -26Q-6 -37 0 -38Q6 -37 7 -26Q0 -23 -7 -26Z', '#d98c4f', x, y);
      iso.shape('M4 -34Q30 -38 32 -8', null, x, y, 5.4);
      c.strokeStyle = '#d98c4f';
      c.lineWidth = 2.4;
      c.stroke();
      jar(iso, 0.35, 0.95, '#fbf4e2', 0.8);
      for (let i = 0; i <= tier; i++) jar(iso, 0.8 + (i % 2) * 0.35, 0.95 - i * 0.24);
      break;
    }
    case 'nha': {
      const look: Partial<House>[] = [
        { roof: 'rom', wall: 'tre', w: 2.1, d: 1.4, h: 28 },
        { roof: 'ngoi', wall: 'gach', w: 2.3, d: 1.5, h: 32 },
        { roof: 'ngoi', wall: 'voi', w: 2.5, d: 1.6, h: 38 },
      ];
      main({ ...look[tier], chimney: false, door: 0, window: true });
      jar(iso, 1.1, 0.85, '#6d5a49', 1.25);
      jar(iso, 0.8, 1.1, '#9a5c35', 1);
      break;
    }
    case 'kho': {
      // A round barn on stilts that fills out as it grows.
      const r = 33 + tier * 6;
      const h = 34 + tier * 8;
      for (const [u, v] of [
        [-0.55, 0.3],
        [0.3, -0.55],
        [0.55, 0.55],
      ] as const)
        post(iso, u, v, 12);
      iso.drum(0, 0, 9, r, h, '#d9b273', '#c9a05c');
      c.beginPath();
      for (let i = -4; i <= 4; i++) {
        const x = r * Math.sin((i * Math.PI) / 9.4);
        const y = (r / 2) * Math.cos((i * Math.PI) / 9.4) - 9;
        c.moveTo(x, y);
        c.lineTo(x, y - h);
      }
      iso.ink(1, '#96703a');
      for (const z of [0.3, 0.72]) {
        c.beginPath();
        c.ellipse(0, -9 - h * z, r, r / 2, 0, 0, Math.PI);
        iso.ink(2.6, '#8a5a35');
      }
      iso.shape(
        `M-9 ${r / 2 - 9}V-22Q0 -17 9 -22V${r / 2 - 9}Q0 ${r / 2 - 6} -9 ${r / 2 - 9}Z`,
        '#6b3a22',
      );
      const eave = -9 - h;
      const wide = r + 13;
      let edge = `M${-wide} ${eave}`;
      for (let i = 1; i <= 16; i++) {
        const a = Math.PI - (i * Math.PI) / 16;
        const out = i % 2 ? 1.06 : 1;
        edge += `L${Math.cos(a) * wide * out} ${eave + Math.sin(a) * (wide / 2.2) * out}`;
      }
      iso.shape(
        `${edge}Q${r * 0.4} ${eave - 18} 0 ${eave - 44}Q${-r * 0.4} ${eave - 18} ${-wide} ${eave}Z`,
        '#ecc766',
      );
      c.beginPath();
      for (let i = 1; i < 12; i++) {
        const a = Math.PI - (i * Math.PI) / 12;
        c.moveTo(Math.cos(a) * wide * 0.92, eave + Math.sin(a) * (wide / 2.2) * 0.9);
        c.lineTo(Math.cos(a) * wide * 0.42, eave - 9 + Math.sin(a) * 6);
      }
      iso.ink(1.1, '#a9741d');
      sack(iso, 1.05, 0.55);
      sack(iso, 0.85, 0.95);
      break;
    }
    case 'cho': {
      for (const [u, v, awning] of [
        [-0.5, -0.5, '#3f7f74'],
        [0.35, 0.55, '#b93c28'],
      ] as const) {
        c.save();
        c.translate(isoX(u, v), isoY(u, v));
        for (const [pu, pv] of [
          [-0.6, -0.35],
          [0.6, -0.35],
        ] as const)
          post(iso, pu, pv, 44);
        iso.box([-0.6, -0.3, 0.6, 0.35], 0, 15, ['#b9793f', '#8a5a35', '#d9b273']);
        for (const [i, color] of ['#e3a62c', '#6d8f3c', '#fbf4e2', '#dc8e78'].entries())
          basket(iso, -0.42 + i * 0.29, -0.02, color, 0.62);
        post(iso, -0.6, 0.35, 38);
        post(iso, 0.6, 0.35, 38);
        for (let i = 0; i < 6; i++) {
          const [a, b] = [-0.72 + i * 0.24, -0.48 + i * 0.24];
          iso.poly(
            [
              [a, -0.45, 50],
              [b, -0.45, 50],
              [b, 0.55, 36],
              [(a + b) / 2, 0.6, 31],
              [a, 0.55, 36],
            ],
            i % 2 ? '#fbf4e2' : awning,
            1.3,
          );
        }
        c.restore();
      }
      break;
    }
  }
}

/** An empty lot with stakes and string: a workshop that can be built, or will be. */
export function paintLot(c: Ctx, open: boolean) {
  const iso = new Iso(c);
  const e = 1.05;
  iso.poly(
    [
      [-e, -e, 0],
      [e, -e, 0],
      [e, e, 0],
      [-e, e, 0],
    ],
    open ? '#cfab74' : '#c4bd84',
    open ? 1.6 : 0,
  );
  const r = scatter(open ? 5 : 9);
  c.beginPath();
  for (let i = 0; i < 16; i++) {
    const [u, v] = [(r() - 0.5) * 1.8, (r() - 0.5) * 1.8];
    c.moveTo(isoX(u, v) - 3, isoY(u, v));
    c.lineTo(isoX(u, v), isoY(u, v) - 4);
    c.lineTo(isoX(u, v) + 3, isoY(u, v));
  }
  iso.ink(1.2, open ? '#a27c48' : '#8f9656');
  if (!open) return;
  for (const [a, b] of [
    [
      [-e, -e],
      [e, -e],
    ],
    [
      [-e, -e],
      [-e, e],
    ],
    [
      [e, -e],
      [e, e],
    ],
    [
      [-e, e],
      [e, e],
    ],
  ] as const)
    iso.lines(
      [
        [
          [...a, 12],
          [...b, 12],
        ],
      ],
      '#fbf4e2',
      1.4,
    );
  for (const [u, v] of [
    [-e, -e],
    [e, -e],
    [-e, e],
    [e, e],
  ] as const)
    post(iso, u, v, 17);
}
