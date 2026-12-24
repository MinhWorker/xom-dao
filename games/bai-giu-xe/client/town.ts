/** What stands still: fences and things in the lot, and the bit of town behind it. */
import * as THREE from 'three';
import type { Dir, Lot } from '../server/game/lot.js';
import { cellAt, type Site } from './layout.js';
import type { Look } from './looks.js';
import { ball, bent, disc, hash, Model, slab, type Three } from './model.js';

const WOOD = '#9a6a3f';
const STEEL = '#aeb6c2';
const pickOne = <T>(list: readonly T[], n: number): T => list[Math.floor(n * list.length)] as T;

export interface Town {
  solid: THREE.BufferGeometry;
  /** What shines by itself. */
  lit: THREE.BufferGeometry | null;
}

export function town(lot: Lot, site: Site, look: Look, tall: boolean): Town {
  const m = new Model();
  lot.blocked.forEach((is, cell) => {
    if (!is) return;
    const { x, z } = cellAt(site, cell);
    obstacle(m, look, x, z, cell);
  });
  for (const side of lot.fences) fence(m, site, side, look, tall);
  kerbs(m, site, look);
  parasol(m, site.keeper.x + 0.62, site.keeper.z - 0.22, 1.5, 0.62, ['#ee3b2f', '#fff6dc']);
  m.box(0.4, 0.3, 0.3, '#2f6fb3', [site.keeper.x + 0.62, 0.15, site.keeper.z + 0.1]);

  // From here on `u` runs along the window's width and `d` away from the eye.
  const { box } = site;
  const [back, wide, near] = tall
    ? [box.right, [box.top, box.bottom], -box.left]
    : [-box.top, [box.left, box.right], box.bottom];
  const mid = ((wide[0] ?? 0) + (wide[1] ?? 0)) / 2;
  const reach = ((wide[1] ?? 0) - (wide[0] ?? 0)) / 2;
  const frame = new THREE.Matrix4().makeRotationY(tall ? -Math.PI / 2 : 0);
  const b = new Model();
  const shine = new Model();
  behind(b, shine, look, { back, mid, reach, near });
  return {
    solid: joined(m.build(), b.build(), frame),
    lit: shine.size ? shine.build().applyMatrix4(frame) : null,
  };
}

function joined(a: THREE.BufferGeometry, b: THREE.BufferGeometry, frame: THREE.Matrix4) {
  b.applyMatrix4(frame);
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'normal', 'color']) {
    const [p, q] = [a.getAttribute(name).array, b.getAttribute(name).array];
    const all = new Float32Array(p.length + q.length);
    all.set(p);
    all.set(q, p.length);
    out.setAttribute(name, new THREE.BufferAttribute(all, 3));
  }
  return out;
}

function kerbs(m: Model, { ring }: Site, look: Look) {
  const pale = `#${new THREE.Color(look.walk[1]).offsetHSL(0, -0.1, 0.16).getHexString()}`;
  const out = 0.62;
  const [x, z] = [ring.x + out, ring.z + out];
  const h = 0.075;
  m.box(x * 2 - 0.7, h, 0.12, pale, [0, h / 2, -z]);
  m.box(x * 2 - 1.6, h, 0.12, pale, [-0.5, h / 2, z]);
  m.box(0.12, h, z * 2 - 0.7, pale, [-x, h / 2, 0]);
  const far = 14;
  m.box(0.12, h, far - z, pale, [ring.x - out, h / 2, (far + z) / 2 + 0.1]);
  m.box(0.12, h, far - z, pale, [ring.x + out, h / 2, (far + z) / 2 + 0.55]);
}

function fence(m: Model, { half }: Site, side: Dir, look: Look, tall: boolean) {
  const along = side === 'U' || side === 'D';
  const long = (along ? half.x : half.z) * 2;
  const off = (along ? half.z : half.x) + 0.1;
  const s = side === 'U' || side === 'L' ? -1 : 1;
  // The one between the eye and the lot is low.
  const front = tall ? side === 'L' : side === 'D';
  const h = front ? 0.3 : 0.5;
  const spot = (u: number, y: number): Three => (along ? [u, y, s * off] : [s * off, y, u]);
  const n = Math.round(long * 3);
  const w = long / n;
  for (let i = 0; i < n; i++) {
    const u = -long / 2 + (i + 0.5) * w;
    const color = look.fence[Math.floor(i / 3) % 2] as string;
    const [bw, bd] = along ? [w - 0.05, 0.05] : [0.05, w - 0.05];
    m.box(bw, h, bd, color, spot(u, h / 2 + 0.05));
  }
  for (let i = 0; i <= Math.round(long); i++) {
    const [x, , z] = spot(-long / 2 + (i * long) / Math.round(long), 0);
    m.add(disc(0.055, h + 0.18, 10), look.fence[0], { at: [x, (h + 0.18) / 2, z] });
    m.add(ball(0.07), look.fence[1], { at: [x, h + 0.2, z] });
  }
}

function obstacle(m: Model, look: Look, x: number, z: number, seed: number) {
  const r = (n: number) => hash(seed, n, 31);
  switch (look.block) {
    case 'pot':
      m.add(slab(0.84, 0.3, 0.84, 0.16, 0.05), ['#a4482c', '#cf6a41'], { at: [x, 0, z] });
      m.add(slab(0.68, 0.06, 0.68, 0.12, 0.02), '#4f3526', { at: [x, 0.27, z] });
      for (let i = 0; i < 9; i++) {
        const a = (i / 8) * Math.PI * 2;
        const k = i === 8 ? 0 : 0.19;
        m.add(ball(0.15), ['#2f7d38', '#7cc64a'], {
          at: [x + Math.cos(a) * k, 0.42 + (i === 8 ? 0.13 : r(i) * 0.06), z + Math.sin(a) * k],
        });
      }
      for (let i = 0; i < 6; i++)
        m.add(ball(0.05), pickOne(['#ff5d8f', '#ffd23f', '#ffffff'], r(i + 20)), {
          at: [x + (r(i + 40) - 0.5) * 0.45, 0.62, z + (r(i + 60) - 0.5) * 0.45],
        });
      break;
    case 'tyres':
      for (let i = 0; i < 3; i++)
        m.add(new THREE.TorusGeometry(0.27, 0.12, 9, 20), i === 1 ? '#f4efe4' : '#2c2d35', {
          at: [x + (r(i) - 0.5) * 0.06, 0.12 + i * 0.2, z + (r(i + 9) - 0.5) * 0.06],
          turn: [Math.PI / 2, 0, 0],
          scale: [1, 1, 0.9],
        });
      break;
    case 'crates':
      m.box(0.72, 0.36, 0.72, '#c98f4e', [x, 0.18, z], [0, 0.08, 0]);
      m.box(0.6, 0.3, 0.6, '#dca662', [x + 0.03, 0.51, z - 0.03], [0, -0.25, 0]);
      for (const y of [0.1, 0.27]) m.box(0.75, 0.05, 0.75, '#a06d36', [x, y, z], [0, 0.08, 0]);
      for (let i = 0; i < 6; i++)
        m.add(ball(0.1), pickOne(['#ff8a2b', '#ffb52e', '#e8432e'], r(i)), {
          at: [x + (r(i + 3) - 0.5) * 0.36, 0.69, z + (r(i + 13) - 0.5) * 0.36],
        });
      break;
    case 'drums':
      for (const [dx, dz, c] of [
        [-0.2, -0.16, '#ee3b2f'],
        [0.21, -0.1, '#1f86ea'],
        [0, 0.21, '#ffc81f'],
      ] as const) {
        m.add(disc(0.2, 0.52, 16), c, { at: [x + dx, 0.26, z + dz] });
        m.add(disc(0.17, 0.54, 16), '#2c2d35', { at: [x + dx, 0.265, z + dz] });
        for (const y of [0.15, 0.36])
          m.add(disc(0.212, 0.04, 16), '#ffffff', { at: [x + dx, y, z + dz] });
      }
      break;
  }
}

/** A striped sunshade. */
function parasol(m: Model, x: number, z: number, h: number, r: number, c: readonly string[]) {
  m.bar([x, 0, z], [x, h, z], 0.03, STEEL);
  for (let i = 0; i < 8; i++)
    m.add(
      new THREE.ConeGeometry(r, r * 0.42, 3, 1, false, (i * Math.PI) / 4, Math.PI / 4),
      c[i % 2] as string,
      {
        at: [x, h, z],
      },
    );
  m.add(ball(0.05), c[0] as string, { at: [x, h + r * 0.23, z] });
}

interface Back {
  back: number;
  mid: number;
  reach: number;
  near: number;
}

/** The houses of the street and what goes on in front of them: x to the right, away from the eye is -z. */
function behind(m: Model, lit: Model, look: Look, { back, mid, reach, near }: Back) {
  const line = -back - 0.75;
  const r = (...n: number[]) => hash(...n, 77);
  for (const row of [0, 1, 2]) {
    let x = mid - reach - 9;
    for (let i = 0; x < mid + reach + 9; i++) {
      const w = 1.7 + r(row, i, 1) * 0.9;
      house(
        m,
        lit,
        look,
        x + w / 2,
        line - row * 3.1,
        w - 0.08,
        1.5 + r(row, i, 2) * 1.1 + row * 0.7,
        i + row * 50,
      );
      x += w;
    }
  }
  // The stalls and trees at the sides, outside the part that is played on.
  const spots: [number, number, number][] = [];
  for (const side of [-1, 1])
    for (let k = 0; k < 6; k++)
      for (let c = 0; c < 4; c++)
        spots.push([
          mid + side * (reach + 1.1 + c * 1.9 + r(side, k, c) * 0.5),
          line + 1.4 + k * 2.1 + r(side, k, c, 5) * 0.6,
          k * 10 + c + (side > 0 ? 100 : 0),
        ]);
  for (const [x, z, n] of spots) aside(m, lit, look, x, z, n);
  for (let k = 0; k < 9; k++)
    aside(
      m,
      lit,
      look,
      mid + (k - 4) * 2.4 + r(k, 8) * 0.6 - 0.4,
      near + 1.9 + r(k, 9) * 0.5,
      300 + k,
      true,
    );
  cables(m, mid - reach - 0.7, mid + reach + 0.4, line + 0.55);
  if (look.props === 'lantern' || look.props === 'fair' || look.props === 'cinema')
    garland(m, lit, look, mid - reach - 0.7, mid + reach + 0.4, line + 0.6);
}

function house(
  m: Model,
  lit: Model,
  look: Look,
  x: number,
  z: number,
  w: number,
  h: number,
  n: number,
) {
  const r = (k: number) => hash(n, k, 5);
  const wall = pickOne(look.walls, r(1));
  const deep = 2.6;
  const face = z;
  m.box(w, h, deep, wall, [x, h / 2, z - deep / 2]);
  m.box(w + 0.06, 0.12, deep + 0.1, pickOne(look.roofs, r(2)), [x, h + 0.06, z - deep / 2]);
  if (r(3) < 0.4)
    m.add(new THREE.CylinderGeometry(0.26, 0.26, 0.5, 12), '#d9dee6', {
      at: [x + 0.3, h + 0.42, z - 1.1],
      turn: [0, 0, Math.PI / 2],
    });
  // The shop on the ground floor, open to the street.
  const glow = look.night ? lit : m;
  m.box(w * 0.82, 0.86, 0.06, '#3b2f38', [x, 0.43, face + 0.01]);
  glow.box(w * 0.74, 0.66, 0.05, look.night ? '#ffc86b' : '#6d5a55', [x, 0.42, face + 0.03]);
  for (let i = 0; i < 4; i++)
    m.box(w * 0.13, 0.12 + r(i + 10) * 0.2, 0.18, pickOne(PILE, r(i + 20)), [
      x + (i - 1.5) * w * 0.18,
      0.14,
      face + 0.16,
    ]);
  // Its awning and signboard.
  const stripes = 6;
  const [a, b] = [pickOne(AWNING, r(4)), '#fff6e4'];
  for (let i = 0; i < stripes; i++)
    m.box(
      w / stripes,
      0.035,
      0.62,
      i % 2 ? a : b,
      [x + ((i + 0.5) / stripes - 0.5) * w, 0.93, face + 0.28],
      [0.42, 0, 0],
    );
  const board = pickOne(AWNING, r(5));
  (look.night ? lit : m).box(w * 0.86, 0.26, 0.05, board, [x, 1.2, face + 0.04]);
  for (let i = 0; i < 5; i++)
    if (r(i + 40) < 0.8)
      m.box(w * 0.1, 0.1, 0.03, '#fff6e4', [x + (i - 2) * w * 0.15, 1.2, face + 0.075]);
  for (let y = 1.55; y + 0.35 < h; y += 0.72)
    for (const side of [-1, 1]) {
      const on = look.night && r(y * 10 + side) < 0.65;
      m.box(w * 0.3, 0.42, 0.04, '#f8f1e2', [x + side * w * 0.22, y + 0.18, face + 0.01]);
      (on ? lit : m).box(w * 0.24, 0.35, 0.05, on ? '#ffd98a' : '#4b6b80', [
        x + side * w * 0.22,
        y + 0.18,
        face + 0.02,
      ]);
    }
}
const PILE = ['#ff8a2b', '#58b947', '#e8432e', '#ffd23f', '#c98f4e', '#7fc4e8'];
const AWNING = ['#ee3b2f', '#1f86ea', '#27a05a', '#ff8a2b', '#8a4fd0'];

function tree(m: Model, x: number, z: number, crown: string, n: number, big = 1) {
  const r = (k: number) => hash(n, k, 6);
  m.bar([x, 0, z], [x + 0.06, 0.9 * big, z], 0.1, '#7a5236', 0.075);
  const dark = `#${new THREE.Color(crown).offsetHSL(0, 0, -0.1).getHexString()}`;
  for (let i = 0; i < 7; i++) {
    const a = (i / 6) * Math.PI * 2 + r(1) * 3;
    const k = i === 6 ? 0 : 0.42 * big;
    m.add(ball(0.42 * big), [dark, crown], {
      at: [
        x + Math.cos(a) * k,
        (1.15 + (i === 6 ? 0.28 : r(i + 2) * 0.14)) * big,
        z + Math.sin(a) * k,
      ],
      scale: [1, 0.8, 1],
    });
  }
}

/** Something that stands about on the sidewalk. `front`: nearest to the eye, so it stays low. */
function aside(m: Model, lit: Model, look: Look, x: number, z: number, n: number, front = false) {
  const r = (k: number) => hash(n, k, 9);
  const what = r(1);
  if (front) {
    if (what < 0.55) {
      m.add(slab(1.3, 0.26, 0.5, 0.12, 0.04), ['#8d8f98', '#c4c7ce'], { at: [x, 0, z] });
      for (let i = 0; i < 5; i++)
        m.add(ball(0.17), ['#2f7d38', '#6fbb48'], { at: [x + (i - 2) * 0.24, 0.3, z] });
    } else if (what < 0.8) crates(m, x, z, n);
    return;
  }
  if (look.tree && what < 0.36) {
    tree(m, x, z, look.tree, n, 0.9 + r(2) * 0.35);
    return;
  }
  switch (look.props) {
    case 'market':
      if (what < 0.75) stall(m, x, z, n);
      else crates(m, x, z, n);
      break;
    case 'school':
      if (what < 0.55) stall(m, x, z, n);
      else if (what < 0.75) bench(m, x, z);
      break;
    case 'lantern':
      if (what < 0.65) table(m, x, z);
      else if (what < 0.85) lantern(m, lit, x, z, pickOne(['#ee3b2f', '#ffb52e', '#27a05a'], r(3)));
      break;
    case 'cinema':
      if (what < 0.4) post(m, lit, x, z, pickOne(['#ff4f9a', '#4fe0ff', '#ffe14f'], r(3)));
      else if (what < 0.7) stall(m, x, z, n);
      else if (what < 0.85) bench(m, x, z);
      break;
    case 'crates':
      if (what < 0.75) crates(m, x, z, n);
      else stall(m, x, z, n);
      break;
    case 'fair':
      if (what < 0.62) tent(m, lit, x, z, n);
      else if (what < 0.85) post(m, lit, x, z, pickOne(['#ffd23f', '#ff6b6b', '#7dffb0'], r(3)));
      break;
  }
}

function stall(m: Model, x: number, z: number, n: number) {
  const r = (k: number) => hash(n, k, 14);
  m.box(1.1, 0.32, 0.6, WOOD, [x, 0.16, z]);
  for (let i = 0; i < 6; i++) {
    const [bx, bz] = [x + ((i % 3) - 1) * 0.35, z + (i < 3 ? -0.14 : 0.16)];
    m.add(disc(0.16, 0.08, 12), '#d9b06a', { at: [bx, 0.36, bz] });
    const c = pickOne(PILE, r(i));
    for (let k = 0; k < 4; k++)
      m.add(ball(0.075), c, {
        at: [
          bx + (k === 3 ? 0 : Math.cos(k * 2.1) * 0.075),
          k === 3 ? 0.51 : 0.43,
          bz + (k === 3 ? 0 : Math.sin(k * 2.1) * 0.075),
        ],
      });
  }
  parasol(m, x + 0.1, z - 0.35, 1.25, 0.72, [pickOne(AWNING, r(9)), '#fff6e4']);
}

function crates(m: Model, x: number, z: number, n: number) {
  for (let i = 0; i < 4; i++) {
    const [dx, dy] = i === 3 ? [0.25, 0.42] : [(i - 1) * 0.55, 0];
    const c = pickOne(['#c98f4e', '#e9eef2', '#4f9fd8', '#dca662'], hash(n, i, 15));
    m.box(0.5, 0.4, 0.5, c, [x + dx, dy + 0.2, z + (hash(n, i, 16) - 0.5) * 0.15]);
    m.box(0.53, 0.05, 0.53, '#8a6238', [x + dx, dy + 0.38, z]);
  }
}

function bench(m: Model, x: number, z: number) {
  m.box(1.1, 0.07, 0.34, WOOD, [x, 0.27, z]);
  m.box(1.1, 0.22, 0.06, WOOD, [x, 0.5, z - 0.16]);
  for (const s of [-0.42, 0.42]) m.box(0.07, 0.27, 0.32, '#4a4f5c', [x + s, 0.13, z]);
}

function table(m: Model, x: number, z: number) {
  m.add(disc(0.34, 0.05, 18), '#7a4a2c', { at: [x, 0.36, z] });
  m.bar([x, 0, z], [x, 0.36, z], 0.05, '#5a3524');
  for (const a of [0.6, 2.4, 4.4])
    m.box(0.24, 0.2, 0.24, '#d43a3a', [x + Math.cos(a) * 0.55, 0.1, z + Math.sin(a) * 0.5]);
  for (const s of [-0.12, 0.13]) m.add(disc(0.045, 0.09, 10), '#ffffff', { at: [x + s, 0.42, z] });
}

function lantern(m: Model, lit: Model, x: number, z: number, color: string) {
  m.bar([x, 0, z], [x, 1.25, z], 0.035, '#5a3524');
  m.bar([x, 1.25, z], [x + 0.3, 1.25, z], 0.025, '#5a3524');
  lit.add(ball(0.17), color, { at: [x + 0.3, 1.02, z], scale: [1, 0.85, 1] });
}

function post(m: Model, lit: Model, x: number, z: number, color: string) {
  m.bar([x, 0, z], [x, 1.2, z], 0.04, '#2c2d45');
  lit.add(ball(0.15), color, { at: [x, 1.3, z] });
}

function tent(m: Model, lit: Model, x: number, z: number, n: number) {
  const c = pickOne(AWNING, hash(n, 3, 18));
  m.box(1.2, 0.5, 0.9, '#fff6e4', [x, 0.25, z]);
  for (let i = 0; i < 4; i++) m.box(0.15, 0.5, 0.92, c, [x - 0.45 + i * 0.3, 0.25, z]);
  for (let i = 0; i < 8; i++)
    m.add(
      new THREE.ConeGeometry(0.98, 0.62, 2, 1, false, (i * Math.PI) / 4, Math.PI / 4),
      i % 2 ? c : '#fff6e4',
      { at: [x, 0.82, z] },
    );
  lit.add(ball(0.07), '#ffe14f', { at: [x, 1.2, z] });
}

/** Posts along the street and far too many cables between them. */
function cables(m: Model, from: number, to: number, z: number) {
  const n = Math.max(1, Math.round((to - from) / 6));
  const xs = Array.from({ length: n + 3 }, (_, i) => from + ((i - 1) * (to - from)) / n);
  for (const x of xs) {
    m.bar([x, 0, z], [x, 2.7, z], 0.075, '#8b8f98', 0.055);
    m.box(0.8, 0.06, 0.06, '#6d7078', [x, 2.5, z]);
    m.box(0.26, 0.34, 0.2, '#5b606c', [x + 0.05, 1.9, z + 0.12]);
    m.add(new THREE.TorusGeometry(0.2, 0.035, 6, 16), '#23242c', { at: [x - 0.12, 2.15, z + 0.1] });
  }
  xs.slice(1).forEach((x, i) => {
    const a = xs[i] as number;
    for (let k = 0; k < 6; k++) {
      const [dz, y, sag] = [(k - 2.5) * 0.05, 2.52 - (k % 3) * 0.09, 0.22 + hash(i, k, 19) * 0.3];
      m.add(
        bent(
          [
            [a, y, z + dz],
            [(a + x) / 2, y - sag, z + dz],
            [x, y, z + dz],
          ],
          0.016,
          10,
          4,
        ),
        '#23242c',
      );
    }
  });
}

/** Lanterns or bulbs on a line over the street. */
function garland(m: Model, lit: Model, look: Look, from: number, to: number, z: number) {
  const colors =
    look.props === 'cinema' ? ['#ffe14f'] : ['#ff5a48', '#ffc23d', '#58d07a', '#5ac8ff'];
  const n = Math.round((to - from) / 0.75);
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const dip = Math.abs(Math.sin(t * Math.PI * Math.max(1, Math.round((to - from) / 6)))) * 0.45;
    const [x, y] = [from + (to - from) * t, 1.95 - dip];
    if (look.props === 'lantern') {
      lit.add(ball(0.15), colors[i % colors.length] as string, {
        at: [x, y, z],
        scale: [1, 0.85, 1],
      });
      m.add(disc(0.06, 0.03, 10), '#7a4a2c', { at: [x, y + 0.14, z] });
      m.bar([x, y - 0.14, z], [x, y - 0.27, z], 0.018, '#ffb52e');
    } else lit.add(ball(0.065), colors[i % colors.length] as string, { at: [x, y, z] });
  }
}
