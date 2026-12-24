/** Gathers coloured shapes into one mesh's geometry. */
import * as THREE from 'three';

const colour = new THREE.Color();
const other = new THREE.Color();

export class Model {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];

  /** Adds a shape in one paint, or in two that blend from its lowest point up. */
  add(
    shape: THREE.BufferGeometry,
    paint: string | readonly [string, string],
    place?: THREE.Matrix4,
  ) {
    const flat = shape.index ? shape.toNonIndexed() : shape.clone();
    if (place) flat.applyMatrix4(place);
    flat.computeBoundingBox();
    const { min, max } = flat.boundingBox as THREE.Box3;
    const [low, high] = typeof paint === 'string' ? [paint, paint] : paint;
    colour.set(low);
    other.set(high);
    const { position, normal } = flat.attributes as Record<string, THREE.BufferAttribute>;
    for (let i = 0; i < (position?.count ?? 0); i++) {
      const y = position?.getY(i) ?? 0;
      const k = max.y > min.y ? (y - min.y) / (max.y - min.y) : 0;
      this.positions.push(position?.getX(i) ?? 0, y, position?.getZ(i) ?? 0);
      this.normals.push(normal?.getX(i) ?? 0, normal?.getY(i) ?? 0, normal?.getZ(i) ?? 0);
      this.colours.push(
        colour.r + (other.r - colour.r) * k,
        colour.g + (other.g - colour.g) * k,
        colour.b + (other.b - colour.b) * k,
      );
    }
    flat.dispose();
    shape.dispose();
    return this;
  }

  build(): THREE.BufferGeometry {
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    return out;
  }
}

/** Moves, turns (radians, `x` then `y`) and scales. */
export function at(
  x: number,
  y: number,
  z: number,
  { turn = 0, lean = 0, roll = 0, scale = [1, 1, 1] as readonly [number, number, number] } = {},
): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(lean, turn, roll, 'YXZ')),
    new THREE.Vector3(...scale),
  );
}

/** A tube through points, thinner towards its end. */
export function limb(
  points: readonly (readonly [number, number, number])[],
  from: number,
  to: number,
  { steps = 8, sides = 7 } = {},
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const tube = new THREE.TubeGeometry(curve, steps, 1, sides, false);
  const p = tube.attributes.position as THREE.BufferAttribute;
  const n = tube.attributes.normal as THREE.BufferAttribute;
  for (let ring = 0; ring <= steps; ring++) {
    const r = ring === steps ? to * 0.25 : from + (to - from) * (ring / steps);
    for (let s = 0; s <= sides; s++) {
      const i = ring * (sides + 1) + s;
      p.setXYZ(
        i,
        p.getX(i) + n.getX(i) * (r - 1),
        p.getY(i) + n.getY(i) * (r - 1),
        p.getZ(i) + n.getZ(i) * (r - 1),
      );
    }
  }
  return tube;
}

/** The same small number in [0, 1) every time for the same things. */
export function hash(...parts: number[]): number {
  let h = 2166136261;
  for (const part of parts) {
    h = Math.imul(h ^ (part | 0), 16777619);
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  }
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
