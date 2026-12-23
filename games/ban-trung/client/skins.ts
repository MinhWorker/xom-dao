/**
 * The eight skins every egg can wear, painted once into one sheet. Each is a map wrapped round
 * the same egg: across is around it, up is from its blunt end to its tip.
 */
import { KINDS } from '../server/game/model.js';

export const SHEET = { cols: 2, rows: 4 };

export function lcg(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

type Ctx = CanvasRenderingContext2D;
type Rng = () => number;
/** Draws a thing again a full turn left and right, so nothing stops at the seam. */
type Wrap = (draw: () => void) => void;

const TAU = Math.PI * 2;

/** Ovals scattered evenly over the egg: wider on the map towards its ends, where it narrows. */
function speckle(
  c: Ctx,
  rng: Rng,
  wrap: Wrap,
  n: number,
  [small, large]: [number, number],
  colors: string[],
  [from, to] = [0.03, 0.97],
) {
  for (let i = 0; i < n; i++) {
    const x = rng() * 512;
    const v = Math.acos(1 - 2 * (from + rng() * (to - from))) / Math.PI;
    const r = small + (large - small) * rng() ** 3;
    const wide = Math.min(8, 1 / Math.max(0.12, Math.sin(v * Math.PI)));
    const turn = rng() * 0.8 - 0.4;
    c.fillStyle = colors[Math.floor(rng() * colors.length)] as string;
    wrap(() => {
      c.beginPath();
      c.ellipse(x, v * 256, r * wide * (0.8 + rng() * 0.5), r, turn, 0, TAU);
      c.fill();
    });
  }
}

/** Green leaves lying from the tip: a band with a ragged lower edge. */
function leaves(c: Ctx, wrap: Wrap, count: number, deep: number, fill: string, dark: string) {
  c.fillStyle = fill;
  c.strokeStyle = dark;
  c.lineWidth = 4;
  c.lineJoin = 'round';
  const step = 512 / count;
  for (let i = 0; i < count; i++) {
    const x = i * step;
    wrap(() => {
      c.beginPath();
      c.moveTo(x, -6);
      c.quadraticCurveTo(x - 2, deep * 0.6, x + step / 2, deep);
      c.quadraticCurveTo(x + step + 2, deep * 0.6, x + step, -6);
      c.closePath();
      c.fill();
      c.stroke();
    });
  }
}

const PAINT: Record<(typeof KINDS)[number], (c: Ctx, rng: Rng, wrap: Wrap) => void> = {
  'dua-hau'(c, rng, wrap) {
    c.fillStyle = '#6fbf4b';
    c.fillRect(0, 0, 512, 256);
    speckle(c, rng, wrap, 260, [2, 7], ['#7fcd58', '#62b042', '#8ad564']);
    const bands = 8;
    for (let i = 0; i < bands; i++) {
      const x = (i * 512) / bands;
      const left: [number, number][] = [];
      const right: [number, number][] = [];
      for (let y = -8; y <= 264; y += 12) {
        left.push([x - 14 - rng() * 11, y]);
        right.push([x + 14 + rng() * 11, y]);
      }
      c.fillStyle = '#17532a';
      wrap(() => {
        c.beginPath();
        for (const [px, py] of [...left, ...right.reverse()]) c.lineTo(px, py);
        right.reverse();
        c.fill();
      });
    }
    c.fillStyle = '#8a6a35';
    c.fillRect(0, 0, 512, 10);
  },
  'trung-ga'(c, rng, wrap) {
    c.fillStyle = '#c98456';
    c.fillRect(0, 0, 512, 256);
    speckle(c, rng, wrap, 500, [2, 9], ['#d0905f33', '#bd774b44', '#d99b6a33']);
    speckle(c, rng, wrap, 70, [1.5, 3.5], ['#8f5230aa', '#a4613c99']);
  },
  'thanh-long'(c, rng, wrap) {
    c.fillStyle = '#e02a74';
    c.fillRect(0, 0, 512, 256);
    speckle(c, rng, wrap, 220, [3, 10], ['#ee4a8b55', '#c91d6155', '#f5669d44']);
    for (let row = 5; row >= 0; row--) {
      const n = [3, 5, 6, 6, 5, 3][row] as number;
      const y = 12 + row * 44;
      for (let i = 0; i < n; i++) {
        const x = ((i + (row % 2) / 2) * 512) / n + rng() * 8;
        const w = 150 / n;
        wrap(() => {
          const shade = c.createLinearGradient(0, y - 34, 0, y + 30);
          shade.addColorStop(0, '#a9d24a');
          shade.addColorStop(0.22, '#a4c44e');
          shade.addColorStop(0.4, '#f0588f');
          shade.addColorStop(1, '#e02a74');
          c.fillStyle = shade;
          c.strokeStyle = '#9c1550';
          c.lineWidth = 3;
          c.beginPath();
          c.moveTo(x, y - 36);
          c.quadraticCurveTo(x + w * 0.7, y, x + w, y + 30);
          c.quadraticCurveTo(x, y + 14, x - w, y + 30);
          c.quadraticCurveTo(x - w * 0.7, y, x, y - 36);
          c.fill();
          c.stroke();
        });
      }
    }
  },
  'trung-vit'(c, rng, wrap) {
    c.fillStyle = '#d9ebe6';
    c.fillRect(0, 0, 512, 256);
    speckle(c, rng, wrap, 400, [3, 14], ['#c5ded833', '#ebf6f244', '#b4d2cc33']);
    speckle(c, rng, wrap, 26, [1.5, 3], ['#9dbdb688']);
  },
  dua(c, _rng, wrap) {
    c.fillStyle = '#a8620f';
    c.fillRect(0, 0, 512, 256);
    const n = 10;
    const w = 512 / n;
    for (let row = -1; row < 12; row++) {
      for (let i = 0; i < n; i++) {
        const x = (i + (row & 1) / 2) * w;
        const y = row * 24;
        wrap(() => {
          const fill = c.createRadialGradient(x, y - 5, 2, x, y, 28);
          fill.addColorStop(0, '#ffdf5a');
          fill.addColorStop(0.6, '#f7b51f');
          fill.addColorStop(1, '#d98a10');
          c.fillStyle = fill;
          c.beginPath();
          c.moveTo(x, y - 21);
          c.lineTo(x + w / 2 - 4, y);
          c.lineTo(x, y + 21);
          c.lineTo(x - w / 2 + 4, y);
          c.fill();
          c.fillStyle = '#7d4508';
          c.beginPath();
          c.ellipse(x, y + 2, 5, 3.5, 0, 0, TAU);
          c.fill();
        });
      }
    }
    leaves(c, wrap, 9, 58, '#4f9a34', '#2c6420');
    leaves(c, wrap, 7, 36, '#79bd47', '#2c6420');
  },
  'mang-cut'(c, rng, wrap) {
    c.fillStyle = '#5b2352';
    c.fillRect(0, 0, 512, 256);
    speckle(c, rng, wrap, 320, [3, 13], ['#6e2d6344', '#48194144', '#7c376f33']);
    speckle(c, rng, wrap, 40, [1.5, 5], ['#c9a06a66', '#8c5a5a77']);
    leaves(c, wrap, 4, 92, '#a9bf62', '#4d5f2a');
    c.fillStyle = '#6b5a30';
    c.fillRect(0, 0, 512, 16);
  },
  'trung-cut'(c, rng, wrap) {
    c.fillStyle = '#f1e3c4';
    c.fillRect(0, 0, 512, 256);
    speckle(c, rng, wrap, 200, [3, 8], ['#dcc79c66', '#e8d6ae88']);
    speckle(c, rng, wrap, 74, [4, 19], ['#4a2c1c', '#5d3922', '#3a2116']);
    speckle(c, rng, wrap, 190, [1.2, 4], ['#4a2c1c', '#6d4629']);
  },
  cam(c, rng, wrap) {
    c.fillStyle = '#f57c14';
    c.fillRect(0, 0, 512, 256);
    speckle(c, rng, wrap, 900, [1.4, 3], ['#d9620a99', '#ffa04488', '#e06c0c88']);
    leaves(c, wrap, 3, 46, '#4d9c3a', '#255f22');
    c.fillStyle = '#7a5a2a';
    c.fillRect(0, 0, 512, 12);
  },
};

/** The colours each kind bursts into: its skin or shell, then its inside. */
export const BURST: { shell: string; flesh: string[] }[] = [
  { shell: '#2f7a3a', flesh: ['#ff4a52', '#ff6a63', '#2a1a16'] },
  { shell: '#c98456', flesh: ['#ffb71f', '#fff6df', '#ffc94a'] },
  { shell: '#e02a74', flesh: ['#fff4f4', '#ffffff', '#2c2226'] },
  { shell: '#d9ebe6', flesh: ['#ff9417', '#fff6df', '#ffab33'] },
  { shell: '#c98a18', flesh: ['#ffe066', '#ffd23c', '#fff0a0'] },
  { shell: '#5b2352', flesh: ['#fffaf0', '#ffffff', '#b04a7c'] },
  { shell: '#e9d8b4', flesh: ['#ffc02e', '#fff6df', '#ffd566'] },
  { shell: '#f57c14', flesh: ['#ffa62b', '#ffbf47', '#fff0c0'] },
];

/** Every skin on one sheet; the skin of kind `k` is in column `k % 2`, row `k >> 1` from the top. */
export function paintSkins(): HTMLCanvasElement {
  const sheet = document.createElement('canvas');
  sheet.width = 512 * SHEET.cols;
  sheet.height = 256 * SHEET.rows;
  const c = sheet.getContext('2d') as Ctx;
  KINDS.forEach((kind, i) => {
    c.save();
    c.translate((i % SHEET.cols) * 512, Math.floor(i / SHEET.cols) * 256);
    c.beginPath();
    c.rect(0, 0, 512, 256);
    c.clip();
    PAINT[kind](c, lcg(i * 77 + 13), (draw) => {
      for (const turn of [-512, 0, 512]) {
        c.save();
        c.translate(turn, 0);
        draw();
        c.restore();
      }
    });
    c.restore();
  });
  return sheet;
}
