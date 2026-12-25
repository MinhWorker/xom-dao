/** The yard and the place around it. The floor is at 0. */
import * as THREE from 'three';
import type { Level } from '../server/game/levels.js';
import type { Plot, Spot } from './layout.js';
import type { Look } from './looks.js';
import { hash, Model, placed, shade } from './model.js';
import {
  boat,
  box,
  gateBase,
  gatePosts,
  house,
  lantern,
  line,
  palm,
  plateRim,
  plateTop,
  pot,
  shelves,
  tree,
  tube,
  wall,
} from './props.js';

export const WATER = -0.16;
/** Floor pixels to a cell. */
const PX = 128;

export interface Plate {
  cell: number;
  rim: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>;
  top: THREE.Mesh;
}
export interface Land {
  group: THREE.Group;
  plates: Plate[];
  /** The posts of every gate, which move together. */
  gates: THREE.Mesh[];
}

const canvas = (w: number, h: number) => {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  return [el, el.getContext('2d') as CanvasRenderingContext2D] as const;
};

function painted(el: HTMLCanvasElement) {
  const map = new THREE.CanvasTexture(el);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  return map;
}

/** One cell of floor: every cell is a tile that can be counted. */
function tile(g: CanvasRenderingContext2D, look: Look, x: number, y: number, c: number, r: number) {
  const [a, b, joint] = look.floor;
  const base = (c + r) % 2 ? a : b;
  g.fillStyle = joint;
  g.fillRect(x, y, PX, PX);
  const slab = (dx: number, dy: number, w: number, h: number, seed: number, round = 7) => {
    g.fillStyle = shade(base, (hash(c, r, seed) - 0.5) * 0.045);
    g.beginPath();
    g.roundRect(x + dx + 2, y + dy + 2, w - 4, h - 4, round);
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.22)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(x + dx + round, y + dy + 4);
    g.lineTo(x + dx + w - round, y + dy + 4);
    g.stroke();
  };
  switch (look.tile) {
    case 'brick':
      // A basket weave, turned from cell to cell.
      for (let i = 0; i < 2; i++)
        for (let j = 0; j < 2; j++) {
          const side = (i + j) % 2 === 0;
          for (let k = 0; k < 2; k++)
            if (side) slab(i * 64, j * 64 + k * 32, 64, 32, i * 8 + j * 4 + k, 4);
            else slab(i * 64 + k * 32, j * 64, 32, 64, i * 8 + j * 4 + k, 4);
        }
      break;
    case 'stone': {
      const cut = 44 + hash(c, r, 1) * 40;
      const low = 44 + hash(c, r, 2) * 40;
      slab(0, 0, cut, low, 3, 14);
      slab(cut, 0, PX - cut, low, 4, 14);
      slab(0, low, PX - cut, PX - low, 5, 14);
      slab(PX - cut, low, cut, PX - low, 6, 14);
      break;
    }
    case 'plank':
      for (let k = 0; k < 4; k++) {
        slab(0, k * 32, PX, 32, k, 3);
        g.fillStyle = 'rgba(60,36,16,0.45)';
        for (const nx of [10, PX - 10]) {
          g.beginPath();
          g.arc(x + nx, y + k * 32 + 16, 2.6, 0, 7);
          g.fill();
        }
        g.strokeStyle = 'rgba(90,56,26,0.2)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(x + 18, y + k * 32 + 12 + hash(c, r, k) * 8);
        g.quadraticCurveTo(
          x + 64,
          y + k * 32 + 8 + hash(c, r, k, 2) * 16,
          x + 108,
          y + k * 32 + 17,
        );
        g.stroke();
      }
      break;
    case 'slab':
      slab(0, 0, PX, PX, 0, 5);
      g.fillStyle = 'rgba(60,50,40,0.1)';
      for (let k = 0; k < 9; k++) {
        g.beginPath();
        g.arc(
          x + 10 + hash(c, r, k) * 108,
          y + 10 + hash(c, r, k, 2) * 108,
          2 + hash(c, r, k, 3) * 5,
          0,
          7,
        );
        g.fill();
      }
      break;
    default:
      slab(0, 0, PX, PX, 0, 10);
      g.strokeStyle = 'rgba(255,224,170,0.2)';
      g.lineWidth = 5;
      g.beginPath();
      g.moveTo(x + 64, y + 26);
      g.lineTo(x + 102, y + 64);
      g.lineTo(x + 64, y + 102);
      g.lineTo(x + 26, y + 64);
      g.closePath();
      g.stroke();
  }
}

function floorPicture(plot: Plot, look: Look): THREE.Texture {
  const [el, g] = canvas(plot.columns * PX, plot.rows * PX);
  for (let r = 0; r < plot.rows; r++)
    for (let c = 0; c < plot.columns; c++) tile(g, look, c * PX, r * PX, c, r);
  return painted(el);
}

/** Ripples and glints. */
function waterPicture(color: string): THREE.Texture {
  const [el, g] = canvas(256, 256);
  g.fillStyle = color;
  g.fillRect(0, 0, 256, 256);
  for (let n = 0; n < 40; n++) {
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
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  return map;
}

const AROUND = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

export function buildLand(level: Level, plot: Plot, look: Look, low: boolean): Land {
  const group = new THREE.Group();
  const still = new Model();
  const glow = new Model();
  const matte = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const put = <T extends THREE.Mesh>(mesh: T, casts: boolean, catches: boolean): T => {
    mesh.castShadow = casts;
    mesh.receiveShadow = catches;
    group.add(mesh);
    return mesh;
  };
  const [hw, hd] = [plot.columns / 2, plot.rows / 2];
  const byPlace = new Map(plot.spots.map((s, i) => [`${s.x},${s.z}`, i]));
  const cellAt = (x: number, z: number) => byPlace.get(`${x},${z}`) ?? -1;
  const groundAt = (x: number, z: number) => level.ground[cellAt(x, z)] ?? 'out';
  const cellsOf = (kind: string) => level.ground.flatMap((g, i) => (g === kind ? [i] : []));
  const spot = (i: number) => plot.spots[i] as Spot;

  // The floor, cell by cell around the water.
  const places: number[] = [];
  const uv: number[] = [];
  plot.spots.forEach(({ x, z }, i) => {
    if (level.ground[i] === 'water') return;
    const [u, v] = [(x + hw) / plot.columns, 1 - (z + hd) / plot.rows];
    for (const [sx, sz] of [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [-1, -1],
      [1, 1],
      [1, -1],
    ] as const) {
      places.push(x + sx / 2, 0, z + sz / 2);
      uv.push(u + (sx * 0.5) / plot.columns, v - (sz * 0.5) / plot.rows);
    }
  });
  const floor = new THREE.BufferGeometry();
  floor.setAttribute('position', new THREE.Float32BufferAttribute(places, 3));
  floor.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  floor.computeVertexNormals();
  put(
    new THREE.Mesh(
      floor,
      new THREE.MeshStandardMaterial({ map: floorPicture(plot, look), roughness: 0.8 }),
    ),
    false,
    true,
  );

  // Kerbs all round.
  for (const [w, d, x, z] of [
    [plot.columns + 0.32, 0.16, 0, -hd - 0.08],
    [plot.columns + 0.32, 0.16, 0, hd + 0.08],
    [0.16, plot.rows, -hw - 0.08, 0],
    [0.16, plot.rows, hw + 0.08, 0],
  ] as const)
    still.add(box(w, 0.3, d), look.kerb, { at: [x, 0, z] });

  // Water: a trench with a stone rim.
  const wet = cellsOf('water');
  for (const i of wet) {
    const { x, z } = spot(i);
    still.add(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shade(look.water, -0.22), {
      at: [x, -0.8, z],
    });
    for (const [dx, dz] of AROUND) {
      if (groundAt(x + dx, z + dz) === 'water') continue;
      still.add(box(dx ? 0.07 : 1, 0.84, dx ? 1 : 0.07), shade(look.floor[2], -0.08), {
        at: [x + dx * 0.485, -0.43, z + dz * 0.485],
      });
      for (let n = 0; n < 3; n++) {
        const along = (n - 1) / 3;
        still.add(
          box(dx ? 0.13 : 0.31, 0.07, dx ? 0.31 : 0.13),
          shade(look.kerb, -0.06 + n * 0.02),
          {
            at: [x + dx * 0.455 + (dx ? 0 : along), 0.01, z + dz * 0.455 + (dz ? 0 : along)],
          },
        );
      }
    }
  }
  const pool = (spots: Spot[], y: number, clear: number) => {
    if (!spots.length) return;
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({
        map: waterPicture(look.water),
        roughness: 0.18,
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
  pool(wet.map(spot), WATER, 0.78);

  for (const i of cellsOf('wall')) {
    const { x, z } = spot(i);
    // A row of containers is one container, so its colour is its left end's.
    let left = x;
    while (look.wall === 'container' && groundAt(left - 1, z) === 'wall' && x - left < 2) left--;
    const seed =
      look.wall === 'container' ? Math.round(left * 2 + 40) * 31 + Math.round(z * 2) : i * 13;
    const same = (dx: number) => {
      if (look.wall !== 'container' || groundAt(x + dx, z) !== 'wall') return false;
      const start = (at: number) => {
        let l = at;
        while (groundAt(l - 1, z) === 'wall' && at - l < 2) l--;
        return l;
      };
      return start(x + dx) === start(x);
    };
    wall(still, look.wall, x, z, seed + level.par, [same(-1), same(1)]);
  }

  surroundings(still, glow, look, hw, hd, level.par * 7 + level.start, low, pool);

  const [rim, top, posts] = [plateRim(), plateTop(), gatePosts()];
  const plates = cellsOf('plate').map((cell) => {
    const { x, z } = spot(cell);
    const frame = put(new THREE.Mesh(rim, new THREE.MeshLambertMaterial()), false, true);
    const slab = put(new THREE.Mesh(top, matte), false, true);
    frame.position.set(x, 0, z);
    slab.position.set(x, 0, z);
    return { cell, rim: frame, top: slab };
  });
  const gates = cellsOf('gate').map((cell) => {
    const { x, z } = spot(cell);
    gateBase(still, x, z);
    const mesh = put(new THREE.Mesh(posts, matte), true, true);
    mesh.position.set(x, 0, z);
    return mesh;
  });
  put(new THREE.Mesh(still.build(), matte), true, true);
  group.add(new THREE.Mesh(glow.build(), new THREE.MeshBasicMaterial({ vertexColors: true })));

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 120).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: look.land }),
  );
  // Under the trenches' water, which is cut out of it by standing lower.
  ground.position.y = wet.length ? -0.82 : -0.06;
  ground.receiveShadow = true;
  group.add(ground);
  if (wet.length) {
    // The land stands around the yard, with the yard cut out.
    const frame = new THREE.Shape();
    frame.moveTo(-60, -60);
    frame.lineTo(60, -60);
    frame.lineTo(60, 60);
    frame.lineTo(-60, 60);
    const hole = new THREE.Path();
    hole.moveTo(-hw, -hd);
    hole.lineTo(-hw, hd);
    hole.lineTo(hw, hd);
    hole.lineTo(hw, -hd);
    frame.holes.push(hole);
    const land = new THREE.Mesh(
      new THREE.ShapeGeometry(frame).rotateX(-Math.PI / 2),
      new THREE.MeshLambertMaterial({ color: look.land }),
    );
    land.position.y = -0.06;
    land.receiveShadow = true;
    group.add(land);
  }
  return { group, plates, gates };
}

/** What the place looks like beyond the kerb: high things behind, low ones at the sides, nothing in front. */
function surroundings(
  m: Model,
  glow: Model,
  look: Look,
  hw: number,
  hd: number,
  seed: number,
  low: boolean,
  pool: (spots: Spot[], y: number, clear: number) => void,
) {
  const r = (n: number, k = 0) => hash(seed, n, k);
  const wide = hw + 9;
  const back = -hd - 0.4;
  switch (look.wall) {
    case 'house': {
      for (const [row, z] of [
        [0, back - 1.5],
        [1, back - 5.2],
      ] as const) {
        if (low && row) break;
        let x = -wide - r(1, row);
        for (let i = 0; x < wide; i++) {
          const w = 1.7 + r(i + 2, row) * 1;
          house(m, x + w / 2, z - r(i, 7) * 0.3, w, seed + i * 5 + row * 77);
          x += w + (r(i, 8) < 0.2 ? 0.6 : 0.04);
        }
      }
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++) {
          const z = back + 1.6 + i * 1.75;
          const x = s * (hw + 1.3 + r(i, s + 3) * 0.7);
          if (r(i, s + 5) < 0.35) tree(m, x + s * 0.8, z, i);
          else pot(m, x, -0.06, z, seed + i * 3 + s, 2.1);
          wall(m, 'house', s * (hw + 4.1), z, seed + i * 11 + s, [false, false]);
        }
      break;
    }
    case 'hedge': {
      const river: Spot[] = [];
      for (let x = -wide - 6; x <= wide + 6; x++)
        for (let z = 0; z < 3; z++) river.push({ x, z: back - 2 - z });
      pool(river, -0.045, 1);
      m.add(box(wide * 2 + 14, 0.16, 0.3), '#c9b98a', { at: [0, 0, back - 1.4] });
      m.add(box(wide * 2 + 14, 0.16, 0.3), '#c9b98a', { at: [0, 0, back - 4.6] });
      boat(m, -hw * 0.55 + r(1), -0.05, back - 2.9, seed);
      boat(m, hw + 2 + r(2) * 2, -0.05, back - 3.3, seed + 3);
      for (let x = -wide; x <= wide; x += 1.9)
        palm(m, x + r(Math.round(x) + 90), back - 5.6 - r(3, x), x * 7);
      for (const s of [-1, 1])
        for (let i = 0; i < 5; i++) {
          const z = back + 0.5 + i * 1.5;
          const x = s * (hw + 1.4 + r(i, s + 3) * 1.2);
          if (r(i, s + 5) < 0.4 && i < 4) palm(m, x + s * 1.4, z, i + s * 3);
          wall(m, 'hedge', x, z, seed + i * 7 + s, [false, false]);
          tree(m, s * (hw + 5 + r(i, s + 8) * 2), z, i);
        }
      break;
    }
    case 'sacks': {
      for (let i = 0, x = -wide; x < wide; i++, x += 2.5) {
        shelves(m, x + 1.2, back - 0.9, 2.3, seed + i);
        shelves(m, x + 1.2, back - 3.6, 2.3, seed + i + 50);
      }
      for (const s of [-1, 1])
        for (let i = 0; i < 5; i++) {
          const z = back + 1.1 + i * 1.3;
          if (r(i, s + 5) < 0.75)
            wall(m, 'sacks', s * (hw + 1.4 + r(i, s) * 0.5), z, seed + i * 7 + s, [false, false]);
          wall(m, 'sacks', s * (hw + 3.6), z, seed + i * 9 + s, [false, false]);
          wall(m, 'sacks', s * (hw + 4.7), z, seed + i * 5 + s, [false, false]);
        }
      break;
    }
    case 'container': {
      const sea: Spot[] = [];
      for (let x = -wide - 7; x <= wide + 7; x++)
        for (let z = back - 14; z <= hd + 9; z++)
          if (z < back - 1.7 || z > hd + 1.6) sea.push({ x, z });
      pool(sea, -0.045, 1);
      for (const z of [back - 1.3, hd + 1.2]) {
        m.add(box(wide * 2 + 16, 0.14, 0.34), '#e8c23a', { at: [0, 0, z] });
        for (let x = -wide; x <= wide; x += 2.6) {
          m.add(tube(0.13, 0.34, 14), '#3a4250', { at: [x + r(1), 0.15, z] });
          m.add(tube(0.19, 0.08, 14), '#3a4250', { at: [x + r(1), 0.33, z] });
        }
      }
      ship(m, -hw * 0.3 + (r(2) - 0.5) * 3, back - 4.6);
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++) {
          const z = back + 1.1 + i * 1.7;
          const from = hw + 1.5;
          for (let k = 0; k < 4; k++)
            wall(m, 'container', s * (from + k), z, seed + i * 7 + s, [
              s > 0 ? k > 0 : k < 3,
              s > 0 ? k < 3 : k > 0,
            ]);
        }
      break;
    }
    default: {
      for (const [row, z] of [
        [0, back - 1.1],
        [1, back - 3.5],
      ] as const)
        for (let i = 0, x = -wide; x < wide; i++, x += 1.55) {
          if (low && row) break;
          canopy(m, x + r(i, row) * 0.3, z, seed + i * 3 + row * 31);
        }
      for (const s of [-1, 1])
        for (let i = 0; i < 4; i++) {
          const z = back + 1.2 + i * 1.5;
          wall(m, 'stall', s * (hw + 1.5 + r(i, s) * 0.4), z, seed + i * 7 + s, [false, false]);
          canopy(m, s * (hw + 3.8), z, seed + i * 9 + s);
        }
      // Strings of lamps over the back, from post to post.
      for (const [n, z, y] of [
        [0, back - 0.1, 2.05],
        [1, back - 2.4, 2.5],
      ] as const) {
        const span = 3.4;
        for (let x = -span * 3; x < span * 3; x += span) {
          const rope = line([x, y, z], [x + span / 2, y - 0.45, z], [x + span, y, z]);
          m.add(new THREE.TubeGeometry(rope, 14, 0.014, 5), '#2a2348');
          m.add(tube(0.035, y + 0.1, 8), '#6b5a86', { at: [x, y / 2, z] });
          for (let k = 1; k < 5; k++) {
            const p = rope.getPointAt(k / 5);
            const color = ['#ff5a3d', '#ffb52e', '#ff7fb0', '#ffe27a'][(k + n) % 4] as string;
            lantern(glow, p.x, p.y - 0.2, p.z, color);
          }
        }
      }
    }
  }
}

/** A stall seen from the yard, under its big umbrella. */
function canopy(m: Model, x: number, z: number, seed: number) {
  const paint = ['#ff5a4d', '#ffb02e', '#2fb39a', '#ff7fb0', '#5a9bff'][
    Math.floor(hash(seed, 1) * 5)
  ] as string;
  wall(m, 'stall', x, z, seed, [false, false]);
  m.add(tube(0.03, 1.3, 7), '#e8c998', { at: [x, 0.75, z - 0.2] });
  for (let i = 0; i < 8; i++)
    m.add(
      new THREE.ConeGeometry(0.85, 0.34, 1, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4),
      i % 2 ? '#fff6e0' : paint,
      { at: [x, 1.45, z - 0.2] },
    );
}

/** A small freighter at the quay. */
function ship(m: Model, x: number, z: number) {
  const hull = new THREE.Shape();
  hull.moveTo(-2.6, 0);
  hull.lineTo(2.3, 0);
  hull.lineTo(3.1, 0.95);
  hull.lineTo(-2.8, 0.95);
  const body = new THREE.ExtrudeGeometry(hull, { depth: 1.5, bevelEnabled: false });
  m.add(body, ['#8f2f22', '#e0553a'], { at: [x, -0.1, z - 0.75] });
  m.add(box(5.5, 0.08, 1.36), '#f3e6cd', { at: [x + 0.1, 0.86, z] });
  m.add(box(1, 0.85, 1.1), '#fff9ee', { at: [x - 1.9, 1.3, z] });
  m.add(box(1.14, 0.1, 1.24), '#2f7fb8', { at: [x - 1.9, 1.76, z] });
  m.add(box(1.02, 0.22, 0.9), '#3b5b78', { at: [x - 1.9, 1.46, z + 0.12] });
  m.add(tube(0.18, 0.6, 14), '#f2b233', { at: [x - 2.05, 2.05, z - 0.1] });
  for (let i = 0; i < 3; i++)
    m.add(box(0.95, 0.55, 1.05), ['#e9a92c', '#3f9a68', '#2f7fb8'][i] as string, {
      at: [x - 0.6 + i * 1.02, 1.17, z],
    });
}
