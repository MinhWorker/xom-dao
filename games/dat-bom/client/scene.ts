/**
 * The arena in Three.js: a walled stone yard at night with a brazier in each corner, built from
 * primitives in code (no model files). `ArenaView.draw` takes the picture of one frame and moves
 * the meshes to match it; what it sees change (a bomb down, a blast, a hit) it also tells
 * `onEvent`, so sounds play with the picture.
 */
import {
  AdditiveBlending,
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  DirectionalLight,
  FrontSide,
  Group,
  HemisphereLight,
  InstancedMesh,
  type Material,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { blastCells, explosionTimes } from '../server/game/arena.js';
import {
  BLAST_TICKS,
  BOMB_DAMAGE,
  type Cell,
  COLS,
  COUNTDOWN_TICKS,
  type Dir,
  FUSE_TICKS,
  MAX_HP,
  ROWS,
  type State,
  type Tile,
} from '../server/game/model.js';
import { floorTexture, GROUND, groundTexture } from './art.js';
import { Debris, Flames, ink, Marks } from './fx.js';
import {
  BLAST_MS,
  bombAt,
  clamp01,
  crateDropAt,
  DROP_MS,
  ease,
  flameAt,
  KNOCKOUT_MS,
  knockoutAt,
  smooth,
  wobble,
} from './motion.js';
import { Particles } from './particles.js';
import {
  bombModel,
  crateModel,
  FUSE,
  FUSE_PARTS,
  fighterModel,
  fuseModel,
  heartShape,
  JOINTS,
  LAMP_Y,
  lampModel,
  pillarModel,
  SPLINTERS,
  wallModel,
  yardModel,
} from './pieces.js';
import type { Position } from './predict.js';
import type { DrawnBlast, DrawnPlayer, Picture } from './sync.js';

/** One colour per seat; each also has its own hat (`pieces.ts`). */
export const SEAT_COLORS = ['#ef5a41', '#4a9bf0', '#f2c23c', '#57c270'] as const;

const HALF_W = COLS / 2;
const HALF_H = ROWS / 2;
/** Camera pitch above the floor, radians. */
const PITCH = MathUtils.degToRad(63);
/** How much of the half-screen the arena may fill. */
const FIT = 0.985;
const BLAST_LIGHTS = 2;
const HP_PIPS = Math.ceil(MAX_HP / BOMB_DAMAGE);
/** Characters are drawn a little larger than a cell so they read on a phone. */
const FIGHTER_SCALE = 1.24;
/** Characters lean back by this much, so a camera this high still sees their faces. */
const LEAN = -0.34;
/** Cells walked in one full step of both legs. */
const STRIDE = 1.15;
/** Ticks before an explosion at which the floor it will reach starts to glow. */
const WARN_TICKS = 15;
const SCORCH_MS = 6000;
const MOST_BOMBS = 12;

const AHEAD: Record<Dir, readonly [number, number]> = {
  none: [0, 0],
  up: [0, -1],
  down: [0, 1],
  left: [-1, 0],
  right: [1, 0],
};

/** A cell's place on the floor, in world units (x right, z towards the camera). */
const worldX = (cell: number) => cell - HALF_W;
const worldZ = (cell: number) => cell - HALF_H;

const cellKey = (c: Cell) => c.y * COLS + c.x;

/** A steady number from 0 to 1 for a cell, for what should differ between cells but not move. */
const quirk = (n: number, salt = 0) => {
  const s = Math.sin(n * 127.1 + salt * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** Moves `angle` towards `target` by at most `step`, the short way round. */
function turnTo(angle: number, target: number, step: number) {
  const delta = MathUtils.euclideanModulo(target - angle + Math.PI, Math.PI * 2) - Math.PI;
  return angle + Math.max(-step, Math.min(step, delta));
}

/** What the view saw happen, for the sounds; `x` is how far right (-1 to 1). */
export type ArenaEvent =
  | { kind: 'place' | 'boom' | 'crate'; x: number }
  | { kind: 'hurt' | 'out'; x: number; seat: number };

interface Fighter {
  group: Group;
  spin: Group;
  head: Group;
  hat: Mesh;
  arms: [Mesh, Mesh];
  legs: [Mesh, Mesh];
  body: Mesh;
  material: MeshLambertMaterial;
  color: string;
  facing: number;
  last: Position | null;
  /** How far through a step the legs are, radians. */
  stride: number;
  /** 1 while walking, easing to 0 when standing. */
  pace: number;
  hp: number;
  hurtAt: number;
  placedAt: number;
  outAt: number | null;
  /** Whether its puff of smoke is still to come as it vanishes. */
  puff: boolean;
}

interface BombMesh {
  mesh: Mesh<BufferGeometry, MeshLambertMaterial>;
  seat: number;
  bornAt: number;
  /** Ticks left as drawn: eases to the snapshot's, which is a little behind a bomb of one's own. */
  fuse: number;
  sparkAt: number;
}

interface Fire {
  cells: { x: number; z: number; steps: number; smoked: boolean }[];
}

/** What `draw` needs for one frame. */
export interface FrameInput {
  picture: Picture;
  /** The viewer's seat; `-1` for none. */
  me: number;
  /** Where to draw the viewer's character instead of the snapshot's (prediction). */
  mine: Position | null;
  /** The direction the viewer is holding. */
  held: Dir;
  /** Bombs the viewer just placed that the server has not confirmed. */
  ghosts: { cell: Cell; fuse: number }[];
  /** Local time, ms. */
  now: number;
  /** Seconds since the last frame. */
  dt: number;
}

export class ArenaView {
  readonly renderer: WebGLRenderer;
  onEvent: (event: ArenaEvent) => void = () => {};
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(36, 1, 0.5, 80);
  private readonly cameraDir = new Vector3(0, Math.sin(PITCH), Math.cos(PITCH));
  private distance = 20;
  private readonly fighters: Fighter[] = [];
  private readonly bombs = new Map<number, BombMesh>();
  private readonly spareBombs: BombMesh[] = [];
  private readonly fires = new Map<string, Fire>();
  /** Burnt cells, by key. */
  private readonly scorches = new Map<string, { x: number; z: number; at: number }>();
  private readonly rings: { x: number; z: number; at: number }[] = [];
  private readonly lights: PointLight[] = [];
  private readonly crates: InstancedMesh;
  private readonly fuses: InstancedMesh;
  private readonly hearts: InstancedMesh;
  private readonly marker: Mesh;
  private readonly lamps: Points<BufferGeometry, PointsMaterial>;
  private readonly marks = new Marks();
  private readonly flames = new Flames();
  private readonly debris = new Debris();
  private readonly particles = new Particles(0.03);
  private readonly bombShapes = new Map<number, BufferGeometry>();
  private cratesKey = '';
  private lastRows: string[] | null = null;
  /** When the crates began to drop in; `null` once they all lie. */
  private openedAt: number | null = null;
  private openingShown = false;
  private winners: number[] = [];
  /** The Match is over and its banner shows: bombs still down fizzle out. */
  private ended = false;
  private wonAt = 0;
  private confettiAt = 0;
  private shake = 0;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private low = false;
  /** Drawing the Hub's art: no hearts over heads. */
  private splash = false;
  private slow = 0;
  private ratio: number;
  private width = 1;
  private height = 1;
  private readonly scratch = new Matrix4();
  private readonly quat = new Quaternion();
  private readonly spot = new Vector3();
  private readonly bulk = new Vector3();
  private readonly up = new Vector3(0, 1, 0);

  constructor(
    canvas: HTMLCanvasElement,
    private readonly colors: readonly string[] = SEAT_COLORS,
  ) {
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.ratio = Math.min(devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.shadowMap.enabled = true;
    // Only what stands still casts a shadow, so the map is drawn again only when a crate goes.
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.background = new Color('#141f26');

    this.lightUp();
    this.buildYard();

    // Models with no back faces must cast their shadow with the front ones.
    const painted = new MeshLambertMaterial({ vertexColors: true, shadowSide: FrontSide });
    this.crates = this.instanced(crateModel(), painted, COLS * ROWS);
    this.crates.castShadow = true;
    this.crates.receiveShadow = true;
    this.crates.count = 0;
    this.fuses = this.instanced(fuseModel(), painted, MOST_BOMBS * FUSE_PARTS);
    this.hearts = this.instanced(
      heartShape(),
      new MeshBasicMaterial({ depthTest: false, transparent: true }),
      this.colors.length * HP_PIPS * 2,
    );
    this.hearts.renderOrder = 8;

    this.marker = new Mesh(
      new ConeGeometry(0.15, 0.2, 3),
      new MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true }),
    );
    this.marker.renderOrder = 9;
    this.marker.visible = false;

    this.lamps = this.makeLamps();
    this.scene.add(
      this.marks.mesh,
      this.flames.mesh,
      this.debris.mesh,
      this.particles.points,
      this.marker,
      this.lamps,
    );
  }

  private lightUp() {
    this.scene.add(new HemisphereLight('#c6d4ff', '#4a3f57', 1.55));
    this.scene.add(new AmbientLight('#5a628a', 0.7));
    const sun = new DirectionalLight('#ffe0b4', 2.5);
    sun.position.set(-6, 11, 7);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 7, bottom: -7, near: 1, far: 30 });
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);
    for (let i = 0; i < BLAST_LIGHTS; i++) {
      const light = new PointLight('#ff9640', 0, 6, 1.6);
      light.position.set(0, 1, 0);
      this.lights.push(light);
      this.scene.add(light);
    }
  }

  private instanced(geometry: BufferGeometry, material: Material, count: number) {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  /** What never changes: the ground, the floor, the wall with its braziers, the pillars and the yard. */
  private buildYard() {
    const painted = new MeshLambertMaterial({ vertexColors: true, shadowSide: FrontSide });
    const ground = new Mesh(
      new PlaneGeometry(GROUND.w, GROUND.d).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ map: groundTexture() }),
    );
    ground.position.y = -0.31;
    const floor = new Mesh(
      new PlaneGeometry(COLS, ROWS).rotateX(-Math.PI / 2),
      new MeshLambertMaterial({ map: floorTexture(this.colors) }),
    );
    floor.receiveShadow = true;
    const yard = new Mesh(yardModel(HALF_W, HALF_H), painted);
    // After all that stands on them.
    floor.renderOrder = 1;
    ground.renderOrder = 2;
    this.scene.add(ground, floor, yard);

    const blocks: [number, number, boolean][] = [];
    for (let x = 0; x < COLS; x++)
      for (const side of [-1, 1]) blocks.push([worldX(x + 0.5), side * (HALF_H + 0.32), false]);
    for (let y = 0; y < ROWS; y++)
      for (const side of [-1, 1]) blocks.push([side * (HALF_W + 0.32), worldZ(y + 0.5), true]);
    const wall = this.instanced(wallModel(), painted, blocks.length);
    blocks.forEach(([x, z, turned], i) => {
      this.quat.setFromAxisAngle(this.up, turned ? Math.PI / 2 : 0);
      this.scratch.compose(this.spot.set(x, 0, z), this.quat, this.bulk.set(1, 1, 1));
      wall.setMatrixAt(i, this.scratch);
      wall.setColorAt(i, new Color().setScalar(0.86 + quirk(i) * 0.2));
    });
    const corners = this.instanced(lampModel(), painted, 4);
    this.corners().forEach(([x, z], i) => {
      corners.setMatrixAt(i, this.scratch.makeTranslation(x, 0, z));
    });

    const pillars: Cell[] = [];
    for (let y = ROWS - 2; y > 0; y -= 2) for (let x = 1; x < COLS; x += 2) pillars.push({ x, y });
    const posts = this.instanced(pillarModel(), painted, pillars.length);
    pillars.forEach((c, i) => {
      posts.setMatrixAt(i, this.scratch.makeTranslation(worldX(c.x + 0.5), 0, worldZ(c.y + 0.5)));
      posts.setColorAt(i, new Color().setScalar(0.9 + quirk(i, 2) * 0.16));
    });
    for (const mesh of [wall, corners, posts]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
  }

  private corners(): [number, number][] {
    const [x, z] = [HALF_W + 0.36, HALF_H + 0.36];
    return [
      [-x, -z],
      [x, -z],
      [-x, z],
      [x, z],
    ];
  }

  /** The glow round the four braziers. */
  private makeLamps() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const c = canvas.getContext('2d') as CanvasRenderingContext2D;
    const glow = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    glow.addColorStop(0, 'rgb(255 214 140 / 0.9)');
    glow.addColorStop(0.25, 'rgb(255 168 76 / 0.42)');
    glow.addColorStop(1, 'rgb(255 130 40 / 0)');
    c.fillStyle = glow;
    c.fillRect(0, 0, 64, 64);
    const geometry = new BufferGeometry();
    const places = this.corners().flatMap(([x, z]) => [x, LAMP_Y, z]);
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(places), 3));
    const points = new Points(
      geometry,
      new PointsMaterial({
        map: new CanvasTexture(canvas),
        size: 2.6,
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    points.renderOrder = 5;
    return points;
  }

  /** The Hub's Đồ họa level: `low` drops the blast lights, the shake and most particles. */
  setGraphics(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    for (const light of this.lights) light.visible = !low;
    this.ratio = low ? 1 : Math.min(devicePixelRatio || 1, 2);
    this.slow = 0;
    this.resize(this.width, this.height);
  }

  /** Forgets the Match on screen: the next picture is drawn as it is, with nothing bursting. */
  reset() {
    for (const f of this.fighters) {
      this.scene.remove(f.group, f.hat);
      f.material.dispose();
    }
    this.fighters.length = 0;
    for (const bomb of this.bombs.values()) this.retire(bomb);
    this.bombs.clear();
    this.fires.clear();
    this.scorches.clear();
    this.rings.length = 0;
    this.particles.clear();
    this.debris.clear();
    this.cratesKey = '';
    this.lastRows = null;
    this.openedAt = null;
    this.openingShown = false;
    this.winners = [];
    this.ended = false;
    this.shake = 0;
  }

  /** Ends the show: bombs fizzle out and the winners jump under confetti, the camera closing in on them. */
  celebrate(seats: number[], now: number) {
    this.ended = true;
    this.winners = seats;
    this.wonAt = now;
    this.confettiAt = now;
  }

  /** Sizes the canvas and fits the whole arena in view. */
  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.particles.setScale(
      (this.height * this.ratio) / 2 / Math.tan(MathUtils.degToRad(this.camera.fov / 2)),
    );
    this.fit();
  }

  /** Finds the nearest camera distance at which every corner of the arena is on screen. */
  private fit() {
    const corners: Vector3[] = [];
    for (const x of [-HALF_W - 0.35, HALF_W + 0.35]) {
      for (const z of [-HALF_H - 0.35, HALF_H + 0.35]) {
        for (const y of [-0.2, 0.9]) corners.push(new Vector3(x, y, z));
      }
    }
    let near = 4;
    let far = 60;
    const probe = new Vector3();
    for (let i = 0; i < 24; i++) {
      const mid = (near + far) / 2;
      this.camera.position.copy(this.cameraDir).multiplyScalar(mid);
      this.camera.lookAt(0, 0, 0);
      this.camera.updateMatrixWorld(true);
      const widest = Math.max(
        ...corners.map((c) => {
          probe.copy(c).project(this.camera);
          return Math.max(Math.abs(probe.x), Math.abs(probe.y));
        }),
      );
      if (widest <= FIT) far = mid;
      else near = mid;
    }
    this.distance = far;
    this.placeCamera(0, 0, 1);
  }

  /** Looks at a point of the floor from `zoom` times the usual distance. */
  private placeCamera(x: number, z: number, zoom: number) {
    this.camera.position.copy(this.cameraDir).multiplyScalar(this.distance * zoom);
    this.camera.position.x += x;
    this.camera.position.z += z;
    this.camera.lookAt(x, 0, z);
  }

  /** Opens close on the viewer's character, holds the whole arena while playing, ends on the winner. */
  private moveCamera({ picture, me, now, dt }: FrameInput) {
    let [x, z, zoom] = [0, 0, 1];
    if (!this.calm) {
      const opening = 1 - smooth((picture.tick - 14) / 26);
      const own = this.fighters[me]?.group.position;
      if (own && this.openingShown && opening > 0) {
        [x, z] = [own.x * 0.72 * opening, own.z * 0.72 * opening];
        zoom = 1 - 0.42 * opening;
      }
      const champion = this.fighters[this.winners[0] ?? -1]?.group.position;
      if (champion && this.winners.length === 1) {
        const k = smooth((now - this.wonAt - 250) / 1300);
        [x, z] = [champion.x * 0.8 * k, champion.z * 0.8 * k];
        zoom = 1 - 0.45 * k;
      }
      this.shake *= Math.exp(-dt * 8.5);
      if (!this.low && this.shake > 0.004) {
        x += wobble(now, 0) * this.shake;
        z += wobble(now, 1) * this.shake;
      }
    }
    this.placeCamera(x, z, zoom);
  }

  private makeFighter(seat: number): Fighter {
    const color = this.colors[seat % this.colors.length] as string;
    const model = fighterModel(seat, color);
    const material = new MeshLambertMaterial({ vertexColors: true });
    const group = new Group();
    const lean = new Group();
    const spin = new Group();
    const head = new Group();
    const part = (shape: BufferGeometry, x: number, y: number, into: Group) => {
      const mesh = new Mesh(shape, material);
      mesh.position.set(x, y, 0);
      into.add(mesh);
      return mesh;
    };
    const body = part(model.body, 0, 0, spin);
    const arms: [Mesh, Mesh] = [
      part(model.arm, -JOINTS.armX, JOINTS.shoulder, spin),
      part(model.arm, JOINTS.armX, JOINTS.shoulder, spin),
    ];
    const legs: [Mesh, Mesh] = [
      part(model.leg, -JOINTS.legX, JOINTS.hip, spin),
      part(model.leg, JOINTS.legX, JOINTS.hip, spin),
    ];
    head.position.y = JOINTS.neck;
    part(model.head, 0, 0, head);
    const hat = part(model.hat, 0, 0.06, head);
    spin.add(head);
    lean.add(spin);
    lean.rotation.x = LEAN;
    group.add(lean);
    this.scene.add(group);
    return {
      group,
      spin,
      head,
      hat,
      arms,
      legs,
      body,
      material,
      color,
      facing: 0,
      last: null,
      stride: 0,
      pace: 0,
      hp: -1,
      hurtAt: -1e9,
      placedAt: -1e9,
      outAt: null,
      puff: false,
    };
  }

  /** Each seat's face as a picture for the roster, `size` pixels square. */
  portraits(count: number, size: number): HTMLCanvasElement[] {
    const target = new WebGLRenderTarget(size, size, { samples: 4 });
    const scene = new Scene();
    scene.add(new HemisphereLight('#ffffff', '#8c84a8', 2.6));
    const key = new DirectionalLight('#fff0d8', 2.2);
    key.position.set(-1.5, 2, 3);
    scene.add(key);
    const camera = new PerspectiveCamera(24, 1, 0.1, 10);
    camera.position.set(0, 1.25, 2.35);
    camera.lookAt(0, 0.8, 0);
    const pixels = new Uint8Array(size * size * 4);
    const made: HTMLCanvasElement[] = [];
    for (let seat = 0; seat < count; seat++) {
      const fighter = this.makeFighter(seat);
      fighter.spin.rotation.y = 0.3;
      scene.add(fighter.group);
      this.renderer.setRenderTarget(target);
      this.renderer.setClearColor('#000000', 0);
      this.renderer.clear();
      this.renderer.render(scene, camera);
      this.renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
      this.renderer.setRenderTarget(null);
      scene.remove(fighter.group);
      fighter.material.dispose();
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const c = canvas.getContext('2d') as CanvasRenderingContext2D;
      const image = c.createImageData(size, size);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const from = ((size - 1 - y) * size + x) * 4;
          const to = (y * size + x) * 4;
          const alpha = pixels[from + 3] as number;
          // The target holds linear colours, already multiplied by their alpha.
          for (let i = 0; i < 3; i++) {
            const linear = alpha ? (pixels[from + i] as number) / alpha : 0;
            image.data[to + i] = 255 * Math.min(1, linear) ** (1 / 2.2);
          }
          image.data[to + 3] = alpha;
        }
      }
      c.putImageData(image, 0, 0);
      made.push(canvas);
    }
    target.dispose();
    return made;
  }

  /** Puts the crates where the rows say: dropping in as a Match opens, bursting when they are gone. */
  private syncCrates({ rows, tick }: Picture, now: number) {
    const key = rows.join('');
    if (key !== this.cratesKey) {
      const before = this.lastRows;
      if (!before && tick < COUNTDOWN_TICKS / 2 && !this.calm) {
        this.openedAt = now;
        this.openingShown = true;
      }
      if (before) {
        for (let y = 0; y < ROWS; y++)
          for (let x = 0; x < COLS; x++)
            if (before[y]?.[x] === 'c' && rows[y]?.[x] !== 'c') this.breakCrate({ x, y });
      }
      this.cratesKey = key;
      this.lastRows = [...rows];
    } else if (this.openedAt === null) return;

    const age = this.openedAt === null ? DROP_MS : now - this.openedAt;
    if (age >= DROP_MS) this.openedAt = null;
    let n = 0;
    // Nearest the camera first: they hide parts of those behind.
    for (let y = ROWS - 1; y >= 0; y--) {
      for (let x = 0; x < COLS; x++) {
        if (((rows[y]?.[x] ?? '#') as Tile) !== 'c') continue;
        const id = cellKey({ x, y });
        const order = ((x + y) / (COLS + ROWS)) * 0.7 + quirk(id, 5) * 0.3;
        const height = crateDropAt(age, order);
        this.quat.setFromAxisAngle(this.up, (quirk(id) - 0.5) * 0.12);
        this.scratch.compose(
          this.spot.set(worldX(x + 0.5), height, worldZ(y + 0.5)),
          this.quat,
          this.bulk.setScalar((0.97 + quirk(id, 1) * 0.05) * clamp01((2.6 - height) * 3 + 0.001)),
        );
        this.crates.setMatrixAt(n, this.scratch);
        const tone = 0.84 + quirk(id, 3) * 0.24;
        this.crates.setColorAt(n, new Color(tone, tone * (0.95 + quirk(id, 4) * 0.07), tone));
        n++;
      }
    }
    this.crates.count = n;
    this.crates.instanceMatrix.needsUpdate = true;
    if (this.crates.instanceColor) this.crates.instanceColor.needsUpdate = true;
    this.renderer.shadowMap.needsUpdate = true;
  }

  private breakCrate(c: Cell) {
    const [x, z] = [worldX(c.x + 0.5), worldZ(c.y + 0.5)];
    this.debris.burst(x, z, {
      colors: SPLINTERS,
      count: this.low ? 5 : 11,
      speed: 3.4,
      long: true,
    });
    this.puff(x, z, '#b99a78', this.low ? 2 : 4, 0.9);
    this.onEvent({ kind: 'crate', x: x / HALF_W });
  }

  /** Lets soft clouds drift off from a point near the floor. */
  private puff(x: number, z: number, color: string, count: number, speed: number, y = 0.35) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const push = speed * (0.4 + Math.random() * 0.6);
      this.particles.add(this.spot.set(x + Math.cos(angle) * 0.18, y, z + Math.sin(angle) * 0.18), {
        shape: 'dust',
        color,
        size: 0.45 + Math.random() * 0.3,
        grow: 2.1,
        ms: 520 + Math.random() * 420,
        opacity: 0.5,
        out: { x: Math.cos(angle) * push, y: 0.5 + Math.random() * 0.7, z: Math.sin(angle) * push },
        drag: 2.4,
      });
    }
  }

  private sparks(x: number, z: number, y: number, count: number, speed: number, colors: string[]) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const push = speed * (0.3 + Math.random() * 0.7);
      this.particles.add(this.spot.set(x, y, z), {
        shape: 'glow',
        color: colors[i % colors.length] as string,
        size: 0.16 + Math.random() * 0.16,
        grow: 0.4,
        ms: 320 + Math.random() * 420,
        out: {
          x: Math.cos(angle) * push,
          y: speed * (0.4 + Math.random() * 0.8),
          z: Math.sin(angle) * push,
        },
        gravity: 9,
        drag: 0.8,
      });
    }
  }

  private syncFighters(input: FrameInput) {
    const { picture, me, mine, held, now, dt } = input;
    while (this.fighters.length < picture.players.length) {
      this.fighters.push(this.makeFighter(this.fighters.length));
    }
    let hearts = 0;
    this.marker.visible = false;
    picture.players.forEach((player, seat) => {
      const fighter = this.fighters[seat] as Fighter;
      const useMine = seat === me && mine !== null && player.out === null;
      const at = useMine ? mine : { x: player.x, y: player.y };
      const walking = useMine ? held !== 'none' : player.walking;
      this.watch(fighter, player, now);
      this.moveFighter(fighter, player, at, walking && player.out === null, now, dt);
      if (player.out !== null || this.splash || this.winners.length) return;
      hearts = this.putHearts(hearts, fighter, player, now);
      if (seat === me) {
        this.marker.visible = true;
        this.marker.quaternion.copy(this.camera.quaternion);
        this.marker.rotateZ(Math.PI);
        this.marker.position
          .set(0, 0.36 + Math.abs(Math.sin(now / 280)) * 0.1, 0)
          .applyQuaternion(this.camera.quaternion)
          .add(this.heartsAt(fighter));
      }
    });
    this.hearts.count = hearts;
    this.hearts.instanceMatrix.needsUpdate = true;
    if (this.hearts.instanceColor) this.hearts.instanceColor.needsUpdate = true;
  }

  /** Shows a hit or a knockout the moment the picture has it. */
  private watch(fighter: Fighter, player: DrawnPlayer, now: number) {
    const fresh = fighter.hp < 0;
    const lost = !fresh && player.hp < fighter.hp;
    fighter.hp = player.hp;
    if (player.out !== null && fighter.outAt === null) {
      fighter.outAt = fresh ? now - KNOCKOUT_MS : now;
      fighter.puff = !fresh;
      this.dropHat(fighter, player);
    }
    if (!lost) return;
    const [x, z] = [worldX(player.x), worldZ(player.y)];
    fighter.hurtAt = now;
    const out = player.out !== null;
    this.sparks(x, z, 0.9, out ? 14 : 7, out ? 5 : 3.4, ['#ffffff', fighter.color, '#ffe08a']);
    this.shake = Math.max(this.shake, out ? 0.34 : 0.2);
    this.onEvent({ kind: out ? 'out' : 'hurt', x: x / HALF_W, seat: player.seat });
  }

  /** A knocked out player's hat stays on the floor where they were. */
  private dropHat(fighter: Fighter, player: DrawnPlayer) {
    this.scene.add(fighter.hat);
    fighter.hat.scale.setScalar(FIGHTER_SCALE * 0.86);
    fighter.hat.position.set(worldX(player.x), 0.02, worldZ(player.y));
    fighter.hat.rotation.set(0.16, quirk(player.seat, 9) * 2 - 1, 0.24);
  }

  private moveFighter(
    fighter: Fighter,
    player: DrawnPlayer,
    at: Position,
    walking: boolean,
    now: number,
    dt: number,
  ) {
    const { group, spin, head, hat, arms, legs, body } = fighter;
    const [x, z] = [worldX(at.x), worldZ(at.y)];
    const dx = fighter.last ? at.x - fighter.last.x : 0;
    const dz = fighter.last ? at.y - fighter.last.y : 0;
    fighter.last = { x: at.x, y: at.y };
    const went = Math.hypot(dx, dz);
    if (went > 1e-4 && dt > 0) fighter.facing = turnTo(fighter.facing, Math.atan2(dx, dz), dt * 20);

    const hurt = now - fighter.hurtAt;
    const flash = Math.max(0, 1 - hurt / 220);
    fighter.material.emissive.setScalar(flash * 0.9);

    if (fighter.outAt !== null) {
      const age = now - fighter.outAt;
      const { lift, turn, size } = knockoutAt(age);
      group.visible = size > 0.01;
      group.position.set(x, lift, z);
      group.scale.setScalar(FIGHTER_SCALE * Math.max(0.001, size));
      spin.rotation.set(0, fighter.facing + turn * Math.PI * 2, 0);
      const drop = clamp01(age / 520);
      hat.position.y = 0.03 + 4 * drop * (1 - drop) * 2.1 + (1 - drop) * 0.9;
      hat.rotation.z = 0.24 + (1 - ease(drop)) * 7;
      if (group.visible) this.shadow(x, z, 0.42 * size);
      this.shadow(x, z, 0.38);
      if (fighter.puff && age > KNOCKOUT_MS * 0.8) {
        fighter.puff = false;
        this.puff(x, z, '#e8e4f2', 9, 1.7, 0.5);
      }
      return;
    }

    fighter.pace += ((walking ? 1 : 0) - fighter.pace) * Math.min(1, dt * 14);
    const { pace } = fighter;
    const half = Math.floor(fighter.stride / Math.PI);
    // The legs follow the ground covered; held against a wall they still shuffle.
    if (walking) {
      const cells = went > 1e-4 && went < 1 ? went : dt * 1.4;
      fighter.stride += (cells / STRIDE) * Math.PI * 2;
    }
    if (!this.low && went > 1e-4 && Math.floor(fighter.stride / Math.PI) !== half)
      this.particles.add(this.spot.set(x - dx * 2, 0.08, z - dz * 2 + 0.08), {
        shape: 'dust',
        color: '#a9a4b8',
        size: 0.2,
        grow: 2.2,
        ms: 340,
        opacity: 0.34,
        out: { x: 0, y: 0.35, z: 0 },
      });

    const swing = Math.sin(fighter.stride) * pace;
    const won = this.winners.includes(player.seat);
    const cheer = won ? clamp01((now - this.wonAt) / 260) : 0;
    const jump = won ? Math.abs(Math.sin((now - this.wonAt) / 210)) * cheer : 0;
    const bounce = Math.abs(Math.cos(fighter.stride)) * pace * 0.075;
    const knock = hurt < 320 ? Math.sin((hurt / 320) * Math.PI) : 0;
    const crouch = Math.max(0, 1 - (now - fighter.placedAt) / 200);
    const breath = Math.sin(now / 380 + player.seat * 1.7) * 0.018 * (1 - pace);

    group.visible = player.guard <= 0 || hurt < 160 || Math.floor(now / 55) % 3 !== 0;
    group.position.set(x, bounce + jump * 0.5 + knock * 0.22, z);
    const squash = 1 + breath - crouch * 0.24 + knock * 0.12 - (won ? (1 - jump) * 0.1 * cheer : 0);
    group.scale.set(FIGHTER_SCALE * (2 - squash), FIGHTER_SCALE * squash, FIGHTER_SCALE);
    const facing = cheer ? turnTo(fighter.facing, 0, dt * 8) : fighter.facing;
    fighter.facing = facing;
    spin.rotation.set(pace * 0.16, facing, swing * 0.07);
    body.rotation.y = swing * 0.22;
    head.rotation.set(-0.06 - knock * 0.5, breath * 6 * (1 - pace), -swing * 0.05);
    legs[0].rotation.x = swing * 0.95;
    legs[1].rotation.x = -swing * 0.95;
    const raised = Math.max(cheer, knock);
    arms[0].rotation.set(-swing * 0.9, 0, -0.32 - raised * 2.3);
    arms[1].rotation.set(swing * 0.9, 0, 0.32 + raised * 2.3);
    this.shadow(x, z, 0.44 - jump * 0.1);
  }

  /** The soft shadow under something that moves. */
  private shadow(x: number, z: number, size: number) {
    this.marks.put(x + 0.07, z - 0.05, {
      shape: 'disc',
      color: '#05060f',
      size: size * 1.35,
      alpha: 0.85,
    });
  }

  /** The middle of a player's row of hearts. */
  private heartsAt({ group }: Fighter) {
    const { x, y, z } = group.position;
    return this.bulk.set(x, y * 0.4 + 1.42, z - 0.5);
  }

  /** A player's hearts over their head, facing the camera; returns how many shapes are drawn so far. */
  private putHearts(from: number, fighter: Fighter, player: DrawnPlayer, now: number) {
    let n = from;
    const alive = Math.ceil(Math.max(0, player.hp) / BOMB_DAMAGE);
    const pop = 1 + Math.max(0, 1 - (now - fighter.hurtAt) / 260) * 0.7;
    const { quaternion } = this.camera;
    const put = (i: number, size: number, color: string, nearer: number) => {
      this.spot
        .set((i - (HP_PIPS - 1) / 2) * 0.27, 0, nearer)
        .applyQuaternion(quaternion)
        .add(this.heartsAt(fighter));
      this.scratch.compose(this.spot, quaternion, this.bulk.setScalar(size));
      this.hearts.setMatrixAt(n, this.scratch);
      this.hearts.setColorAt(n, ink(color));
      n++;
    };
    for (let i = 0; i < HP_PIPS; i++) put(i, 0.31 * pop, '#12131f', 0);
    for (let i = 0; i < HP_PIPS; i++)
      put(i, 0.21 * pop, i < alive ? fighter.color : '#454a63', 0.01);
    return n;
  }

  private bombShape(seat: number) {
    let shape = this.bombShapes.get(seat);
    if (!shape) {
      shape = bombModel(this.colors[seat % this.colors.length] as string);
      this.bombShapes.set(seat, shape);
    }
    return shape;
  }

  private retire(bomb: BombMesh) {
    bomb.mesh.visible = false;
    this.spareBombs.push(bomb);
  }

  /** Bombs are known by their cell, so a bomb of one's own stays the same when the server confirms it. */
  private syncBombs(input: FrameInput) {
    const { picture, ghosts, me, now, dt } = input;
    const seen = new Set<number>();
    let ropes = 0;
    const times = explosionTimes(picture.rows, picture.bombs);
    const place = (cell: Cell, seat: number, fuse: number) => {
      const key = cellKey(cell);
      if (seen.has(key)) return;
      seen.add(key);
      const [x, z] = [worldX(cell.x + 0.5), worldZ(cell.y + 0.5)];
      let bomb = this.bombs.get(key);
      if (!bomb || fuse > bomb.fuse + FUSE_TICKS / 3) {
        bomb ??= this.spareBombs.pop() ?? this.makeBomb();
        // One already burning when first seen (a reconnect) does not drop in.
        const fresh = fuse > FUSE_TICKS - 8;
        Object.assign(bomb, { seat, fuse, bornAt: fresh ? now : -1e9, sparkAt: now });
        bomb.mesh.geometry = this.bombShape(seat);
        bomb.mesh.position.set(x, 0, z);
        bomb.mesh.rotation.y = quirk(key, 7) * 1.6 - 0.8;
        bomb.mesh.visible = true;
        this.bombs.set(key, bomb);
        if (fresh) {
          const owner = this.fighters[seat];
          if (owner) owner.placedAt = now;
          this.onEvent({ kind: 'place', x: x / HALF_W });
        }
      }
      bomb.fuse -= (dt * 1000) / 50;
      bomb.fuse += (fuse - bomb.fuse) * Math.min(1, dt * 9);
      const left = clamp01(bomb.fuse / FUSE_TICKS);
      const { wide, tall, glow } = bombAt(left, now - bomb.bornAt);
      bomb.mesh.scale.set(wide, tall, wide);
      bomb.mesh.material.emissive.setRGB(glow * 1.1, glow * 0.24, glow * 0.05);
      this.shadow(x, z, 0.4 * wide);
      ropes = this.layFuse(bomb, left, ropes, now);
    };
    const live = this.ended ? [] : picture.bombs;
    live.forEach((b, i) => {
      place(b, b.owner, b.fuse);
      this.warn(picture.rows, b, times[i] ?? b.fuse, now);
    });
    for (const g of ghosts) place(g.cell, Math.max(0, me), g.fuse);
    this.fuses.count = ropes;
    this.fuses.instanceMatrix.needsUpdate = true;
    for (const [key, bomb] of this.bombs) {
      if (seen.has(key)) continue;
      if (this.ended) this.puff(bomb.mesh.position.x, bomb.mesh.position.z, '#cfcadb', 5, 0.8);
      this.retire(bomb);
      this.bombs.delete(key);
    }
  }

  private makeBomb(): BombMesh {
    const mesh = new Mesh(this.bombShape(0), new MeshLambertMaterial({ vertexColors: true }));
    this.scene.add(mesh);
    return { mesh, seat: 0, bornAt: 0, fuse: 0, sparkAt: 0 };
  }

  /** What is left of a bomb's fuse, with the spark eating it from the tip. */
  private layFuse(bomb: BombMesh, left: number, from: number, now: number) {
    let n = from;
    const { mesh } = bomb;
    const until = left * FUSE_PARTS;
    const tip = new Vector3();
    for (let i = 0; i < Math.max(1, Math.ceil(until)) && n < MOST_BOMBS * FUSE_PARTS; i++) {
      const a = FUSE[i] as Vector3;
      const b = (FUSE[i + 1] as Vector3).clone();
      if (i + 1 > until) b.lerpVectors(a, b, Math.max(0.05, until - i));
      tip.copy(b);
      const long = a.distanceTo(b);
      this.quat.setFromUnitVectors(this.up, b.clone().sub(a).normalize());
      this.scratch
        .compose(b.add(a).multiplyScalar(0.5), this.quat, this.bulk.set(1, long * 1.12, 1))
        .premultiply(mesh.matrixWorld.compose(mesh.position, mesh.quaternion, mesh.scale));
      this.fuses.setMatrixAt(n++, this.scratch);
    }
    tip.applyMatrix4(mesh.matrixWorld);
    if (now >= bomb.sparkAt) {
      bomb.sparkAt = now + (this.low ? 90 : 34);
      this.particles.add(tip, {
        shape: 'glow',
        color: '#ffe9a8',
        size: 0.42 + Math.random() * 0.22,
        ms: this.low ? 110 : 70,
      });
      const angle = Math.random() * Math.PI * 2;
      this.particles.add(tip, {
        shape: 'glow',
        color: '#ff9a3c',
        size: 0.1 + Math.random() * 0.08,
        ms: 260,
        out: { x: Math.cos(angle) * 1.1, y: 1 + Math.random() * 1.2, z: Math.sin(angle) * 1.1 },
        gravity: 7,
      });
    }
    this.marks.put(mesh.position.x, mesh.position.z, {
      shape: 'disc',
      color: '#ff9a3c',
      size: 1.05,
      alpha: 0.2 + 0.05 * wobble(now * 3, bomb.seat),
      light: 1,
    });
    return n;
  }

  /** Warms the floor a bomb is about to reach. */
  private warn(rows: readonly string[], bomb: Cell, left: number, now: number) {
    if (left > WARN_TICKS) return;
    const near = 1 - Math.max(0, left) / WARN_TICKS;
    const alpha = near * (0.44 + 0.16 * Math.sin(now / 45));
    for (const c of blastCells(rows, bomb.x, bomb.y))
      this.marks.put(worldX(c.x + 0.5), worldZ(c.y + 0.5), {
        shape: 'tile',
        color: '#ff4a1f',
        size: 0.47,
        alpha,
        light: 0.5,
      });
  }

  private syncFire(picture: Picture, now: number) {
    const seen = new Set<string>();
    const lit = [...picture.blasts].sort((a, b) => b.left - a.left);
    this.lights.forEach((light, i) => {
      const blast = lit[i];
      const life = blast ? clamp01(blast.left / BLAST_TICKS) : 0;
      const centre = blast?.cells[0];
      if (centre) light.position.set(worldX(centre.x + 0.5), 1.2, worldZ(centre.y + 0.5));
      light.intensity = 15 * life ** 1.5;
    });
    for (const blast of picture.blasts) {
      const first = blast.cells[0] as Cell;
      const key = `${blast.began}:${first.x},${first.y}`;
      seen.add(key);
      let fire = this.fires.get(key);
      if (!fire) {
        fire = {
          cells: blast.cells.map((c) => ({
            x: worldX(c.x + 0.5),
            z: worldZ(c.y + 0.5),
            steps: Math.abs(c.x - first.x) + Math.abs(c.y - first.y),
            smoked: false,
          })),
        };
        this.fires.set(key, fire);
        this.flash(blast, fire, now);
      }
      this.burnCells(fire, BLAST_MS - Math.max(0, blast.left) * 50, now);
    }
    for (const key of this.fires.keys()) if (!seen.has(key)) this.fires.delete(key);
  }

  private burnCells(fire: Fire, age: number, now: number) {
    for (const cell of fire.cells) {
      const at = flameAt(age, cell.steps);
      if (!at) continue;
      const id = cell.x * 3.7 + cell.z * 11.3;
      const { x, z } = cell;
      this.marks.put(x, z, {
        shape: 'tile',
        color: at.heat > 0.6 ? '#ffb43a' : '#ff6a1c',
        size: 0.52,
        alpha: 0.35 + 0.6 * at.heat,
        light: 0.35,
      });
      const flicker = (lane: number) => 1 + wobble(now * 0.8, id + lane) * 0.09;
      const core = cell.steps === 0 ? 0.5 : 0.43;
      this.flames.put(x, 0.26 + at.rise, z, core * at.size * flicker(0), at.heat + 0.08);
      for (let i = 0; i < 4; i++) {
        const angle = quirk(id, i) * 1.2 + (i / 4) * Math.PI * 2 + age * 0.0012;
        const far = (0.27 + quirk(id, i + 4) * 0.06) * (0.35 + 0.65 * at.size);
        this.flames.put(
          x + Math.cos(angle) * far,
          0.2 + quirk(id, i + 8) * 0.34 + at.rise * 1.6,
          z + Math.sin(angle) * far,
          (0.2 + quirk(id, i + 12) * 0.09) * at.size * flicker(i + 1),
          at.heat - 0.1 - quirk(id, i + 16) * 0.12,
        );
      }
      if (!cell.smoked && age > BLAST_MS * 0.76) {
        cell.smoked = true;
        this.puff(x, z, '#4d4552', this.low ? 1 : 2, 0.5, 0.5);
      }
    }
  }

  /** The first frame of an explosion: a flash, a ring, sparks and a knock on the camera. */
  private flash(blast: DrawnBlast, fire: Fire, now: number) {
    const centre = fire.cells[0];
    if (!centre) return;
    const { x, z } = centre;
    for (const cell of fire.cells) {
      this.scorches.set(`${cell.x},${cell.z}`, { x: cell.x, z: cell.z, at: now });
      if (!this.low) this.sparks(cell.x, cell.z, 0.4, 2, 4.2, ['#ffd25e', '#ff8a2a']);
    }
    if (blast.left < BLAST_TICKS * 0.5) return;
    this.rings.push({ x, z, at: now });
    this.sparks(x, z, 0.5, this.low ? 5 : 12, 6.4, ['#fff3c4', '#ffc23d', '#ff7a1c']);
    this.particles.add(this.spot.set(x, 0.6, z), {
      shape: 'dust',
      color: '#fff6d8',
      size: 2.6,
      grow: 1.7,
      ms: 130,
      opacity: 0.9,
    });
    this.shake = Math.max(this.shake, 0.24);
    this.onEvent({ kind: 'boom', x: x / HALF_W });
  }

  /** Burn marks that fade away, and the rings of dust that run out from a blast. */
  private layScars(now: number) {
    for (const [key, s] of this.scorches) {
      if (now - s.at > SCORCH_MS) this.scorches.delete(key);
      const k = (now - s.at) / SCORCH_MS;
      this.marks.put(s.x, s.z, {
        shape: 'disc',
        color: '#0b0a12',
        size: 0.7,
        alpha: 0.62 * (1 - k ** 2) * clamp01((now - s.at) / 200),
      });
    }
    while (this.rings[0] && now - this.rings[0].at > 420) this.rings.shift();
    for (const ring of this.rings) {
      const k = (now - ring.at) / 420;
      this.marks.put(ring.x, ring.z, {
        shape: 'ring',
        color: '#ffe3ae',
        size: 0.5 + ease(k) * 3,
        alpha: 0.6 * (1 - k),
        light: 0.8,
      });
    }
  }

  private syncAmbience({ picture, me, now, dt }: FrameInput) {
    this.lamps.material.opacity = 0.86 + wobble(now * 0.16, 3) * 0.1;
    if (!this.low && !this.calm && Math.random() < dt * 2.4) {
      const [x, z] = this.corners()[Math.floor(Math.random() * 4)] as [number, number];
      this.particles.add(this.spot.set(x + (Math.random() - 0.5) * 1.6, 0.5, z), {
        shape: 'glow',
        color: '#ffb866',
        size: 0.11,
        ms: 2600,
        opacity: 0.8,
        out: { x: (Math.random() - 0.5) * 0.4, y: 0.45, z: (Math.random() - 0.5) * 0.4 },
      });
    }
    const own = this.fighters[me];
    if (own && own.outAt === null) {
      const begins = 1 - clamp01((picture.tick - COUNTDOWN_TICKS) / 20);
      const beat = (now % 900) / 900;
      const { x, z } = own.group.position;
      this.marks.put(x, z, { shape: 'ring', color: '#ffffff', size: 0.56, alpha: 0.85 });
      this.marks.put(x, z, {
        shape: 'ring',
        color: own.color,
        size: 0.56 + ease(beat) * 0.9,
        alpha: (1 - beat) * begins,
        light: 0.6,
      });
    }
    if (this.winners.length && now >= this.confettiAt && now - this.wonAt < 2600) {
      this.confettiAt = now + (this.low ? 160 : 70);
      for (const seat of this.winners) {
        const at = this.fighters[seat]?.group.position;
        if (!at) continue;
        for (let i = 0; i < 4; i++)
          this.particles.add(
            this.spot.set(
              at.x + (Math.random() - 0.5) * 4,
              3 + Math.random(),
              at.z + (Math.random() - 0.5) * 3,
            ),
            {
              shape: 'scrap',
              color: [...this.colors, '#ffffff'][Math.floor(Math.random() * 5)] as string,
              size: 0.17,
              ms: 2200,
              out: { x: (Math.random() - 0.5) * 1.6, y: 0.6, z: (Math.random() - 0.5) * 1.6 },
              gravity: 2.2,
              drag: 1.1,
            },
          );
      }
    }
  }

  /** Draws a moment of a Match by itself, for the Hub's art: from closer and to the right of the picture. */
  stage(state: State) {
    const picture: Picture = {
      ...state,
      tick: 400,
      players: state.players.map((p) => ({ ...p, walking: p.move !== 'none' })),
      blasts: state.blasts.map((b) => ({ ...b, began: 400 })),
    };
    this.camera.setViewOffset(
      this.width,
      this.height,
      -this.width * 0.175,
      this.height * 0.02,
      this.width,
      this.height,
    );
    this.distance *= 0.8;
    this.splash = true;
    for (let i = 0; i <= 14; i++) {
      const players = picture.players.map((p) => {
        const back = (14 - i) * 0.05;
        const [dx, dy] = AHEAD[p.move];
        return { ...p, x: p.x - dx * back, y: p.y - dy * back };
      });
      this.draw({
        picture: { ...picture, players, blasts: i < 6 ? [] : picture.blasts },
        me: -1,
        mine: null,
        held: 'none',
        ghosts: [],
        now: 4000 + i * 16,
        dt: 0.016,
      });
    }
  }

  /** Draws the empty arena, before any snapshot has come. */
  idle() {
    this.marks.begin();
    this.marks.end();
    this.flames.begin();
    this.flames.end();
    this.hearts.count = 0;
    this.fuses.count = 0;
    this.renderer.render(this.scene, this.camera);
  }

  /** Draws one frame. */
  draw(input: FrameInput) {
    const { dt, now, picture } = input;
    this.marks.begin();
    this.flames.begin();
    this.layScars(now);
    this.syncCrates(picture, now);
    this.syncBombs(input);
    this.syncFire(picture, now);
    this.syncAmbience(input);
    this.moveCamera(input);
    this.syncFighters(input);
    this.debris.update(dt);
    this.particles.update(dt);
    this.marks.end();
    this.flames.end();
    this.renderer.render(this.scene, this.camera);
    this.govern(dt);
  }

  /** Lowers the render resolution when frames keep taking too long (a slow phone). */
  private govern(dt: number) {
    this.slow = dt > 0.026 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow > 45 && this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio - 0.5);
      this.slow = 0;
      this.resize(this.width, this.height);
    }
  }
}
