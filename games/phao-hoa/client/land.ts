/**
 * Paints where the show is held. Every shape has two colours: the one it has in the dark, and the one that
 * fireworks bring out; they go into two pictures that the shader puts together.
 */
type G = CanvasRenderingContext2D;

interface Ground {
  g: G;
  w: number;
  /** The shore's line, and the picture's foot. */
  shore: number;
  h: number;
  /** One unit of size: buildings are a few dozen high. */
  s: number;
  /** Sets the fill: its colour in the dark, and lit. */
  ink(dark: string, lit: string): void;
  /** Whether this is the picture of what is lit. */
  lit: boolean;
  /** A fixed pseudo-random number for `i`. */
  r(i: number): number;
}

const poly = (g: G, ...points: [number, number][]) => {
  g.beginPath();
  for (const [x, y] of points) g.lineTo(x, y);
  g.closePath();
  g.fill();
};
const blob = (g: G, x: number, y: number, rx: number, ry = rx) => {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
};

/** A lamp shows in the dark, with its light around and down the water. */
function lamp(o: Ground, x: number, y: number, r: number, color: string) {
  if (o.lit) return;
  const { g } = o;
  g.save();
  g.globalCompositeOperation = 'lighter';
  const round = g.createRadialGradient(x, y, 0, x, y, r * 5);
  round.addColorStop(0, `rgb(${color} / 0.5)`);
  round.addColorStop(1, `rgb(${color} / 0)`);
  g.fillStyle = round;
  g.fillRect(x - r * 5, y - r * 5, r * 10, r * 10);
  g.fillStyle = `rgb(${color})`;
  blob(g, x, y, r);
  const deep = Math.min(o.h - o.shore, o.s * 34);
  const down = g.createLinearGradient(0, o.shore, 0, o.shore + deep);
  down.addColorStop(0, `rgb(${color} / 0.34)`);
  down.addColorStop(1, `rgb(${color} / 0)`);
  g.fillStyle = down;
  g.fillRect(x - r * 0.9, o.shore, r * 1.8, deep);
  g.restore();
}

/** Lit windows on a wall. */
function windows(
  o: Ground,
  x: number,
  y: number,
  w: number,
  h: number,
  seed: number,
  color: string,
) {
  if (o.lit) return;
  const { g, s, r } = o;
  g.fillStyle = `rgb(${color} / 0.75)`;
  const [dx, dy] = [s * 4.4, s * 5.6];
  let i = 0;
  for (let v = y + dy * 0.6; v < y + h - dy * 0.7; v += dy)
    for (let u = x + dx * 0.5; u < x + w - dx * 0.6; u += dx)
      if (r(seed + i++) < 0.4) g.fillRect(u, v, s * 1.9, s * 2.6);
}

/** A row of round treetops. */
function trees(o: Ground, from: number, to: number, high: number, dark: string, lit: string) {
  const { g, s, shore, r } = o;
  o.ink(dark, lit);
  for (let x = from, i = 0; x < to; x += s * 9, i++) {
    const t = high * (0.6 + r(i + from) * 0.5);
    blob(g, x, shore - t * 0.55, s * 9, t * 0.55);
  }
  g.fillRect(from, shore - high * 0.4, to - from, high * 0.4);
}

function palm(o: Ground, x: number, high: number, lean: number) {
  const { g, s, shore } = o;
  const [tx, ty] = [x + lean, shore - high];
  const line = (dark: string, lit: string, width: number) => {
    o.ink(dark, lit);
    g.strokeStyle = g.fillStyle;
    g.lineWidth = width;
    g.lineCap = 'round';
  };
  line('#0a0f1c', '#8a7050', s * 1.8);
  g.beginPath();
  g.moveTo(x, shore);
  g.quadraticCurveTo(x, shore - high * 0.5, tx, ty);
  g.stroke();
  line('#0a1420', '#4f8a4a', s * 1.5);
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.94 + (i / 8) * 1.12);
    const [dx, dy] = [Math.cos(a) * s * 17, Math.sin(a) * s * 11];
    g.beginPath();
    g.moveTo(tx, ty);
    g.quadraticCurveTo(tx + dx * 0.7, ty + dy - s * 3, tx + dx, ty + dy + s * 9);
    g.stroke();
  }
}

function bamboo(o: Ground, x: number, high: number) {
  const { g, s, shore, r } = o;
  o.ink('#0a1720', '#4c7a45');
  g.strokeStyle = g.fillStyle;
  for (let i = 0; i < 11; i++) {
    const lean = (i - 5) * s * 4.5;
    const top = high * (0.75 + r(i + x) * 0.3);
    g.lineWidth = s * 1.1;
    g.beginPath();
    g.moveTo(x + (i - 5) * s * 1.5, shore);
    g.quadraticCurveTo(x + lean * 0.4, shore - top * 0.9, x + lean * 1.7, shore - top * 0.86);
    g.stroke();
    for (let j = 0; j < 7; j++) {
      const t = 0.45 + j * 0.08;
      blob(g, x + lean * t * 1.5 + (j % 2 ? 1 : -1) * s * 3, shore - top * t, s * 5, s * 1.6);
    }
  }
}

/** A roof whose corners turn up. */
function eaves(g: G, x: number, y: number, w: number, h: number, curl: number) {
  g.beginPath();
  g.moveTo(x - w * 0.62, y - curl);
  g.quadraticCurveTo(x - w * 0.42, y + curl * 0.1, x - w * 0.3, y - h);
  g.lineTo(x + w * 0.3, y - h);
  g.quadraticCurveTo(x + w * 0.42, y + curl * 0.1, x + w * 0.62, y - curl);
  g.quadraticCurveTo(x + w * 0.5, y + curl * 0.3, x + w * 0.46, y);
  g.lineTo(x - w * 0.46, y);
  g.quadraticCurveTo(x - w * 0.5, y + curl * 0.3, x - w * 0.62, y - curl);
  g.fill();
}

const WARM = '255 190 96';

/** The village pond: the communal house, thatch, bamboo and areca palms. */
function village(o: Ground) {
  const { g, w, s, shore } = o;
  trees(o, 0, w, s * 26, '#0b1626', '#2d5340');
  bamboo(o, w * 0.07, s * 78);
  bamboo(o, w * 0.95, s * 66);
  const x = w * 0.72;
  o.ink('#171420', '#a5532f');
  g.fillRect(x - s * 34, shore - s * 20, s * 68, s * 20);
  o.ink('#0d1220', '#d3c3a0');
  for (let i = 0; i < 6; i++) g.fillRect(x + (i - 2.7) * s * 11.5, shore - s * 20, s * 2.4, s * 20);
  o.ink('#1c1520', '#a34a35');
  eaves(g, x, shore - s * 19, s * 92, s * 23, s * 10);
  for (const [at, wide] of [
    [0.24, 40],
    [0.36, 32],
    [0.52, 36],
  ] as const) {
    o.ink('#15141d', '#b69468');
    g.fillRect(w * at - s * wide * 0.4, shore - s * 12, s * wide * 0.8, s * 12);
    o.ink('#1b1820', '#c2a05c');
    poly(
      g,
      [w * at - s * wide * 0.56, shore - s * 10],
      [w * at - s * wide * 0.3, shore - s * 25],
      [w * at + s * wide * 0.3, shore - s * 25],
      [w * at + s * wide * 0.56, shore - s * 10],
    );
    lamp(o, w * at, shore - s * 5, s * 2, WARM);
  }
  for (const [at, high, lean] of [
    [0.15, 88, 8],
    [0.19, 70, -6],
    [0.445, 82, 5],
    [0.86, 92, -9],
    [0.6, 60, 6],
  ] as const)
    palm(o, w * at, s * high, s * lean);
  lamp(o, x - s * 14, shore - s * 9, s * 2.2, '255 120 70');
  lamp(o, x + s * 14, shore - s * 9, s * 2.2, '255 120 70');
  // Lotus leaves.
  o.ink('#0c2430', '#3f8f63');
  for (let i = 0; i < 16; i++) {
    const deep = 0.12 + o.r(i + 5) * 0.4;
    const at = i < 9 ? o.r(i) * 0.34 : 0.7 + o.r(i) * 0.3;
    blob(g, at * w, shore + deep * (o.h - shore), s * (4 + deep * 12), s * (1 + deep * 4));
  }
}

/** Hội An's riverside: yellow houses, the covered bridge and lanterns on strings. */
function lanterns(o: Ground) {
  const { g, w, s, shore, r } = o;
  trees(o, 0, w, s * 42, '#0c1424', '#2c4a3c');
  const bridge = w * 0.66;
  let i = 0;
  for (let x = -s * 8; x < w; i++) {
    const wide = s * (30 + r(i) * 16);
    if (Math.abs(x + wide / 2 - bridge) < s * 58) {
      x += s * 12;
      continue;
    }
    const high = s * (22 + r(i + 40) * 15);
    o.ink('#1d1820', i % 4 === 3 ? '#b8895a' : '#e2ab45');
    g.fillRect(x, shore - high, wide - s, high);
    o.ink('#120e16', '#5b3320');
    for (let j = 0; j < 3; j++)
      g.fillRect(x + wide * (0.14 + j * 0.28), shore - high * 0.45, wide * 0.17, high * 0.45);
    o.ink('#191019', '#8c4530');
    poly(
      g,
      [x - s * 3, shore - high + s * 2],
      [x + wide * 0.16, shore - high - s * 11],
      [x + wide * 0.84, shore - high - s * 11],
      [x + wide + s * 2, shore - high + s * 2],
    );
    windows(o, x + s * 2, shore - high + s * 3, wide - s * 4, high * 0.42, i * 31, WARM);
    x += wide;
  }
  o.ink('#1a1318', '#9d8a78');
  g.beginPath();
  g.rect(bridge - s * 56, shore - s * 15, s * 112, s * 15);
  for (const dx of [-30, 0, 30]) g.arc(bridge + dx * s, shore, s * 9, 0, Math.PI, true);
  g.fill('evenodd');
  o.ink('#1f1418', '#a8402e');
  g.fillRect(bridge - s * 48, shore - s * 31, s * 96, s * 17);
  o.ink('#1b1017', '#7f4234');
  eaves(g, bridge, shore - s * 30, s * 110, s * 15, s * 8);
  windows(o, bridge - s * 46, shore - s * 31, s * 92, s * 17, 7, WARM);
  const hues = ['255 92 70', '255 196 76', '96 214 160', '255 130 190', '120 176 255'];
  for (let row = 0; row < 2; row++) {
    const from = row ? w * 0.02 : w * 0.3;
    const long = w * 0.3;
    if (!o.lit) {
      g.strokeStyle = '#2a2430';
      g.lineWidth = s * 0.6;
      g.beginPath();
      g.moveTo(from, shore - s * 58);
      g.quadraticCurveTo(from + long / 2, shore - s * 40, from + long, shore - s * 58);
      g.stroke();
    }
    for (let j = 1; j < 9; j++) {
      const t = j / 9;
      const y = shore - s * (58 - 36 * t * (1 - t)) + s * 3;
      lamp(o, from + long * t, y, s * 2.7, hues[(j + row * 2) % 5] ?? WARM);
    }
  }
  for (const at of [0.22, 0.42, 0.84]) {
    const y = shore + (o.h - shore) * 0.3;
    o.ink('#0e0c14', '#7a4a30');
    g.beginPath();
    g.moveTo(at * w - s * 22, y - s * 4);
    g.quadraticCurveTo(at * w, y + s * 7, at * w + s * 22, y - s * 4);
    g.fill();
    lamp(o, at * w + s * 12, y - s * 7, s * 2.2, '255 170 80');
  }
}

/** A city's far side: blocks with windows. */
function blocks(o: Ground, high: number, seed: number, color: string) {
  const { g, w, s, shore, r } = o;
  for (let x = -s * 5, i = 0; x < w; i++) {
    const wide = s * (13 + r(i + seed) * 17);
    const tall = high * (0.35 + r(i * 3 + seed) * 0.65);
    o.ink(i % 2 ? '#131a30' : '#101629', i % 3 ? '#6f7896' : '#8a7f92');
    g.fillRect(x, shore - tall, wide, tall);
    windows(o, x, shore - tall, wide, tall, i * 17 + seed, color);
    x += wide + s * (r(i) * 4);
  }
}

/** Đà Nẵng's Dragon Bridge over the Hàn. */
function dragon(o: Ground) {
  const { g, w, s, shore } = o;
  blocks(o, s * 58, 3, '190 214 255');
  const [from, to] = [w * 0.06, w * 0.94];
  const deck = shore - s * 13;
  o.ink('#0e1322', '#a9b0bd');
  for (let i = 0; i <= 5; i++)
    g.fillRect(from + ((to - from) * i) / 5 - s * 3, deck, s * 6, s * 13);
  g.fillRect(0, deck, w, s * 4);
  const body = (t: number): [number, number] => [
    from + (to - from) * t,
    deck - Math.abs(Math.sin(t * Math.PI * 3)) * s * (t > 0.33 && t < 0.67 ? 44 : 27) - s * 2,
  ];
  for (const [width, dark, lit] of [
    [s * 8.5, '#6b4410', '#e79a1f'],
    [s * 4, '#b87a1c', '#ffd35e'],
  ] as const) {
    o.ink(dark, lit);
    g.strokeStyle = g.fillStyle;
    g.lineWidth = width;
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.beginPath();
    for (let i = 0; i <= 150; i++) g.lineTo(...body(i / 150));
    g.stroke();
  }
  for (let i = 1; i < 60; i++) {
    const [x, y] = body(i / 60);
    o.ink('#c98a24', '#ffc94a');
    poly(g, [x - s * 2.4, y - s * 3.4], [x, y - s * 8.4], [x + s * 2.4, y - s * 3.4]);
    if (i % 4 === 0) lamp(o, x, y, s * 1.3, '255 190 80');
  }
  // The head looks out to sea.
  const [x, y] = body(1);
  o.ink('#c07f1e', '#ffc03c');
  g.save();
  g.translate(x + s * 4, y - s * 13);
  g.scale(s, s);
  blob(g, 0, 0, 12, 9);
  poly(g, [6, -6], [27, -4], [26, 1], [8, 3]);
  poly(g, [6, 4], [22, 6], [20, 9], [4, 9]);
  poly(g, [-4, -7], [-20, -21], [-8, -14], [1, -8]);
  poly(g, [-9, -2], [-26, -6], [-16, 2], [-24, 8], [-8, 7]);
  g.restore();
  lamp(o, x + s * 8, y - s * 16, s * 1.8, '255 90 60');
}

/** Hồ Gươm: the Turtle Tower, the red bridge and old trees. */
function lake(o: Ground) {
  const { g, w, s, shore, r } = o;
  blocks(o, s * 44, 11, WARM);
  trees(o, 0, w, s * 34, '#0b1a22', '#2f5e40');
  for (let i = 0; i < 18; i++)
    lamp(o, w * ((i + 0.5) / 18), shore - s * (3 + r(i) * 3), s * 1.4, WARM);
  const x = w * 0.42;
  const foot = shore + s * 7;
  o.ink('#0d1a1c', '#4d7a48');
  blob(g, x, foot, s * 48, s * 8);
  const tier = (y: number, wide: number, high: number, doors: number) => {
    o.ink('#22212b', '#cdbf9f');
    g.fillRect(x - (s * wide) / 2, y - s * high, s * wide, s * high);
    if (!o.lit) g.fillStyle = `rgb(${WARM} / 0.8)`;
    else g.fillStyle = '#3a2a1c';
    for (let i = 0; i < doors; i++) {
      const dx = x + (i - (doors - 1) / 2) * ((s * wide) / doors);
      g.beginPath();
      g.moveTo(dx - s * 2.6, y - s * 1.5);
      g.lineTo(dx - s * 2.6, y - s * high * 0.5);
      g.arc(dx, y - s * high * 0.5, s * 2.6, Math.PI, 0);
      g.lineTo(dx + s * 2.6, y - s * 1.5);
      g.fill();
    }
    o.ink('#17171f', '#8f8670');
    g.fillRect(x - s * (wide / 2 + 2), y - s * (high + 2), s * (wide + 4), s * 3);
  };
  tier(foot - s * 3, 44, 19, 3);
  tier(foot - s * 24, 33, 15, 3);
  tier(foot - s * 41, 20, 10, 1);
  o.ink('#16141b', '#8d5a43');
  eaves(g, x, foot - s * 52, s * 28, s * 9, s * 5);
  lamp(o, x, foot - s * 6, s * 2, WARM);
  // Cầu Thê Húc.
  const [from, to] = [w * 0.7, w * 0.97];
  const arch = (t: number) => shore + s * 3 - Math.sin(t * Math.PI) * s * 15;
  o.ink('#6b1a1c', '#e8382c');
  g.strokeStyle = g.fillStyle;
  for (const [up, width] of [
    [0, 3.4],
    [8, 1.6],
  ] as const) {
    g.lineWidth = s * width;
    g.beginPath();
    for (let i = 0; i <= 40; i++) g.lineTo(from + ((to - from) * i) / 40, arch(i / 40) - s * up);
    g.stroke();
  }
  for (let i = 0; i <= 16; i++) {
    const px = from + ((to - from) * i) / 16;
    g.fillRect(px - s * 0.7, arch(i / 16) - s * 9, s * 1.4, s * 22);
    if (i % 4 === 2) lamp(o, px, arch(i / 16) - s * 10, s * 1.5, '255 110 80');
  }
}

/** Saigon from across the river. */
function skyline(o: Ground) {
  const { g, w, s, shore, r } = o;
  blocks(o, s * 74, 23, '178 208 255');
  const steps = (x: number, parts: [number, number][], dark: string, lit: string, seed: number) => {
    for (const [wide, high] of parts) {
      o.ink(dark, lit);
      g.fillRect(x - (s * wide) / 2, shore - s * high, s * wide, s * high);
      windows(
        o,
        x - (s * wide) / 2,
        shore - s * high,
        s * wide,
        s * high,
        seed + high,
        '200 226 255',
      );
    }
  };
  const mark = w * 0.74;
  steps(
    mark,
    [
      [44, 58],
      [35, 86],
      [26, 112],
      [17, 134],
      [9, 150],
    ],
    '#18223e',
    '#9fb2cf',
    50,
  );
  o.ink('#2a355a', '#dfe8f5');
  poly(
    g,
    [mark - s * 2, shore - s * 149],
    [mark, shore - s * 178],
    [mark + s * 2, shore - s * 149],
  );
  lamp(o, mark, shore - s * 178, s * 1.6, '255 80 80');
  const lotus = w * 0.3;
  o.ink('#1a2440', '#8fa9c9');
  g.beginPath();
  g.moveTo(lotus - s * 15, shore);
  g.quadraticCurveTo(lotus - s * 19, shore - s * 78, lotus + s * 3, shore - s * 126);
  g.quadraticCurveTo(lotus + s * 20, shore - s * 78, lotus + s * 16, shore);
  g.fill();
  windows(o, lotus - s * 12, shore - s * 82, s * 25, s * 80, 90, '200 226 255');
  o.ink('#2c3658', '#c3cede');
  blob(g, lotus + s * 15, shore - s * 86, s * 15, s * 3.4);
  lamp(o, lotus + s * 3, shore - s * 126, s * 1.5, '255 90 90');
  trees(o, 0, w, s * 13, '#0a1420', '#2d5a40');
  for (let i = 0; i < 22; i++) lamp(o, ((i + 0.5) / 22) * w, shore - s * 2, s * 1.2, WARM);
  for (const at of [0.14, 0.53, 0.9]) {
    const y = shore + (o.h - shore) * (0.2 + r(at * 90) * 0.14);
    o.ink('#121a2e', '#e9e4d6');
    poly(
      g,
      [at * w - s * 30, y - s * 6],
      [at * w + s * 30, y - s * 6],
      [at * w + s * 24, y + s * 2],
      [at * w - s * 25, y + s * 2],
    );
    g.fillRect(at * w - s * 20, y - s * 14, s * 36, s * 8);
    for (let i = 0; i < 6; i++)
      lamp(o, at * w + (i - 2.7) * s * 6, y - s * 10, s * 1, i % 2 ? '255 120 90' : WARM);
  }
}

/** Vịnh Hạ Long: limestone islands one behind another, junks and squid boats' lamps between them. */
function bay(o: Ground) {
  const { g, w, s, shore, r } = o;
  const island = (x: number, wide: number, high: number, seed: number) => {
    const n = 9;
    g.beginPath();
    g.moveTo(x - wide / 2, shore);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const bulge = Math.sin(Math.PI * Math.min(1, Math.max(0, t * 0.9 + 0.05))) ** 0.45;
      const y = shore - high * bulge * (0.8 + r(seed + i) * 0.3);
      const at = x - wide / 2 + wide * t;
      g.quadraticCurveTo(at - wide * 0.07, y - s * 3 * r(seed + i + 20), at, y);
    }
    g.lineTo(x + wide / 2, shore);
    g.fill();
  };
  for (const [row, dark, lit, high] of [
    [0, '#15233f', '#56708c', 62],
    [1, '#101b33', '#4a6f74', 84],
    [2, '#0b1428', '#3f6b52', 58],
  ] as const) {
    let x = -s * (20 - row * 30);
    for (let i = 0; x < w + s * 30; i++) {
      const seed = row * 50 + i * 7;
      const wide = s * (34 + r(seed) * 58);
      o.ink(dark, lit);
      island(x + wide / 2, wide, s * high * (0.45 + r(seed + 3) * 0.65), seed);
      if (row === 2) {
        // Trees on top, bare rock at the foot.
        o.ink('#1a2440', '#a8a89a');
        g.fillRect(x + wide * 0.08, shore - s * 4, wide * 0.84, s * 4);
      }
      x += wide * (row ? 1.15 + r(seed + 5) * 1.3 : 0.72);
    }
  }
  for (const [at, deep, size] of [
    [0.2, 0.22, 1],
    [0.55, 0.12, 0.72],
    [0.83, 0.34, 1.2],
  ] as const) {
    const [x, y, z] = [w * at, shore + (o.h - shore) * deep, s * size];
    o.ink('#0c0a14', '#6b4028');
    poly(
      g,
      [x - z * 28, y - z * 7],
      [x + z * 30, y - z * 8],
      [x + z * 22, y + z * 3],
      [x - z * 22, y + z * 3],
    );
    g.fillRect(x - z * 12, y - z * 13, z * 26, z * 7);
    for (const [dx, high, wide] of [
      [-14, 34, 15],
      [3, 46, 20],
      [19, 30, 13],
    ] as const) {
      o.ink('#3a1a1e', '#d8603a');
      g.beginPath();
      g.moveTo(x + dx * z, y - z * 13);
      g.quadraticCurveTo(
        x + (dx - wide * 0.7) * z,
        y - z * high * 0.6,
        x + (dx + 1) * z,
        y - z * (13 + high),
      );
      g.quadraticCurveTo(
        x + (dx + wide * 0.95) * z,
        y - z * (high * 0.75 + 8),
        x + (dx + wide * 0.7) * z,
        y - z * 14,
      );
      g.fill();
    }
    for (let i = 0; i < 4; i++) lamp(o, x + (i * 7 - 9) * z, y - z * 9, z * 1.3, WARM);
  }
  for (let i = 0; i < 7; i++)
    lamp(o, w * (0.06 + 0.135 * i + r(i) * 0.05), shore - s * 1.5, s * 1.5, '170 255 215');
}

const PLACES = [village, lanterns, dragon, lake, skyline, bay] as const;
export const LANDS = PLACES.length;
/** The sky's colours, top to foot. */
const SKIES = [
  ['#050816', '#0d1a3a', '#223a5c'],
  ['#080616', '#1b1440', '#4a2c56'],
  ['#040a18', '#0a2145', '#1d4a6e'],
  ['#060714', '#141b40', '#3d3358'],
  ['#040613', '#101942', '#343a72'],
  ['#03101c', '#0b2a45', '#2f5f74'],
] as const;

/** The picture of a place at night, and of what fire lights there. */
export function paintLand(place: number, w: number, h: number, shore: number, dpr: number) {
  return [false, true].map((lit) => {
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const g = canvas.getContext('2d', { alpha: false }) as G;
    g.scale(dpr, dpr);
    const [top, middle, foot] = SKIES[place] ?? SKIES[0];
    const r = (i: number) => Math.abs(Math.sin(i * 127.1 + place * 31.7) * 43758.5453) % 1;
    if (!lit) {
      const sky = g.createLinearGradient(0, 0, 0, shore);
      sky.addColorStop(0, top);
      sky.addColorStop(0.62, middle);
      sky.addColorStop(1, foot);
      g.fillStyle = sky;
      g.fillRect(0, 0, w, shore);
      for (let i = 0; i < 170; i++) {
        g.fillStyle = `rgb(214 226 255 / ${0.12 + r(i + 400) * 0.45})`;
        blob(g, r(i) * w, r(i + 200) ** 1.4 * shore * 0.9, 0.4 + r(i + 600) * 0.7);
      }
      const water = g.createLinearGradient(0, shore, 0, h);
      water.addColorStop(0, middle);
      water.addColorStop(1, top);
      g.fillStyle = water;
      g.fillRect(0, shore, w, h - shore);
    } else {
      const water = g.createLinearGradient(0, shore, 0, h);
      water.addColorStop(0, '#66758c');
      water.addColorStop(1, '#141a26');
      g.fillStyle = water;
      g.fillRect(0, shore, w, h - shore);
    }
    const s = Math.max(0.62, Math.min(1.7, Math.min(h / 520, w / 620)));
    (PLACES[place] ?? village)({
      g,
      w,
      h,
      shore,
      s,
      lit,
      r,
      ink: (dark, bright) => {
        g.fillStyle = lit ? bright : dark;
      },
    });
    // The far bank, in the water.
    g.save();
    g.beginPath();
    g.rect(0, shore, w, h - shore);
    g.clip();
    g.globalAlpha = 0.28;
    g.translate(0, shore);
    g.scale(1, -0.6);
    const deep = (h - shore) / 0.6;
    g.drawImage(canvas, 0, (shore - deep) * dpr, w * dpr, deep * dpr, 0, -deep, w, deep);
    g.restore();
    g.fillStyle = lit ? '#3b3f46' : '#070a14';
    g.fillRect(0, shore - 1, w, 2);
    return canvas;
  }) as [HTMLCanvasElement, HTMLCanvasElement];
}
