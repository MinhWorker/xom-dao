/** The two textures, both made in code: a tiling noise for water, fog and foam, and the glyphs. */
import {
  CanvasTexture,
  DataTexture,
  LinearFilter,
  LinearMipmapLinearFilter,
  RepeatWrapping,
} from 'three';

const NOISE = 256;
const WEB = 9;

/** Tiles in both directions: slope in red and green, height in blue, a web of light in alpha. */
export function noiseTexture() {
  let seed = 20261223;
  const rnd = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const sine = Float32Array.from({ length: NOISE }, (_, i) => Math.sin((i / NOISE) * Math.PI * 2));
  const waves = Array.from({ length: 26 }, () => {
    const x = Math.round((rnd() * 2 - 1) * 11);
    const y = Math.round((rnd() * 2 - 1) * 11) || 1;
    return { x, y, a: 1 / Math.hypot(x, y), at: Math.floor(rnd() * NOISE) };
  });
  const dots = Array.from({ length: WEB * WEB }, () => [rnd(), rnd()] as const);
  const total = waves.reduce((sum, w) => sum + w.a, 0) * 0.42;
  const data = new Uint8Array(NOISE * NOISE * 4);
  const byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < NOISE; y++) {
    for (let x = 0; x < NOISE; x++) {
      let height = 0;
      let sx = 0;
      let sy = 0;
      for (const w of waves) {
        const at = w.x * x + w.y * y + w.at;
        height += w.a * (sine[at & 255] as number);
        const slope = w.a * (sine[(at + 64) & 255] as number);
        sx += slope * w.x;
        sy += slope * w.y;
      }
      const u = (x / NOISE) * WEB;
      const v = (y / NOISE) * WEB;
      let near = 9;
      let next = 9;
      for (let j = -1; j <= 1; j++) {
        for (let i = -1; i <= 1; i++) {
          const cx = Math.floor(u) + i;
          const cy = Math.floor(v) + j;
          const dot = dots[((cy + WEB) % WEB) * WEB + ((cx + WEB) % WEB)] as readonly [
            number,
            number,
          ];
          const d = Math.hypot(cx + dot[0] - u, cy + dot[1] - v);
          if (d < near) [near, next] = [d, near];
          else if (d < next) next = d;
        }
      }
      const i = (y * NOISE + x) * 4;
      data[i] = byte(0.5 + sx * 0.055);
      data[i + 1] = byte(0.5 + sy * 0.055);
      data[i + 2] = byte(0.5 + (height / total) * 0.5);
      data[i + 3] = byte(1 - Math.min(1, (next - near) / 0.45));
    }
  }
  const texture = new DataTexture(data, NOISE, NOISE);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

const LETTERS = [...'ABCDEFGHIJ', ...'0123456789', '10'];
export const GLYPHS = { cols: 8, rows: 4 };
/** Where a letter or number is in the sheet. */
export const glyph = (text: string) => LETTERS.indexOf(text);

/** The letters and numbers round the seas and on a scan, white on nothing. */
export function glyphTexture() {
  const px = 128;
  const canvas = document.createElement('canvas');
  canvas.width = px * GLYPHS.cols;
  canvas.height = px * GLYPHS.rows;
  const g = canvas.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#fff';
  g.font = `800 ${px * 0.78}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  for (const [i, text] of LETTERS.entries()) {
    const x = ((i % GLYPHS.cols) + 0.5) * px;
    const y = (Math.floor(i / GLYPHS.cols) + 0.54) * px;
    g.fillText(text, x, y, px * 0.94);
  }
  const texture = new CanvasTexture(canvas);
  texture.anisotropy = 4;
  return texture;
}
