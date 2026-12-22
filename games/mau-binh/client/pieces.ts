/** The shapes on the table: a card that can bend, the mat, its frame and a line of brass. */
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, TubeGeometry, Vector3 } from 'three';
import { CARD_H, CARD_W, edgeAt, FRAME } from './layout.js';

const geometry = (parts: Record<string, [number[], number]>, index?: number[]) => {
  const g = new BufferGeometry();
  for (const [name, [values, size]] of Object.entries(parts))
    g.setAttribute(name, new BufferAttribute(new Float32Array(values), size));
  if (index) g.setIndex(index);
  return g;
};

/** A flat card in the table's plane, face up, cut into columns so that it bends across. */
export function cardGeometry() {
  const r = 0.075;
  const across = 8;
  const corner = [0, 0.06, 0.2, 0.42, 0.7, 1].map((k) => k * r);
  const rows = [...corner, ...corner.map((c) => CARD_H - c).reverse()];
  const at: number[] = [];
  const index: number[] = [];
  for (const [j, d] of rows.entries()) {
    const fromEnd = Math.min(d, CARD_H - d);
    const inset = fromEnd < r ? r - Math.sqrt(r * r - (r - fromEnd) ** 2) : 0;
    const half = CARD_W / 2 - inset;
    for (let i = 0; i <= across; i++) {
      at.push(((i / across) * 2 - 1) * half, 0, d - CARD_H / 2);
      if (j && i) {
        const n = j * (across + 1) + i;
        const [a, b, c, e] = [n - across - 2, n - across - 1, n - 1, n];
        index.push(a, c, b, b, c, e);
      }
    }
  }
  return geometry({ position: [at, 3] }, index);
}

/** The mat, its texture covering it from side to side. */
export function matGeometry(a: number, b: number) {
  const n = 160;
  const at = [0, 0, 0];
  const uv = [0.5, 0.5];
  const up = [0, 1, 0];
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const p = edgeAt(a, b, (i / n) * Math.PI * 2, 0.03);
    at.push(p.x, 0, p.z);
    uv.push(0.5 + p.x / a / 2, 0.5 - p.z / b / 2);
    up.push(0, 1, 0);
    if (i) index.push(0, i, i + 1);
  }
  return geometry({ position: [at, 3], uv: [uv, 2], normal: [up, 3] }, index);
}

/** The frame round the mat: a moulding swept along its edge. */
export function frameGeometry(a: number, b: number) {
  const profile = [
    [0, 0],
    [0.01, 0.13],
    [0.05, 0.19],
    [0.12, 0.21],
    [0.42, 0.21],
    [0.5, 0.18],
    [FRAME, 0.1],
    [FRAME + 0.02, -0.7],
  ] as const;
  const n = 240;
  const at: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  let long = 0;
  let last = edgeAt(a, b, 0);
  const lengths: number[] = [];
  for (let i = 0; i <= n; i++) {
    const p = edgeAt(a, b, (i / n) * Math.PI * 2);
    long += Math.hypot(p.x - last.x, p.z - last.z);
    last = p;
    lengths.push(long);
  }
  const repeats = Math.round(long / 2.9);
  const wide = profile.length;
  for (let i = 0; i <= n; i++) {
    const angle = (i / n) * Math.PI * 2;
    for (const [j, [out, y]] of profile.entries()) {
      const p = edgeAt(a, b, angle, out + 1e-4);
      at.push(p.x, y, p.z);
      uv.push(((lengths[i] as number) / long) * repeats, out / FRAME);
      if (i && j) {
        const q = i * wide + j;
        index.push(q - wide - 1, q - wide, q - 1, q - 1, q - wide, q);
      }
    }
  }
  const g = geometry({ position: [at, 3], uv: [uv, 2] }, index);
  g.computeVertexNormals();
  return g;
}

/** A thin line of brass where the mat meets the frame. */
export function trimGeometry(a: number, b: number) {
  const points = Array.from({ length: 200 }, (_, i) => {
    const p = edgeAt(a, b, (i / 200) * Math.PI * 2, -0.02);
    return new Vector3(p.x, 0.03, p.z);
  });
  return new TubeGeometry(new CatmullRomCurve3(points, true), 320, 0.032, 6, true);
}
