/** The things as they look in the room: the solids of the rules with smooth normals and colours. */
import * as THREE from 'three';
import { Builder, curve, type Mesh } from '../server/game/mesh.js';
import { meshOf, type ThingId } from '../server/game/things.js';

/** The colours of each thing, by the paints its solid wears; `gloss` from dull straw to glazed clay. */
export const LOOKS: Record<ThingId, { paints: string[]; gloss: number }> = {
  non: { paints: ['#efd9a0', '#c94f3d'], gloss: 0.15 },
  bat: { paints: ['#f1ead9', '#2f62b5'], gloss: 0.9 },
  buoi: { paints: ['#b9cf4a', '#5b7a2c'], gloss: 0.35 },
  trung: { paints: ['#f3dcc0'], gloss: 0.3 },
  dua: { paints: ['#c9793a', '#7c1f1a'], gloss: 0.5 },
  muoi: { paints: ['#b98a55'], gloss: 0.25 },
  quat: { paints: ['#d8402f', '#5c3020'], gloss: 0.1 },
  quatmo: { paints: ['#d3b377', '#8a5a30'], gloss: 0.1 },
  liem: { paints: ['#aeb9c4', '#8a5230'], gloss: 0.8 },
  keo: { paints: ['#c3ccd4', '#28282d'], gloss: 0.8 },
  luoc: { paints: ['#e08a3c'], gloss: 0.5 },
  am: { paints: ['#8e4a34', '#c98c4a'], gloss: 0.6 },
  dep: { paints: ['#e7d9b5', '#2f8c84'], gloss: 0.15 },
  chuoi: { paints: ['#f2c53a', '#7b8a34'], gloss: 0.3 },
  ot: { paints: ['#e03524', '#4f8f38'], gloss: 0.8 },
  banh: { paints: ['#5f8a3c', '#e8dcae'], gloss: 0.15 },
  chai: { paints: ['#4a7a4e', '#c23a2c'], gloss: 1 },
  vong: { paints: ['#5fbf92'], gloss: 0.9 },
  choi: { paints: ['#d8b25e', '#a86a34'], gloss: 0.1 },
  khe: { paints: ['#e8c62e'], gloss: 0.5 },
  pheu: { paints: ['#4d93c8'], gloss: 0.6 },
  moc: { paints: ['#d9dde2'], gloss: 0.8 },
  bua: { paints: ['#b77b45', '#7c8790'], gloss: 0.5 },
  kep: { paints: ['#e2bd80', '#a9b2ba'], gloss: 0.2 },
  la: { paints: ['#3f9a48', '#8cc46a'], gloss: 0.5 },
  toi: { paints: ['#c06a86', '#d9c49a'], gloss: 0.5 },
  cole: { paints: ['#98a5b2'], gloss: 0.8 },
  ghe: { paints: ['#c4854a', '#9c6234'], gloss: 0.2 },
};

/** Corners are shared by faces that meet at less than this (the cosine). */
const SMOOTH = 0.72;

export function geometryOf(mesh: Mesh, paints: readonly string[]): THREE.BufferGeometry {
  const { at, faces, paint } = mesh;
  const count = faces.length;
  const position = new Float32Array(count * 3);
  const normal = new Float32Array(count * 3);
  const colour = new Float32Array(count * 3);
  const flat: THREE.Vector3[] = [];
  const meeting = new Map<string, number[]>();
  const corner = (n: number) => new THREE.Vector3(at[n * 3], at[n * 3 + 1], at[n * 3 + 2]);
  const keyOf = (v: THREE.Vector3) =>
    `${Math.round(v.x * 500)},${Math.round(v.y * 500)},${Math.round(v.z * 500)}`;
  for (let f = 0; f < count; f += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => corner(faces[f + k] as number)) as [
      THREE.Vector3,
      THREE.Vector3,
      THREE.Vector3,
    ];
    // Its length is twice the triangle's area, so that slivers count for little.
    flat.push(b.clone().sub(a).cross(c.clone().sub(a)));
    for (const v of [a, b, c]) {
      const key = keyOf(v);
      const list = meeting.get(key);
      if (list) list.push(f / 3);
      else meeting.set(key, [f / 3]);
    }
  }
  const colours = paints.map((it) => new THREE.Color(it));
  for (let i = 0; i < count; i++) {
    const v = corner(faces[i] as number);
    const own = (flat[Math.floor(i / 3)] as THREE.Vector3).clone().normalize();
    const sum = new THREE.Vector3();
    for (const f of new Set(meeting.get(keyOf(v)))) {
      const other = flat[f] as THREE.Vector3;
      if (other.clone().normalize().dot(own) > SMOOTH) sum.add(other);
    }
    if (sum.lengthSq() === 0) sum.copy(own);
    v.toArray(position, i * 3);
    sum.normalize().toArray(normal, i * 3);
    (colours[paint[Math.floor(i / 3)] ?? 0] ?? new THREE.Color()).toArray(colour, i * 3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  return geometry;
}

const made = new Map<ThingId, THREE.BufferGeometry>();
export function solidOf(id: ThingId): THREE.BufferGeometry {
  let geometry = made.get(id);
  if (!geometry) {
    geometry = geometryOf(meshOf(id), LOOKS[id].paints);
    made.set(id, geometry);
  }
  return geometry;
}

/** The oil lamp, in units of the room, its flame at (0, 0, 0): brass, and glass tinted by its light. */
export function lampBody(): THREE.BufferGeometry {
  const b = new Builder()
    .lathe(
      [
        [0, -1.5],
        [0.5, -1.5],
        [0.52, -1.43],
        [0.2, -1.3],
        [0.15, -1.05],
        [0.42, -0.9],
        [0.46, -0.72],
        [0.36, -0.52],
        [0.16, -0.45],
        [0.2, -0.34],
        [0.24, -0.3],
        [0.12, -0.26],
        [0.05, -0.16],
        [0, -0.15],
      ],
      { seg: 24 },
    )
    .wear(1)
    .tube(
      [
        [0.2, -0.38, 0],
        [0.36, -0.38, 0],
      ],
      0.025,
      { seg: 6 },
    )
    .lathe(
      [
        [0, -0.09],
        [0.09, -0.06],
        [0.09, 0.06],
        [0, 0.09],
      ],
      { seg: 10, x: 0.4, y: -0.38 },
    );
  return geometryOf(b.mesh, ['#c08a3e', '#7a4a22']);
}
export function lampGlass(): THREE.BufferGeometry {
  const b = new Builder().lathe(
    [
      [0.17, -0.32],
      [0.28, -0.12],
      [0.31, 0.08],
      [0.25, 0.3],
      [0.15, 0.5],
      [0.13, 0.95],
      [0.15, 1],
    ],
    { seg: 24 },
  );
  return geometryOf(b.mesh, ['#ffffff']);
}

/** The bamboo rod a puppeteer holds a thing by, hanging down from (0, 0, 0). */
export function rod(): THREE.BufferGeometry {
  const b = new Builder().tube(
    curve([
      [0, 0, 0],
      [0, -3, 0],
      [0, -7, 0],
    ]),
    0.045,
    { seg: 6 },
  );
  return geometryOf(b.mesh, ['#b89a5a']);
}
