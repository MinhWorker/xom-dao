/** The field and the land around it, built in code. Heights: the mud is 0, the banks stand over it. */
import * as THREE from 'three';
import type { Level } from '../server/game/levels.js';
import { CLOTHS } from './beasts.js';
import { emblem } from './emblems.js';
import type { Plot, Spot } from './layout.js';
import type { Look } from './looks.js';
import { ball, hash, Model, placed, shade, type Three, taper } from './model.js';

/** The top of the banks. */
export const BANK = 0.2;
const WATER = -0.13;
/** How far the land goes on around the field, in cells. */
const SIDE = 10;
const BACK = 12;
const FRONT = 6;
/** Mud pixels to a cell. */
const PX = 128;

export interface Land {
  group: THREE.Group;
  /** Haystacks by the cell they stand on. */
  hay: Map<number, THREE.Mesh>;
  /** The pens' posts, by beast: they jump when it comes home. */
  pens: THREE.Group[];
  water: THREE.Texture[];
}

const canvas = (w: number, h: number) => {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return [el, el.getContext('2d') as CanvasRenderingContext2D] as const;
};

/** Whether a cell of the plot is part of the field that can be walked on. */
const wet = (level: Level, i: number) => level.ground[i] !== 'rice';

function painted(el: HTMLCanvasElement) {
  const map = new THREE.CanvasTexture(el);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** The mud of the whole field in one picture: wet furrows, hoofprints, and shade under the banks. */
function mudPicture(level: Level, plot: Plot, look: Look): THREE.Texture {
  const [w, h] = [plot.columns * PX, plot.rows * PX];
  const [el, g] = canvas(w, h);
  const spotAt = (x: number, z: number) =>
    plot.spots.findIndex((s) => Math.abs(s.x - x) < 0.01 && Math.abs(s.z - z) < 0.01);
  for (let row = 0; row < plot.rows; row++) {
    for (let col = 0; col < plot.columns; col++) {
      const [x, y] = [col * PX, row * PX];
      g.fillStyle = shade(look.mud, (col + row) % 2 ? 0.045 : -0.01);
      g.fillRect(x, y, PX, PX);
      // Furrows, bent a little, light on one lip and dark on the other.
      for (let n = 0; n < 5; n++) {
        const at = y + (n + 0.5) * (PX / 5);
        const bend = (hash(col, row, n) - 0.5) * 16;
        for (const [dy, tone, wide] of [
          [0, 'rgba(50,22,8,0.16)', 7],
          [-5, 'rgba(255,226,190,0.13)', 4],
        ] as const) {
          g.strokeStyle = tone;
          g.lineWidth = wide;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(x + 10, at + dy);
          g.quadraticCurveTo(x + PX / 2, at + bend + dy, x + PX - 10, at + dy);
          g.stroke();
        }
      }
      // A small puddle that holds the sky, on some.
      if (hash(col, row, 40) < 0.4) {
        const [px, py] = [x + 30 + hash(col, row, 41) * 68, y + 30 + hash(col, row, 42) * 68];
        const r = 12 + hash(col, row, 43) * 14;
        g.fillStyle = 'rgba(48,22,10,0.3)';
        g.beginPath();
        g.ellipse(px, py + 2, r + 4, r * 0.6 + 4, 0, 0, 7);
        g.fill();
        g.fillStyle = look.sky;
        g.globalAlpha = 0.5;
        g.beginPath();
        g.ellipse(px, py, r, r * 0.55, 0, 0, 7);
        g.fill();
        g.globalAlpha = 0.8;
        g.fillStyle = '#fff';
        g.beginPath();
        g.ellipse(px - r * 0.35, py - r * 0.18, r * 0.3, r * 0.1, -0.2, 0, 7);
        g.fill();
        g.globalAlpha = 1;
      }
      for (let n = 0; n < 2; n++) {
        const [hx, hy] = [x + 16 + hash(col, row, n, 60) * 96, y + 16 + hash(col, row, n, 61) * 96];
        g.fillStyle = 'rgba(50,22,8,0.24)';
        for (const s of [-4, 4]) {
          g.beginPath();
          g.ellipse(hx + s, hy, 3.2, 6.5, s * 0.03, 0, 7);
          g.fill();
        }
      }
    }
  }
  // Shade where the mud meets a bank.
  for (let row = 0; row < plot.rows; row++) {
    for (let col = 0; col < plot.columns; col++) {
      const at = (c: number, r: number) =>
        spotAt(c - (plot.columns - 1) / 2, r - (plot.rows - 1) / 2);
      const bank = (c: number, r: number) => {
        const i = at(c, r);
        return i < 0 || !wet(level, i);
      };
      const [x, y] = [col * PX, row * PX];
      for (const [dc, dr, x0, y0, x1, y1] of [
        [0, -1, x, y, x, y + 34],
        [0, 1, x, y + PX, x, y + PX - 20],
        [-1, 0, x, y, x + 24, y],
        [1, 0, x + PX, y, x + PX - 24, y],
      ] as const) {
        if (!bank(col + dc, row + dr)) continue;
        const shadow = g.createLinearGradient(x0, y0, x1, y1);
        shadow.addColorStop(0, 'rgba(40,16,6,0.42)');
        shadow.addColorStop(1, 'rgba(40,16,6,0)');
        g.fillStyle = shadow;
        g.fillRect(x, y, PX, PX);
      }
    }
  }
  return painted(el);
}

/** Ripples and glints, for every ditch and pond. */
export function waterPicture(color: string): THREE.Texture {
  const [el, g] = canvas(256, 256);
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 256);
  for (let n = 0; n < 46; n++) {
    const [x, y, l] = [hash(n, 1) * 256, hash(n, 2) * 256, 14 + hash(n, 3) * 30];
    for (const dx of [-256, 0, 256]) {
      g.strokeStyle = n % 3 ? 'rgba(255,255,255,0.32)' : 'rgba(20,70,110,0.16)';
      g.lineWidth = 2 + hash(n, 4) * 3;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x + dx, y);
      g.quadraticCurveTo(x + dx + l / 2, y - 7, x + dx + l, y);
      g.stroke();
    }
  }
  const map = painted(el);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  return map;
}

/** A bunch of rice blades bending out. */
function clump([foot, tip]: [string, string], seed: number, blades: number): THREE.BufferGeometry {
  const m = new Model();
  for (let i = 0; i < blades; i++) {
    const a = (i / blades) * Math.PI * 2 + hash(seed, i) * 0.7;
    const [out, tall] = [0.1 + hash(seed, i, 1) * 0.13, 0.42 + hash(seed, i, 2) * 0.24];
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    const blade = new THREE.PlaneGeometry(0.056, 1, 1, 3);
    const at = blade.getAttribute('position');
    for (let v = 0; v < at.count; v++) {
      const k = at.getY(v) + 0.5;
      const side = at.getX(v) * (1 - k * 0.85);
      at.setXYZ(
        v,
        cx * out * k * k * 1.6 + cx * 0.03 - cz * side,
        tall * (k - k * k * 0.22),
        cz * out * k * k * 1.6 + cz * 0.03 + cx * side,
      );
    }
    // Lit from above like grass, whichever way a blade faces.
    const up = blade.getAttribute('normal');
    for (let v = 0; v < up.count; v++) up.setXYZ(v, cx * 0.35, 0.9, cz * 0.35);
    m.add(blade, [foot, tip]);
  }
  return m.build();
}

function stump(m: Model, { x, z }: Spot, seed: number, look: Look) {
  if (seed % 5 < 2) {
    // A boulder with moss.
    m.add(new THREE.IcosahedronGeometry(0.36, 1), ['#7f7f86', '#b9b8b4'], {
      at: [x, 0.17, z],
      scale: [1.05, 0.85, 0.95],
      turn: [0.3, seed, 0.2],
      flat: true,
    });
    m.add(new THREE.IcosahedronGeometry(0.17, 1), ['#7f7f86', '#a9a8a4'], {
      at: [x + 0.3, 0.08, z + 0.24],
      turn: [0.8, seed * 2, 0],
      flat: true,
    });
    m.add(ball(0.2), look.grass, { at: [x - 0.05, 0.42, z - 0.04], scale: [1.15, 0.32, 0.95] });
    return;
  }
  m.add(new THREE.CylinderGeometry(0.27, 0.33, 0.42, 14), ['#6b4427', '#8f6038'], {
    at: [x, 0.2, z],
  });
  m.add(new THREE.CylinderGeometry(0.245, 0.27, 0.03, 18), '#e8bd84', { at: [x, 0.42, z] });
  for (const r of [0.19, 0.12, 0.05])
    m.add(new THREE.TorusGeometry(r, 0.009, 4, 20), '#b98750', {
      at: [x, 0.437, z],
      turn: [Math.PI / 2, 0, 0],
    });
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + seed;
    m.add(ball(0.11), '#6b4427', {
      at: [x + Math.cos(a) * 0.32, 0.04, z + Math.sin(a) * 0.32],
      scale: [1.3, 0.7, 0.75],
      turn: [0, -a, 0],
    });
  }
  // One shoot that has not given up.
  m.add(
    taper(line([x + 0.2, 0.36, z], [x + 0.33, 0.5, z], [x + 0.36, 0.62, z]), 0.018, 0.01, 6, 5),
    '#6f9b3a',
  );
  for (const s of [-1, 1])
    m.add(ball(0.07), '#86c945', {
      at: [x + 0.36 + s * 0.07, 0.65, z],
      scale: [1.1, 0.25, 0.6],
      turn: [0, 0, s * 0.5],
    });
}

const line = (...p: Three[]) => new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q)));

/** A round haystack on its pole. */
export function haystack(): THREE.BufferGeometry {
  const m = new Model();
  const profile = [
    [0.36, 0],
    [0.4, 0.12],
    [0.38, 0.3],
    [0.27, 0.5],
    [0.12, 0.66],
    [0, 0.7],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  m.add(new THREE.LatheGeometry(profile, 18), ['#c98f2c', '#ffe08a']);
  for (let i = 0; i < 46; i++) {
    const a = hash(i, 1) * Math.PI * 2;
    const y = 0.05 + hash(i, 2) * 0.52;
    const r = y < 0.3 ? 0.395 : 0.395 - (y - 0.3) * 0.72;
    m.add(new THREE.BoxGeometry(0.018, 0.17, 0.012), i % 3 ? '#f8d060' : '#b87c22', {
      at: [Math.cos(a) * r, y, Math.sin(a) * r],
      turn: [0, -a + Math.PI / 2, (hash(i, 3) - 0.5) * 1.2],
    });
  }
  m.add(new THREE.CylinderGeometry(0.018, 0.022, 0.26, 6), '#8a5a2c', { at: [0, 0.77, 0] });
  return m.build();
}

/** A pen: a mat of straw with the beast's sign, and a post with a pennon at each corner. */
function pen(m: Model, posts: Model, { x, z }: Spot, index: number) {
  const color = CLOTHS[index % CLOTHS.length] as string;
  const rim = new THREE.Shape();
  const half = 0.45;
  const box = (path: THREE.Path, h: number, r: number) => {
    path.moveTo(-h + r, -h);
    path.lineTo(h - r, -h).quadraticCurveTo(h, -h, h, -h + r);
    path.lineTo(h, h - r).quadraticCurveTo(h, h, h - r, h);
    path.lineTo(-h + r, h).quadraticCurveTo(-h, h, -h, h - r);
    path.lineTo(-h, -h + r).quadraticCurveTo(-h, -h, -h + r, -h);
  };
  box(rim, half, 0.12);
  m.add(new THREE.ShapeGeometry(rim, 6), color, {
    at: [x, 0.018, z],
    turn: [-Math.PI / 2, 0, 0],
  });
  const mat = new THREE.Shape();
  box(mat, half - 0.075, 0.08);
  m.add(new THREE.ShapeGeometry(mat, 6), '#f6dc93', {
    at: [x, 0.026, z],
    turn: [-Math.PI / 2, 0, 0],
  });
  for (let i = 0; i < 18; i++)
    m.add(new THREE.BoxGeometry(0.22, 0.008, 0.014), i % 2 ? '#dcb458' : '#fff0bd', {
      at: [x + (hash(i, index) - 0.5) * 0.5, 0.032, z + (hash(i, index, 2) - 0.5) * 0.6],
      turn: [0, hash(i, index, 3) * 3, 0],
    });
  m.add(emblem(index, 0.23, 0.012), color, {
    at: [x, 0.034, z],
    turn: [-Math.PI / 2, 0, 0],
  });
  for (const [sx, sz] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ] as const) {
    const at: Three = [sx * 0.43, 0, sz * 0.43];
    const tall = sz < 0 ? 0.62 : 0.3;
    posts.add(new THREE.CylinderGeometry(0.034, 0.04, tall, 9), ['#b5813f', '#e6bd74'], {
      at: [at[0], tall / 2, at[2]],
    });
    for (const y of sz < 0 ? [0.2, 0.42] : [0.16])
      posts.add(new THREE.TorusGeometry(0.037, 0.008, 5, 12), '#8f6229', {
        at: [at[0], y, at[2]],
        turn: [Math.PI / 2, 0, 0],
      });
    posts.add(ball(0.055), color, { at: [at[0], tall + 0.02, at[2]] });
  }
  // The back rail and its pennons.
  posts.add(new THREE.CylinderGeometry(0.02, 0.02, 0.84, 8), '#d8a95c', {
    at: [0, 0.5, -0.43],
    turn: [0, 0, Math.PI / 2],
  });
  for (let i = 0; i < 4; i++) {
    const flag = new THREE.Shape();
    flag.moveTo(-0.075, 0);
    flag.lineTo(0.075, 0);
    flag.lineTo(0, -0.17);
    posts.add(
      new THREE.ExtrudeGeometry(flag, { depth: 0.012, bevelEnabled: false }),
      i % 2 ? '#fff3d6' : color,
      { at: [-0.3 + i * 0.2, 0.49, -0.42] },
    );
  }
}

function tree(m: Model, kind: Look['tree'], x: number, z: number, seed: number) {
  const r = (n: number) => hash(seed, n);
  const y = BANK;
  if (kind === 'round') {
    m.add(new THREE.CylinderGeometry(0.09, 0.14, 0.9, 9), '#8a5a34', { at: [x, y + 0.4, z] });
    for (const [dx, dy, dz, s] of [
      [0, 1.35, 0, 0.62],
      [0.42, 1.1, 0.12, 0.42],
      [-0.4, 1.15, -0.05, 0.44],
      [0.05, 1.05, 0.4, 0.4],
    ] as const)
      m.add(ball(s), ['#3f8f3c', '#a4dc56'], { at: [x + dx, y + dy, z + dz], scale: [1, 0.85, 1] });
  } else if (kind === 'pine') {
    m.add(new THREE.CylinderGeometry(0.07, 0.11, 0.6, 8), '#7a4a2e', { at: [x, y + 0.3, z] });
    for (let i = 0; i < 4; i++)
      m.add(new THREE.ConeGeometry(0.62 - i * 0.13, 0.62, 10), ['#35683a', '#78a64a'], {
        at: [x, y + 0.72 + i * 0.36, z],
        turn: [0, i, 0],
      });
  } else {
    const banana = kind === 'banana';
    const tall = banana ? 0.9 : 1.9 + r(1) * 0.7;
    const lean = (r(2) - 0.5) * (banana ? 0.2 : 0.8);
    const top: Three = [x + lean, y + tall, z];
    m.add(
      taper(
        line([x, y - 0.05, z], [x + lean * 0.35, y + tall * 0.5, z], top),
        banana ? 0.13 : 0.12,
        banana ? 0.08 : 0.065,
        10,
        8,
      ),
      banana ? ['#7ba045', '#a9c65a'] : ['#8b6a4a', '#b89468'],
    );
    const leaves = banana ? 7 : 9;
    for (let i = 0; i < leaves; i++) {
      const a = (i / leaves) * Math.PI * 2 + r(3) * 2;
      const leaf = new THREE.PlaneGeometry(1, banana ? 0.34 : 0.26, 7, 2);
      const at = leaf.getAttribute('position');
      const long = banana ? 0.95 : 1.05;
      for (let v = 0; v < at.count; v++) {
        const k = at.getX(v) + 0.5;
        const w = at.getY(v) * Math.sin(Math.min(1, k * 1.15 + 0.12) * Math.PI) ** 0.7;
        const up = (banana ? 0.75 : 0.42) * k - (banana ? 1.05 : 1.15) * k * k;
        at.setXYZ(v, k * long, up - Math.abs(w) * 0.5, w);
      }
      leaf.computeVertexNormals();
      m.add(leaf, ['#3f8f35', '#9ad650'], { at: top, turn: [0, a, 0] });
    }
    if (!banana)
      for (let i = 0; i < 3; i++)
        m.add(ball(0.1), '#8fae3f', {
          at: [top[0] + Math.cos(i * 2.1) * 0.13, top[1] - 0.08, z + Math.sin(i * 2.1) * 0.13],
        });
  }
}

/** A thatched house on stilts of its own shade, at the far side. */
function hut(m: Model, x: number, z: number) {
  const y = BANK;
  m.add(new THREE.BoxGeometry(2.5, 0.12, 1.7), '#b98c5c', { at: [x, y + 0.06, z] });
  m.add(new THREE.BoxGeometry(2.1, 0.95, 1.25), ['#d9a765', '#f0cb8c'], { at: [x, y + 0.58, z] });
  m.add(new THREE.BoxGeometry(0.46, 0.74, 0.04), '#5e3a20', { at: [x, y + 0.48, z + 0.63] });
  for (const dx of [-0.72, 0.72]) {
    m.add(new THREE.BoxGeometry(0.42, 0.36, 0.04), '#5e3a20', { at: [x + dx, y + 0.64, z + 0.63] });
    for (let i = 0; i < 4; i++)
      m.add(new THREE.BoxGeometry(0.03, 0.36, 0.03), '#e3b675', {
        at: [x + dx - 0.15 + i * 0.1, y + 0.64, z + 0.66],
      });
  }
  for (const dx of [-1.15, 1.15])
    m.add(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 8), '#96663a', {
      at: [x + dx, y + 0.55, z + 0.82],
    });
  const roof = new THREE.CylinderGeometry(0.02, 1.62, 1.15, 4, 1);
  roof.rotateY(Math.PI / 4);
  m.add(roof, ['#a9762f', '#e9bd62'], {
    at: [x, y + 1.58, z + 0.08],
    scale: [1.32, 1, 0.98],
    flat: true,
  });
  // The jar of rainwater by the wall.
  m.add(ball(0.24), ['#7c3f22', '#b8683a'], { at: [x + 1.55, y + 0.22, z + 0.5] });
}

/** Everything that stands still, plus the haystacks and pens that do not quite. */
export function buildLand(level: Level, plot: Plot, look: Look, low: boolean): Land {
  const group = new THREE.Group();
  const still = new Model();
  const matte = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const put = (mesh: THREE.Mesh, casts: boolean, catches: boolean) => {
    mesh.castShadow = casts;
    mesh.receiveShadow = catches;
    group.add(mesh);
    return mesh;
  };
  const [hw, hd] = [plot.columns / 2, plot.rows / 2];
  const byPlace = new Map(plot.spots.map((s, i) => [`${s.x},${s.z}`, i]));
  const cellAt = (x: number, z: number) => byPlace.get(`${x},${z}`) ?? -1;
  const open = (x: number, z: number) => {
    const i = cellAt(x, z);
    return i >= 0 && wet(level, i);
  };

  const field = new THREE.PlaneGeometry(plot.columns, plot.rows, 1, 1).rotateX(-Math.PI / 2);
  const holes = level.ground.flatMap((g, i) => (g === 'ditch' ? [i] : []));
  const mudSkin = new THREE.MeshStandardMaterial({
    map: mudPicture(level, plot, look),
    roughness: 0.42,
    metalness: 0,
  });
  if (holes.length) {
    // Mud cell by cell, around the ditches.
    const pieces: number[] = [];
    const uv: number[] = [];
    plot.spots.forEach(({ x, z }, i) => {
      if (level.ground[i] === 'ditch') return;
      const [u, v] = [(x + hw) / plot.columns, 1 - (z + hd) / plot.rows];
      const [du, dv] = [0.5 / plot.columns, 0.5 / plot.rows];
      for (const [sx, sz] of [
        [-1, -1],
        [-1, 1],
        [1, 1],
        [-1, -1],
        [1, 1],
        [1, -1],
      ] as const) {
        pieces.push(x + sx / 2, 0, z + sz / 2);
        uv.push(u + sx * du, v - sz * dv);
      }
    });
    field.deleteAttribute('normal');
    field.setIndex(null);
    field.setAttribute('position', new THREE.Float32BufferAttribute(pieces, 3));
    field.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    field.computeVertexNormals();
  }
  put(new THREE.Mesh(field, mudSkin), false, true);

  // Tiles of land: rice beds inside the field first, then the country around it.
  const clumps: THREE.Matrix4[] = [];
  const tufts: THREE.Matrix4[] = [];
  const ponds: Spot[] = [];
  const grow = (x: number, z: number, y: number, count: number, size: number, seed: number) => {
    const n = Math.ceil(Math.sqrt(count));
    for (let i = 0; i < count; i++) {
      const [cx, cz] = [(i % n) + 0.5, Math.floor(i / n) + 0.5];
      const j = (k: number) => (hash(seed, i, k) - 0.5) * 0.14;
      clumps.push(
        placed({
          at: [x + cx / n - 0.5 + j(1), y, z + cz / n - 0.5 + j(2)],
          turn: [0, hash(seed, i, 3) * 6, 0],
          scale: size * (0.85 + hash(seed, i, 4) * 0.35),
        }),
      );
    }
  };
  const [ox, oz] = [((plot.columns - 1) / 2) % 1, ((plot.rows - 1) / 2) % 1];
  const wide = SIDE + Math.ceil(hw);
  for (let gz = -BACK - Math.ceil(hd); gz <= FRONT + Math.ceil(hd); gz++) {
    for (let gx = -wide; gx <= wide; gx++) {
      const [x, z] = [gx + ox, gz + oz];
      if (open(x, z)) continue;
      const r = (n: number) => hash(gx + 50, gz + 50, n, level.par);
      const inside = cellAt(x, z) >= 0;
      const near = Math.max(Math.abs(x) - hw, Math.abs(z) - hd);
      const beside = near < 0.6;
      const tone = shade(look.grass, (r(1) - 0.5) * 0.05);
      if (inside) {
        still.add(new THREE.BoxGeometry(1.02, 0.6, 1.02), look.dyke, { at: [x, BANK - 0.34, z] });
        grow(x, z, BANK - 0.06, low ? 5 : 9, 0.92, gx * 91 + gz);
        continue;
      }
      // Dykes cut the land into plots of a few tiles.
      const lane = (gx + 60) % 6 === 0 || (gz + 60) % 5 === 0;
      const pick = r(2);
      const { land } = look;
      // One use for a whole plot, so that the land is not confetti.
      const plotPick = hash(Math.floor((gx + 60) / 6), Math.floor((gz + 60) / 5), level.par, 7);
      const paddy = !beside && !lane && plotPick < land.paddy;
      const lotus = !beside && !lane && !paddy && plotPick < land.paddy + land.lotus;
      if (paddy || lotus) {
        ponds.push({ x, z });
        if (paddy) {
          if (z < hd + 5) grow(x, z, BANK - 0.16, low ? 3 : 6, 0.82, gx * 131 + gz);
        } else if (r(3) < 0.75) {
          const [lx, lz] = [x + (r(4) - 0.5) * 0.5, z + (r(5) - 0.5) * 0.5];
          const size = 0.26 + r(6) * 0.2;
          still.add(
            new THREE.CylinderGeometry(size, size, 0.02, 16, 1, false, 0.3, 5.7),
            '#4fae63',
            {
              at: [lx, BANK - 0.085, lz],
              turn: [0, r(7) * 6, 0],
            },
          );
          if (r(8) < 0.4)
            for (let i = 0; i < 7; i++) {
              const a = (i / 7) * Math.PI * 2;
              still.add(new THREE.SphereGeometry(0.08, 7, 5), ['#ffd6ea', '#ff79b5'], {
                at: [lx + Math.cos(a) * 0.09, BANK + 0.05, lz + Math.sin(a) * 0.09],
                scale: [0.6, 1.5, 0.6],
                turn: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6],
              });
            }
        }
        continue;
      }
      still.add(
        new THREE.BoxGeometry(1.02, 0.6, 1.02),
        beside || lane ? shade(look.dyke, (r(1) - 0.5) * 0.03) : tone,
        {
          at: [x, BANK - 0.3 + (beside || lane ? 0 : -0.02), z],
        },
      );
      // Tufts of grass, so that a bank is not a carpet.
      for (let n = 0; n < (low ? 1 : 3); n++)
        if (r(60 + n) < 0.62)
          tufts.push(
            placed({
              at: [x + (r(70 + n) - 0.5) * 0.9, BANK - 0.02, z + (r(80 + n) - 0.5) * 0.9],
              turn: [0, r(90 + n) * 6, 0],
              scale: 0.24 + r(95 + n) * 0.2,
            }),
          );
      if (beside) continue;
      // Tall things stay out of the way in front.
      const front = z > hd;
      if (
        pick < land.tree * (near < 4 ? 2.4 : 1.3) &&
        near > 1.4 &&
        !(front && Math.abs(x) < hw + 1.6)
      ) {
        tree(still, look.tree, x, z, gx * 17 + gz);
      } else if (pick > 1 - land.hay && !lane) {
        still.add(haystack(), '#ffffff', { at: [x, BANK, z], scale: 1.5 });
      } else if (pick > 1 - land.hay - land.rocks && !lane) {
        still.add(new THREE.IcosahedronGeometry(0.22 + r(9) * 0.3, 1), ['#8d6f62', '#c9a68c'], {
          at: [x, BANK + 0.05, z],
          turn: [r(10), r(11) * 6, 0],
          scale: [1.2, 0.8, 1],
          flat: true,
        });
      } else if (r(12) < land.flowers) {
        for (let i = 0; i < 3; i++) {
          const [fx, fz] = [x + (r(20 + i) - 0.5) * 0.8, z + (r(30 + i) - 0.5) * 0.8];
          const petal = ['#ffffff', '#ffd84a', '#ff8fb0', '#c79bff'][Math.floor(r(40 + i) * 4)];
          for (let p = 0; p < 5; p++) {
            const a = (p / 5) * Math.PI * 2;
            still.add(new THREE.SphereGeometry(0.045, 6, 4), petal ?? '#fff', {
              at: [fx + Math.cos(a) * 0.055, BANK + 0.09, fz + Math.sin(a) * 0.055],
              scale: [1, 0.45, 1],
            });
          }
          still.add(new THREE.SphereGeometry(0.04, 7, 5), '#ffb52e', {
            at: [fx, BANK + 0.1, fz],
            scale: [1, 0.7, 1],
          });
        }
      }
    }
  }
  hut(still, -hw - 2.6, -hd - 3.2);

  // The rounded lip of the banks, along every edge between mud and land.
  plot.spots.forEach(({ x, z }) => {
    if (!open(x, z)) return;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      if (open(x + dx, z + dz)) continue;
      still.add(new THREE.CapsuleGeometry(0.075, 1, 4, 10), shade(look.dyke, 0.05), {
        at: [x + dx * 0.55, BANK - 0.03, z + dz * 0.55],
        turn: dx ? [Math.PI / 2, 0, 0] : [0, 0, Math.PI / 2],
      });
    }
  });

  // Ditches: a trench with stones at its rim.
  const trench = new Model();
  for (const i of holes) {
    const { x, z } = plot.spots[i] as Spot;
    trench.add(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), '#3f7f92', {
      at: [x, -0.4, z],
    });
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const other = cellAt(x + dx, z + dz);
      if (level.ground[other] === 'ditch') continue;
      trench.add(new THREE.BoxGeometry(dx ? 0.08 : 1, 0.42, dx ? 1 : 0.08), shade(look.mud, -0.1), {
        at: [x + dx * 0.47, -0.212, z + dz * 0.47],
      });
      if (other < 0 || !wet(level, other)) continue;
      for (let n = 0; n < 4; n++) {
        const along = (n + 0.5) / 4 - 0.5;
        trench.add(ball(0.085), n % 2 ? '#c9c2b4' : '#aaa396', {
          at: [x + dx * 0.47 + (dx ? 0 : along), 0.005, z + dz * 0.47 + (dz ? 0 : along)],
          scale: [1.15, 0.5, 1.1],
          turn: [0, n, 0],
        });
      }
    }
  }
  const water: THREE.Texture[] = [];
  const pool = (spots: Spot[], y: number, clear: number, color: string) => {
    if (!spots.length) return;
    const map = waterPicture(color);
    water.push(map);
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        map,
        roughness: 0.16,
        transparent: clear < 1,
        opacity: clear,
      }),
      spots.length,
    );
    spots.forEach(({ x, z }, i) => {
      mesh.setMatrixAt(i, placed({ at: [x, y, z] }));
    });
    mesh.frustumCulled = false;
    put(mesh, false, true);
  };
  if (holes.length) put(new THREE.Mesh(trench.build(), matte), false, true);
  pool(
    holes.map((i) => plot.spots[i] as Spot),
    WATER,
    0.8,
    '#58c4e0',
  );
  pool(ponds, BANK - 0.1, 1, look.water);

  level.ground.forEach((g, i) => {
    if (g === 'stump') stump(still, plot.spots[i] as Spot, i * 7 + level.par, look);
  });
  const pens = level.beasts.map(({ pen: cell }, index) => {
    const spot = plot.spots[cell] as Spot;
    const posts = new Model();
    pen(still, posts, spot, index);
    const stand = new THREE.Group();
    stand.position.set(spot.x, 0, spot.z);
    const mesh = new THREE.Mesh(posts.build(), matte);
    mesh.castShadow = true;
    stand.add(mesh);
    group.add(stand);
    return stand;
  });
  put(new THREE.Mesh(still.build(), matte), true, true);

  const plant = (shape: THREE.BufferGeometry, places: THREE.Matrix4[]) => {
    const mesh = new THREE.InstancedMesh(shape, matte, Math.max(1, places.length));
    places.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
    });
    mesh.count = places.length;
    mesh.frustumCulled = false;
    put(mesh, false, true);
  };
  plant(clump(look.rice, 3, low ? 6 : 9), clumps);
  plant(clump([look.dyke, shade(look.grass, 0.1)], 8, 6), tufts);

  const stack = haystack();
  const hay = new Map(
    level.hay.map((cell) => {
      const { x, z } = plot.spots[cell] as Spot;
      const mesh = put(new THREE.Mesh(stack, matte), true, true);
      mesh.position.set(x, 0, z);
      mesh.rotation.y = cell;
      return [cell, mesh];
    }),
  );
  // Far off, only colour.
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: look.grass }),
  );
  ground.position.y = -0.45;
  group.add(ground);
  return { group, hay, pens, water };
}
