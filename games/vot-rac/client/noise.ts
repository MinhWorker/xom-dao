/** A square of noise that repeats without a seam: three softness of cloud, and the light under waves. */
import { chance } from './paint.js';

export const NOISE_SIDE = 256;

/** Smooth random hills, `cells` to a side, over and over at half the size. */
function clouds(cells: number, octaves: number, seed: number): Float32Array {
  const side = NOISE_SIDE;
  const out = new Float32Array(side * side);
  const rest = chance(seed);
  let gain = 1;
  let sum = 0;
  for (let o = 0, n = cells; o < octaves; o++, n *= 2, gain *= 0.5) {
    const hills = Float32Array.from({ length: n * n }, rest);
    sum += gain;
    const at = (x: number, y: number) => hills[((y + n) % n) * n + ((x + n) % n)] ?? 0;
    for (let y = 0; y < side; y++) {
      const fy = (y / side) * n;
      const iy = Math.floor(fy);
      const ty = (fy - iy) ** 2 * (3 - 2 * (fy - iy));
      for (let x = 0; x < side; x++) {
        const fx = (x / side) * n;
        const ix = Math.floor(fx);
        const tx = (fx - ix) ** 2 * (3 - 2 * (fx - ix));
        const top = at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx;
        const low = at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx;
        const i = y * side + x;
        out[i] = (out[i] ?? 0) + (top * (1 - ty) + low * ty) * gain;
      }
    }
  }
  return out.map((v) => v / sum);
}

/** Bright threads where the cells of scattered points meet. */
function threads(count: number, seed: number): Float32Array {
  const side = NOISE_SIDE;
  const rest = chance(seed);
  const points = Array.from({ length: count * count }, (_, i) => [
    ((i % count) + 0.15 + rest() * 0.7) / count,
    (Math.floor(i / count) + 0.15 + rest() * 0.7) / count,
  ]);
  const out = new Float32Array(side * side);
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++) {
      let [first, second] = [9, 9];
      const [px, py] = [x / side, y / side];
      const [cx, cy] = [Math.floor(px * count), Math.floor(py * count)];
      for (let oy = -1; oy <= 1; oy++)
        for (let ox = -1; ox <= 1; ox++) {
          const i = ((cy + oy + count) % count) * count + ((cx + ox + count) % count);
          const [qx = 0, qy = 0] = points[i] ?? [];
          const dx = Math.abs(qx - px);
          const dy = Math.abs(qy - py);
          const d = Math.hypot(Math.min(dx, 1 - dx), Math.min(dy, 1 - dy)) * count;
          if (d < first) [first, second] = [d, first];
          else if (d < second) second = d;
        }
      out[y * side + x] = Math.max(0, 1 - (second - first) * 1.9) ** 2.2;
    }
  return out;
}

export function makeNoise(): Uint8Array {
  const layers = [clouds(4, 4, 11), clouds(8, 3, 23), clouds(32, 2, 37), threads(9, 41)];
  // Clouds keep to the middle greys: spread them so that thresholds mean the same everywhere.
  for (const layer of layers.slice(0, 3)) {
    let [least, most] = [1, 0];
    for (const v of layer) {
      least = Math.min(least, v);
      most = Math.max(most, v);
    }
    for (let i = 0; i < layer.length; i++) layer[i] = ((layer[i] ?? 0) - least) / (most - least);
  }
  const out = new Uint8Array(NOISE_SIDE * NOISE_SIDE * 4);
  layers.forEach((layer, k) => {
    layer.forEach((v, i) => {
      out[i * 4 + k] = Math.round(v * 255);
    });
  });
  return out;
}
