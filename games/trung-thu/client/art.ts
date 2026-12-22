/** Textures painted in code: the pond's bed and the water's waves. */
import {
  CanvasTexture,
  Color,
  DataTexture,
  LinearFilter,
  LinearMipmapNearestFilter,
  RepeatWrapping,
  RGBAFormat,
  SRGBColorSpace,
} from 'three';
import { POND } from '../server/game/model.js';
import { quirk, SILK } from './pieces.js';

function sheetOf(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return { canvas, c: canvas.getContext('2d') as CanvasRenderingContext2D };
}

/** The bed of the pond from above: pale sand and pebbles at the edge, deep green in the middle. */
export function bedTexture() {
  const [w, h] = [1024, 664];
  const { canvas, c } = sheetOf(w, h);
  const round = (stops: [number, string][]) => {
    c.save();
    c.translate(w / 2, h / 2);
    c.scale(w / 2, h / 2);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    for (const [at, color] of stops) g.addColorStop(at, color);
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  };
  round([
    [0, '#083a4d'],
    [0.5, '#0a4656'],
    [0.78, '#125f64'],
    [0.92, '#2a7a70'],
    [1, '#4a8773'],
  ]);
  for (let i = 0; i < 70; i++) {
    const a = quirk(i, 31) * Math.PI * 2;
    const r = Math.sqrt(quirk(i, 32)) * 0.9;
    const x = w / 2 + (Math.cos(a) * r * w) / 2;
    const y = h / 2 + (Math.sin(a) * r * h) / 2;
    const size = 26 + quirk(i, 33) * 70;
    const g = c.createRadialGradient(x, y, 0, x, y, size);
    const dark = i % 3 > 0;
    g.addColorStop(0, dark ? 'rgb(4 44 56 / 0.34)' : 'rgb(48 150 132 / 0.2)');
    g.addColorStop(1, dark ? 'rgb(4 44 56 / 0)' : 'rgb(48 150 132 / 0)');
    c.fillStyle = g;
    c.fillRect(x - size, y - size, size * 2, size * 2);
  }
  for (let i = 0; i < 560; i++) {
    const a = quirk(i, 34) * Math.PI * 2;
    const r = 1 - quirk(i, 35) ** 2.4 * 0.42;
    const x = w / 2 + (Math.cos(a) * r * w) / 2;
    const y = h / 2 + (Math.sin(a) * r * h) / 2;
    const size = 1.5 + quirk(i, 36) * 3.5;
    c.globalAlpha = Math.max(0, (r - 0.78) / 0.22) * 0.6;
    c.fillStyle = ['#a9b38c', '#5f8f80', '#cbbf92', '#3f7a74'][i % 4] as string;
    c.beginPath();
    c.ellipse(x, y, size * 1.3, size, quirk(i, 37) * 3, 0, Math.PI * 2);
    c.fill();
  }
  c.globalAlpha = 1;
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** The waves, tiling: how the surface slopes in red and green, and the light it gathers in blue. */
export function waveTexture() {
  const n = 128;
  const cells = 6;
  const seeds = Array.from({ length: cells * cells }, (_, i) => ({
    x: (i % cells) + 0.15 + quirk(i, 41) * 0.7,
    y: Math.floor(i / cells) + 0.15 + quirk(i, 42) * 0.7,
  }));
  const height = (x: number, y: number) => {
    const u = (x / n) * Math.PI * 2;
    const v = (y / n) * Math.PI * 2;
    return (
      Math.sin(u * 2 + Math.sin(v) * 1.4) +
      Math.sin(v * 3 + Math.sin(u * 2) * 1.1) * 0.7 +
      Math.sin(u * 3 + v * 4) * 0.45 +
      Math.sin(u * 5 - v * 3) * 0.35
    );
  };
  const data = new Uint8Array(n * n * 4);
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const px = (x / n) * cells;
      const py = (y / n) * cells;
      let near = 9;
      let next = 9;
      for (const s of seeds) {
        let dx = Math.abs(s.x - px);
        let dy = Math.abs(s.y - py);
        dx = Math.min(dx, cells - dx);
        dy = Math.min(dy, cells - dy);
        const d = Math.hypot(dx, dy);
        if (d < near) {
          next = near;
          near = d;
        } else if (d < next) next = d;
      }
      const web = Math.max(0, 1 - (next - near) / 0.34) ** 2;
      const i = (y * n + x) * 4;
      data[i] = 128 + (height(x + 1, y) - height(x - 1, y)) * 170;
      data[i + 1] = 128 + (height(x, y + 1) - height(x, y - 1)) * 170;
      data[i + 2] = web * 255;
      data[i + 3] = 255;
    }
  const texture = new DataTexture(data, n, n, RGBAFormat);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapNearestFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** The light of the silk lanterns across the pond, left to right, as the water mirrors it. */
export function lampTexture() {
  const n = 128;
  const data = new Uint8Array(n * 4);
  const lamps = SILK.map(({ x, color }) => ({ x, c: new Color(color) }));
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n - 0.5) * POND.rx * 2;
    const sum = [0, 0, 0];
    for (const { x: at, c } of lamps) {
      const k = Math.exp(-(((x - at) / 0.26) ** 2));
      for (const [j, v] of [c.r, c.g, c.b].entries()) sum[j] = (sum[j] as number) + v * k;
    }
    data.set([...sum.map((v) => Math.min(255, v * 255)), 255], i * 4);
  }
  const texture = new DataTexture(data, n, 1, RGBAFormat);
  texture.magFilter = texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** The night over the pond, for the Hub's art: stars, thin cloud and the full moon. */
export function skyTexture(width: number, height: number) {
  const { canvas, c } = sheetOf(width, height);
  const night = c.createLinearGradient(0, 0, 0, height * 0.45);
  night.addColorStop(0, '#071426');
  night.addColorStop(1, '#1d4560');
  c.fillStyle = night;
  c.fillRect(0, 0, width, height);
  for (let i = 0; i < 170; i++) {
    c.fillStyle = `rgb(255 246 220 / ${0.2 + quirk(i, 71) * 0.7})`;
    c.beginPath();
    c.arc(
      quirk(i, 72) * width,
      quirk(i, 73) * height * 0.32,
      (0.6 + quirk(i, 74)) * height * 0.0016,
      0,
      7,
    );
    c.fill();
  }
  const [x, y, r] = [width * 0.78, height * 0.13, height * 0.092];
  const halo = c.createRadialGradient(x, y, r * 0.9, x, y, r * 4.6);
  halo.addColorStop(0, 'rgb(255 226 150 / 0.5)');
  halo.addColorStop(1, 'rgb(255 226 150 / 0)');
  c.fillStyle = halo;
  c.fillRect(0, 0, width, height);
  c.fillStyle = '#ffeebc';
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
  c.clip();
  c.fillStyle = 'rgb(226 186 104 / 0.42)';
  for (const [dx, dy, s] of [
    [-0.35, -0.2, 0.34],
    [0.3, 0.25, 0.26],
    [0.12, -0.52, 0.2],
    [-0.2, 0.45, 0.16],
  ] as const) {
    c.beginPath();
    c.arc(x + dx * r, y + dy * r, s * r, 0, 7);
    c.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}
