/**
 * The garden in Three.js: a toy yard inside a brick wall with a tiled cap, built from primitives
 * in code. `GardenView.draw` takes the picture of one frame and moves the meshes to match it.
 */
import {
  AmbientLight,
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  HemisphereLight,
  IcosahedronGeometry,
  InstancedMesh,
  Line,
  LineBasicMaterial,
  type Material,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  OctahedronGeometry,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Quaternion,
  Scene,
  SphereGeometry,
  TorusGeometry,
  Vector3,
  WebGLRenderer,
} from 'three';
import { blastCells } from '../server/game/arena.js';
import {
  type BombKind,
  type Cell,
  COLS,
  COUNTDOWN_TICKS,
  type Dir,
  type Element,
  FUSE_TICKS,
  type Item,
  MAX_HP,
  MAX_RINGS,
  ROWS,
  ringOf,
  SHRINK_AT,
  SHRINK_EVERY,
  SHRINK_WARN,
  type Tile,
} from '../server/game/model.js';
import { BLAST_COLORS, ITEM_LOOKS, LOOKS, SEAT_COLORS } from './elements.js';
import type { Position } from './predict.js';
import type { DrawnBlast, DrawnPlayer, Picture } from './sync.js';

const HALF_W = COLS / 2;
const HALF_H = ROWS / 2;
const PITCH = MathUtils.degToRad(60);
const MAX_PARTICLES = 220;
const GRAVITY = 14;
const BLAST_LIGHTS = 3;
const BUDDY_SCALE = 1.25;
const MAX_MARKS = 240;

const worldX = (cell: number) => cell - HALF_W;
const worldZ = (cell: number) => cell - HALF_H;

const flat = (color: string, extra: { roughness?: number; emissive?: string } = {}) =>
  new MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: extra.roughness ?? 0.8,
    metalness: 0.02,
    ...(extra.emissive && { emissive: extra.emissive }),
  });

function turnTo(angle: number, target: number, step: number) {
  const delta = MathUtils.euclideanModulo(target - angle + Math.PI, Math.PI * 2) - Math.PI;
  return angle + Math.max(-step, Math.min(step, delta));
}

const FACING_ANGLE: Record<Exclude<Dir, 'none'>, number> = {
  down: 0,
  up: Math.PI,
  right: Math.PI / 2,
  left: -Math.PI / 2,
};

interface Buddy {
  element: Element;
  group: Group;
  body: Group;
  ring: Mesh;
  bar: Mesh;
  barBack: Mesh;
  aura: Mesh;
  ice: Mesh;
  stars: Group;
  drops: Mesh;
  marker: Mesh | null;
  facing: number;
  last: Position | null;
  presence: number;
  wasOut: boolean;
  hp: number;
}

interface BombMesh {
  group: Group;
  ball: Mesh;
  spark: Mesh;
  ice: Mesh;
  arrows: Group;
  material: MeshStandardMaterial;
  kind: BombKind;
}

interface Fire {
  group: Group;
  outer: Mesh[];
  inner: Mesh[];
  kind: DrawnBlast['kind'];
  start: number;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  life: number;
  span: number;
}

export interface FrameInput {
  picture: Picture;
  me: number;
  mine: Position | null;
  held: Dir;
  ghosts: { cell: Cell; fuse: number }[];
  /** The server tick it is now (not the delayed picture's), for warnings. */
  serverTick: number;
  now: number;
  dt: number;
}

export class GardenView {
  readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(34, 1, 0.5, 90);
  private readonly cameraDir = new Vector3(0, Math.sin(PITCH), Math.cos(PITCH));
  private distance = 20;
  private colors: readonly string[] = SEAT_COLORS;
  private readonly buddies: Buddy[] = [];
  private readonly bombs = new Map<number | string, BombMesh>();
  private readonly fires = new Map<number, Fire>();
  private readonly items = new Map<number, Group>();
  private readonly lights: PointLight[] = [];
  private readonly crates: InstancedMesh;
  private readonly bands: InstancedMesh;
  private readonly baskets: InstancedMesh;
  private readonly stones: InstancedMesh;
  private readonly marks: InstancedMesh;
  private readonly bits: InstancedMesh;
  private readonly particles: Particle[] = [];
  private readonly zaps = new Map<string, { line: Line; until: number }>();
  private cratesKey = '';
  private lastRows: string[] | null = null;
  private readonly fallen = new Map<number, number>();
  private shake = 0;
  private readonly calm: boolean;
  private slow = 0;
  private ratio: number;
  private width = 1;
  private height = 1;
  /** Pixels kept clear at the top and bottom for the HUD. */
  inset = 0;
  /** `?splash`: no HUD bits in the scene. */
  splash = false;
  private readonly bombBall = new SphereGeometry(0.3, 14, 10);
  private readonly bombCap = new CylinderGeometry(0.07, 0.09, 0.12, 6);
  private readonly spark = new IcosahedronGeometry(0.07, 0);
  private readonly capMaterial = flat('#6b5a43');
  private readonly sparkMaterial = new MeshBasicMaterial({ color: '#ffb347' });
  private readonly iceMaterial = new MeshStandardMaterial({
    color: '#bdefff',
    transparent: true,
    opacity: 0.5,
    roughness: 0.1,
    metalness: 0.1,
  });
  private readonly fireGeometry = new BoxGeometry(0.88, 0.5, 0.88);
  private readonly coreGeometry = new BoxGeometry(0.58, 0.56, 0.58);
  private readonly boltGeometry = new BoxGeometry(0.34, 1.2, 0.34);
  private readonly frostGeometry = new BoxGeometry(0.9, 0.08, 0.9);
  private readonly shardGeometry = new OctahedronGeometry(0.18, 0);
  private readonly streakGeometry = new BoxGeometry(0.9, 0.06, 0.12);
  private readonly fireMaterials = new Map<string, MeshBasicMaterial>();
  private readonly scratch = new Matrix4();
  private readonly quat = new Quaternion();
  private readonly spot = new Vector3();
  private readonly bulk = new Vector3();
  private readonly tint = new Color();

  constructor(canvas: HTMLCanvasElement) {
    this.calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    });
    this.ratio = Math.min(devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.shadowMap.enabled = true;
    this.scene.background = new Color('#9fd4ee');

    this.scene.add(new HemisphereLight('#e8f6ff', '#5c7a3a', 1.5));
    this.scene.add(new AmbientLight('#ffffff', 0.35));
    const sun = new DirectionalLight('#fff1d6', 2.3);
    sun.position.set(-6, 12, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 8, bottom: -8, near: 1, far: 32 });
    sun.shadow.bias = -0.0008;
    this.scene.add(sun);
    for (let i = 0; i < BLAST_LIGHTS; i++) {
      const light = new PointLight('#ff9640', 0, 6, 2);
      this.lights.push(light);
      this.scene.add(light);
    }

    this.buildGround();
    this.crates = this.instanced(new BoxGeometry(0.82, 0.8, 0.82), flat('#c28a4e'), COLS * ROWS);
    this.bands = this.instanced(new BoxGeometry(0.88, 0.12, 0.88), flat('#8a5a30'), COLS * ROWS);
    this.baskets = this.instanced(
      new CylinderGeometry(0.42, 0.34, 0.72, 10),
      flat('#d9b25e'),
      COLS * ROWS,
    );
    this.stones = this.instanced(new BoxGeometry(0.98, 0.9, 0.98), flat('#b0603a'), COLS * ROWS);
    for (const mesh of [this.crates, this.baskets, this.stones]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.count = 0;
    }
    this.bands.count = 0;

    this.marks = new InstancedMesh(
      new PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ transparent: true, opacity: 0.55, depthWrite: false }),
      MAX_MARKS,
    );
    this.marks.count = 0;
    this.marks.renderOrder = 1;
    this.marks.frustumCulled = false;
    this.scene.add(this.marks);

    this.bits = new InstancedMesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial(), MAX_PARTICLES);
    this.bits.frustumCulled = false;
    this.scene.add(this.bits);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.bits.setColorAt(i, this.tint.set('#ffffff'));
      this.particles.push({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, life: 0, span: 1 });
    }
  }

  /** Warm against cool in teams, one colour each otherwise. */
  setColors(colors: readonly string[]) {
    this.colors = colors;
    for (const buddy of this.buddies) this.scene.remove(buddy.group);
    this.buddies.length = 0;
  }

  private instanced(geometry: BufferGeometry, material: Material, count: number) {
    const mesh = new InstancedMesh(geometry, material, count);
    this.scene.add(mesh);
    return mesh;
  }

  /** Grass outside, the checkered lawn, the brick wall with its tiled cap and the stone posts. */
  private buildGround() {
    const base = new Mesh(new PlaneGeometry(80, 80), flat('#6fae4f'));
    base.rotation.x = -Math.PI / 2;
    base.position.y = -0.31;
    base.receiveShadow = true;
    this.scene.add(base);

    const slab = new BoxGeometry(1, 0.3, 1);
    const floor = new InstancedMesh(slab, flat('#ffffff', { roughness: 0.95 }), COLS * ROWS);
    floor.receiveShadow = true;
    const a = new Color('#9ed06f');
    const b = new Color('#8cc463');
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const i = y * COLS + x;
        floor.setMatrixAt(i, this.scratch.makeTranslation(worldX(x + 0.5), -0.15, worldZ(y + 0.5)));
        floor.setColorAt(i, (x + y) % 2 ? a : b);
      }
    }
    this.scene.add(floor);

    const brick = flat('#b9583e');
    const tile = flat('#7b3a2c');
    const thick = 0.6;
    for (const [w, d, x, z] of [
      [COLS + thick * 2, thick, 0, -HALF_H - thick / 2],
      [COLS + thick * 2, thick, 0, HALF_H + thick / 2],
      [thick, ROWS, -HALF_W - thick / 2, 0],
      [thick, ROWS, HALF_W + thick / 2, 0],
    ] as const) {
      const wall = new Mesh(new BoxGeometry(w, 0.6, d), brick);
      wall.position.set(x, 0.0, z);
      const cap = new Mesh(new BoxGeometry(w + 0.12, 0.14, d + 0.12), tile);
      cap.position.set(x, 0.36, z);
      for (const m of [wall, cap]) {
        m.castShadow = true;
        m.receiveShadow = true;
        this.scene.add(m);
      }
    }

    // Shrubs and flowers round the yard, for the garden.
    const shrub = flat('#4f8f3c');
    const blooms = ['#ff8fb1', '#ffd23d', '#ffffff', '#ff7a4d'].map((c) => flat(c));
    for (let i = 0; i < 26; i++) {
      const angle = (i / 26) * Math.PI * 2;
      const rx = HALF_W + 1.6 + (i % 3) * 0.5;
      const rz = HALF_H + 1.4 + ((i + 1) % 3) * 0.4;
      const bush = new Mesh(new IcosahedronGeometry(0.45 + (i % 4) * 0.08, 0), shrub);
      bush.position.set(Math.cos(angle) * rx, 0.05, Math.sin(angle) * rz);
      bush.castShadow = true;
      this.scene.add(bush);
      const flower = new Mesh(new IcosahedronGeometry(0.1, 0), blooms[i % blooms.length]);
      flower.position.set(bush.position.x + 0.15, 0.48, bush.position.z + 0.1);
      this.scene.add(flower);
    }

    const pillars: Cell[] = [];
    for (let y = 0; y < ROWS; y++)
      for (let x = 0; x < COLS; x++) if (x % 2 === 1 && y % 2 === 1) pillars.push({ x, y });
    const post = this.instanced(new BoxGeometry(0.88, 0.95, 0.88), flat('#8d93a3'), pillars.length);
    const moss = this.instanced(new BoxGeometry(0.94, 0.12, 0.94), flat('#b4b9c4'), pillars.length);
    pillars.forEach(({ x, y }, i) => {
      post.setMatrixAt(i, this.scratch.makeTranslation(worldX(x + 0.5), 0.47, worldZ(y + 0.5)));
      moss.setMatrixAt(i, this.scratch.makeTranslation(worldX(x + 0.5), 0.98, worldZ(y + 0.5)));
    });
    for (const mesh of [post, moss]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.fit();
  }

  /** The nearest camera distance at which the whole yard (and its wall) is on screen. */
  private fit() {
    const corners: Vector3[] = [];
    for (const x of [-HALF_W - 0.65, HALF_W + 0.65]) {
      for (const z of [-HALF_H - 0.65, HALF_H + 0.65]) {
        for (const y of [-0.3, 1.4]) corners.push(new Vector3(x, y, z));
      }
    }
    const limitY = 1 - (2 * this.inset) / this.height;
    let near = 4;
    let far = 70;
    const probe = new Vector3();
    for (let i = 0; i < 24; i++) {
      const mid = (near + far) / 2;
      this.camera.position.copy(this.cameraDir).multiplyScalar(mid);
      this.camera.lookAt(0, 0, 0);
      this.camera.updateMatrixWorld(true);
      const fits = corners.every((c) => {
        probe.copy(c).project(this.camera);
        return Math.abs(probe.x) <= 0.98 && Math.abs(probe.y) <= limitY;
      });
      if (fits) far = mid;
      else near = mid;
    }
    this.distance = far;
    this.placeCamera(0, 0);
  }

  private placeCamera(shakeX: number, shakeZ: number) {
    this.camera.position.copy(this.cameraDir).multiplyScalar(this.distance);
    this.camera.position.x += shakeX;
    this.camera.position.z += shakeZ;
    this.camera.lookAt(shakeX * 0.5, 0, shakeZ * 0.5);
  }

  /** Where a point in cells is on screen, in CSS pixels. */
  screen(x: number, y: number, height = 0): { x: number; y: number } {
    const v = new Vector3(worldX(x), height, worldZ(y)).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height };
  }

  /** An animal built from primitives in the element's colour: fox, seal, rabbit, penguin, cat. */
  private makeBuddy(seat: number, element: Element): Buddy {
    const seatColor = this.colors[seat % this.colors.length] as string;
    const look = LOOKS[element];
    const group = new Group();
    const body = new Group();
    const fur = flat(look.color);
    const pale = flat(element === 'ice' ? '#f5fbff' : '#fff3e4');
    const dark = flat('#1d1f2a');
    const add = (mesh: Mesh, x: number, y: number, z: number) => {
      mesh.position.set(x, y, z);
      mesh.castShadow = true;
      body.add(mesh);
      return mesh;
    };
    const bodyFur = element === 'ice' ? flat('#2a3042') : fur;
    const trunk = add(new Mesh(new SphereGeometry(0.27, 12, 9), bodyFur), 0, 0.3, 0);
    trunk.scale.set(1, element === 'water' ? 0.95 : 1.1, element === 'water' ? 1.25 : 1);
    add(new Mesh(new SphereGeometry(0.17, 10, 8), pale), 0, 0.3, 0.14).scale.set(1, 1.2, 0.7);
    const headFur = element === 'ice' ? flat('#2a3042') : fur;
    add(new Mesh(new SphereGeometry(0.23, 12, 10), headFur), 0, 0.66, 0.04);
    for (const x of [-0.085, 0.085])
      add(new Mesh(new SphereGeometry(0.035, 6, 5), dark), x, 0.7, 0.24);
    add(new Mesh(new SphereGeometry(0.03, 6, 5), dark), 0, 0.63, 0.27);
    if (element === 'fire' || element === 'wind') {
      for (const x of [-0.13, 0.13]) {
        const ear = add(new Mesh(new ConeGeometry(0.08, 0.2, 4), fur), x, 0.9, 0.02);
        ear.rotation.z = -x * 1.6;
      }
      const tail = add(
        new Mesh(new ConeGeometry(0.1, 0.42, 6), element === 'fire' ? fur : fur),
        0,
        0.32,
        -0.32,
      );
      tail.rotation.x = -1.1;
      if (element === 'fire') add(new Mesh(new SphereGeometry(0.07, 6, 5), pale), 0, 0.42, -0.52);
    } else if (element === 'lightning') {
      for (const x of [-0.08, 0.08]) {
        const ear = add(new Mesh(new CylinderGeometry(0.045, 0.055, 0.34, 6), fur), x, 1.0, 0);
        ear.rotation.z = -x * 1.2;
      }
      add(new Mesh(new SphereGeometry(0.08, 6, 5), pale), 0, 0.26, -0.28);
    } else if (element === 'ice') {
      add(new Mesh(new ConeGeometry(0.05, 0.12, 4), flat('#ff9d2e')), 0, 0.62, 0.3).rotation.x =
        Math.PI / 2;
      for (const x of [-0.27, 0.27]) {
        const wing = add(new Mesh(new BoxGeometry(0.06, 0.28, 0.16), flat('#2a3042')), x, 0.34, 0);
        wing.rotation.z = x * 0.8;
      }
      for (const x of [-0.1, 0.1])
        add(new Mesh(new BoxGeometry(0.1, 0.04, 0.14), flat('#ff9d2e')), x, 0.03, 0.06);
    } else if (element === 'water') {
      for (const x of [-0.26, 0.26]) {
        const flipper = add(new Mesh(new BoxGeometry(0.2, 0.05, 0.12), fur), x, 0.14, 0.08);
        flipper.rotation.z = x * 1.2;
      }
      add(new Mesh(new BoxGeometry(0.34, 0.05, 0.12), fur), 0, 0.08, -0.34);
    }
    group.add(body);

    const ring = new Mesh(
      new TorusGeometry(0.4, 0.05, 6, 24),
      new MeshBasicMaterial({ color: seatColor }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    group.add(ring);

    const aura = new Mesh(
      new CylinderGeometry(0.42, 0.42, 0.9, 16, 1, true),
      new MeshBasicMaterial({
        color: look.glow,
        transparent: true,
        opacity: 0.25,
        side: DoubleSide,
        depthWrite: false,
      }),
    );
    aura.position.y = 0.45;
    aura.visible = false;
    group.add(aura);

    const ice = new Mesh(new BoxGeometry(0.7, 0.95, 0.7), this.iceMaterial);
    ice.position.y = 0.47;
    ice.visible = false;
    group.add(ice);

    const stars = new Group();
    for (let i = 0; i < 3; i++) {
      const star = new Mesh(
        new OctahedronGeometry(0.07, 0),
        new MeshBasicMaterial({ color: '#ffe23d' }),
      );
      const a = (i / 3) * Math.PI * 2;
      star.position.set(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25);
      stars.add(star);
    }
    stars.position.y = 1.05;
    stars.visible = false;
    group.add(stars);

    const drops = new Mesh(
      new TorusGeometry(0.32, 0.04, 6, 20),
      new MeshBasicMaterial({ color: '#3fb4ff', transparent: true, opacity: 0.8 }),
    );
    drops.rotation.x = -Math.PI / 2;
    drops.position.y = 0.12;
    drops.visible = false;
    group.add(drops);

    const barBack = new Mesh(
      new BoxGeometry(0.62, 0.07, 0.02),
      new MeshBasicMaterial({ color: '#2b2e3a' }),
    );
    barBack.position.y = 1.18;
    const bar = new Mesh(
      new BoxGeometry(0.6, 0.06, 0.03),
      new MeshBasicMaterial({ color: seatColor }),
    );
    bar.position.y = 1.18;
    group.add(barBack, bar);
    if (this.splash) barBack.visible = bar.visible = false;

    this.scene.add(group);
    return {
      element,
      group,
      body,
      ring,
      bar,
      barBack,
      aura,
      ice,
      stars,
      drops,
      marker: null,
      facing: 0,
      last: null,
      presence: 1,
      wasOut: false,
      hp: MAX_HP,
    };
  }

  private makeBomb(kind: BombKind): BombMesh {
    const group = new Group();
    const color = kind === 'plain' ? '#23252e' : (BLAST_COLORS[kind][0] as string);
    const material = flat(kind === 'plain' ? '#23252e' : color, { emissive: '#000000' });
    material.color.set(kind === 'plain' ? '#23252e' : new Color(color).multiplyScalar(0.7));
    const ball = new Mesh(this.bombBall, material);
    ball.position.y = 0.32;
    ball.castShadow = true;
    const cap = new Mesh(this.bombCap, this.capMaterial);
    cap.position.y = 0.62;
    const spark = new Mesh(this.spark, this.sparkMaterial);
    spark.position.y = 0.74;
    const ice = new Mesh(new BoxGeometry(0.78, 0.86, 0.78), this.iceMaterial);
    ice.position.y = 0.4;
    ice.visible = false;
    const arrows = new Group();
    if (kind === 'water' || kind === 'lightning') {
      const arrowMaterial = new MeshBasicMaterial({ color });
      for (const side of [-1, 1]) {
        const cone = new Mesh(new ConeGeometry(0.09, 0.18, 4), arrowMaterial);
        cone.rotation.x = side * (Math.PI / 2);
        cone.position.set(0, 0.06, side * 0.46);
        arrows.add(cone);
      }
    }
    group.add(ball, cap, spark, ice, arrows);
    this.scene.add(group);
    return { group, ball, spark, ice, arrows, material, kind };
  }

  private fireMaterial(color: string, opacity = 1) {
    const key = `${color}/${opacity}`;
    let material = this.fireMaterials.get(key);
    if (!material) {
      material = new MeshBasicMaterial({
        color,
        transparent: opacity < 1,
        opacity,
        depthWrite: opacity >= 1,
      });
      this.fireMaterials.set(key, material);
    }
    return material;
  }

  private makeFire(blast: DrawnBlast, now: number): Fire {
    const group = new Group();
    const outer: Mesh[] = [];
    const inner: Mesh[] = [];
    const [edge, core] = BLAST_COLORS[blast.kind];
    const translucent = blast.kind === 'water' ? 0.8 : blast.kind === 'gust' ? 0.55 : 1;
    for (const c of blast.cells) {
      const x = worldX(c.x + 0.5);
      const z = worldZ(c.y + 0.5);
      let a: Mesh;
      let b: Mesh;
      if (blast.kind === 'frost') {
        a = new Mesh(this.frostGeometry, this.fireMaterial(edge, 0.75));
        b = new Mesh(this.shardGeometry, this.fireMaterial(core));
        a.position.set(x, 0.05, z);
        b.position.set(x, 0.2, z);
      } else if (blast.kind === 'gust') {
        a = new Mesh(this.streakGeometry, this.fireMaterial(edge, translucent));
        b = new Mesh(this.streakGeometry, this.fireMaterial(core, translucent));
        const along = c.x !== blast.x;
        a.rotation.y = along ? 0 : Math.PI / 2;
        b.rotation.y = a.rotation.y;
        a.position.set(x, 0.35, z + (along ? -0.15 : 0));
        b.position.set(x + (along ? 0 : 0.18), 0.6, z + (along ? 0.15 : 0));
      } else if (blast.kind === 'lightning') {
        a = new Mesh(this.boltGeometry, this.fireMaterial(edge));
        b = new Mesh(this.coreGeometry, this.fireMaterial(core));
        a.position.set(x, 0.6, z);
        b.position.set(x, 0.25, z);
      } else {
        a = new Mesh(this.fireGeometry, this.fireMaterial(edge, translucent));
        b = new Mesh(this.coreGeometry, this.fireMaterial(core));
        a.position.set(x, 0.25, z);
        b.position.set(x, 0.25, z);
      }
      group.add(a, b);
      outer.push(a);
      inner.push(b);
    }
    this.scene.add(group);
    return { group, outer, inner, kind: blast.kind, start: now };
  }

  private makeItem(item: Item): Group {
    const group = new Group();
    const look = ITEM_LOOKS[item.kind];
    const disc = new Mesh(
      new CylinderGeometry(0.32, 0.36, 0.06, 16),
      new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.75 }),
    );
    disc.position.y = 0.03;
    group.add(disc);
    const icon = new Group();
    const mat = flat(look.color, { emissive: look.color });
    mat.emissiveIntensity = 0.25;
    if (item.kind === 'heal') {
      icon.add(new Mesh(new BoxGeometry(0.34, 0.12, 0.12), mat));
      icon.add(new Mesh(new BoxGeometry(0.12, 0.34, 0.12), mat));
    } else if (item.kind === 'range') {
      for (const angle of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
        const cone = new Mesh(new ConeGeometry(0.07, 0.16, 4), mat);
        cone.position.set(Math.sin(angle) * 0.15, Math.cos(angle) * 0.15, 0);
        cone.rotation.z = -angle;
        icon.add(cone);
      }
      icon.add(new Mesh(new SphereGeometry(0.07, 8, 6), mat));
    } else if (item.kind === 'bomb') {
      icon.add(new Mesh(new SphereGeometry(0.16, 12, 9), mat));
      const plus = flat('#ffd23d', { emissive: '#ffd23d' });
      const p1 = new Mesh(new BoxGeometry(0.16, 0.05, 0.05), plus);
      const p2 = new Mesh(new BoxGeometry(0.05, 0.16, 0.05), plus);
      p1.position.set(0.18, 0.14, 0.05);
      p2.position.copy(p1.position);
      icon.add(p1, p2);
    } else {
      const bolt = new Mesh(new ConeGeometry(0.12, 0.34, 3), mat);
      bolt.rotation.z = Math.PI;
      bolt.position.set(0.04, -0.06, 0);
      const top = new Mesh(new ConeGeometry(0.12, 0.3, 3), mat);
      top.position.set(-0.04, 0.12, 0);
      icon.add(bolt, top);
    }
    icon.position.y = 0.45;
    icon.name = 'icon';
    for (const child of icon.children) child.castShadow = true;
    group.add(icon);
    group.position.set(worldX(item.x + 0.5), 0, worldZ(item.y + 0.5));
    this.scene.add(group);
    return group;
  }

  private burst(
    x: number,
    z: number,
    colors: readonly string[],
    count: number,
    speed: number,
    rise: number,
  ) {
    let made = 0;
    for (let i = 0; i < this.particles.length && made < count; i++) {
      const p = this.particles[i] as Particle;
      if (p.life > 0) continue;
      const angle = Math.random() * Math.PI * 2;
      const push = speed * (0.4 + Math.random() * 0.6);
      Object.assign(p, {
        x,
        y: 0.3 + Math.random() * 0.3,
        z,
        vx: Math.cos(angle) * push,
        vy: rise * (0.5 + Math.random()),
        vz: Math.sin(angle) * push,
        size: 0.06 + Math.random() * 0.09,
        life: 0.5 + Math.random() * 0.4,
      });
      p.span = p.life;
      this.bits.setColorAt(
        i,
        this.tint.set(colors[Math.floor(Math.random() * colors.length)] as string),
      );
      made++;
    }
    if (this.bits.instanceColor) this.bits.instanceColor.needsUpdate = true;
  }

  private stepParticles(dt: number) {
    this.particles.forEach((p, i) => {
      if (p.life > 0) {
        p.life -= dt;
        p.vy -= GRAVITY * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.04, p.y + p.vy * dt);
        p.z += p.vz * dt;
        if (p.y <= 0.04) {
          p.vx *= 0.6;
          p.vz *= 0.6;
          p.vy = 0;
        }
      }
      const size = p.life > 0 ? p.size * Math.min(1, (p.life / p.span) * 2) : 0;
      this.scratch.compose(
        this.spot.set(p.x, p.y, p.z),
        this.quat,
        this.bulk.set(size, size, size),
      );
      this.bits.setMatrixAt(i, this.scratch);
    });
    this.bits.instanceMatrix.needsUpdate = true;
  }

  /** Crates, baskets and fallen stone where the rows say; bursts for the ones just broken. */
  private syncTiles(rows: readonly string[], now: number) {
    const key = rows.join('');
    if (key !== this.cratesKey) {
      const before = this.lastRows;
      let crates = 0;
      let baskets = 0;
      for (let y = 0; y < ROWS; y++) {
        for (let x = 0; x < COLS; x++) {
          const tile = (rows[y]?.[x] ?? '#') as Tile;
          const was = before?.[y]?.[x];
          if (tile === 'c') {
            const basket = (x * 7 + y * 3) % 3 === 0;
            if (basket) {
              this.scratch.makeTranslation(worldX(x + 0.5), 0.36, worldZ(y + 0.5));
              this.baskets.setMatrixAt(baskets++, this.scratch);
            } else {
              this.scratch.makeTranslation(worldX(x + 0.5), 0.4, worldZ(y + 0.5));
              this.crates.setMatrixAt(crates, this.scratch);
              this.bands.setMatrixAt(crates, this.scratch);
              crates++;
            }
          } else if (was === 'c') {
            this.burst(
              worldX(x + 0.5),
              worldZ(y + 0.5),
              ['#c28a4e', '#8a5a30', '#d9b25e'],
              9,
              3.2,
              5,
            );
          }
          if (tile === 'x' && was !== 'x' && before) this.fallen.set(y * COLS + x, now);
        }
      }
      this.crates.count = crates;
      this.bands.count = crates;
      this.baskets.count = baskets;
      for (const mesh of [this.crates, this.bands, this.baskets])
        mesh.instanceMatrix.needsUpdate = true;
      if (
        before &&
        rows.some((row, y) => [...row].some((t, x) => t === 'x' && before[y]?.[x] !== 'x'))
      )
        this.shake = Math.max(this.shake, 0.3);
      this.cratesKey = key;
      this.lastRows = [...rows];
    }
    let n = 0;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        if (rows[y]?.[x] !== 'x') continue;
        const since = (now - (this.fallen.get(y * COLS + x) ?? -1e9)) / 1000;
        const drop = since < 0.45 ? (1 - since / 0.45) ** 2 * 6 : 0;
        this.scratch.makeTranslation(worldX(x + 0.5), 0.45 + drop, worldZ(y + 0.5));
        this.stones.setMatrixAt(n++, this.scratch);
      }
    }
    this.stones.count = n;
    this.stones.instanceMatrix.needsUpdate = true;
  }

  /** Floor marks: where each bomb will burst (red and blinking when it is about to), and the next ring. */
  private syncMarks(input: FrameInput) {
    const { picture, now, serverTick } = input;
    let n = 0;
    const put = (c: Cell, color: string, scale = 1) => {
      if (n >= MAX_MARKS) return;
      this.scratch.compose(
        this.spot.set(worldX(c.x + 0.5), 0.015 + n * 0.00005, worldZ(c.y + 0.5)),
        this.quat.identity(),
        this.bulk.set(scale, 1, scale),
      );
      this.marks.setMatrixAt(n, this.scratch);
      this.marks.setColorAt(n, this.tint.set(color));
      n++;
    };
    if (!this.splash && picture.phase === 'fight' && picture.rings < MAX_RINGS) {
      const fight = picture.startAt + COUNTDOWN_TICKS;
      const falls = fight + SHRINK_AT + picture.rings * SHRINK_EVERY;
      const left = falls - serverTick;
      if (left <= SHRINK_WARN && left > -4) {
        const on = Math.floor(now / 180) % 2 === 0;
        for (let y = 0; y < ROWS; y++)
          for (let x = 0; x < COLS; x++)
            if (ringOf(x, y) === picture.rings && picture.rows[y]?.[x] !== '#')
              put({ x, y }, on ? '#ff2d2d' : '#a01818', 1);
      }
    }
    const all = [
      ...picture.bombs,
      ...input.ghosts.map((g) => {
        const me = picture.players[input.me];
        return {
          id: -1,
          owner: input.me,
          x: g.cell.x,
          y: g.cell.y,
          fuse: g.fuse,
          frozen: 0,
          kind: 'plain' as const,
          range: me?.range ?? 2,
          facing: me?.facing ?? 'down',
          free: [],
        };
      }),
    ];
    for (const bomb of all) {
      const soon = bomb.fuse < FUSE_TICKS * 0.32 && bomb.frozen <= 0;
      const blink = soon && Math.floor(now / 110) % 2 === 0;
      const color = soon ? (blink ? '#ff2020' : '#ff7a4a') : '#ffc94a';
      for (const c of blastCells(picture.rows, bomb)) put(c, color, 0.94);
    }
    this.marks.count = n;
    this.marks.instanceMatrix.needsUpdate = true;
    if (this.marks.instanceColor) this.marks.instanceColor.needsUpdate = true;
  }

  private syncBuddies(input: FrameInput) {
    const { picture, me, mine, held, now, dt } = input;
    picture.players.forEach((player, seat) => {
      let buddy = this.buddies[seat];
      if (!buddy || buddy.element !== player.element) {
        if (buddy) this.scene.remove(buddy.group);
        buddy = this.makeBuddy(seat, player.element);
        this.buddies[seat] = buddy;
      }
      const useMine = seat === me && mine !== null && player.out === null;
      const at = useMine ? mine : { x: player.x, y: player.y };
      const walking = useMine ? held !== 'none' && player.frozen <= 0 : player.walking;
      this.moveBuddy(buddy, player, at, walking, seat === me, now, dt);
    });
  }

  private moveBuddy(
    buddy: Buddy,
    player: DrawnPlayer,
    at: Position,
    walking: boolean,
    mine: boolean,
    now: number,
    dt: number,
  ) {
    const { group, body } = buddy;
    const out = player.out !== null;
    if (out && !buddy.wasOut) {
      this.burst(
        worldX(at.x),
        worldZ(at.y),
        [LOOKS[player.element].color, '#ffffff', '#1d1f2a'],
        18,
        3.6,
        6,
      );
      this.shake = Math.max(this.shake, 0.2);
    }
    buddy.wasOut = out;
    buddy.presence = MathUtils.clamp(buddy.presence + (out ? -dt * 4 : dt * 4), 0, 1);
    group.visible = buddy.presence > 0.01;
    group.scale.setScalar(Math.max(0.001, buddy.presence) * BUDDY_SCALE);

    const dx = buddy.last ? at.x - buddy.last.x : 0;
    const dz = buddy.last ? at.y - buddy.last.y : 0;
    buddy.last = { x: at.x, y: at.y };
    const target = Math.hypot(dx, dz) > 1e-4 ? Math.atan2(dx, dz) : FACING_ANGLE[player.facing];
    if (dt > 0) buddy.facing = turnTo(buddy.facing, target, dt * 16);
    const frozen = player.frozen > 0;
    const stunned = player.stunned > 0;
    const moving = walking && !frozen && !stunned;
    const bob = moving ? Math.abs(Math.sin(now / 70)) * 0.08 : Math.sin(now / 420) * 0.015;
    group.position.set(worldX(at.x), 0, worldZ(at.y));
    body.position.y = frozen ? 0 : bob;
    body.rotation.y = buddy.facing;
    body.rotation.z = moving ? Math.sin(now / 70) * 0.08 : stunned ? Math.sin(now / 90) * 0.12 : 0;
    body.visible = player.guard <= 0 || Math.floor(now / 70) % 2 === 0;

    buddy.ice.visible = frozen;
    buddy.stars.visible = stunned;
    buddy.stars.rotation.y = now / 200;
    buddy.drops.visible = player.slowed > 0;
    buddy.drops.position.y = 0.12 + ((now / 600) % 1) * 0.5;
    buddy.aura.visible = player.boost > 0;
    (buddy.aura.material as MeshBasicMaterial).opacity = 0.18 + 0.12 * Math.sin(now / 120);
    if (player.dash > 0 && Math.random() < 0.6)
      this.burst(worldX(at.x), worldZ(at.y), ['#ffffff', LOOKS[player.element].glow], 1, 0.6, 1);

    const hp = Math.max(0, player.hp) / MAX_HP;
    buddy.hp += (hp - buddy.hp) * Math.min(1, dt * 10);
    buddy.bar.scale.x = Math.max(0.001, buddy.hp);
    buddy.bar.position.x = -0.3 * (1 - buddy.hp);
    for (const bar of [buddy.bar, buddy.barBack]) bar.quaternion.copy(this.camera.quaternion);
    if (mine && !buddy.marker && !this.splash) {
      buddy.marker = new Mesh(
        new ConeGeometry(0.11, 0.18, 3),
        new MeshBasicMaterial({ color: '#ffffff' }),
      );
      buddy.marker.rotation.x = Math.PI;
      group.add(buddy.marker);
    }
    if (buddy.marker) buddy.marker.position.y = 1.42 + Math.sin(now / 260) * 0.05;
  }

  private syncBombs(input: FrameInput) {
    const { picture, ghosts, now } = input;
    const seen = new Set<number | string>();
    const place = (
      id: number | string,
      cell: Cell,
      fuse: number,
      kind: BombKind,
      frozen: boolean,
      facing: Exclude<Dir, 'none'>,
    ) => {
      seen.add(id);
      let bomb = this.bombs.get(id);
      if (!bomb || bomb.kind !== kind) {
        if (bomb) this.scene.remove(bomb.group);
        bomb = this.makeBomb(kind);
        this.bombs.set(id, bomb);
      }
      const left = Math.max(0, fuse) / FUSE_TICKS;
      const rate = frozen ? 0 : 6 + (1 - left) * 22;
      const pulse = 1 + 0.07 * Math.sin((now / 1000) * rate);
      const target = { x: worldX(cell.x + 0.5), z: worldZ(cell.y + 0.5) };
      const g = bomb.group.position;
      if (Math.hypot(g.x - target.x, g.z - target.z) > 3) g.set(target.x, 0, target.z);
      else {
        g.x += (target.x - g.x) * 0.35;
        g.z += (target.z - g.z) * 0.35;
      }
      bomb.group.scale.set(pulse, 1 / pulse, pulse);
      bomb.ice.visible = frozen;
      bomb.arrows.rotation.y = facing === 'left' || facing === 'right' ? Math.PI / 2 : 0;
      const glow = !frozen && left < 0.3 ? 0.5 + 0.5 * Math.sin((now / 1000) * rate * 1.6) : 0;
      bomb.material.emissive.setRGB(glow * 0.9, glow * 0.3, glow * 0.1);
      bomb.spark.visible = !frozen;
      bomb.spark.scale.setScalar(0.8 + 0.5 * Math.abs(Math.sin(now / 55)));
    };
    for (const b of picture.bombs) place(b.id, b, b.fuse, b.kind, b.frozen > 0, b.facing);
    const me = picture.players[input.me];
    for (const [i, g] of ghosts.entries())
      place(`ghost${i}`, g.cell, g.fuse, 'plain', false, me?.facing ?? 'down');
    for (const [id, bomb] of this.bombs) {
      if (seen.has(id)) continue;
      this.scene.remove(bomb.group);
      bomb.material.dispose();
      this.bombs.delete(id);
    }
  }

  private syncFire(input: FrameInput) {
    const { picture, now } = input;
    const seen = new Set<number>();
    const lit = picture.blasts.filter((b) => b.damage > 0).sort((a, b) => b.left - a.left);
    this.lights.forEach((light, i) => {
      const blast = lit[i];
      const life = blast ? Math.max(0, blast.left) / 13 : 0;
      if (blast) {
        light.position.set(worldX(blast.x + 0.5), 1.1, worldZ(blast.y + 0.5));
        light.color.set(BLAST_COLORS[blast.kind][0]);
      }
      light.intensity = blast ? 12 * life : 0;
    });
    for (const blast of picture.blasts) {
      seen.add(blast.id);
      let fire = this.fires.get(blast.id);
      if (!fire) {
        fire = this.makeFire(blast, now);
        this.fires.set(blast.id, fire);
        this.flash(blast);
      }
      const span = blast.kind === 'frost' ? 12 : blast.kind === 'gust' ? 10 : 13;
      const life = MathUtils.clamp(blast.left / span, 0, 1);
      const grow = 0.55 + 0.45 * Math.sin(Math.min(1, life * 1.4 + 0.05) * Math.PI * 0.5);
      if (blast.kind === 'frost') {
        for (const mesh of fire.outer) mesh.scale.set(grow, 1, grow);
        for (const mesh of fire.inner) {
          mesh.scale.setScalar(life + 0.2);
          mesh.rotation.y = now / 300;
        }
      } else if (blast.kind === 'gust') {
        const t = (now - fire.start) / 1000;
        fire.outer.forEach((mesh, i) => {
          mesh.scale.set(0.6 + life, 1, 1);
          mesh.position.y = 0.3 + Math.sin(t * 12 + i) * 0.1;
        });
        for (const mesh of fire.inner) mesh.scale.set(life, 1, 1);
      } else if (blast.kind === 'lightning') {
        const flick = 0.6 + 0.4 * Math.abs(Math.sin(now / 30));
        for (const mesh of fire.outer) mesh.scale.set(grow * flick, 0.4 + life, grow * flick);
        for (const mesh of fire.inner) mesh.scale.set(grow * life, 0.3 + life, grow * life);
      } else {
        for (const mesh of fire.outer) mesh.scale.set(grow, 0.4 + life * 0.9, grow);
        for (const mesh of fire.inner) mesh.scale.set(grow * life, 0.3 + life, grow * life);
      }
    }
    for (const [key, fire] of this.fires) {
      if (seen.has(key)) continue;
      this.scene.remove(fire.group);
      this.fires.delete(key);
    }
  }

  private flash(blast: DrawnBlast) {
    const [edge, core] = BLAST_COLORS[blast.kind];
    for (const c of blast.cells)
      this.burst(
        worldX(c.x + 0.5),
        worldZ(c.y + 0.5),
        [edge, core],
        2,
        2.2,
        blast.damage ? 4.5 : 2,
      );
    if (blast.damage > 0) this.shake = Math.max(this.shake, blast.kind === 'fire' ? 0.2 : 0.14);
  }

  private syncItems(picture: Picture, now: number) {
    const seen = new Set<number>();
    for (const item of picture.items) {
      seen.add(item.id);
      let group = this.items.get(item.id);
      if (!group) {
        group = this.makeItem(item);
        this.items.set(item.id, group);
      }
      const icon = group.getObjectByName('icon') as Object3D;
      icon.position.y = 0.45 + Math.sin(now / 300 + item.id) * 0.07;
      icon.rotation.y = now / 700;
    }
    for (const [id, group] of this.items) {
      if (seen.has(id)) continue;
      const g = group.position;
      this.burst(g.x, g.z, ['#ffffff', '#ffe27a'], 6, 1.6, 4);
      this.scene.remove(group);
      this.items.delete(id);
    }
  }

  private syncZaps(input: FrameInput) {
    const { picture, now } = input;
    for (const zap of picture.zaps) {
      const key = `${zap.at}:${zap.to}`;
      if (this.zaps.has(key)) continue;
      const target = this.buddies[zap.to]?.group.position;
      if (!target) continue;
      const points: number[] = [];
      const from = new Vector3(worldX(zap.from.x + 0.5), 0.5, worldZ(zap.from.y + 0.5));
      for (let i = 0; i <= 6; i++) {
        const t = i / 6;
        const jitter = i === 0 || i === 6 ? 0 : (Math.random() - 0.5) * 0.4;
        points.push(
          from.x + (target.x - from.x) * t + jitter,
          0.5 + Math.sin(t * Math.PI) * 0.4,
          from.z + (target.z - from.z) * t - jitter,
        );
      }
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(points, 3));
      const line = new Line(geometry, new LineBasicMaterial({ color: '#fff27a' }));
      this.scene.add(line);
      this.zaps.set(key, { line, until: now + 450 });
    }
    for (const [key, zap] of this.zaps) {
      zap.line.visible = Math.floor(now / 50) % 2 === 0;
      if (now < zap.until) continue;
      this.scene.remove(zap.line);
      zap.line.geometry.dispose();
      this.zaps.delete(key);
    }
  }

  idle() {
    this.renderer.render(this.scene, this.camera);
  }

  draw(input: FrameInput) {
    const { dt, now } = input;
    this.syncTiles(input.picture.rows, now);
    this.syncMarks(input);
    this.syncItems(input.picture, now);
    this.syncBuddies(input);
    this.syncBombs(input);
    this.syncFire(input);
    this.syncZaps(input);
    this.stepParticles(dt);

    this.shake *= 0.86 ** (dt * 60);
    if (this.calm || this.shake < 0.004) this.placeCamera(0, 0);
    else this.placeCamera((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);

    this.renderer.render(this.scene, this.camera);
    this.govern(dt);
  }

  private govern(dt: number) {
    this.slow = dt > 0.026 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow > 45 && this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio - 0.5);
      this.slow = 0;
      this.resize(this.width, this.height);
    }
  }
}
