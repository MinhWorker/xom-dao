/** Gathers coloured shapes into one mesh's geometry. */
import * as THREE from 'three';

const colour = new THREE.Color();

export class Model {
  private readonly positions: number[] = [];
  private readonly normals: number[] = [];
  private readonly colours: number[] = [];

  /** How many corners there are so far. */
  get size() {
    return this.positions.length / 3;
  }

  add(shape: THREE.BufferGeometry, paint: THREE.ColorRepresentation, place?: THREE.Matrix4): this {
    const flat = shape.index ? shape.toNonIndexed() : shape.clone();
    if (place) flat.applyMatrix4(place);
    colour.set(paint);
    const { position, normal } = flat.attributes as Record<string, THREE.BufferAttribute>;
    for (let i = 0; i < (position?.count ?? 0); i++) {
      this.positions.push(position?.getX(i) ?? 0, position?.getY(i) ?? 0, position?.getZ(i) ?? 0);
      this.normals.push(normal?.getX(i) ?? 0, normal?.getY(i) ?? 0, normal?.getZ(i) ?? 0);
      this.colours.push(colour.r, colour.g, colour.b);
    }
    flat.dispose();
    shape.dispose();
    return this;
  }

  /** A box by its size and the middle of its underside. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, paint: string, turn = 0) {
    return this.add(new THREE.BoxGeometry(w, h, d), paint, at(x, y + h / 2, z, turn));
  }

  /** An upright round post, by the middle of its underside. */
  post(r: number, h: number, x: number, y: number, z: number, paint: string, sides = 10, top = r) {
    return this.add(new THREE.CylinderGeometry(top, r, h, sides), paint, at(x, y + h / 2, z));
  }

  build(): THREE.BufferGeometry {
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(this.normals, 3));
    out.setAttribute('color', new THREE.Float32BufferAttribute(this.colours, 3));
    return out;
  }
}

export function at(x: number, y: number, z: number, turn = 0, scale = 1): THREE.Matrix4 {
  return new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn),
    new THREE.Vector3(scale, scale, scale),
  );
}

/** A shape turned on a lathe, from `[radius, height]` pairs. */
export const lathe = (profile: [number, number][], segments: number, start = 0) =>
  new THREE.LatheGeometry(
    profile.map(([r, y]) => new THREE.Vector2(r, y)),
    segments,
    start,
  );

/** The same small number in [0, 1) every time for the same things. */
export function hash(...parts: number[]): number {
  let h = 2166136261;
  for (const part of parts) {
    h = Math.imul(h ^ (part | 0), 16777619);
    h = Math.imul(h ^ (h >>> 13), 0x5bd1e995);
  }
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296;
}
