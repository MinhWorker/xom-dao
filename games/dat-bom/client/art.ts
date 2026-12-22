/** The pictures painted in code: the arena's flagstones and the ground it stands on. */
import { CanvasTexture, SRGBColorSpace } from 'three';
import { SPAWNS } from '../server/game/arena.js';
import { COLS, ROWS } from '../server/game/model.js';

function lcg(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function painting(w: number, h: number) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, c: canvas.getContext('2d') as CanvasRenderingContext2D };
}

const texture = (canvas: HTMLCanvasElement) => {
  const t = new CanvasTexture(canvas);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 4;
  return t;
};

/** Fills a rectangle's soft shadow only, spread by `blur`: works where canvas filters do not. */
function shade(
  c: CanvasRenderingContext2D,
  [x, y, w, h]: readonly [number, number, number, number],
  color: string,
  blur: number,
) {
  const away = 10_000;
  c.save();
  c.shadowColor = color;
  c.shadowBlur = blur;
  c.shadowOffsetX = away;
  c.fillStyle = '#000';
  c.fillRect(x - away, y, w, h);
  c.restore();
}

/** The floor: worn flagstones, dark where pillars and walls meet it, lit from the braziers' corners, a ring in each seat's corner. */
export function floorTexture(colors: readonly string[], size = 112) {
  const { canvas, c } = painting(COLS * size, ROWS * size);
  const r = lcg(11);
  c.fillStyle = '#2b3147';
  c.fillRect(0, 0, canvas.width, canvas.height);

  const slab = (x: number, y: number, w: number, h: number, light: number) => {
    const gap = 2.5;
    const tone = light + (r() - 0.5) * 5;
    c.beginPath();
    c.roundRect(x + gap, y + gap, w - gap * 2, h - gap * 2, 7);
    c.fillStyle = `hsl(${222 + r() * 10} ${19 + r() * 5}% ${tone}%)`;
    c.fill();
    c.save();
    c.clip();
    c.lineWidth = 5;
    c.strokeStyle = 'rgb(255 255 255 / 0.13)';
    c.beginPath();
    c.moveTo(x + gap, y + h);
    c.lineTo(x + gap, y + gap);
    c.lineTo(x + w, y + gap);
    c.stroke();
    c.strokeStyle = 'rgb(8 10 24 / 0.3)';
    c.beginPath();
    c.moveTo(x + w - gap, y);
    c.lineTo(x + w - gap, y + h - gap);
    c.lineTo(x, y + h - gap);
    c.stroke();
    for (let i = 0; i < 12; i++) {
      c.fillStyle = r() < 0.5 ? 'rgb(255 255 255 / 0.05)' : 'rgb(8 10 24 / 0.1)';
      c.beginPath();
      c.arc(x + r() * w, y + r() * h, 1 + r() * 3.5, 0, 7);
      c.fill();
    }
    if (r() < 0.14) {
      c.strokeStyle = 'rgb(10 12 26 / 0.4)';
      c.lineWidth = 2;
      c.beginPath();
      let px = x + r() * w;
      let py = y;
      c.moveTo(px, py);
      while (py < y + h * 0.7) {
        px += (r() - 0.5) * 26;
        py += 10 + r() * 12;
        c.lineTo(px, py);
      }
      c.stroke();
    }
    c.restore();
  };
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const light = (x + y) % 2 ? 42 : 38;
      const [px, py] = [x * size, y * size];
      const kind = r();
      if (kind < 0.16) {
        slab(px, py, size, size / 2, light);
        slab(px, py + size / 2, size, size / 2, light);
      } else if (kind < 0.26) {
        slab(px, py, size / 2, size, light);
        slab(px + size / 2, py, size / 2, size, light);
      } else slab(px, py, size, size, light);
    }
  }

  SPAWNS.forEach((s, seat) => {
    const [x, y] = [(s.x + 0.5) * size, (s.y + 0.5) * size];
    c.globalAlpha = 0.55;
    c.strokeStyle = colors[seat % colors.length] as string;
    c.lineWidth = size * 0.05;
    c.beginPath();
    c.arc(x, y, size * 0.36, 0, 7);
    c.stroke();
    c.globalAlpha = 0.16;
    c.fillStyle = c.strokeStyle;
    c.fill();
    c.globalAlpha = 1;
  });

  const dusk = 'rgb(6 8 22 / 0.6)';
  for (let y = 1; y < ROWS; y += 2)
    for (let x = 1; x < COLS; x += 2) shade(c, [x * size, y * size, size, size], dusk, size * 0.34);
  const [w, h] = [canvas.width, canvas.height];
  for (const edge of [
    [-size, -size, size, h + size * 2],
    [w, -size, size, h + size * 2],
    [-size, -size, w + size * 2, size],
    [-size, h, w + size * 2, size],
  ] as const)
    shade(c, edge, dusk, size * 0.55);

  c.globalCompositeOperation = 'soft-light';
  for (const [x, y] of [
    [0, 0],
    [w, 0],
    [0, h],
    [w, h],
  ] as const) {
    const glow = c.createRadialGradient(x, y, 0, x, y, size * 4.6);
    glow.addColorStop(0, 'rgb(255 176 84 / 0.95)');
    glow.addColorStop(1, 'rgb(255 150 60 / 0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, w, h);
  }
  return texture(canvas);
}

/** World units the ground's picture covers, across and down. */
export const GROUND = { w: 44, d: 33 };

/** The ground outside: night grass with a trodden path round the wall and the braziers' light on it. */
export function groundTexture() {
  const px = 32;
  const { canvas, c } = painting(GROUND.w * px, GROUND.d * px);
  const r = lcg(23);
  const [cx, cy] = [canvas.width / 2, canvas.height / 2];
  c.fillStyle = '#1a2a30';
  c.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < 240; i++) {
    const [x, y, size] = [r() * canvas.width, r() * canvas.height, 20 + r() * 70];
    const blot = c.createRadialGradient(x, y, 0, x, y, size);
    const tone = r() < 0.5 ? '34 58 56' : '18 30 38';
    blot.addColorStop(0, `rgb(${tone} / 0.5)`);
    blot.addColorStop(1, `rgb(${tone} / 0)`);
    c.fillStyle = blot;
    c.fillRect(x - size, y - size, size * 2, size * 2);
  }
  for (let i = 0; i < 1500; i++) {
    const [x, y] = [r() * canvas.width, r() * canvas.height];
    c.strokeStyle = r() < 0.5 ? 'rgb(88 128 108 / 0.3)' : 'rgb(8 16 22 / 0.4)';
    c.lineWidth = 1.4;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + (r() - 0.5) * 5, y - 4 - r() * 5);
    c.stroke();
  }
  const [hw, hh] = [(COLS / 2 + 0.6) * px, (ROWS / 2 + 0.6) * px];
  shade(c, [cx - hw, cy - hh, hw * 2, hh * 2], 'rgb(56 50 58 / 0.95)', px * 2.2);
  shade(c, [cx - hw, cy - hh, hw * 2, hh * 2], 'rgb(6 8 18 / 0.75)', px * 0.8);
  c.globalCompositeOperation = 'lighter';
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const [x, y] = [cx + sx * hw, cy + sy * hh];
      const glow = c.createRadialGradient(x, y, 0, x, y, px * 4.4);
      glow.addColorStop(0, 'rgb(255 160 72 / 0.5)');
      glow.addColorStop(0.4, 'rgb(220 120 50 / 0.17)');
      glow.addColorStop(1, 'rgb(200 90 30 / 0)');
      c.fillStyle = glow;
      c.fillRect(x - px * 5, y - px * 5, px * 10, px * 10);
    }
  }
  return texture(canvas);
}
