/** The horses and the die, built in code: lacquered ceramic horses on gilt pedestals, an ivory die. */
import {
  BoxGeometry,
  BufferGeometry,
  CanvasTexture,
  Color,
  ExtrudeGeometry,
  Group,
  LatheGeometry,
  Mesh,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
} from 'three';

/** The four colours: red, blue, yellow, green (lacquer, then a lighter glow of each). */
export const COLORS = ['#c8352a', '#2d6cc0', '#e3a51f', '#2e9a58'] as const;
export const GLOWS = ['#ff6a4d', '#5ea8ff', '#ffd25a', '#5ef08f'] as const;
export const COLOR_NAMES = ['Đỏ', 'Xanh dương', 'Vàng', 'Xanh lá'] as const;
export const GOLD = '#e9c46a';
export const lacquerOf = (color: number) => COLORS[color] ?? COLORS[0];
export const glowOf = (color: number) => GLOWS[color] ?? GLOWS[0];

/** The horse's head and neck seen from the side, facing +x, standing on y = 0. */
function headShape() {
  const s = new Shape();
  s.moveTo(-0.17, 0);
  s.lineTo(0.17, 0);
  s.quadraticCurveTo(0.17, 0.12, 0.09, 0.2);
  s.quadraticCurveTo(0.1, 0.3, 0.22, 0.35);
  s.quadraticCurveTo(0.31, 0.39, 0.3, 0.45);
  s.quadraticCurveTo(0.29, 0.5, 0.22, 0.51);
  s.quadraticCurveTo(0.15, 0.55, 0.11, 0.62);
  s.lineTo(0.07, 0.73);
  s.lineTo(0.02, 0.63);
  s.quadraticCurveTo(-0.07, 0.62, -0.12, 0.52);
  s.quadraticCurveTo(-0.2, 0.36, -0.2, 0.18);
  s.quadraticCurveTo(-0.2, 0.06, -0.17, 0);
  return s;
}

/** The mane: a ridge down the back of the neck. */
function maneShape() {
  const s = new Shape();
  s.moveTo(0.0, 0.64);
  s.quadraticCurveTo(-0.1, 0.63, -0.15, 0.52);
  s.quadraticCurveTo(-0.23, 0.36, -0.23, 0.16);
  s.lineTo(-0.17, 0.16);
  s.quadraticCurveTo(-0.17, 0.36, -0.1, 0.5);
  s.quadraticCurveTo(-0.05, 0.58, 0.02, 0.6);
  return s;
}

let shared: {
  head: BufferGeometry;
  mane: BufferGeometry;
  base: BufferGeometry;
  ring: BufferGeometry;
  eye: BufferGeometry;
  gold: MeshStandardMaterial;
  dark: MeshStandardMaterial;
} | null = null;

function parts() {
  if (shared) return shared;
  const head = new ExtrudeGeometry(headShape(), {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.035,
    bevelSegments: 2,
    curveSegments: 5,
  });
  head.translate(0, 0, -0.08);
  head.computeVertexNormals();
  const mane = new ExtrudeGeometry(maneShape(), {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.015,
    bevelSegments: 1,
    curveSegments: 4,
  });
  mane.translate(0, 0, -0.05);
  const profile = [
    [0, 0],
    [0.34, 0],
    [0.35, 0.03],
    [0.34, 0.07],
    [0.3, 0.09],
    [0.25, 0.12],
    [0.21, 0.17],
    [0.2, 0.21],
    [0.24, 0.23],
    [0.23, 0.26],
    [0, 0.26],
  ].map(([x, y]) => new Vector2(x, y));
  shared = {
    head,
    mane,
    base: new LatheGeometry(profile, 24),
    ring: new TorusGeometry(0.335, 0.022, 5, 28),
    eye: new SphereGeometry(0.028, 6, 4),
    gold: new MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.28 }),
    dark: new MeshStandardMaterial({ color: '#1a0f0a', roughness: 0.4 }),
  };
  return shared;
}

export interface HorseLook {
  group: Group;
  /** The part that hops, turns and tumbles; `group` stays on the board. */
  body: Group;
  lacquer: MeshStandardMaterial;
}

/** One horse of `color`. */
export function buildHorse(color: number): HorseLook {
  const p = parts();
  const lacquer = new MeshStandardMaterial({
    color: lacquerOf(color),
    roughness: 0.16,
    metalness: 0.05,
    emissive: new Color(glowOf(color)),
    emissiveIntensity: 0,
  });
  const group = new Group();
  const body = new Group();
  const base = new Mesh(p.base, lacquer);
  const ring = new Mesh(p.ring, p.gold);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.03;
  const collar = new Mesh(p.ring, p.gold);
  collar.rotation.x = Math.PI / 2;
  collar.scale.setScalar(0.66);
  collar.position.y = 0.235;
  const head = new Mesh(p.head, lacquer);
  head.position.y = 0.24;
  const mane = new Mesh(p.mane, p.gold);
  mane.position.y = 0.24;
  for (const z of [-0.085, 0.085]) {
    const eye = new Mesh(p.eye, p.dark);
    eye.position.set(0.16, 0.24 + 0.49, z);
    body.add(eye);
  }
  body.add(base, ring, collar, head, mane);
  body.traverse((o) => {
    if (o instanceof Mesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  group.scale.setScalar(1.3);
  group.add(body);
  return { group, body, lacquer };
}

/** Face `n` of the die on a canvas: ivory, black pips, a big red one (and red fours). */
function faceTexture(n: number) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const g = ctx.createRadialGradient(size * 0.4, size * 0.35, 20, size / 2, size / 2, size * 0.75);
  g.addColorStop(0, '#fffaf0');
  g.addColorStop(1, '#e6d6b8');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const spots: Record<number, [number, number][]> = {
    1: [[0.5, 0.5]],
    2: [
      [0.28, 0.28],
      [0.72, 0.72],
    ],
    3: [
      [0.26, 0.26],
      [0.5, 0.5],
      [0.74, 0.74],
    ],
    4: [
      [0.28, 0.28],
      [0.72, 0.28],
      [0.28, 0.72],
      [0.72, 0.72],
    ],
    5: [
      [0.26, 0.26],
      [0.74, 0.26],
      [0.5, 0.5],
      [0.26, 0.74],
      [0.74, 0.74],
    ],
    6: [
      [0.28, 0.24],
      [0.72, 0.24],
      [0.28, 0.5],
      [0.72, 0.5],
      [0.28, 0.76],
      [0.72, 0.76],
    ],
  };
  const red = n === 1 || n === 4;
  const r = n === 1 ? 46 : 22;
  for (const [x, y] of spots[n] ?? []) {
    const cx = x * size;
    const cy = y * size;
    const pit = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.1, cx, cy, r);
    pit.addColorStop(0, red ? '#7a0c0c' : '#000');
    pit.addColorStop(0.75, red ? '#c41d1d' : '#2a201a');
    pit.addColorStop(1, red ? '#e6564a' : '#6b5a48');
    ctx.fillStyle = pit;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A box with rounded edges: each vertex pulled onto a sphere of `radius` around the inner box. */
function roundedBox(size: number, radius: number) {
  const g = new BoxGeometry(size, size, size, 5, 5, 5);
  const pos = g.attributes.position;
  const inner = size / 2 - radius;
  const v = new Vector3();
  const c = new Vector3();
  if (!pos) return g;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    c.set(
      Math.max(-inner, Math.min(inner, v.x)),
      Math.max(-inner, Math.min(inner, v.y)),
      Math.max(-inner, Math.min(inner, v.z)),
    );
    v.sub(c).normalize().multiplyScalar(radius).add(c);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

export const DIE = 0.9;

/** The die: BoxGeometry's faces are +x, -x, +y, -y, +z, -z; these values sit on them. */
const FACES = [2, 5, 1, 6, 3, 4];

export function buildDie() {
  const materials = FACES.map(
    (n) =>
      new MeshStandardMaterial({
        map: faceTexture(n),
        roughness: 0.22,
        emissive: new Color(GOLD),
        emissiveIntensity: 0,
      }),
  );
  const mesh = new Mesh(roundedBox(DIE, DIE * 0.16), materials);
  mesh.castShadow = true;
  return { mesh, materials };
}

/** The die's turn that shows `n` on top, spun `yaw` about the vertical. */
export function faceUp(n: number, yaw: number) {
  const q = new Quaternion();
  const x = new Vector3(1, 0, 0);
  const z = new Vector3(0, 0, 1);
  if (n === 6) q.setFromAxisAngle(x, Math.PI);
  else if (n === 2) q.setFromAxisAngle(z, Math.PI / 2);
  else if (n === 5) q.setFromAxisAngle(z, -Math.PI / 2);
  else if (n === 3) q.setFromAxisAngle(x, -Math.PI / 2);
  else if (n === 4) q.setFromAxisAngle(x, Math.PI / 2);
  return new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw).multiply(q);
}
