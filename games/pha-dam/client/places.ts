/** The five stations of the procession: the paper each is printed on, its far hills and its ground. */
import { chance, DYE, dot, line, oval, type Pen, print } from './ink.js';

export interface Place {
  /** The paper: above and at the horizon. */
  paper: [string, string];
  /** Soil, its lines, and what grows on top. */
  soil: string;
  ridge: string;
  grass: string;
  water: string;
  /** The page of levels: its colour and its text's. */
  page: [string, string];
  /** The far layer and the near one, in a strip `w` × `h` whose foot is the horizon, in metres. */
  far(pen: Pen, w: number, h: number): void;
  near(pen: Pen, w: number, h: number): void;
}

const FAINT = 0.05;

/** A cloud of the prints: a curl or two on a flat foot. */
function cloud(pen: Pen, x: number, y: number, s: number, fill: string, ink: string = DYE.ink) {
  pen.save();
  pen.translate(x, y);
  pen.scale(s, s);
  print(
    pen,
    new Path2D(
      'M-1.7 .3 C-2 0 -1.6 -.3 -1.3 -.16 C-1.3 -.6 -.6 -.8 -.36 -.4 C0 -.9 .8 -.76 .76 -.22 C1.1 -.5 1.7 -.24 1.5 .3 Z',
    ),
    fill,
    0.055,
    ink,
  );
  line(
    pen,
    'M-.98 .04 C-1.1 -.2 -.76 -.34 -.64 -.12 C-.58 .04 -.8 .1 -.84 -.02 M.34 0 C.2 -.28 .6 -.4 .7 -.14 C.74 .04 .5 .08 .48 -.06',
    0.05,
    ink,
  );
  pen.restore();
}

function hill(pen: Pen, x: number, w: number, h: number, fill: string, stripes: string, foot = 0) {
  const path = new Path2D(
    `M${x - w / 2} ${foot} C${x - w * 0.3} ${foot - h * 0.3} ${x - w * 0.2} ${foot - h} ${x} ${foot - h} C${x + w * 0.2} ${foot - h} ${x + w * 0.3} ${foot - h * 0.3} ${x + w / 2} ${foot} Z`,
  );
  print(pen, path, fill, 0);
  pen.save();
  pen.clip(path);
  for (let k = 1; k < 5; k++) {
    const s = 1 - k * 0.2;
    line(
      pen,
      `M${x - (w / 2) * s} ${foot} C${x - w * 0.3 * s} ${foot - h * 0.3 * s} ${x - w * 0.2 * s} ${foot - h * s} ${x} ${foot - h * s} C${x + w * 0.2 * s} ${foot - h * s} ${x + w * 0.3 * s} ${foot - h * 0.3 * s} ${x + (w / 2) * s} ${foot}`,
      0.09,
      stripes,
    );
  }
  pen.restore();
  line(pen, path, FAINT);
}

function areca(pen: Pen, x: number, h: number, lean = 0) {
  const top = x + lean;
  line(pen, `M${x} 0 Q${x} ${-h * 0.5} ${top} ${-h}`, 0.24);
  line(pen, `M${x} 0 Q${x} ${-h * 0.5} ${top} ${-h}`, 0.12, DYE.straw);
  for (let i = 1; i < h * 1.6; i++) {
    const t = i / (h * 1.6);
    line(pen, `M${x + lean * t * t - 0.1} ${-h * t} h.2`, 0.04);
  }
  for (const [dx, dy] of [
    [-1.3, 0.35],
    [-1.05, -0.5],
    [0, -1],
    [1.05, -0.5],
    [1.3, 0.35],
  ] as const)
    print(
      pen,
      new Path2D(
        `M${top} ${-h} Q${top + dx * 0.4} ${-h + dy - 0.35} ${top + dx} ${-h + dy} Q${top + dx * 0.55} ${-h + dy * 0.6 + 0.12} ${top} ${-h} Z`,
      ),
      DYE.green,
      0.055,
    );
  for (const dx of [-0.12, 0.1]) print(pen, oval(top + dx, -h + 0.16, 0.12), DYE.red, 0.04);
}

/** Rice in bundles, as the prints draw it. */
function rice(pen: Pen, x: number, y: number, s: number, fill: string = DYE.yellow) {
  for (const lean of [-0.5, -0.2, 0.15, 0.45]) {
    line(
      pen,
      `M${x} ${y} Q${x + lean * 0.4 * s} ${y - 0.6 * s} ${x + lean * s} ${y - 0.95 * s}`,
      0.05,
    );
    print(pen, oval(x + lean * 1.08 * s, y - 0.92 * s, 0.07 * s, 0.2 * s, lean * 1.6), fill, 0.035);
  }
}

function house(pen: Pen, x: number, s: number, wall: string, roof: string) {
  pen.save();
  pen.translate(x, 0);
  pen.scale(s, s);
  print(pen, new Path2D('M-1.1 0 V-1.1 H1.1 V0 Z'), wall, 0.06);
  print(pen, new Path2D('M-.28 0 V-.8 H.28 V0 Z'), DYE.brown, 0.05);
  print(
    pen,
    new Path2D('M-1.55 -1 C-1.2 -1.15 -.95 -1.6 -.7 -2 H.7 C.95 -1.6 1.2 -1.15 1.55 -1 Z'),
    roof,
    0.07,
  );
  for (let i = -3; i <= 3; i++) line(pen, `M${i * 0.2} -1.95 L${i * 0.36} -1.08`, 0.03);
  pen.restore();
}

function sail(pen: Pen, x: number, y: number, s: number, fill: string) {
  pen.save();
  pen.translate(x, y);
  pen.scale(s, s);
  line(pen, 'M0 0 V-2.7', 0.09);
  print(pen, new Path2D('M.05 -2.6 C1 -2.1 1.4 -1.2 1.3 -.35 L.05 -.3 Z'), fill, 0.06);
  line(pen, 'M.05 -1.9 L1 -1.6 M.05 -1.2 L1.3 -.95', 0.04);
  print(
    pen,
    new Path2D('M-1.3 -.3 H1.6 C1.4 .1 1 .22 .5 .22 H-.7 C-1.1 .2 -1.3 0 -1.3 -.3 Z'),
    DYE.brown,
    0.07,
  );
  pen.restore();
}

/** Waves like the scales of a carp. */
export function scales(
  pen: Pen,
  x0: number,
  x1: number,
  y0: number,
  y1: number,
  step: number,
  ink: string,
) {
  let row = 0;
  for (let y = y0; y < y1; y += step * 0.42, row++)
    for (let x = x0 - step + (row % 2) * (step / 2); x < x1 + step; x += step) {
      line(
        pen,
        `M${x - step / 2} ${y} A${step / 2} ${step / 2} 0 0 1 ${x + step / 2} ${y}`,
        step * 0.06,
        ink,
      );
      line(
        pen,
        `M${x - step / 4} ${y} A${step / 4} ${step / 4} 0 0 1 ${x + step / 4} ${y}`,
        step * 0.05,
        ink,
      );
    }
}

function kite(pen: Pen, x: number, y: number, s: number, fill: string, trim: string) {
  pen.save();
  pen.translate(x, y);
  pen.rotate(-0.22);
  pen.scale(s, s);
  print(pen, new Path2D('M-1.7 .1 C-1 -.7 1 -.7 1.7 .1 C.9 -.1 -.9 -.1 -1.7 .1 Z'), fill, 0.06);
  print(pen, new Path2D('M-.7 .75 C-.4 .3 .4 .3 .7 .75 C.3 .62 -.3 .62 -.7 .75 Z'), trim, 0.05);
  line(pen, 'M0 -.5 V.6 M-.5 -.95 H.5', 0.055);
  line(pen, 'M0 .6 C.3 1.4 -.4 2 .1 2.9', 0.035);
  pen.restore();
}

function pine(pen: Pen, x: number, h: number) {
  line(pen, `M${x} 0 Q${x + 0.3} ${-h * 0.5} ${x - 0.1} ${-h}`, 0.26);
  line(pen, `M${x} 0 Q${x + 0.3} ${-h * 0.5} ${x - 0.1} ${-h}`, 0.13, DYE.brown);
  for (const [dx, t, r] of [
    [-0.8, 0.62, 0.62],
    [0.9, 0.74, 0.66],
    [-0.15, 1, 0.85],
  ] as const) {
    const [cx, cy] = [x + dx, -h * t];
    print(
      pen,
      new Path2D(`M${cx - r} ${cy} A${r} ${r * 0.75} 0 0 1 ${cx + r} ${cy} Z`),
      DYE.jade,
      0.06,
    );
    for (let a = 1; a < 6; a++)
      line(
        pen,
        `M${cx} ${cy} L${cx - Math.cos((a * Math.PI) / 6) * r * 0.9} ${cy - Math.sin((a * Math.PI) / 6) * r * 0.66}`,
        0.035,
      );
  }
}

function lantern(pen: Pen, x: number, y: number, s: number, fill: string) {
  line(pen, `M${x} ${y - 1.2 * s} V${y}`, 0.04);
  print(pen, oval(x, y + 0.45 * s, 0.42 * s, 0.5 * s), fill, 0.06);
  line(
    pen,
    `M${x} ${y - 0.04 * s} V${y + 0.94 * s} M${x - 0.2 * s} ${y} Q${x - 0.32 * s} ${y + 0.45 * s} ${x - 0.2 * s} ${y + 0.9 * s} M${x + 0.2 * s} ${y} Q${x + 0.32 * s} ${y + 0.45 * s} ${x + 0.2 * s} ${y + 0.9 * s}`,
    0.035,
  );
  line(
    pen,
    `M${x} ${y + 0.95 * s} v${0.5 * s} M${x - 0.1 * s} ${y + 0.95 * s} v${0.4 * s} M${x + 0.1 * s} ${y + 0.95 * s} v${0.4 * s}`,
    0.045,
    DYE.yellow,
  );
}

function banner(pen: Pen, x: number, h: number, fill: string) {
  line(pen, `M${x} 0 V${-h}`, 0.1);
  print(
    pen,
    new Path2D(
      `M${x} ${-h + 0.1} H${x + 0.95} L${x + 0.75} ${-h + 0.5} L${x + 0.95} ${-h + 0.9} L${x + 0.75} ${-h + 1.3} L${x + 0.95} ${-h + 1.7} H${x} Z`,
    ),
    fill,
    0.06,
  );
  print(pen, oval(x + 0.4, -h + 0.9, 0.24), DYE.yellow, 0.05);
}

/** Runs `draw` along a strip, `gap` metres apart and a little off. */
function along(
  w: number,
  gap: number,
  seed: number,
  draw: (x: number, rest: () => number) => void,
) {
  const rest = chance(seed);
  for (let x = gap * 0.4; x < w; x += gap * (0.75 + rest() * 0.5)) draw(x, rest);
}

export const LOOKS: Place[] = [
  {
    paper: ['#f7e9c6', '#fbdc9a'],
    soil: '#b5793f',
    ridge: '#7c4a22',
    grass: DYE.green,
    water: DYE.sky,
    page: ['#efd9a4', DYE.ink],
    far(pen, w, h) {
      print(pen, oval(w * 0.62, -h * 0.62, 1.7), DYE.red, 0.07);
      cloud(pen, w * 0.16, -h * 0.78, 1.25, DYE.shell);
      cloud(pen, w * 0.8, -h * 0.84, 1, DYE.shell);
      along(w, 7, 3, (x, rest) =>
        hill(pen, x, 9 + rest() * 4, 1.8 + rest() * 1.6, '#c9d089', '#9fb463'),
      );
    },
    near(pen, w) {
      for (const [y, fill] of [
        [1.15, '#e8bf55'],
        [0.62, '#9db956'],
      ] as const) {
        print(pen, new Path2D(`M-1 0 V${-y} H${w + 1} V0 Z`), fill, 0);
        line(pen, `M-1 ${-y} H${w + 1}`, 0.055);
        along(w, 1.15, y * 100, (x) =>
          rice(pen, x, -y + 0.62, 0.62, fill === '#9db956' ? DYE.leaf : DYE.yellow),
        );
      }
      along(w, 9.5, 21, (x, rest) => areca(pen, x, 3.6 + rest() * 1.6, rest() * 0.5 - 0.2));
    },
  },
  {
    paper: ['#f3b06a', '#f8d59a'],
    soil: '#a34a2b',
    ridge: '#6d2a17',
    grass: DYE.leaf,
    water: DYE.sky,
    page: ['#e9995b', DYE.ink],
    far(pen, w, h) {
      cloud(pen, w * 0.3, -h * 0.8, 1.3, '#fbe3ba');
      cloud(pen, w * 0.72, -h * 0.68, 0.9, '#fbe3ba');
      along(w, 6, 5, (x, rest) => hill(pen, x, 8 + rest() * 4, 1.4 + rest(), '#dd8350', '#c4693b'));
    },
    near(pen, w) {
      along(w, 8.4, 9, (x, rest) => {
        const s = 1.5 + rest() * 0.7;
        // A kiln like a beehive, its smoke going up in curls.
        const top = -2.5 * s;
        print(
          pen,
          new Path2D(
            `M${x + 0.6 * s} ${top + 0.3} C${x + 0.4} ${top - 1} ${x + 1.8} ${top - 0.9} ${x + 1.3} ${top - 1.9} C${x + 2.6} ${top - 1.6} ${x + 2.1} ${top - 0.3} ${x + 0.95 * s} ${top + 0.35} Z`,
          ),
          '#fbe3ba',
          0.055,
        );
        print(
          pen,
          new Path2D(
            `M${x - 1.3 * s} 0 C${x - 1.3 * s} ${-1.5 * s} ${x - 0.6 * s} ${-2.1 * s} ${x} ${-2.1 * s} C${x + 0.6 * s} ${-2.1 * s} ${x + 1.3 * s} ${-1.5 * s} ${x + 1.3 * s} 0 Z`,
          ),
          DYE.brick,
          0.08,
        );
        print(
          pen,
          new Path2D(`M${x + 0.45 * s} ${-1.85 * s} V${top} H${x + 0.95 * s} V${-1.4 * s} Z`),
          DYE.red,
          0.07,
        );
        for (let k = 1; k < 5; k++)
          line(
            pen,
            `M${x - (1.32 - k * 0.09) * s} ${-0.38 * k * s} H${x + (1.32 - k * 0.09) * s}`,
            0.045,
          );
        print(
          pen,
          new Path2D(
            `M${x - 0.42 * s} 0 V${-0.55 * s} A${0.42 * s} ${0.42 * s} 0 0 1 ${x + 0.42 * s} ${-0.55 * s} V0 Z`,
          ),
          DYE.ink,
          0.06,
        );
        print(
          pen,
          new Path2D(
            `M${x - 0.26 * s} 0 Q${x - 0.2 * s} ${-0.7 * s} ${x} ${-0.72 * s} Q${x + 0.24 * s} ${-0.6 * s} ${x + 0.26 * s} 0 Z`,
          ),
          DYE.yellow,
          0.05,
          DYE.red,
        );
      });
      along(w, 4.1, 31, (x, rest) => {
        // Pots set out to dry.
        for (let i = 0; i < 3; i++) {
          const px = x + i * 0.62;
          print(
            pen,
            new Path2D(
              `M${px - 0.12} -.62 C${px - 0.38} -.5 ${px - 0.32} 0 ${px - 0.16} 0 H${px + 0.16} C${px + 0.32} 0 ${px + 0.38} -.5 ${px + 0.12} -.62 Z`,
            ),
            rest() < 0.5 ? DYE.shell : DYE.straw,
            0.05,
          );
          line(pen, `M${px - 0.27} -.32 H${px + 0.27}`, 0.05, DYE.indigo);
        }
      });
    },
  },
  {
    paper: ['#d5dcc0', '#f4e3b4'],
    soil: '#8c7a4a',
    ridge: '#55492a',
    grass: DYE.jade,
    water: '#5f9aa3',
    page: ['#a9c6b8', DYE.ink],
    far(pen, w, h) {
      print(pen, oval(w * 0.7, -h * 0.55, 1.35), DYE.yellow, 0.07);
      cloud(pen, w * 0.24, -h * 0.74, 1.35, DYE.shell);
      cloud(pen, w * 0.9, -h * 0.82, 0.9, DYE.shell);
      along(w, 5.5, 8, (x, rest) =>
        hill(pen, x, 5 + rest() * 3, 2.2 + rest() * 2.2, '#9dbba4', '#76a08d'),
      );
    },
    near(pen, w) {
      print(pen, new Path2D(`M-1 0 V-1.5 H${w + 1} V0 Z`), '#8fbcc0', 0);
      pen.save();
      pen.beginPath();
      pen.rect(-1, -1.5, w + 2, 1.5);
      pen.clip();
      scales(pen, 0, w, -1.05, 0.6, 0.95, '#3f7584');
      pen.restore();
      line(pen, `M-1 -1.5 H${w + 1}`, 0.055);
      along(w, 9, 14, (x, rest) =>
        sail(pen, x, -1 + rest() * 0.3, 1.15 + rest() * 0.4, rest() < 0.5 ? DYE.red : DYE.brick),
      );
    },
  },
  {
    paper: ['#f2c545', '#f9e2a0'],
    soil: '#7d8a3c',
    ridge: '#4b561f',
    grass: '#c4cc5a',
    water: DYE.sky,
    page: ['#efc95b', DYE.ink],
    far(pen, w, h) {
      cloud(pen, w * 0.1, -h * 0.62, 1.1, DYE.shell);
      cloud(pen, w * 0.55, -h * 0.86, 1.4, DYE.shell);
      kite(pen, w * 0.32, -h * 0.78, 1.15, DYE.red, DYE.shell);
      kite(pen, w * 0.76, -h * 0.66, 0.85, DYE.jade, DYE.red);
      kite(pen, w * 0.95, -h * 0.86, 0.65, DYE.indigo, DYE.shell);
      along(w, 6, 17, (x, rest) =>
        hill(pen, x, 9 + rest() * 5, 2 + rest() * 1.8, '#cfc25a', '#a9a442'),
      );
    },
    near(pen, w) {
      along(w, 7, 23, (x, rest) => hill(pen, x, 11, 1.2 + rest() * 0.7, '#93a746', '#71863a'));
      along(w, 8.6, 41, (x, rest) => pine(pen, x, 3 + rest() * 1.4));
    },
  },
  {
    paper: ['#1f2f4f', '#7a3b46'],
    soil: '#7a2f2a',
    ridge: '#431713',
    grass: DYE.yellow,
    water: DYE.indigo,
    page: ['#33466d', DYE.shell],
    far(pen, w, h) {
      print(pen, oval(w * 0.6, -h * 0.66, 1.5), DYE.straw, 0.07);
      cloud(pen, w * 0.2, -h * 0.76, 1.3, '#48618c');
      cloud(pen, w * 0.7, -h * 0.55, 1, '#48618c');
      const rest = chance(6);
      for (let i = 0; i < 46; i++)
        dot(pen, rest() * w, -h * (0.35 + rest() * 0.6), 0.04 + rest() * 0.05, DYE.straw);
      along(w, 5.4, 27, (x, r) => hill(pen, x, 7 + r() * 3, 1.5 + r() * 1.4, '#3a3f66', '#50568a'));
    },
    near(pen, w) {
      along(w, 9.5, 33, (x, rest) => house(pen, x, 1.5 + rest() * 0.3, DYE.pink, DYE.brick));
      along(w, 6.4, 52, (x, rest) =>
        banner(pen, x, 3.8 + rest(), rest() < 0.5 ? DYE.red : DYE.jade),
      );
      // Lanterns on a line from pole to pole.
      line(
        pen,
        `M-1 -5 ${Array.from({ length: Math.ceil(w / 5) + 1 }, (_, i) => `Q${i * 5 + 1.5} -3.9 ${i * 5 + 4} -5`).join(' ')}`,
        0.045,
      );
      for (let i = 0; i < w / 5 + 1; i++) {
        lantern(pen, i * 5 + 0.6, -3.65, 0.8, DYE.red);
        lantern(pen, i * 5 + 2.6, -3.7, 0.7, DYE.yellow);
      }
    },
  },
];
