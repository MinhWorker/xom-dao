/** What stands on the table, built in code: a die and an upturned bowl. */
import {
  BoxGeometry,
  type BufferGeometry,
  LatheGeometry,
  Quaternion,
  Vector2,
  Vector3,
} from 'three';
import { BOWL } from './layout.js';

/** A box one wide with rounded edges, its sides on a sheet of three by two. */
export function dieGeometry(): BufferGeometry {
  const radius = 0.17;
  const g = new BoxGeometry(1, 1, 1, 7, 7, 7);
  const [pos, normal, uv] = [
    g.getAttribute('position'),
    g.getAttribute('normal'),
    g.getAttribute('uv'),
  ];
  const inner = 0.5 - radius;
  const v = new Vector3();
  const c = new Vector3();
  const side = pos.count / 6;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    c.copy(v).clampScalar(-inner, inner);
    v.sub(c).normalize();
    normal.setXYZ(i, v.x, v.y, v.z);
    v.multiplyScalar(radius).add(c);
    pos.setXYZ(i, v.x, v.y, v.z);
    const face = Math.floor(i / side);
    uv.setXY(i, ((face % 3) + uv.getX(i)) / 3, (1 - Math.floor(face / 3) + uv.getY(i)) / 2);
  }
  g.clearGroups();
  return g;
}

const UP = new Vector3(0, 1, 0);
/** Which way each value faces on the die in its own frame. */
const FACES: Record<number, Vector3> = {
  1: new Vector3(0, 1, 0),
  6: new Vector3(0, -1, 0),
  2: new Vector3(1, 0, 0),
  5: new Vector3(-1, 0, 0),
  3: new Vector3(0, 0, 1),
  4: new Vector3(0, 0, -1),
};

/** The die's turn that shows `value` on top, spun `yaw` about the vertical. */
export const faceUp = (value: number, yaw: number) =>
  new Quaternion()
    .setFromAxisAngle(UP, yaw)
    .multiply(new Quaternion().setFromUnitVectors(FACES[value] as Vector3, UP));

/** How tall a bowl stands, in die widths. */
export const BOWL_H = 1.95;

/** An upturned bowl, its rim on the table, its foot on top. */
export function bowlGeometry() {
  const wall: [number, number][] = [];
  for (let i = 0; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 0.5;
    wall.push([0.36 + Math.cos(a) ** 0.72 * 0.6, Math.sin(a) ** 1.15 * 0.86]);
  }
  const profile: [number, number][] = [
    [0.93, 0.02],
    [0.98, 0],
    [1, 0.03],
    ...wall.slice(1),
    [0.38, 0.87],
    [0.4, 0.98],
    [0.37, 1],
    [0.32, 0.98],
    [0.31, 0.9],
    [0, 0.89],
  ];
  return new LatheGeometry(
    profile.map(([r, y]) => new Vector2(r * BOWL, y * BOWL_H)),
    40,
  );
}
