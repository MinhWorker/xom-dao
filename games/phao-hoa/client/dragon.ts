/** The pictures drones make with their lights: the dragon, and the figures of a cleared sky. */

type G = CanvasRenderingContext2D;
type Point = readonly [number, number];

/** Points along a line through `points`, about `gap` apart. */
function along(points: readonly Point[], gap: number): Point[] {
  const out: Point[] = [];
  let left = 0;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1] as Point, points[i] as Point];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (; left < long; left += gap) {
      const t = left / long;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
    left -= long;
  }
  return out;
}

/** A light with its own shine. */
function led(g: G, x: number, y: number, r: number, color = '255 255 255') {
  const round = g.createRadialGradient(x, y, 0, x, y, r * 2.6);
  round.addColorStop(0, `rgb(${color} / 0.75)`);
  round.addColorStop(1, `rgb(${color} / 0)`);
  g.fillStyle = round;
  g.fillRect(x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2);
  g.fillStyle = `rgb(${color})`;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}

/** A drone from the front, `r` from its middle to a rotor. */
export function drone(g: G, r: number, light: string) {
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = '#8e9bb5';
  g.lineWidth = r * 0.16;
  g.beginPath();
  g.moveTo(-r, -r * 0.3);
  g.quadraticCurveTo(0, r * 0.12, r, -r * 0.3);
  g.moveTo(-r * 0.3, r * 0.2);
  g.lineTo(-r * 0.48, r * 0.62);
  g.moveTo(r * 0.3, r * 0.2);
  g.lineTo(r * 0.48, r * 0.62);
  g.stroke();
  g.fillStyle = 'rgb(205 220 245 / 0.62)';
  for (const x of [-r, r]) {
    g.beginPath();
    g.ellipse(x, -r * 0.46, r * 0.58, r * 0.1, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = '#5a6684';
  g.beginPath();
  g.roundRect(-r * 0.4, -r * 0.26, r * 0.8, r * 0.52, r * 0.2);
  g.fill();
  led(g, 0, r * 0.02, r * 0.17, light);
  g.restore();
}

/** One joint of the body, flying to the right: a rib of drones and a fin on its back. */
export function joint(g: G) {
  g.fillStyle = 'rgb(255 255 255 / 0.15)';
  g.beginPath();
  g.ellipse(0, 4, 30, 32, 0, 0, Math.PI * 2);
  g.fill();
  const rib: Point[] = Array.from({ length: 13 }, (_, i) => {
    const a = -1.25 + (i / 12) * 2.5;
    return [Math.cos(a) * 25 - 4, Math.sin(a) * 33 + 4];
  });
  for (const [x, y] of along(rib, 10.5)) led(g, x, y, 4);
  const back: Point[] = Array.from({ length: 9 }, (_, i) => {
    const a = -1 + (i / 8) * 2;
    return [Math.cos(a) * 20 - 20, Math.sin(a) * 25 + 4];
  });
  for (const [x, y] of along(back, 11)) led(g, x, y, 2.8);
  for (const [x, y] of along(
    [
      [6, -30],
      [-16, -56],
      [-19, -29],
    ],
    9,
  ))
    led(g, x, y, 3.2);
}

/** The head, seen from its right side, the mouth shut or open. */
export function head(g: G, open: boolean) {
  const jaw = open ? 0.5 : 0.1;
  g.scale(0.92, 0.92);
  const skull: Point[] = [
    [-34, 4],
    [-30, -16],
    [-12, -27],
    [8, -25],
    [20, -15],
    [38, -15],
    [52, -21],
    [59, -11],
    [54, -1],
    [34, 3],
    [10, 4],
  ];
  g.fillStyle = 'rgb(255 255 255 / 0.2)';
  g.beginPath();
  for (const [x, y] of skull) g.lineTo(x, y);
  g.fill();
  for (const [x, y] of along(skull, 7.6)) led(g, x, y, 3);
  g.save();
  g.translate(-6, 6);
  g.rotate(jaw);
  for (const [x, y] of along(
    [
      [-14, 6],
      [10, 15],
      [34, 12],
      [52, 5],
      [48, -1],
    ],
    7.6,
  ))
    led(g, x, y, 2.8);
  g.restore();
  // Horns, mane and whiskers.
  for (const line of [
    [
      [-10, -28],
      [-26, -46],
      [-46, -53],
    ],
    [
      [2, -28],
      [-8, -48],
      [-22, -62],
    ],
    [
      [-32, -14],
      [-56, -24],
    ],
    [
      [-34, -2],
      [-62, -4],
    ],
    [
      [-32, 10],
      [-56, 20],
    ],
  ] as const)
    for (const [x, y] of along(line, 8.2)) led(g, x, y, 2.6);
  for (const [x, y] of along(
    [
      [54, -20],
      [62, -34],
      [54, -46],
    ],
    7.4,
  ))
    led(g, x, y, 1.9);
  led(g, 14, -13, 6.4, '255 70 60');
  led(g, 14, -13, 2.6);
}

/** The flame at the end of the tail. */
export function tail(g: G) {
  for (const line of [
    [
      [26, 0],
      [-4, 0],
      [-52, 0],
    ],
    [
      [14, -4],
      [-14, -22],
      [-44, -30],
    ],
    [
      [14, 4],
      [-14, 22],
      [-44, 30],
    ],
  ] as const)
    for (const [x, y] of along(line, 9.4)) led(g, x, y, 3.2);
}

/** A leg with its claws. */
export function claw(g: G) {
  for (const line of [
    [
      [-6, -44],
      [8, -22],
      [-4, 0],
    ],
    [
      [-4, 0],
      [18, 6],
      [24, 18],
    ],
    [
      [-4, 0],
      [4, 20],
    ],
    [
      [-4, 0],
      [-18, 14],
    ],
  ] as const)
    for (const [x, y] of along(line, 8.4)) led(g, x, y, 3.1);
}

export const dot = (g: G) => led(g, 0, 0, 15);

const round = (n: number, at: (a: number) => Point) =>
  Array.from({ length: n + 1 }, (_, i) => at((i / n) * Math.PI * 2));

/** What the drones draw in a sky with nothing left in it, one for each place; about 2 across. */
const FIGURES: readonly (readonly (readonly Point[])[])[] = [
  // A carp.
  [
    round(40, (a) => [Math.cos(a) * 0.62 + 0.14, Math.sin(a) * 0.34]),
    [
      [-0.46, 0],
      [-0.95, -0.36],
      [-0.8, 0],
      [-0.95, 0.36],
      [-0.46, 0],
    ],
    [
      [0.02, -0.33],
      [-0.12, -0.56],
      [0.34, -0.3],
    ],
    round(10, (a) => [Math.cos(a) * 0.05 + 0.5, Math.sin(a) * 0.05 - 0.08]),
    round(14, (a) => [Math.cos(a / 2 - 1.57) * 0.12 + 0.24, Math.sin(a / 2 - 1.57) * 0.27]),
  ],
  // A lantern.
  [
    round(44, (a) => [Math.cos(a) * 0.56, Math.sin(a) * 0.46]),
    round(30, (a) => [Math.cos(a) * 0.24, Math.sin(a) * 0.46]),
    [
      [-0.2, -0.5],
      [0.2, -0.5],
    ],
    [
      [-0.2, 0.5],
      [0.2, 0.5],
    ],
    [
      [0, -0.52],
      [0, -0.85],
    ],
    [
      [-0.1, 0.54],
      [-0.1, 0.92],
    ],
    [
      [0.1, 0.54],
      [0.1, 0.92],
    ],
  ],
  // A lotus.
  [
    ...[0, -0.62, 0.62, -1.16, 1.16].map((turn) => {
      const petal = round(26, (a) => [Math.sin(a) * 0.2, -0.42 - Math.cos(a) * 0.42]);
      return petal.map(
        ([x, y]) =>
          [
            x * Math.cos(turn) - y * Math.sin(turn),
            x * Math.sin(turn) + y * Math.cos(turn) + 0.42,
          ] as const,
      );
    }),
    [
      [-0.6, 0.6],
      [0, 0.68],
      [0.6, 0.6],
    ],
  ],
  // A turtle.
  [
    round(40, (a) => [Math.cos(a) * 0.52, Math.min(0.16, Math.sin(a) * 0.52)]),
    round(18, (a) => [Math.cos(a) * 0.15 + 0.72, Math.sin(a) * 0.12 - 0.06]),
    [
      [-0.3, 0.18],
      [-0.4, 0.42],
      [-0.2, 0.42],
      [-0.16, 0.2],
    ],
    [
      [0.2, 0.18],
      [0.26, 0.42],
      [0.44, 0.42],
      [0.36, 0.18],
    ],
    [
      [-0.3, -0.38],
      [-0.12, -0.1],
      [0.14, -0.1],
      [0.3, -0.38],
    ],
    [
      [-0.12, -0.1],
      [-0.2, 0.15],
    ],
    [
      [0.14, -0.1],
      [0.2, 0.15],
    ],
  ],
  // A star.
  [
    Array.from({ length: 11 }, (_, i) => {
      const r = i % 2 ? 0.34 : 0.86;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      return [Math.cos(a) * r, Math.sin(a) * r] as const;
    }),
    round(16, (a) => [Math.cos(a) * 0.16, Math.sin(a) * 0.16]),
  ],
  // A junk under sail.
  [
    [
      [-0.8, 0.42],
      [0.8, 0.42],
      [0.58, 0.72],
      [-0.56, 0.72],
      [-0.8, 0.42],
    ],
    [
      [0.02, 0.4],
      [0.02, -0.85],
    ],
    [
      [0.08, 0.3],
      [0.62, 0.22],
      [0.5, -0.4],
      [0.08, -0.8],
    ],
    [
      [-0.08, 0.3],
      [-0.56, 0.24],
      [-0.42, -0.24],
      [-0.08, -0.56],
    ],
    [
      [0.1, -0.24],
      [0.52, -0.2],
    ],
    [
      [-0.08, -0.12],
      [-0.44, -0.08],
    ],
  ],
];

/** The lights of the figure of `place`. */
export const figure = (place: number): Point[] =>
  (FIGURES[place % FIGURES.length] ?? []).flatMap((line) => along(line, 0.062));
