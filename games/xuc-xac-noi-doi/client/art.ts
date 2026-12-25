/** What is painted on canvases: the dice's faces, the bowls' glaze and the table under them. */
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';

/** Each seat's colour: the brush on its bowl and the ring round its picture. */
export const COLORS = ['#c23a2c', '#2b57ad', '#2c8a56', '#c9820f', '#7a45a3', '#12808c'] as const;

const texture = (canvas: HTMLCanvasElement) => {
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  map.anisotropy = 4;
  return map;
};

function sheet(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext('2d') as CanvasRenderingContext2D] as const;
}

/** A repeatable random source, so the wood is the same on every load. */
function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const [A, B, C] = [0.27, 0.5, 0.73];
/** Where the pips of each face lie, from 0 to 1. */
export const PIPS: Record<number, readonly (readonly [number, number])[]> = {
  1: [[B, B]],
  2: [
    [A, A],
    [C, C],
  ],
  3: [
    [A, A],
    [B, B],
    [C, C],
  ],
  4: [
    [A, A],
    [C, A],
    [A, C],
    [C, C],
  ],
  5: [
    [A, A],
    [C, A],
    [B, B],
    [A, C],
    [C, C],
  ],
  6: [
    [A, A],
    [C, A],
    [A, B],
    [C, B],
    [A, C],
    [C, C],
  ],
};

/** The points of a five-pointed star round (x, y). */
export const star = (x: number, y: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI * i) / 5 - Math.PI / 2;
    const at = i % 2 ? r * 0.46 : r;
    return [x + at * Math.cos(a), y + at * Math.sin(a)] as const;
  });

/** The order of the faces on the sheet, three to a row: a box's sides. */
const SHEET = [2, 5, 1, 6, 3, 4];

/** The die's six faces: ivory with drilled pips, red ones and fours; a wild one is a red star. */
export function dieTexture(wild: boolean) {
  const size = 256;
  const [canvas, ctx] = sheet(size * 3, size * 2);
  for (const [i, n] of SHEET.entries()) {
    ctx.save();
    ctx.translate((i % 3) * size, Math.floor(i / 3) * size);
    ctx.fillStyle = '#fbf0da';
    ctx.fillRect(0, 0, size, size);
    const red = n === 1 || n === 4;
    const r = n === 1 ? (wild ? 84 : 52) : 27;
    for (const [x, y] of PIPS[n] ?? []) {
      const [cx, cy] = [x * size, y * size];
      const pit = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      pit.addColorStop(0, red ? '#6d080b' : '#050303');
      pit.addColorStop(1, red ? '#c81f1a' : '#1c1412');
      const shape = (grow: number, shift: number) => {
        ctx.beginPath();
        if (n === 1 && wild)
          for (const [px, py] of star(cx + shift, cy + shift + 6, r + grow)) ctx.lineTo(px, py);
        else ctx.arc(cx + shift, cy + shift, r + grow, 0, Math.PI * 2);
        ctx.closePath();
        ctx.fill();
      };
      ctx.fillStyle = '#d5c3a0';
      shape(4, 2);
      ctx.fillStyle = pit;
      shape(0, 0);
    }
    ctx.restore();
  }
  return texture(canvas);
}

/** A bowl's glaze, unrolled (rim at the bottom): cream with a painted band of flowers. */
export function bowlTexture(color: string) {
  const [w, h] = [1024, 320];
  const [canvas, ctx] = sheet(w, h);
  const random = dice(77);
  const glaze = ctx.createLinearGradient(0, 0, 0, h);
  glaze.addColorStop(0, '#e6dcc4');
  glaze.addColorStop(0.5, '#f7f0df');
  glaze.addColorStop(1, '#efe5cf');
  ctx.fillStyle = glaze;
  ctx.fillRect(0, 0, w, h);
  // Fine cracks in the glaze.
  ctx.strokeStyle = 'rgb(140 118 82 / 0.16)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 90; i++) {
    let [x, y, a] = [random() * w, random() * h, random() * 6.3];
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < 5; k++) {
      a += (random() - 0.5) * 1.3;
      x += Math.cos(a) * 16;
      y += Math.sin(a) * 16;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = ctx.fillStyle = color;
  const band = (y: number, height: number) => ctx.fillRect(0, y, w, height);
  band(h - 26, 18);
  band(h - 40, 5);
  band(58, 7);
  band(28, 16);
  // Petals standing round the foot.
  for (let i = 0; i < 32; i++) {
    const x = (i + 0.5) * (w / 32);
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(x, 82, 11, 15, 0, 0, Math.PI);
    ctx.fill();
  }
  const flowers = 6;
  // The one before the first draws the leaves that run over the seam.
  for (let i = -1; i < flowers; i++) {
    const x = (i + 0.5) * (w / flowers);
    const y = 190;
    // Leaves on a stem that winds from flower to flower.
    ctx.globalAlpha = 0.9;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x + 40, y + 6);
    ctx.bezierCurveTo(x + 62, y + 52, x + w / flowers - 62, y - 52, x + w / flowers - 40, y - 6);
    ctx.stroke();
    for (const [dx, dy, turn] of [
      [64, 34, 0.9],
      [104, -34, 0.9],
      [84, 0, -0.5],
    ] as const) {
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.ellipse(x + dx, y + dy, 21, 9, turn, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const [ring, count, long, wide, alpha] of [
      [33, 10, 19, 10, 0.55],
      [19, 7, 15, 9, 0.95],
    ] as const)
      for (let p = 0; p < count; p++) {
        const a = (p / count) * Math.PI * 2;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.ellipse(x + Math.cos(a) * ring, y + Math.sin(a) * ring, long, wide, a, 0, Math.PI * 2);
        ctx.fill();
      }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#f7f0df';
    ctx.beginPath();
    ctx.arc(x, y, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
  }
  ctx.globalAlpha = 1;
  const map = texture(canvas);
  map.wrapS = RepeatWrapping;
  return map;
}

/** The lacquered boards of the table, which repeat. */
export function woodTexture() {
  const size = 1024;
  const [canvas, ctx] = sheet(size, size);
  const random = dice(4021);
  const boards = 4;
  const wide = size / boards;
  for (let b = 0; b < boards; b++) {
    const y = b * wide;
    const tone = 23 + random() * 5;
    ctx.fillStyle = `hsl(${14 + random() * 5} 52% ${tone}%)`;
    ctx.fillRect(0, y, size, wide);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, y, size, wide);
    ctx.clip();
    // The grain: long lines that swell round a knot.
    const knot = [random() * size, y + wide * (0.3 + random() * 0.4)] as const;
    for (let i = 0; i < 44; i++) {
      const at = y + (i / 44) * wide + random() * 4;
      ctx.strokeStyle = random() < 0.35 ? 'rgb(255 178 112 / 0.09)' : 'rgb(20 5 2 / 0.2)';
      ctx.lineWidth = 0.8 + random() * 2.4;
      ctx.beginPath();
      for (let x = -8; x <= size + 8; x += 24) {
        const near = Math.exp(-(((x - knot[0]) / 95) ** 2));
        const off = at - knot[1];
        const bend = near * Math.sign(off) * 26 * Math.exp(-Math.abs(off) / 48);
        // The lines meet themselves at the edge, where the boards repeat.
        const wave = Math.sin((x / size) * Math.PI * 2 + b * 2) * 5;
        ctx.lineTo(x, at + wave + bend);
      }
      ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = 'rgb(10 2 0 / 0.72)';
    ctx.fillRect(0, y - 2, size, 4);
    ctx.fillStyle = 'rgb(255 190 130 / 0.13)';
    ctx.fillRect(0, y + 2, size, 2);
  }
  const map = texture(canvas);
  map.wrapS = map.wrapT = RepeatWrapping;
  return map;
}

/** The brass inlay in the middle of the table: the star and rings of a bronze drum. */
export function inlayTexture() {
  const size = 1024;
  const [canvas, ctx] = sheet(size, size);
  const m = size / 2;
  ctx.translate(m, m);
  const dark = ctx.createRadialGradient(0, 0, 0, 0, 0, m);
  dark.addColorStop(0, 'rgb(22 7 4 / 0.82)');
  dark.addColorStop(0.72, 'rgb(22 7 4 / 0.62)');
  dark.addColorStop(0.97, 'rgb(22 7 4 / 0.5)');
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.arc(0, 0, m - 6, 0, Math.PI * 2);
  ctx.fill();
  const brass = ctx.createLinearGradient(-m, -m, m, m);
  brass.addColorStop(0, '#f1cf86');
  brass.addColorStop(0.5, '#b57f35');
  brass.addColorStop(1, '#ecc577');
  ctx.strokeStyle = ctx.fillStyle = brass;
  const ring = (r: number, width: number) => {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  };
  ring(m - 12, 9);
  ring(m - 30, 3);
  ring(m - 92, 3);
  ring(m - 106, 5);
  // Sawteeth, dots in circles, then birds flying round.
  for (let i = 0; i < 84; i++) {
    ctx.save();
    ctx.rotate((i / 84) * Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(m - 34, -13);
    ctx.lineTo(m - 34, 13);
    ctx.lineTo(m - 58, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(m - 76, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  for (let i = 0; i < 12; i++) {
    ctx.save();
    ctx.rotate((i / 12) * Math.PI * 2);
    ctx.translate(m - 148, 0);
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(-58, 2);
    ctx.quadraticCurveTo(-24, -10, 6, -6);
    ctx.quadraticCurveTo(-4, -30, -26, -40);
    ctx.quadraticCurveTo(12, -38, 26, -6);
    ctx.quadraticCurveTo(38, -14, 62, -8);
    ctx.quadraticCurveTo(36, 0, 20, 10);
    ctx.quadraticCurveTo(-18, 18, -58, 2);
    ctx.fill();
    ctx.restore();
  }
  ring(m - 202, 5);
  ring(m - 214, 2);
  return texture(canvas);
}
