/** The four teams' colours and what is built in code beside the horses: the ivory die, the bronze
 * drum it is thrown on, the board, and what lies on the table round them. */
import {
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  Euler,
  Group,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PointLight,
  Quaternion,
  SphereGeometry,
  SRGBColorSpace,
  TorusGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { boardTexture, drumTexture, envelopeTexture, lanternTexture } from './art.js';
import { GOLD } from './colors.js';
import { cellOf, DRUM_TOP, FRAME, spotOf, TOP } from './layout.js';
import { DIE, DRUM_R } from './throw.js';

const gilt = () => new MeshStandardMaterial({ color: GOLD, metalness: 0.9, roughness: 0.3 });

/** The board for a viewer: its painted face, a lacquered edge and the gilt rings of the stables. */
export function buildBoard(viewer: number, size: number) {
  const board = new Group();
  const slab = new Mesh(
    new BoxGeometry(FRAME * 2, TOP, FRAME * 2),
    new MeshPhysicalMaterial({ color: '#5a130c', roughness: 0.35, clearcoat: 0.7 }),
  );
  slab.position.y = TOP / 2 - 0.004;
  const face = new Mesh(
    new BoxGeometry(FRAME * 2, 0.004, FRAME * 2),
    new MeshPhysicalMaterial({
      map: boardTexture(viewer, size),
      roughness: 0.42,
      clearcoat: 0.45,
      clearcoatRoughness: 0.22,
      envMapIntensity: 0.55,
    }),
  );
  face.position.y = TOP - 0.002;
  board.add(slab, face);
  const gold = gilt();
  const ring = new TorusGeometry(0.5, 0.045, 10, 48);
  for (let color = 0; color < 4; color++)
    for (let h = 0; h < 4; h++) {
      const slot = new Mesh(ring, gold);
      const at = spotOf(cellOf(color, -1, h), viewer);
      slot.rotation.x = Math.PI / 2;
      slot.position.set(at.x, TOP + 0.01, at.z);
      board.add(slot);
    }
  const edge = new CylinderGeometry(0.055, 0.055, FRAME * 2, 10);
  for (const [x, z, turn] of [
    [0, FRAME, 0],
    [0, -FRAME, 0],
    [FRAME, 0, 1],
    [-FRAME, 0, 1],
  ] as const) {
    const rod = new Mesh(edge, gold);
    if (turn) rod.rotation.x = Math.PI / 2;
    else rod.rotation.z = Math.PI / 2;
    rod.position.set(x, TOP, z);
    board.add(rod);
  }
  for (const x of [-FRAME, FRAME])
    for (const z of [-FRAME, FRAME]) {
      const knob = new Mesh(new SphereGeometry(0.16, 20, 14), gold);
      knob.position.set(x, TOP, z);
      board.add(knob);
    }
  return shaded(board);
}

export function buildDrum() {
  const bronze = new MeshStandardMaterial({ color: '#b87a3c', metalness: 0.8, roughness: 0.36 });
  const face = new MeshStandardMaterial({ map: drumTexture(), metalness: 0.45, roughness: 0.42 });
  const profile = [
    [0, 0],
    [DRUM_R * 0.86, 0],
    [DRUM_R * 0.84, 0.16],
    [DRUM_R * 0.9, 0.34],
    [DRUM_R * 0.99, 0.48],
    [DRUM_R + 0.1, DRUM_TOP - 0.08],
    [DRUM_R + 0.12, DRUM_TOP],
    [DRUM_R + 0.06, DRUM_TOP + 0.06],
    [DRUM_R - 0.02, DRUM_TOP + 0.05],
    [DRUM_R - 0.05, DRUM_TOP],
  ].map(([x, y]) => new Vector2(x, y));
  const top = new Mesh(new CylinderGeometry(DRUM_R, DRUM_R, 0.02, 80), [bronze, face, bronze]);
  top.position.y = DRUM_TOP - 0.01;
  const drum = new Group();
  drum.add(new Mesh(new LatheGeometry(profile, 80), bronze), top);
  return shaded(drum);
}

/** A red paper lantern standing on the table, lit from inside. */
export function buildLantern() {
  const lantern = new Group();
  const paper = new Mesh(
    new SphereGeometry(1.5, 40, 24),
    new MeshStandardMaterial({
      map: lanternTexture(),
      emissive: '#ff5a22',
      emissiveMap: lanternTexture(),
      emissiveIntensity: 0.85,
      roughness: 0.7,
    }),
  );
  paper.scale.y = 0.8;
  paper.position.y = 1.4;
  const gold = gilt();
  for (const y of [0.14, 2.62]) {
    const cap = new Mesh(new CylinderGeometry(0.62, 0.7, 0.26, 32), gold);
    cap.position.y = y;
    lantern.add(cap);
  }
  const light = new PointLight('#ff7a35', 60, 14, 1.8);
  light.position.set(0, 2, 0);
  lantern.add(paper, light);
  return shaded(lantern);
}

/** Two red envelopes, one over the other. */
export function buildEnvelopes() {
  const map = envelopeTexture();
  const group = new Group();
  for (const [x, z, turn, y] of [
    [0, 0, 0.35, 0.04],
    [0.7, 0.35, -0.2, 0.11],
  ] as const) {
    const one = new Mesh(
      new BoxGeometry(1.9, 0.06, 3),
      new MeshStandardMaterial({ map, roughness: 0.5 }),
    );
    one.position.set(x, y, z);
    one.rotation.y = turn;
    group.add(one);
  }
  return shaded(group);
}

/** A branch of peach blossom, about 7 long, and petals fallen beside it. */
export function buildBlossom(random: () => number) {
  const group = new Group();
  const bark = new MeshStandardMaterial({ color: '#4a2c1e', roughness: 0.9 });
  const buds: Vector3[] = [];
  const limb = (points: [number, number, number][], thick: number) => {
    const curve = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
    group.add(new Mesh(new TubeGeometry(curve, 24, thick, 7), bark));
    for (let k = 0.25; k <= 1; k += 0.11 + random() * 0.08) buds.push(curve.getPoint(k));
  };
  limb(
    [
      [-3.4, 0.2, 0.7],
      [-1.4, 0.32, 0.1],
      [0.6, 0.4, 0.25],
      [3, 0.5, -0.7],
    ],
    0.1,
  );
  limb(
    [
      [-1.2, 0.32, 0.1],
      [-0.3, 0.5, -0.8],
      [0.9, 0.6, -1.5],
    ],
    0.06,
  );
  limb(
    [
      [0.7, 0.4, 0.25],
      [1.5, 0.5, 0.9],
      [2.5, 0.4, 1.4],
    ],
    0.055,
  );
  const petal = new SphereGeometry(0.17, 10, 7);
  petal.scale(1, 0.24, 0.78);
  petal.translate(0.17, 0, 0);
  const petals = new InstancedMesh(
    petal,
    new MeshStandardMaterial({ roughness: 0.65, emissive: '#401018' }),
    (buds.length + 14) * 6,
  );
  const m = new Matrix4();
  const q = new Quaternion();
  const tilt = new Quaternion();
  const e = new Euler();
  const pink = new Color();
  const heart = new Color('#ffd76a');
  let n = 0;
  const flower = (at: Vector3, size: number, lean: number, whole: boolean) => {
    tilt.setFromEuler(e.set((random() - 0.5) * lean, random() * 6, (random() - 0.5) * lean));
    pink.set('#ff8fa6').offsetHSL(0, 0, (random() - 0.5) * 0.12);
    for (let i = 0; i < (whole ? 5 : 1); i++) {
      q.setFromEuler(e.set(0, (i / 5) * Math.PI * 2, 0.35));
      m.compose(at, q.premultiply(tilt), new Vector3().setScalar(size));
      petals.setMatrixAt(n, m);
      petals.setColorAt(n++, pink);
    }
    if (!whole) return;
    m.compose(at, tilt, new Vector3(0.4, 1.6, 0.5).multiplyScalar(size));
    petals.setMatrixAt(n, m);
    petals.setColorAt(n++, heart);
  };
  for (const bud of buds)
    flower(
      bud.add(new Vector3((random() - 0.5) * 0.3, 0.1, (random() - 0.5) * 0.3)),
      0.85 + random() * 0.5,
      1.2,
      true,
    );
  for (let i = 0; i < 14; i++)
    flower(new Vector3((random() - 0.5) * 8, 0.03, (random() - 0.3) * 4), 0.9, 0.3, false);
  petals.count = n;
  group.add(petals);
  return shaded(group);
}

function shaded<T extends Group>(group: T) {
  group.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.castShadow = true;
    o.receiveShadow = true;
  });
  return group;
}

/** The die's six faces on one sheet, three to a row: ivory with drilled pips, red ones and fours. */
const SHEET = [2, 5, 1, 6, 3, 4];
function dieTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size * 3;
  canvas.height = size * 2;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const [a, b, c] = [0.27, 0.5, 0.73];
  const spots: Record<number, [number, number][]> = {
    1: [[b, b]],
    2: [
      [a, a],
      [c, c],
    ],
    3: [
      [a, a],
      [b, b],
      [c, c],
    ],
    4: [
      [a, a],
      [c, a],
      [a, c],
      [c, c],
    ],
    5: [
      [a, a],
      [c, a],
      [b, b],
      [a, c],
      [c, c],
    ],
    6: [
      [a, a],
      [c, a],
      [a, b],
      [c, b],
      [a, c],
      [c, c],
    ],
  };
  for (const [i, n] of SHEET.entries()) {
    ctx.save();
    ctx.translate((i % 3) * size, Math.floor(i / 3) * size);
    ctx.fillStyle = '#fdf3df';
    ctx.fillRect(0, 0, size, size);
    const red = n === 1 || n === 4;
    const r = n === 1 ? 50 : 25;
    for (const [x, y] of spots[n] ?? []) {
      const [cx, cy] = [x * size, y * size];
      const pit = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      pit.addColorStop(0, red ? '#7d0b10' : '#0e0a0a');
      pit.addColorStop(1, red ? '#e0322c' : '#3b3130');
      ctx.fillStyle = '#d8c7a4';
      ctx.beginPath();
      ctx.arc(cx + 2, cy + 2, r + 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pit;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A box with rounded edges: each vertex pulled onto a sphere of `radius` round the inner box. */
function roundedBox(size: number, radius: number): BufferGeometry {
  const g = new BoxGeometry(size, size, size, 8, 8, 8);
  const [pos, normal, uv] = [
    g.getAttribute('position'),
    g.getAttribute('normal'),
    g.getAttribute('uv'),
  ];
  const inner = size / 2 - radius;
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

export function buildDie() {
  const map = dieTexture();
  const material = new MeshStandardMaterial({
    map,
    roughness: 0.25,
    emissive: '#ffb840',
    emissiveMap: map,
    emissiveIntensity: 0,
  });
  const die = new Mesh(roundedBox(DIE, DIE * 0.17), material);
  die.castShadow = true;
  return die;
}
