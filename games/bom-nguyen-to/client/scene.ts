/**
 * The garden in Three.js, built from primitives in code (no model files). `GardenView.draw` takes
 * the picture of one frame and moves everything to match it; what it sees change (a bomb down, a
 * blast, a hit, a pickup) it also tells `onEvent`, so sounds and words come with the picture.
 */
import {
  AmbientLight,
  type BufferGeometry,
  Color,
  ConeGeometry,
  DirectionalLight,
  Euler,
  FrontSide,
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
  Quaternion,
  Scene,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { blastCells, bombFor, cellOf, explosionTimes } from '../server/game/arena.js';
import {
  BLAST_TICKS,
  type BlastKind,
  BOOST_TICKS,
  type Bomb,
  type BombKind,
  type Cell,
  COLS,
  COUNTDOWN_TICKS,
  DELTA,
  type Dir,
  type Element,
  FUSE_TICKS,
  type ItemKind,
  MAX_HP,
  MAX_RINGS,
  ROWS,
  ringOf,
  SHRINK_AT,
  SHRINK_EVERY,
  SHRINK_WARN,
  type State,
} from '../server/game/model.js';
import { FAR, GROUND, groundTexture, lawnTexture } from './art.js';
import { makeRig, type Rig } from './buddies.js';
import { BLAST_COLORS, ITEM_LOOKS, LOOKS, SEAT_COLORS } from './elements.js';
import { Bars, Bolts, Crystals, Debris, Flames, Marks, Ribbons } from './fx.js';
import { quirk } from './model.js';
import {
  ALARM_TICKS,
  arch,
  BLAST_MS,
  backOut,
  bombAt,
  clamp01,
  crateDropAt,
  crystalAt,
  DROP_MS,
  ease,
  FROST_MS,
  flameAt,
  GUST_MS,
  KNOCKOUT_MS,
  knockoutAt,
  smooth,
  stoneDropAt,
  wobble,
} from './motion.js';
import { type Particle, Particles } from './particles.js';
import {
  basketModel,
  bombModel,
  crateModel,
  FRUIT,
  FUSE,
  FUSE_PARTS,
  fuseModel,
  gardenModel,
  itemModel,
  LATERITE,
  PINWHEELS,
  pinwheelModel,
  SPLINTERS,
  stoneModel,
  wingModel,
} from './pieces.js';
import type { Position } from './predict.js';
import type { DrawnBlast, DrawnPlayer, Picture } from './sync.js';

const HALF_W = COLS / 2;
const HALF_H = ROWS / 2;
/** Camera pitch above the lawn, radians. */
const PITCH = MathUtils.degToRad(61);
/** How much of the half-screen the garden may fill. */
const FIT = 0.985;
const BLAST_LIGHTS = 2;
/** Buddies are drawn a little larger than a cell so they read on a phone. */
const BUDDY_SCALE = 1.2;
/** Buddies lean back by this much, so a camera this high still sees their faces. */
const LEAN = -0.36;
/** Cells walked in one full step of both legs. */
const STRIDE = 1.15;
const SCORCH_MS = 5200;
const MOST_BOMBS = 18;
const MOST_ITEMS = 24;
const SIDE = 0.5;
/** How long after a press the server's own word of it is taken as the same (ms). */
const FORESEEN_MS = 1500;

const FACING_ANGLE: Record<Exclude<Dir, 'none'>, number> = {
  down: 0,
  up: Math.PI,
  right: Math.PI / 2,
  left: -Math.PI / 2,
};

/** A cell's place on the lawn, in world units (x right, z towards the camera). */
const worldX = (cell: number) => cell - HALF_W;
const worldZ = (cell: number) => cell - HALF_H;
const midX = (cell: number) => worldX(cell + 0.5);
const midZ = (cell: number) => worldZ(cell + 0.5);

const cellKey = (c: Cell) => c.y * COLS + c.x;
const isBasket = (x: number, y: number) => (x * 7 + y * 3) % 3 === 0;
const isPillar = (x: number, y: number) => x % 2 === 1 && y % 2 === 1;

/** Moves `angle` towards `target` by at most `step`, the short way round. */
function turnTo(angle: number, target: number, step: number) {
  const delta = MathUtils.euclideanModulo(target - angle + Math.PI, Math.PI * 2) - Math.PI;
  return angle + Math.max(-step, Math.min(step, delta));
}

/** What the view saw happen, for the sounds and the words; `x` is how far right (-1 to 1). */
export type GardenEvent =
  | { kind: 'place' | 'crate' | 'stone' | 'shatter' | 'zap'; x: number }
  | { kind: 'blast'; x: number; what: BlastKind }
  | { kind: 'cast'; x: number; seat: number; element: Element }
  | { kind: 'dash' | 'out'; x: number; seat: number }
  | { kind: 'hurt'; x: number; seat: number; amount: number }
  | { kind: 'gain'; x: number; seat: number; item: ItemKind };

interface Buddy {
  seat: number;
  element: Element;
  rig: Rig;
  color: string;
  bornAt: number;
  facing: number;
  last: Position | null;
  /** How far through a step the legs are, radians. */
  stride: number;
  /** 1 while walking, easing to 0 when standing. */
  pace: number;
  /** 1 while dashing, easing to 0. */
  rush: number;
  hp: number;
  /** HP as the bar's white part shows it, catching up with a hit. */
  paleHp: number;
  hurtAt: number;
  placedAt: number;
  castAt: number;
  /** When the viewer's own cast and dash were shown ahead of the server. */
  foreseen: { cast: number; dash: number };
  skillCd: number;
  dashCd: number;
  frozen: boolean;
  frozenAt: number;
  outAt: number | null;
  /** Whether its puff of smoke is still to come as it vanishes. */
  puff: boolean;
}

interface BombMesh {
  mesh: Mesh<BufferGeometry, MeshLambertMaterial>;
  bornAt: number;
  /** Ticks left as drawn: eases to the snapshot's, which is a little behind a bomb of one's own. */
  fuse: number;
  frozenAt: number;
  sparkAt: number;
  shape: string;
}

interface ShowCell {
  x: number;
  z: number;
  /** Cells from the middle, and a number of its own for what should differ. */
  steps: number;
  id: number;
  done: boolean;
}

/** A blast or a skill's flash being shown, on the picture's own clock. */
interface Show {
  kind: BlastKind;
  start: number;
  x: number;
  z: number;
  cells: ShowCell[];
}

const SHOW_MS: Record<BlastKind, number> = {
  plain: BLAST_MS,
  fire: BLAST_MS,
  water: BLAST_MS,
  lightning: BLAST_MS,
  wind: BLAST_MS,
  frost: FROST_MS,
  gust: GUST_MS,
};
/** Ticks the server keeps a skill's flash (`useSkill`), to know how old one is when first seen. */
const FLASH_TICKS = { frost: 12, gust: 10 } as const;

/** What `draw` needs for one frame. */
export interface FrameInput {
  picture: Picture;
  /** The viewer's seat; `-1` for none. */
  me: number;
  /** Where to draw the viewer's buddy instead of the snapshot's (prediction). */
  mine: Position | null;
  /** The direction the viewer is holding. */
  held: Dir;
  /** Bombs the viewer just placed that the server has not confirmed. */
  ghosts: { cell: Cell; fuse: number }[];
  /** The server tick it is now (not the delayed picture's), for warnings. */
  serverTick: number;
  /** Local time, ms. */
  now: number;
  /** Seconds since the last frame. */
  dt: number;
}

export class GardenView {
  readonly renderer: WebGLRenderer;
  onEvent: (event: GardenEvent) => void = () => {};
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(34, 1, 0.5, 90);
  private readonly cameraDir = new Vector3(0, Math.sin(PITCH), Math.cos(PITCH));
  private distance = 20;
  /** Where the camera looks and how close, easing to where it should. */
  private readonly gaze = { x: 0, z: 0, zoom: 1 };
  private colors: readonly string[] = SEAT_COLORS;
  private readonly buddies: Buddy[] = [];
  private readonly bombs = new Map<string, BombMesh>();
  private readonly spareBombs: BombMesh[] = [];
  private readonly bombShapes = new Map<string, BufferGeometry>();
  private readonly shows = new Map<number, Show>();
  private readonly scars = new Map<number, { x: number; z: number; at: number; wet: boolean }>();
  private readonly rings: { x: number; z: number; at: number; color: string }[] = [];
  private readonly zaps = new Set<string>();
  private readonly itemsSeen = new Map<number, { kind: ItemKind; cell: Cell; bornAt: number }>();
  private readonly lights: PointLight[] = [];
  private readonly crates: InstancedMesh;
  private readonly baskets: InstancedMesh;
  private readonly stones: InstancedMesh;
  private readonly fuses: InstancedMesh;
  private readonly items: Record<ItemKind, InstancedMesh>;
  private readonly pinwheels: InstancedMesh;
  private readonly wings: InstancedMesh;
  private readonly marker: Mesh;
  private readonly marks = new Marks();
  private readonly flames = new Flames();
  private readonly crystals = new Crystals();
  private readonly ribbons = new Ribbons();
  private readonly bolts = new Bolts();
  private readonly bars = new Bars();
  private readonly debris = new Debris();
  private readonly particles = new Particles(0.03);
  private readonly faces = new Map<string, HTMLCanvasElement>();
  private tilesKey = '';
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
  private wheel = 0;
  private wheelSpeed = 1.6;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  private low = false;
  /** Drawing the Hub's art: no HUD in the scene. */
  private splash = false;
  private slow = 0;
  private ratio: number;
  private width = 1;
  private height = 1;
  private readonly scratch = new Matrix4();
  private readonly quat = new Quaternion();
  private readonly euler = new Euler();
  private readonly spot = new Vector3();
  private readonly bulk = new Vector3();
  private readonly up = new Vector3(0, 1, 0);

  constructor(canvas: HTMLCanvasElement) {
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
    this.renderer.shadowMap.needsUpdate = true;
    this.scene.background = new Color(FAR);
    this.lightUp();

    const painted = new MeshLambertMaterial({ vertexColors: true, shadowSide: FrontSide });
    const garden = new Mesh(gardenModel(), painted);
    garden.castShadow = true;
    garden.receiveShadow = true;
    const lawn = new Mesh(
      new PlaneGeometry(COLS, ROWS).rotateX(-Math.PI / 2),
      new MeshLambertMaterial({ map: lawnTexture() }),
    );
    lawn.receiveShadow = true;
    const ground = new Mesh(
      new PlaneGeometry(GROUND.w, GROUND.d).rotateX(-Math.PI / 2),
      new MeshLambertMaterial({ map: groundTexture() }),
    );
    ground.position.y = -0.31;
    ground.receiveShadow = true;
    // After all that stands on them.
    lawn.renderOrder = 0.5;
    ground.renderOrder = 0.6;
    this.scene.add(garden, lawn, ground);

    this.crates = this.instanced(crateModel(), painted, COLS * ROWS);
    this.baskets = this.instanced(basketModel(), painted, COLS * ROWS);
    this.stones = this.instanced(stoneModel(), painted, COLS * ROWS);
    for (const mesh of [this.crates, this.baskets, this.stones]) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
    }
    const plain = new MeshLambertMaterial({ vertexColors: true });
    this.fuses = this.instanced(fuseModel(), plain, MOST_BOMBS * FUSE_PARTS);
    const shiny = new MeshLambertMaterial({
      vertexColors: true,
      emissive: '#ffffff',
      emissiveIntensity: 0.12,
    });
    this.items = {
      heal: this.instanced(itemModel('heal'), shiny, MOST_ITEMS),
      range: this.instanced(itemModel('range'), shiny, MOST_ITEMS),
      bomb: this.instanced(itemModel('bomb'), shiny, MOST_ITEMS),
      speed: this.instanced(itemModel('speed'), shiny, MOST_ITEMS),
    };
    this.pinwheels = this.instanced(pinwheelModel(), plain, PINWHEELS.length);
    this.wings = this.instanced(wingModel(), plain, 6);
    for (let i = 0; i < 6; i++)
      this.wings.setColorAt(i, new Color(['#ffb347', '#fff27a', '#ff9cc8'][i >> 1] as string));

    this.marker = new Mesh(
      new ConeGeometry(0.14, 0.2, 3),
      new MeshBasicMaterial({ color: '#ffffff', depthTest: false, transparent: true }),
    );
    this.marker.renderOrder = 9;
    this.marker.visible = false;

    this.scene.add(
      this.marks.mesh,
      this.flames.mesh,
      this.crystals.mesh,
      this.ribbons.mesh,
      ...this.bolts.meshes,
      this.bars.mesh,
      this.debris.mesh,
      this.particles.points,
      this.marker,
    );
  }

  /** A warm afternoon: a low sun from the left, a blue sky above and green light from the grass. */
  private lightUp() {
    this.scene.add(new HemisphereLight('#e6f2ff', '#8fae62', 1.75));
    this.scene.add(new AmbientLight('#fff4e0', 0.35));
    const sun = new DirectionalLight('#ffe9bf', 2.5);
    sun.position.set(-7, 11, 6);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -12,
      right: 12,
      top: 9,
      bottom: -9,
      near: 1,
      far: 34,
    });
    sun.shadow.bias = -0.0008;
    sun.shadow.normalBias = 0.03;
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
    mesh.count = 0;
    mesh.visible = false;
    this.scene.add(mesh);
    return mesh;
  }

  /** Says how many instances were laid, and hides the mesh when none was. */
  private laid(mesh: InstancedMesh, count: number) {
    mesh.count = count;
    mesh.visible = count > 0;
    mesh.instanceMatrix.needsUpdate = true;
  }

  /** The Hub's Đồ họa level: `low` drops the blast lights, the shake, the wildlife and most particles. */
  setGraphics(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    for (const light of this.lights) light.visible = !low;
    this.ratio = low ? 1 : Math.min(devicePixelRatio || 1, 2);
    this.slow = 0;
    this.resize(this.width, this.height);
  }

  /** Warm against cool in teams, one colour each otherwise. */
  setColors(colors: readonly string[]) {
    this.colors = colors;
    this.dropBuddies();
  }

  private dropBuddies() {
    for (const buddy of this.buddies) this.dismiss(buddy);
    this.buddies.length = 0;
  }

  private dismiss({ rig }: Buddy) {
    this.scene.remove(rig.group);
    rig.material.dispose();
  }

  /** Forgets the Match on screen: the next picture is drawn as it is, with nothing bursting. */
  reset() {
    this.dropBuddies();
    for (const bomb of this.bombs.values()) this.retire(bomb);
    this.bombs.clear();
    this.shows.clear();
    this.scars.clear();
    this.zaps.clear();
    this.itemsSeen.clear();
    this.rings.length = 0;
    this.particles.clear();
    this.debris.clear();
    this.tilesKey = '';
    this.lastRows = null;
    this.openedAt = null;
    this.openingShown = false;
    this.winners = [];
    this.ended = false;
    this.shake = 0;
  }

  /** Ends the show: bombs fizzle out and the winners jump under petals, the camera closing in on them. */
  celebrate(seats: number[], now: number) {
    this.ended = true;
    this.winners = seats;
    this.wonAt = now;
    this.confettiAt = now;
  }

  /** Sizes the canvas and fits the whole garden in view. */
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

  /** Finds the nearest camera distance at which every corner of the garden is on screen. */
  private fit() {
    const corners: Vector3[] = [];
    for (const x of [-HALF_W - 0.4, HALF_W + 0.4])
      for (const z of [-HALF_H - 0.4, HALF_H + 0.4])
        for (const y of [-0.2, 0.9]) corners.push(new Vector3(x, y, z));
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
        return Math.abs(probe.x) <= FIT && Math.abs(probe.y) <= FIT;
      });
      if (fits) far = mid;
      else near = mid;
    }
    this.distance = far;
    this.placeCamera(this.gaze.x, this.gaze.z, this.gaze.zoom);
  }

  /** Looks at a point of the lawn from `zoom` times the usual distance. */
  private placeCamera(x: number, z: number, zoom: number) {
    this.camera.position.copy(this.cameraDir).multiplyScalar(this.distance * zoom);
    this.camera.position.x += x;
    this.camera.position.z += z;
    this.camera.lookAt(x, 0, z);
    this.camera.updateMatrixWorld();
  }

  /** Drifts over the garden in the pick, opens close on the viewer's buddy, holds still for the fight, ends on the winner. */
  private moveCamera({ picture, me, now, dt }: FrameInput) {
    let [x, z, zoom] = [0, 0, 1];
    let pace = 7;
    if (!this.calm && !this.splash) {
      const own = this.buddies[me]?.rig.group.position;
      const since = picture.tick - picture.startAt;
      if (picture.phase === 'pick') {
        [x, z, zoom] = [Math.sin(now / 5200) * 1.6, Math.cos(now / 7000) * 0.7, 0.84];
        pace = 1.5;
      } else if (own && this.openingShown && since < 24) {
        [x, z, zoom] = [own.x * 0.72, own.z * 0.72, 0.58];
        pace = 5;
      } else if (since < COUNTDOWN_TICKS) pace = 3;
      const champion = this.buddies[this.winners[0] ?? -1]?.rig.group.position;
      if (champion && this.winners.length === 1 && now - this.wonAt > 250) {
        [x, z, zoom] = [champion.x * 0.8, champion.z * 0.8, 0.55];
        pace = 2.6;
      }
    }
    const { gaze } = this;
    const k = 1 - Math.exp(-dt * pace);
    gaze.x += (x - gaze.x) * k;
    gaze.z += (z - gaze.z) * k;
    gaze.zoom += (zoom - gaze.zoom) * k;
    this.shake *= Math.exp(-dt * 8.5);
    const shaking = !this.calm && !this.low && this.shake > 0.004;
    this.placeCamera(
      gaze.x + (shaking ? wobble(now, 0) * this.shake : 0),
      gaze.z + (shaking ? wobble(now, 1) * this.shake : 0),
      gaze.zoom,
    );
  }

  /** Where the space over a seat's buddy is on screen, in CSS pixels; `null` if it is not there. */
  over(seat: number): { x: number; y: number } | null {
    const at = this.buddies[seat]?.rig.group.position;
    if (!at) return null;
    const v = new Vector3(at.x, 1.35, at.z - 0.3).project(this.camera);
    return { x: ((v.x + 1) / 2) * this.width, y: ((1 - v.y) / 2) * this.height };
  }

  /** A buddy's picture for the pick and the roster, `size` pixels square, its scarf in `color`. */
  portrait(element: Element, color: string, size: number): HTMLCanvasElement {
    const key = `${element}/${color}/${size}`;
    let made = this.faces.get(key);
    if (!made) {
      made = this.paintFace(element, color, size);
      this.faces.set(key, made);
    }
    const copy = document.createElement('canvas');
    copy.width = copy.height = size;
    copy.getContext('2d')?.drawImage(made, 0, 0);
    return copy;
  }

  private paintFace(element: Element, color: string, size: number) {
    const target = new WebGLRenderTarget(size, size, { samples: 4 });
    const scene = new Scene();
    scene.add(new HemisphereLight('#ffffff', '#b8c49a', 2.5));
    const key = new DirectionalLight('#fff0d8', 2.1);
    key.position.set(-1.5, 2, 3);
    scene.add(key);
    const camera = new PerspectiveCamera(24, 1, 0.1, 10);
    const tall = element === 'lightning';
    camera.position.set(0, 1.0, tall ? 3.35 : 2.95);
    camera.lookAt(0, tall ? 0.8 : 0.7, 0);
    const rig = makeRig(element, color, 0, 3);
    rig.spin.rotation.y = 0.32;
    rig.joints.head.rotation.set(0.02, 0, -0.07);
    rig.joints.armR.rotation.z = 0.5;
    rig.joints.armL.rotation.z = -0.35;
    scene.add(rig.group);
    this.renderer.setRenderTarget(target);
    const { background } = this.scene;
    this.renderer.setClearColor('#000000', 0);
    this.renderer.clear();
    this.renderer.render(scene, camera);
    const pixels = new Uint8Array(size * size * 4);
    this.renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
    this.renderer.setRenderTarget(null);
    this.scene.background = background;
    rig.material.dispose();
    target.dispose();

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
    return canvas;
  }

  // --- particles -----------------------------------------------------------------------------

  /** Throws particles out in a ring from a point; `make` says what each is. */
  private spray(
    x: number,
    y: number,
    z: number,
    count: number,
    speed: number,
    rise: number,
    make: (i: number) => Omit<Particle, 'out'>,
  ) {
    const n = this.low ? Math.ceil(count * 0.35) : count;
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const push = speed * (0.35 + Math.random() * 0.65);
      this.particles.add(this.spot.set(x + Math.cos(angle) * 0.14, y, z + Math.sin(angle) * 0.14), {
        ...make(i),
        out: {
          x: Math.cos(angle) * push,
          y: rise * (0.4 + Math.random() * 0.8),
          z: Math.sin(angle) * push,
        },
      });
    }
  }

  /** Lets soft clouds drift off from a point near the grass. */
  private puff(x: number, z: number, color: string, count: number, speed: number, y = 0.35) {
    this.spray(x, y, z, count, speed, 0.9, () => ({
      shape: 'dust',
      color,
      size: 0.45 + Math.random() * 0.3,
      grow: 2.1,
      ms: 520 + Math.random() * 420,
      opacity: 0.55,
      drag: 2.4,
    }));
  }

  private sparks(
    x: number,
    z: number,
    y: number,
    count: number,
    speed: number,
    colors: readonly string[],
  ) {
    this.spray(x, y, z, count, speed, speed, (i) => ({
      shape: 'glow',
      color: colors[i % colors.length] as string,
      size: 0.16 + Math.random() * 0.18,
      grow: 0.4,
      ms: 320 + Math.random() * 420,
      gravity: 9,
      drag: 0.8,
    }));
  }

  private leaves(x: number, z: number, y: number, count: number, speed: number) {
    this.spray(x, y, z, count, speed, 2.4, (i) => ({
      shape: 'leaf',
      color: ['#7cc453', '#a5dc6a', '#4fa04a', '#d8ef8c'][i % 4] as string,
      size: 0.17 + Math.random() * 0.12,
      ms: 700 + Math.random() * 700,
      gravity: 2.6,
      drag: 1.5,
    }));
  }

  private drops(x: number, z: number, y: number, count: number, speed: number) {
    this.spray(x, y, z, count, speed, 5.2, (i) => ({
      shape: 'drop',
      color: ['#5fc0ff', '#a6e2ff', '#2f8ff0'][i % 3] as string,
      size: 0.1 + Math.random() * 0.11,
      grow: 0.6,
      ms: 520 + Math.random() * 360,
      gravity: 13,
    }));
  }

  private flakes(x: number, z: number, y: number, count: number, speed: number) {
    this.spray(x, y, z, count, speed, 1.6, () => ({
      shape: 'flake',
      color: Math.random() < 0.5 ? '#ffffff' : '#c6f1ff',
      size: 0.16 + Math.random() * 0.16,
      ms: 700 + Math.random() * 600,
      gravity: 1.6,
      drag: 1.8,
      spin: 0.4,
    }));
  }

  // --- crates and falling stones -------------------------------------------------------------

  /** Puts crates, baskets and stones where the rows say: dropping in as a fight opens, bursting when gone. */
  private syncTiles(picture: Picture, now: number) {
    const { rows, tick, startAt, rings } = picture;
    if (picture.phase === 'pick') {
      this.tilesKey = '';
      this.laid(this.crates, 0);
      this.laid(this.baskets, 0);
      return;
    }
    const key = rows.join('');
    const falls = startAt + COUNTDOWN_TICKS + SHRINK_AT + rings * SHRINK_EVERY;
    const drop = rings < MAX_RINGS ? stoneDropAt(falls - tick) : null;
    if (key === this.tilesKey && this.openedAt === null && drop === null) return;
    if (key !== this.tilesKey) {
      const before = this.lastRows;
      if (!before && tick < startAt + COUNTDOWN_TICKS / 2 && !this.calm) {
        this.openedAt = now;
        this.openingShown = true;
      }
      if (before) this.breakTiles(before, rows);
      this.tilesKey = key;
      this.lastRows = [...rows];
      this.renderer.shadowMap.needsUpdate = true;
    }
    const age = this.openedAt === null ? DROP_MS : now - this.openedAt;
    if (age >= DROP_MS) this.openedAt = null;
    else this.renderer.shadowMap.needsUpdate = true;

    const counts = { crates: 0, baskets: 0, stones: 0 };
    // Nearest the camera first: they hide parts of those behind.
    for (let y = ROWS - 1; y >= 0; y--) {
      for (let x = 0; x < COLS; x++) {
        const tile = rows[y]?.[x] ?? '#';
        const id = cellKey({ x, y });
        if (tile === 'c') {
          const basket = isBasket(x, y);
          const height = crateDropAt(age, ((x + y) / (COLS + ROWS)) * 0.7 + quirk(id, 5) * 0.3);
          const mesh = basket ? this.baskets : this.crates;
          const n = basket ? counts.baskets++ : counts.crates++;
          this.quat.setFromAxisAngle(this.up, (quirk(id) - 0.5) * (basket ? 5 : 0.12));
          const size = (0.97 + quirk(id, 1) * 0.05) * clamp01((2.6 - height) * 3 + 0.001);
          this.scratch.compose(
            this.spot.set(midX(x), height, midZ(y)),
            this.quat,
            this.bulk.setScalar(size),
          );
          mesh.setMatrixAt(n, this.scratch);
          const tone = 0.88 + quirk(id, 3) * 0.2;
          mesh.setColorAt(n, new Color(tone, tone * (0.95 + quirk(id, 4) * 0.07), tone));
        }
        if (isPillar(x, y)) continue;
        const falling = drop !== null && tile !== 'x' && ringOf(x, y) === rings;
        if (tile !== 'x' && !falling) continue;
        this.quat.setFromAxisAngle(this.up, Math.floor(quirk(id, 6) * 4) * (Math.PI / 2));
        this.scratch.compose(
          this.spot.set(midX(x), falling ? drop + quirk(id, 7) * drop * 0.3 : 0, midZ(y)),
          this.quat,
          this.bulk.setScalar(1),
        );
        this.stones.setMatrixAt(counts.stones, this.scratch);
        this.stones.setColorAt(counts.stones++, new Color().setScalar(0.9 + quirk(id, 3) * 0.18));
        if (falling)
          this.marks.put(midX(x), midZ(y), {
            shape: 'disc',
            color: '#1c1208',
            size: 0.8 - drop * 0.04,
            alpha: 0.75 * clamp01(1 - drop / 10),
          });
      }
    }
    this.laid(this.crates, counts.crates);
    this.laid(this.baskets, counts.baskets);
    this.laid(this.stones, counts.stones);
    for (const mesh of [this.crates, this.baskets, this.stones])
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  private breakTiles(before: readonly string[], rows: readonly string[]) {
    let landed = false;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const [was, is] = [before[y]?.[x], rows[y]?.[x]];
        if (is === 'x' && was !== 'x' && !isPillar(x, y)) {
          landed = true;
          this.puff(midX(x), midZ(y), '#d9b48a', 2, 1.5, 0.15);
          this.debris.burst(midX(x), midZ(y), { colors: LATERITE, count: 2, speed: 2.4 });
        } else if (was === 'c' && is !== 'c') this.breakCrate(x, y);
      }
    }
    if (!landed) return;
    this.shake = Math.max(this.shake, 0.42);
    this.onEvent({ kind: 'stone', x: 0 });
  }

  private breakCrate(cx: number, cy: number) {
    const [x, z] = [midX(cx), midZ(cy)];
    const few = this.low ? 0.5 : 1;
    if (isBasket(cx, cy)) {
      this.debris.burst(x, z, {
        colors: ['#e3bd68', '#d3a84e'],
        count: 5 * few,
        speed: 3,
        long: true,
      });
      this.debris.burst(x, z, { colors: FRUIT, count: 7 * few, speed: 3.2, size: 1.35 });
    } else this.debris.burst(x, z, { colors: SPLINTERS, count: 11 * few, speed: 3.4, long: true });
    this.puff(x, z, '#e0c79c', 3, 0.9);
    this.onEvent({ kind: 'crate', x: x / HALF_W });
  }

  // --- marks: what is about to happen where --------------------------------------------------

  /** Outlines the cells each bomb will reach, red and beating when it is about to; and the next ring. */
  private warn({ picture, now, serverTick }: FrameInput, bombs: readonly Bomb[]) {
    if (!this.splash && picture.phase === 'fight' && picture.rings < MAX_RINGS) {
      const falls = picture.startAt + COUNTDOWN_TICKS + SHRINK_AT + picture.rings * SHRINK_EVERY;
      const left = falls - serverTick;
      if (left <= SHRINK_WARN && left > -4) {
        const beat = 0.5 + 0.5 * Math.sin(now / (left < 40 ? 55 : 110));
        for (let y = 0; y < ROWS; y++)
          for (let x = 0; x < COLS; x++)
            if (ringOf(x, y) === picture.rings && !isPillar(x, y) && picture.rows[y]?.[x] !== 'x')
              this.marks.put(midX(x), midZ(y), {
                shape: 'tile',
                color: '#e0301c',
                size: SIDE,
                alpha: 0.38 + 0.36 * beat,
              });
      }
    }
    if (this.ended) return;
    const times = explosionTimes(picture.rows, bombs);
    const soonest = new Map<number, { cell: Cell; left: number }>();
    bombs.forEach((bomb, i) => {
      const left = times[i] ?? bomb.fuse;
      for (const cell of blastCells(picture.rows, bomb)) {
        const known = soonest.get(cellKey(cell));
        if (!known || left < known.left) soonest.set(cellKey(cell), { cell, left });
      }
    });
    for (const { cell, left } of soonest.values()) {
      const [x, z] = [midX(cell.x), midZ(cell.y)];
      const near = clamp01(1 - left / ALARM_TICKS);
      if (left > ALARM_TICKS) {
        this.marks.put(x, z, { shape: 'frame', color: '#ffe07a', size: 0.47, alpha: 0.62 });
        continue;
      }
      const beat = 0.5 + 0.5 * Math.sin(now / 38);
      this.marks.put(x, z, {
        shape: 'tile',
        color: near > 0.5 ? '#ff2a14' : '#ff6a2a',
        size: 0.49,
        alpha: 0.5 + near * 0.16 + beat * 0.22,
      });
    }
  }

  /** The soft shadow under something that moves. */
  private shadow(x: number, z: number, size: number) {
    this.marks.put(x + 0.09, z - 0.04, {
      shape: 'disc',
      color: '#17330f',
      size: size * 1.35,
      alpha: 0.8,
    });
  }

  // --- buddies -------------------------------------------------------------------------------

  private makeBuddy(seat: number, element: Element, now: number): Buddy {
    const color = this.colors[seat % this.colors.length] as string;
    const rig = makeRig(element, color, LEAN);
    this.scene.add(rig.group);
    return {
      seat,
      element,
      rig,
      color,
      bornAt: now,
      facing: 0,
      last: null,
      stride: 0,
      pace: 0,
      rush: 0,
      hp: -1,
      paleHp: MAX_HP,
      hurtAt: -1e9,
      placedAt: -1e9,
      castAt: -1e9,
      foreseen: { cast: -1e9, dash: -1e9 },
      skillCd: -1,
      dashCd: -1,
      frozen: false,
      frozenAt: 0,
      outAt: null,
      puff: false,
    };
  }

  private syncBuddies(input: FrameInput) {
    const { picture, me, mine, held, now, dt } = input;
    this.marker.visible = false;
    picture.players.forEach((player, seat) => {
      let buddy = this.buddies[seat];
      if (!buddy || buddy.element !== player.element) {
        const swapped = buddy !== undefined;
        if (buddy) this.dismiss(buddy);
        buddy = this.makeBuddy(seat, player.element, swapped ? now : now - 1000);
        this.buddies[seat] = buddy;
        if (swapped)
          this.sparks(worldX(player.x), worldZ(player.y), 0.6, 10, 3, [
            LOOKS[player.element].glow,
            '#ffffff',
          ]);
      }
      const useMine = seat === me && mine !== null && player.out === null;
      const at = useMine ? mine : { x: player.x, y: player.y };
      const walking = useMine ? held !== 'none' : player.walking;
      this.watch(buddy, player, at, now);
      this.moveBuddy(buddy, player, at, walking && player.out === null, now, dt);
      if (player.out !== null || this.splash) return;
      const alone = this.winners.length > 0;
      this.dress(buddy, player, at, now, dt);
      if (alone || picture.phase === 'pick') return;
      const { x, y, z } = buddy.rig.group.position;
      this.bars.put(
        this.spot.set(x, y * 0.4 + 1.5, z - 0.34),
        buddy.color,
        player.hp / MAX_HP,
        buddy.paleHp / MAX_HP,
        1 + Math.max(0, 1 - (now - buddy.hurtAt) / 260) * 0.35,
      );
      if (seat !== me) return;
      this.marker.visible = true;
      this.marker.quaternion.copy(this.camera.quaternion);
      this.marker.rotateZ(Math.PI);
      this.marker.position
        .set(0, 0.3 + Math.abs(Math.sin(now / 280)) * 0.1, 0)
        .applyQuaternion(this.camera.quaternion)
        .add(this.spot);
    });
  }

  /** Shows a hit, a knockout, a skill or a thaw the moment the picture has it. */
  private watch(buddy: Buddy, player: DrawnPlayer, at: Position, now: number) {
    const fresh = buddy.hp < 0;
    const lost = fresh ? 0 : buddy.hp - player.hp;
    const [x, z] = [worldX(at.x), worldZ(at.y)];
    const pan = x / HALF_W;
    if (fresh) buddy.paleHp = player.hp;
    buddy.hp = player.hp;
    if (player.out !== null && buddy.outAt === null) {
      buddy.outAt = fresh ? now - KNOCKOUT_MS : now;
      buddy.puff = !fresh;
      if (!fresh) this.onEvent({ kind: 'out', x: pan, seat: player.seat });
    } else if (lost > 0)
      this.onEvent({ kind: 'hurt', x: pan, seat: player.seat, amount: Math.round(lost) });
    if (lost > 0) {
      buddy.hurtAt = now;
      const out = player.out !== null;
      this.sparks(x, z, 0.9, out ? 14 : 7, out ? 5 : 3.4, ['#ffffff', buddy.color, '#ffe08a']);
      this.shake = Math.max(this.shake, out ? 0.34 : 0.18);
    }
    if (!fresh && player.skillCd > buddy.skillCd + 5) {
      if (now - buddy.foreseen.cast > FORESEEN_MS) this.showCast(buddy, pan, now);
    }
    buddy.skillCd = player.skillCd;
    if (!fresh && player.dashCd > buddy.dashCd + 5) {
      if (now - buddy.foreseen.dash > FORESEEN_MS) this.showDash(buddy, x, z);
    }
    buddy.dashCd = player.dashCd;
    const frozen = player.frozen > 0 && player.out === null;
    if (frozen && !buddy.frozen) buddy.frozenAt = now;
    if (!frozen && buddy.frozen && !fresh) this.shatter(x, z);
    buddy.frozen = frozen;
  }

  private showCast(buddy: Buddy, pan: number, now: number) {
    buddy.castAt = now;
    this.onEvent({ kind: 'cast', x: pan, seat: buddy.seat, element: buddy.element });
  }

  private showDash({ seat }: Buddy, x: number, z: number) {
    this.onEvent({ kind: 'dash', x: x / HALF_W, seat });
    this.puff(x, z, '#f2ecd4', 4, 1.2, 0.15);
  }

  /** Shows the viewer's own skill or dash at the press, before the server's picture has it. */
  foresee(seat: number, what: 'cast' | 'dash', now: number) {
    const buddy = this.buddies[seat];
    if (!buddy || now - buddy.foreseen[what] < FORESEEN_MS) return;
    buddy.foreseen[what] = now;
    const { x, z } = buddy.rig.group.position;
    if (what === 'cast') this.showCast(buddy, x / HALF_W, now);
    else this.showDash(buddy, x, z);
  }

  /** Ice breaking up into shards. */
  private shatter(x: number, z: number) {
    this.debris.burst(x, z, {
      colors: ['#bfeeff', '#8fd8f5', '#ffffff'],
      count: this.low ? 5 : 12,
      speed: 3,
      size: 1.3,
    });
    this.flakes(x, z, 0.6, 5, 1.6);
    this.onEvent({ kind: 'shatter', x: x / HALF_W });
  }

  private moveBuddy(
    buddy: Buddy,
    player: DrawnPlayer,
    at: Position,
    walking: boolean,
    now: number,
    dt: number,
  ) {
    const { group, spin, joints, material } = buddy.rig;
    const [x, z] = [worldX(at.x), worldZ(at.y)];
    const dx = buddy.last ? at.x - buddy.last.x : 0;
    const dz = buddy.last ? at.y - buddy.last.y : 0;
    buddy.last = { x: at.x, y: at.y };
    const went = Math.hypot(dx, dz);
    const heading = went > 1e-4 ? Math.atan2(dx, dz) : FACING_ANGLE[player.facing];
    if (dt > 0 && !buddy.frozen)
      buddy.facing = this.winners.includes(player.seat)
        ? turnTo(buddy.facing, 0, dt * 8)
        : turnTo(buddy.facing, heading, dt * 20);

    const hurt = now - buddy.hurtAt;
    material.emissive.setScalar(Math.max(0, 1 - hurt / 220) * 0.9);
    buddy.paleHp += (player.hp - buddy.paleHp) * (hurt > 260 ? Math.min(1, dt * 7) : 0);

    if (buddy.outAt !== null) {
      const age = now - buddy.outAt;
      const { lift, turn, size } = knockoutAt(age);
      group.visible = size > 0.01;
      group.position.set(x, lift, z);
      group.scale.setScalar(BUDDY_SCALE * Math.max(0.001, size));
      spin.rotation.set(0, buddy.facing + turn * Math.PI * 2, 0);
      joints.armL.rotation.set(0, 0, -2.4);
      joints.armR.rotation.set(0, 0, 2.4);
      material.color.setScalar(1);
      if (group.visible) this.shadow(x, z, 0.42 * size);
      if (buddy.puff && age > KNOCKOUT_MS * 0.8) {
        buddy.puff = false;
        this.puff(x, z, '#ffffff', 9, 1.7, 0.5);
        this.spray(x, 0.6, z, 6, 2, 3, () => ({
          shape: 'star',
          color: '#ffe04a',
          size: 0.26,
          ms: 800,
          gravity: 5,
        }));
      }
      return;
    }

    const still = buddy.frozen || player.stunned > 0;
    const moving = walking && !still;
    buddy.pace += ((moving ? 1 : 0) - buddy.pace) * Math.min(1, dt * 14);
    const dashing = player.dash > 0 || now - buddy.foreseen.dash < 300;
    buddy.rush += ((dashing ? 1 : 0) - buddy.rush) * Math.min(1, dt * 16);
    const { pace, rush } = buddy;
    const half = Math.floor(buddy.stride / Math.PI);
    // The legs follow the ground covered; held against a wall they still shuffle.
    if (moving) {
      const cells = went > 1e-4 && went < 1 ? went : dt * 1.4;
      buddy.stride += (cells / STRIDE) * Math.PI * 2;
    }
    if (!this.low && went > 1e-4 && Math.floor(buddy.stride / Math.PI) !== half)
      this.particles.add(this.spot.set(x - dx * 2, 0.08, z - dz * 2 + 0.08), {
        shape: 'dust',
        color: '#e9e2ba',
        size: 0.2,
        grow: 2.2,
        ms: 340,
        opacity: 0.45,
        out: { x: 0, y: 0.35, z: 0 },
      });

    // The penguin and the seal waddle; the others stride.
    const waddles = buddy.element === 'ice' || buddy.element === 'water';
    const swing = Math.sin(buddy.stride) * pace;
    const won = this.winners.includes(player.seat);
    const cheer = won ? clamp01((now - this.wonAt) / 260) : 0;
    const jump = won ? Math.abs(Math.sin((now - this.wonAt) / 210)) * cheer : 0;
    const bounce = Math.abs(Math.cos(buddy.stride)) * pace * (waddles ? 0.05 : 0.085);
    const knock = hurt < 320 ? Math.sin((hurt / 320) * Math.PI) : 0;
    const cast = arch((now - buddy.castAt) / 420);
    const crouch = Math.max(0, 1 - (now - buddy.placedAt) / 200);
    const clock = buddy.frozen ? buddy.frozenAt : now;
    const breath = Math.sin(clock / 380 + player.seat * 1.7) * 0.018 * (1 - pace);
    const dizzy = player.stunned > 0 ? Math.sin(now / 110) : 0;

    group.visible = player.guard <= 0 || hurt < 160 || Math.floor(now / 55) % 3 !== 0;
    group.position.set(x, bounce + jump * 0.5 + knock * 0.22 + cast * 0.3, z);
    const pop = backOut((now - buddy.bornAt) / 320);
    const squash =
      1 +
      breath -
      crouch * 0.24 +
      knock * 0.12 +
      cast * 0.08 -
      (won ? (1 - jump) * 0.1 * cheer : 0);
    const size = BUDDY_SCALE * Math.max(0.05, pop);
    group.scale.set(size * (2 - squash), size * squash, size);
    spin.rotation.set(0, buddy.facing, 0);
    const raised = Math.max(cheer, knock, cast);
    joints.body.rotation.set(
      pace * 0.15 + rush * 0.3,
      swing * 0.2,
      swing * (waddles ? 0.2 : 0.07) + dizzy * 0.16,
    );
    joints.head.rotation.set(
      -0.05 - knock * 0.5 - rush * 0.25 - cast * 0.25,
      breath * 7 * (1 - pace) + dizzy * 0.3,
      -swing * 0.06 - dizzy * 0.12,
    );
    joints.legL.rotation.x = swing * (waddles ? 0.6 : 0.95);
    joints.legR.rotation.x = -swing * (waddles ? 0.6 : 0.95);
    joints.armL.rotation.set(-swing * 0.9 + rush * 1.1, 0, -raised * 2.3);
    joints.armR.rotation.set(swing * 0.9 + rush * 1.1, 0, raised * 2.3);
    const lag = Math.cos(buddy.stride * 2) * pace;
    const twitch = Math.max(0, Math.sin(clock / 610 + player.seat * 2.4) - 0.93) * 5;
    const flop = pace * 0.22 + rush * 0.6 - lag * 0.13 + jump * 0.3;
    joints.earL.rotation.set(-flop, 0, dizzy * 0.2 + twitch);
    joints.earR.rotation.set(-flop, 0, dizzy * 0.2);
    joints.tail.rotation.set(
      pace * 0.12 - lag * 0.1,
      Math.sin(clock / (pace > 0.5 || cheer ? 90 : 420)) * 0.28,
      0,
    );
    joints.scarf.rotation.set(
      0.12 + pace * 0.75 + rush * 0.7 + Math.sin(clock / 85) * (0.05 + pace * 0.14) + jump * 0.6,
      Math.sin(clock / 130) * 0.12 * (0.3 + pace),
      0,
    );
    if (buddy.frozen) material.color.setRGB(0.62, 0.9, 1.25);
    else if (player.slowed > 0) material.color.setRGB(0.75, 0.88, 1.12);
    else material.color.setScalar(1);
    this.shadow(x, z, 0.44 - jump * 0.1);
  }

  /** What a buddy wears for now: its ring, a skill's aura, ice, stars, wet feet, a dash's streaks. */
  private dress(buddy: Buddy, player: DrawnPlayer, at: Position, now: number, dt: number) {
    const [x, z] = [worldX(at.x), worldZ(at.y)];
    const glow = LOOKS[player.element].glow;
    if (!this.winners.length)
      this.marks.put(x, z, { shape: 'ring', color: buddy.color, size: 0.5, alpha: 0.95 });
    const cast = now - buddy.castAt;
    if (cast < 460 && player.element !== 'ice') this.castFlash(player.element, x, z, cast);

    if (player.boost > 0) {
      const left = player.boost / BOOST_TICKS;
      this.marks.put(x, z, { shape: 'arc', color: '#ffffff', size: 0.68, alpha: 0.5, extra: 1 });
      this.marks.put(x, z, { shape: 'arc', color: glow, size: 0.68, alpha: 1, extra: left });
      this.marks.put(x, z, { shape: 'disc', color: glow, size: 0.95, alpha: 0.55, light: 0.6 });
      this.aura(player.element, x, z, now, dt);
    }
    if (buddy.frozen) {
      const grow = backOut((now - buddy.frozenAt) / 180);
      for (let i = 0; i < 6; i++) {
        const side = (i / 6) * Math.PI * 2 + 0.4;
        const far = 0.3;
        const tall = (0.62 + quirk(i, 3) * 0.5) * grow * (Math.sin(side) < -0.3 ? 1.35 : 0.8);
        this.crystals.put(
          x + Math.cos(side) * far,
          0,
          z + Math.sin(side) * far,
          0.95,
          tall,
          0.2,
          side,
        );
      }
      this.marks.put(x, z, {
        shape: 'flake',
        color: '#ffffff',
        size: 0.72,
        alpha: 0.9,
        extra: 0.3,
      });
    }
    if (player.stunned > 0) {
      for (let i = 0; i < 3; i++) {
        const a = now / 210 + (i / 3) * Math.PI * 2;
        this.particles.show(
          this.spot.set(x + Math.cos(a) * 0.36, 1.32, z - 0.28 + Math.sin(a) * 0.2),
          { shape: 'star', color: '#ffe54a', size: 0.27 },
          Math.sin(now / 160 + i) * 0.4,
        );
      }
    }
    if (player.slowed > 0) {
      this.marks.put(x, z, {
        shape: 'ripple',
        color: '#49b2ff',
        size: 0.66,
        alpha: 0.8 * clamp01(player.slowed / 8),
        extra: now / 90,
      });
      if (Math.random() < dt * 9) this.drops(x, z, 0.5, 1, 0.7);
    }
    if (buddy.rush > 0.05) {
      const back = buddy.facing + Math.PI;
      const [bx, bz] = [Math.sin(back), Math.cos(back)];
      for (let i = 0; i < 3; i++) {
        const side = (i - 1) * 0.26;
        this.ribbons.put(
          x + bx * 0.72 + bz * side,
          0.28 + (i % 2) * 0.34,
          z + bz * 0.72 - bx * side,
          {
            color: i === 1 ? '#ffffff' : glow,
            alpha: buddy.rush * 0.85,
            size: 0.62 + 0.1 * Math.sin(now / 40 + i * 2),
            turn: Math.atan2(-bz, -bx),
            straight: 1,
            thick: 0.75,
          },
        );
      }
    }
  }

  /** The moment a skill is called up: its element breaks out round the buddy. */
  private castFlash(element: Element, x: number, z: number, age: number) {
    const k = clamp01(age / 460);
    const out = 0.25 + ease(k) * 0.75;
    if (element === 'fire' || element === 'water') {
      const n = this.low ? 6 : 10;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + age * 0.004;
        this.flames.put(
          x + Math.cos(a) * out,
          0.16 + arch(k) * 0.34,
          z + Math.sin(a) * out,
          0.2 * (1 - k * 0.75),
          0.95 - k * 0.8,
          element,
          1.5,
        );
      }
    } else if (element === 'lightning') {
      if (k < 0.55)
        this.bolts.put(
          new Vector3(x + 0.6, 5.4, z - 0.8),
          new Vector3(x, 0.9, z),
          7,
          0.42,
          0.055 * (1 - k),
          Math.floor(age / 45) + x,
        );
    } else {
      for (let i = 0; i < 4; i++)
        this.ribbons.put(x, 0.12 + i * 0.3 + k * 0.3, z, {
          color: i % 2 ? '#ffffff' : '#a4eda0',
          alpha: 1 - k ** 2,
          size: out * (0.9 - i * 0.1),
          turn: age * 0.016 + i * 1.7,
          thick: 1.2,
        });
    }
    this.marks.put(x, z, {
      shape: 'ring',
      color: LOOKS[element].glow,
      size: 0.4 + ease(k) * 1.1,
      alpha: 1 - k,
      light: 0.4,
    });
  }

  /** What circles a buddy whose bombs carry its element. */
  private aura(element: Element, x: number, z: number, now: number, dt: number) {
    if (element === 'wind') {
      for (let i = 0; i < 2; i++)
        this.ribbons.put(x, 0.22 + i * 0.42, z, {
          color: i ? '#ffffff' : '#8fe69a',
          alpha: 0.8,
          size: 0.56 - i * 0.08,
          turn: now * 0.011 + i * 2.6,
        });
      if (Math.random() < dt * 4) this.leaves(x, z, 0.4, 1, 1);
      return;
    }
    if (element === 'lightning') {
      const seed = Math.floor(now / 70);
      for (let i = 0; i < 2; i++) {
        const a = quirk(seed, i) * Math.PI * 2;
        this.bolts.put(
          new Vector3(x + Math.cos(a) * 0.45, 0.1, z + Math.sin(a) * 0.45),
          new Vector3(x + Math.cos(a + 1.1) * 0.42, 0.95, z + Math.sin(a + 1.1) * 0.42),
          4,
          0.13,
          0.017,
          seed + i * 9,
        );
      }
      return;
    }
    for (let i = 0; i < 4; i++) {
      const a = now / 260 + (i / 4) * Math.PI * 2;
      this.particles.show(
        this.spot.set(
          x + Math.cos(a) * 0.5,
          0.45 + Math.sin(now / 200 + i * 1.6) * 0.22,
          z + Math.sin(a) * 0.5,
        ),
        element === 'fire'
          ? { shape: 'glow', color: i % 2 ? '#ff7a1f' : '#ffc23d', size: 0.5 }
          : { shape: 'drop', color: i % 2 ? '#4db4f7' : '#a6e2ff', size: 0.19 },
      );
    }
    if (element === 'fire' && Math.random() < dt * 14)
      this.particles.add(
        this.spot.set(x + (Math.random() - 0.5) * 0.7, 0.2, z + (Math.random() - 0.5) * 0.6),
        {
          shape: 'glow',
          color: '#ff8a2a',
          size: 0.26,
          grow: 0.3,
          ms: 520,
          out: { x: 0, y: 1.9, z: 0 },
        },
      );
  }

  // --- bombs ---------------------------------------------------------------------------------

  private bombShape(kind: BombKind, seat: number) {
    const color = this.colors[seat % this.colors.length] as string;
    const key = `${kind}/${color}`;
    let shape = this.bombShapes.get(key);
    if (!shape) {
      shape = bombModel(kind, color);
      this.bombShapes.set(key, shape);
    }
    return { key, shape };
  }

  private retire(bomb: BombMesh) {
    bomb.mesh.visible = false;
    this.spareBombs.push(bomb);
  }

  /** The bombs on screen: the picture's, and the viewer's own the server has not shown yet. */
  private bombsOf({ picture, ghosts, me }: FrameInput): Bomb[] {
    const mine = picture.players[me];
    if (!mine) return [...picture.bombs];
    return [
      ...picture.bombs,
      ...ghosts.map((g) => ({ ...bombFor(mine, g.cell), id: -1, fuse: g.fuse })),
    ];
  }

  private syncBombs(input: FrameInput, bombs: readonly Bomb[]) {
    const { now, dt } = input;
    const seen = new Set<string>();
    let ropes = 0;
    for (const b of this.ended ? [] : bombs) {
      const ghostKey = `ghost${cellKey(b)}`;
      const key = b.id < 0 ? ghostKey : `${b.id}`;
      const [x, z] = [midX(b.x), midZ(b.y)];
      let bomb = this.bombs.get(key);
      const ghost = this.bombs.get(ghostKey);
      if (!bomb && ghost && b.id >= 0) {
        // The server has confirmed the viewer's own.
        bomb = ghost;
        this.bombs.delete(ghostKey);
        this.bombs.set(key, bomb);
      }
      if (!bomb) {
        bomb = this.spareBombs.pop() ?? this.makeBomb();
        // One already burning when first seen (a reconnect) does not drop in.
        const fresh = b.fuse > FUSE_TICKS - 8;
        Object.assign(bomb, {
          fuse: b.fuse,
          bornAt: fresh ? now : -1e9,
          sparkAt: now,
          frozenAt: 0,
        });
        bomb.shape = '';
        bomb.mesh.position.set(x, 0, z);
        bomb.mesh.rotation.y = quirk(cellKey(b), 7) * 1.2 - 0.6;
        bomb.mesh.visible = true;
        this.bombs.set(key, bomb);
        if (fresh) {
          const owner = this.buddies[b.owner];
          if (owner) owner.placedAt = now;
          this.onEvent({ kind: 'place', x: x / HALF_W });
        }
      }
      seen.add(key);
      const { key: look, shape } = this.bombShape(b.kind, b.owner);
      if (bomb.shape !== look) {
        bomb.shape = look;
        bomb.mesh.geometry = shape;
      }
      const at = bomb.mesh.position;
      const glide = 1 - Math.exp(-dt * 13);
      at.x += (x - at.x) * glide;
      at.z += (z - at.z) * glide;
      const frozen = b.frozen > 0;
      if (frozen && !bomb.frozenAt) bomb.frozenAt = now;
      if (!frozen && bomb.frozenAt) {
        bomb.frozenAt = 0;
        this.shatter(at.x, at.z);
      }
      if (!frozen) bomb.fuse -= (dt * 1000) / 50;
      bomb.fuse += (b.fuse - bomb.fuse) * Math.min(1, dt * 9);
      const left = clamp01(bomb.fuse / FUSE_TICKS);
      const { wide, tall, glow } = bombAt(left, now - bomb.bornAt);
      bomb.mesh.scale.set(wide, tall, wide);
      const [edge] = BLAST_COLORS[b.kind];
      if (frozen) bomb.mesh.material.emissive.set('#3b8fb5');
      else bomb.mesh.material.emissive.set(edge).multiplyScalar(Math.max(0, glow) * 0.95);
      this.shadow(at.x, at.z, 0.42 * wide);
      ropes = this.layFuse(bomb, left, ropes, now, frozen);
      if (b.kind !== 'plain') this.trim(b.kind, at.x, at.z, now);
      if (frozen) {
        const grow = backOut((now - bomb.frozenAt) / 180);
        for (let i = 0; i < 5; i++) {
          const side = (i / 5) * Math.PI * 2 + 0.7;
          this.crystals.put(
            at.x + Math.cos(side) * 0.31,
            0,
            at.z + Math.sin(side) * 0.31,
            0.85,
            (0.42 + quirk(i, 5) * 0.4) * grow,
            0.26,
            side,
          );
        }
      }
    }
    this.laid(this.fuses, ropes);
    for (const [key, bomb] of this.bombs) {
      if (seen.has(key)) continue;
      if (this.ended) this.puff(bomb.mesh.position.x, bomb.mesh.position.z, '#ffffff', 5, 0.8);
      this.retire(bomb);
      this.bombs.delete(key);
    }
  }

  private makeBomb(): BombMesh {
    const material = new MeshLambertMaterial({ vertexColors: true });
    const mesh = new Mesh(this.bombShape('plain', 0).shape, material);
    this.scene.add(mesh);
    return { mesh, bornAt: 0, fuse: 0, frozenAt: 0, sparkAt: 0, shape: '' };
  }

  /** What tells an element's bomb from afar. */
  private trim(kind: BombKind, x: number, z: number, now: number) {
    const [edge] = BLAST_COLORS[kind];
    this.marks.put(x, z, { shape: 'disc', color: edge, size: 0.85, alpha: 0.6, light: 0.3 });
    if (kind === 'wind')
      this.ribbons.put(x, 0.36, z, {
        color: '#ffffff',
        alpha: 0.85,
        size: 0.52,
        turn: now * 0.012,
      });
    else if (kind === 'lightning') {
      const seed = Math.floor(now / 90) + x;
      const a = quirk(seed, 1) * Math.PI * 2;
      this.bolts.put(
        new Vector3(x + Math.cos(a) * 0.36, 0.3, z + Math.sin(a) * 0.36),
        new Vector3(x + Math.cos(a + 1.4) * 0.38, 0.62, z + Math.sin(a + 1.4) * 0.38),
        3,
        0.12,
        0.016,
        seed,
      );
    } else if (kind === 'fire')
      this.flames.put(
        x + Math.sin(now / 130) * 0.03,
        0.9 + Math.sin(now / 70) * 0.03,
        z,
        0.13,
        0.7,
        'fire',
        1.7,
      );
    else if (kind === 'water')
      this.marks.put(x, z, {
        shape: 'ripple',
        color: '#bfeaff',
        size: 0.62,
        alpha: 0.7,
        extra: now / 110,
      });
  }

  /** What is left of a bomb's fuse, with the spark eating it from the tip. */
  private layFuse(bomb: BombMesh, left: number, from: number, now: number, frozen: boolean) {
    let n = from;
    const { mesh } = bomb;
    const until = left * FUSE_PARTS;
    const tip = new Vector3();
    mesh.matrixWorld.compose(mesh.position, mesh.quaternion, mesh.scale);
    for (let i = 0; i < Math.max(1, Math.ceil(until)) && n < MOST_BOMBS * FUSE_PARTS; i++) {
      const a = FUSE[i] as Vector3;
      const b = (FUSE[i + 1] as Vector3).clone();
      if (i + 1 > until) b.lerpVectors(a, b, Math.max(0.05, until - i));
      tip.copy(b);
      const long = a.distanceTo(b);
      this.quat.setFromUnitVectors(this.up, b.clone().sub(a).normalize());
      this.scratch
        .compose(b.add(a).multiplyScalar(0.5), this.quat, this.bulk.set(1, long * 1.12, 1))
        .premultiply(mesh.matrixWorld);
      this.fuses.setMatrixAt(n++, this.scratch);
    }
    if (frozen) return n;
    tip.applyMatrix4(mesh.matrixWorld);
    this.particles.show(tip, {
      shape: 'glow',
      color: '#ffd873',
      size: 0.5 + 0.16 * Math.sin(now / 23 + mesh.id),
    });
    if (now < bomb.sparkAt) return n;
    bomb.sparkAt = now + (this.low ? 160 : 55);
    const angle = Math.random() * Math.PI * 2;
    this.particles.add(tip, {
      shape: 'glow',
      color: '#ff9a3c',
      size: 0.13 + Math.random() * 0.08,
      ms: 260,
      out: { x: Math.cos(angle) * 1.1, y: 1 + Math.random() * 1.2, z: Math.sin(angle) * 1.1 },
      gravity: 7,
    });
    return n;
  }

  // --- blasts and skills ---------------------------------------------------------------------

  private syncShows(picture: Picture, now: number) {
    for (const blast of picture.blasts) {
      if (this.shows.has(blast.id)) continue;
      const span =
        blast.kind === 'frost' || blast.kind === 'gust' ? FLASH_TICKS[blast.kind] : BLAST_TICKS;
      const show: Show = {
        kind: blast.kind,
        start: now - Math.max(0, span - blast.left) * 50,
        x: midX(blast.x),
        z: midZ(blast.y),
        cells: blast.cells.map((c) => ({
          x: midX(c.x),
          z: midZ(c.y),
          steps: Math.abs(c.x - blast.x) + Math.abs(c.y - blast.y),
          id: cellKey(c),
          done: false,
        })),
      };
      this.shows.set(blast.id, show);
      this.openShow(show, blast, now);
    }
    const lit: Show[] = [];
    for (const [id, show] of this.shows) {
      const age = now - show.start;
      // Kept a while after it has played, as the server may still list it.
      if (age > SHOW_MS[show.kind] + 1500) this.shows.delete(id);
      if (age > SHOW_MS[show.kind]) continue;
      if (show.kind === 'frost') this.playFrost(show, age);
      else if (show.kind === 'gust') this.playGust(show, age, now);
      else {
        lit.push(show);
        if (show.kind === 'lightning') this.playLightning(show, age, now);
        else if (show.kind === 'wind') this.playWind(show, age, now);
        else this.playBurst(show, show.kind, age, now);
      }
    }
    lit.sort((a, b) => b.start - a.start);
    this.lights.forEach((light, i) => {
      const show = lit[i];
      const life = show ? clamp01(1 - (now - show.start) / BLAST_MS) : 0;
      if (show) {
        light.position.set(show.x, 1.2, show.z);
        light.color.set(BLAST_COLORS[show.kind][0]);
      }
      light.intensity = 13 * life ** 1.5;
    });
  }

  /** The first frame of a blast or a flash: a pop, a ring and what flies off. */
  private openShow(show: Show, blast: DrawnBlast, now: number) {
    const { kind, x, z, cells } = show;
    const [edge, core] = BLAST_COLORS[kind];
    this.onEvent({ kind: 'blast', x: x / HALF_W, what: kind });
    if (kind === 'frost') {
      for (const c of cells) this.flakes(c.x, c.z, 0.4, 2, 1.3);
      this.rings.push({ x, z, at: now, color: '#ffffff' });
      return;
    }
    if (kind === 'gust') {
      for (const c of cells) this.leaves(c.x, c.z, 0.4, 4, 2.4);
      this.wheelSpeed = 22;
      return;
    }
    const wet = kind === 'water';
    for (const c of cells) {
      if (kind !== 'wind') this.scars.set(c.id, { x: c.x, z: c.z, at: now, wet });
      if (wet) this.drops(c.x, c.z, 0.35, 3, 2.2);
      else if (kind === 'wind') this.leaves(c.x, c.z, 0.35, 3, 2.6);
      else if (!this.low) this.sparks(c.x, c.z, 0.4, 2, 4.2, [core, edge]);
    }
    if (blast.left < BLAST_TICKS * 0.5) return;
    this.rings.push({ x, z, at: now, color: kind === 'water' ? '#dff5ff' : core });
    this.sparks(x, z, 0.5, 12, 6.4, [core, edge, '#ffffff']);
    if (kind === 'fire')
      this.spray(x, 0.5, z, 12, 3.4, 5, (i) => ({
        shape: 'glow',
        color: i % 2 ? '#ff5a1f' : '#ffc23d',
        size: 0.3,
        grow: 0.3,
        ms: 900 + Math.random() * 400,
        gravity: 3.4,
        drag: 1.1,
      }));
    this.particles.add(this.spot.set(x, 0.6, z), {
      shape: 'dust',
      color: kind === 'plain' || kind === 'fire' ? '#fff6d8' : '#ffffff',
      size: 2.6,
      grow: 1.7,
      ms: 130,
      opacity: 0.9,
    });
    this.shake = Math.max(this.shake, kind === 'fire' ? 0.3 : 0.22);
    if (kind === 'wind') this.wheelSpeed = 16;
  }

  /** Fire, or water breaking over the cells: the same body in other colours and proportions. */
  private playBurst(show: Show, kind: 'plain' | 'fire' | 'water', age: number, now: number) {
    const wet = kind === 'water';
    for (const cell of show.cells) {
      const at = flameAt(age, cell.steps);
      if (!at) continue;
      const { x, z, id } = cell;
      this.marks.put(x, z, {
        shape: 'tile',
        color: wet ? '#2f8ff0' : at.heat > 0.6 ? '#ffb43a' : BLAST_COLORS[kind][0],
        size: 0.52,
        alpha: 0.35 + 0.6 * at.heat,
        light: wet ? 0 : 0.35,
      });
      if (wet)
        this.marks.put(x, z, {
          shape: 'ripple',
          color: '#ffffff',
          size: 0.55,
          alpha: 0.75 * at.heat,
          extra: age / 40 + id,
        });
      const flicker = (lane: number) => 1 + wobble(now * 0.8, id + lane) * 0.09;
      const middle = cell.steps === 0;
      const core = (middle ? 0.5 : 0.42) * at.size * flicker(0);
      // Water stands up in a column and falls back; fire rises as it goes out.
      const tall = wet
        ? (middle ? 2 : 1.25) * (0.4 + arch(age / BLAST_MS) * 0.8)
        : middle
          ? 1.25
          : 1;
      this.flames.put(x, wet ? 0.2 : 0.26 + at.rise, z, core, at.heat + 0.08, kind, tall);
      for (let i = 0; i < 4; i++) {
        const angle = quirk(id, i) * 1.2 + (i / 4) * Math.PI * 2 + age * 0.0012;
        const far = (0.27 + quirk(id, i + 4) * 0.06) * (0.35 + 0.65 * at.size);
        this.flames.put(
          x + Math.cos(angle) * far,
          (wet ? 0.1 : 0.2 + at.rise * 1.6) + quirk(id, i + 8) * 0.34,
          z + Math.sin(angle) * far,
          (0.2 + quirk(id, i + 12) * 0.09) * at.size * flicker(i + 1),
          at.heat - (wet ? -0.05 : 0.1) - quirk(id, i + 16) * 0.12,
          kind,
        );
      }
      if (cell.done || age < BLAST_MS * 0.74) continue;
      cell.done = true;
      this.puff(x, z, wet ? '#d6f0ff' : '#6b5a52', wet ? 1 : 2, 0.5, 0.5);
    }
  }

  private playLightning(show: Show, age: number, now: number) {
    const seed = Math.floor(now / 42);
    const reached = show.cells.filter((c) => flameAt(age, c.steps));
    const fade = clamp01((BLAST_MS - age) / 180);
    for (const cell of reached) {
      const flash = 0.6 + 0.4 * quirk(seed, cell.id);
      this.marks.put(cell.x, cell.z, {
        shape: 'tile',
        color: '#ffe23a',
        size: 0.52,
        alpha: 0.85 * flash * fade,
        light: 0.25,
      });
      this.flames.put(
        cell.x,
        0.22,
        cell.z,
        (cell.steps ? 0.2 : 0.4) * fade * (0.8 + flash * 0.4),
        0.95 * fade,
        'lightning',
      );
      const a = quirk(seed, cell.id + 3) * Math.PI * 2;
      this.bolts.put(
        new Vector3(cell.x, 0.15, cell.z),
        new Vector3(cell.x + Math.cos(a) * 0.4, 0.9, cell.z + Math.sin(a) * 0.4),
        3,
        0.16,
        0.02 * fade,
        seed + cell.id,
      );
    }
    const ends = [...reached].sort((a, b) => a.x + a.z - b.x - b.z);
    const [from, to] = [ends[0], ends[ends.length - 1]];
    if (from && to && from !== to)
      for (let i = 0; i < 2; i++)
        this.bolts.put(
          new Vector3(from.x, 0.4, from.z),
          new Vector3(to.x, 0.4, to.z),
          Math.max(4, ends.length * 2),
          0.3,
          (i ? 0.03 : 0.055) * fade,
          seed + i * 31,
        );
    if (age < 260)
      for (let i = 0; i < 2; i++)
        this.bolts.put(
          new Vector3(show.x + 1 - i * 2.2, 7, show.z - 1.6),
          new Vector3(show.x, 0.2, show.z),
          9,
          0.5,
          (i ? 0.04 : 0.085) * (1 - age / 420),
          seed + i * 17,
        );
  }

  private playWind(show: Show, age: number, now: number) {
    for (const cell of show.cells) {
      const at = flameAt(age, cell.steps);
      if (!at) continue;
      this.marks.put(cell.x, cell.z, {
        shape: 'tile',
        color: '#c9f7c0',
        size: 0.52,
        alpha: 0.8 * at.heat,
        light: 0.2,
      });
      const k = clamp01(at.heat * 1.5);
      for (let i = 0; i < 4; i++)
        this.ribbons.put(cell.x, 0.08 + i * 0.2 + at.rise, cell.z, {
          color: i % 2 ? '#ffffff' : '#4fc46e',
          alpha: k,
          size: (0.34 + i * 0.09) * at.size * (cell.steps ? 1 : 1.25),
          turn: now * 0.02 + i * 1.5 + cell.id,
          thick: 1.7,
        });
      this.flames.put(cell.x, 0.16, cell.z, 0.24 * at.size, at.heat, 'wind', 0.9);
    }
  }

  private playFrost(show: Show, age: number) {
    const fade = clamp01((FROST_MS - age) / 350);
    for (const cell of show.cells) {
      const k = crystalAt(age, cell.steps);
      const { x, z, id } = cell;
      if (age > cell.steps * 55) {
        this.marks.put(x, z, { shape: 'tile', color: '#d8f5ff', size: 0.52, alpha: 0.72 * fade });
        this.marks.put(x, z, {
          shape: 'flake',
          color: '#5fbbe6',
          size: 0.46,
          alpha: 0.85 * fade,
          extra: id,
        });
      }
      if (!cell.steps || k <= 0) continue;
      for (let i = 0; i < 4; i++) {
        const side = quirk(id, i) * 0.9 + (i / 4) * Math.PI * 2;
        const far = i ? 0.26 : 0.05;
        this.crystals.put(
          x + Math.cos(side) * far,
          -0.05,
          z + Math.sin(side) * far,
          (i ? 0.6 : 0.95) + quirk(id, i + 4) * 0.2,
          (i ? 0.4 : 0.8) * (0.8 + quirk(id, i + 8) * 0.45) * k,
          i ? 0.42 : 0.08,
          side,
        );
      }
      if (cell.done || age < FROST_MS * 0.76) continue;
      cell.done = true;
      if (!this.low)
        this.debris.burst(x, z, { colors: ['#bfeeff', '#ffffff'], count: 3, speed: 1.6 });
    }
  }

  /** A gust: streaks racing away from the caster and curls rolling at their head. */
  private playGust(show: Show, age: number, now: number) {
    const far = show.cells.reduce((n, c) => Math.max(n, c.steps), 0);
    const tip = show.cells.find((c) => c.steps === far);
    if (!tip) return;
    const [dx, dz] = [Math.sign(tip.x - show.x), Math.sign(tip.z - show.z)];
    const turn = Math.atan2(dz, dx);
    const k = age / GUST_MS;
    const fade = 1 - smooth((k - 0.45) / 0.55);
    for (const cell of show.cells)
      this.marks.put(cell.x, cell.z, {
        shape: 'tile',
        color: '#e2ffe0',
        size: 0.5,
        alpha: 0.5 * fade,
        light: 0.3,
      });
    for (let i = 0; i < 9; i++) {
      const lane = (quirk(i, 1) - 0.5) * 0.85;
      const u = (k * 2.1 + quirk(i, 2)) % 1;
      const along = 0.3 + u * (far + 0.1);
      this.ribbons.put(
        show.x + dx * along - dz * lane,
        0.18 + quirk(i, 3) * 0.75,
        show.z + dz * along + dx * lane,
        {
          color: i % 3 ? '#ffffff' : '#8fe69a',
          alpha: fade * Math.sin(u * Math.PI),
          size: 0.5 + quirk(i, 4) * 0.4,
          turn,
          straight: 1,
          thick: 1,
        },
      );
    }
    const head = Math.min(far, 0.5 + ease(k * 1.6) * far);
    for (let i = 0; i < 3; i++)
      this.ribbons.put(
        show.x + dx * (head - i * 0.35),
        0.2 + i * 0.26,
        show.z + dz * (head - i * 0.35),
        {
          color: i % 2 ? '#ffffff' : '#a4eda0',
          alpha: fade,
          size: 0.42 + i * 0.05,
          turn: now * 0.021 + i * 2,
          thick: 1.6,
        },
      );
  }

  /** A lightning bomb's jump from where it went off to who it reached. */
  private syncZaps(picture: Picture, now: number) {
    for (const zap of picture.zaps) {
      const target = this.buddies[zap.to]?.rig.group.position;
      const age = picture.tick - zap.at;
      if (!target || age > 10) continue;
      const key = `${zap.at}:${zap.to}`;
      if (!this.zaps.has(key)) {
        this.zaps.add(key);
        this.sparks(target.x, target.z, 0.7, 10, 3.6, ['#fff7b0', '#ffe03a']);
        this.onEvent({ kind: 'zap', x: target.x / HALF_W });
      }
      const from = new Vector3(midX(zap.from.x), 0.5, midZ(zap.from.y));
      const to = new Vector3(target.x, 0.7, target.z);
      const seed = Math.floor(now / 42);
      for (let i = 0; i < 2; i++)
        this.bolts.put(
          from,
          to,
          7,
          0.32,
          (i ? 0.03 : 0.055) * clamp01(1 - age / 10),
          seed + i * 13,
        );
    }
  }

  /** Burnt and wet grass that fades away, and the rings that run out from a blast. */
  private layScars(now: number) {
    for (const [key, s] of this.scars) {
      const k = (now - s.at) / (s.wet ? 2600 : SCORCH_MS);
      if (k > 1) this.scars.delete(key);
      else
        this.marks.put(s.x, s.z, {
          shape: 'disc',
          color: s.wet ? '#2a7fc0' : '#2a1c10',
          size: 0.72,
          alpha: (s.wet ? 0.5 : 0.66) * (1 - k ** 2) * clamp01((now - s.at) / 200),
        });
    }
    while (this.rings[0] && now - this.rings[0].at > 420) this.rings.shift();
    for (const ring of this.rings) {
      const k = (now - ring.at) / 420;
      this.marks.put(ring.x, ring.z, {
        shape: 'ring',
        color: ring.color,
        size: 0.5 + ease(k) * 2.8,
        alpha: 0.75 * (1 - k),
        light: 0.5,
      });
    }
  }

  // --- pickups -------------------------------------------------------------------------------

  private syncItems(picture: Picture, now: number) {
    const seen = new Set<number>();
    const counts: Record<ItemKind, number> = { heal: 0, range: 0, bomb: 0, speed: 0 };
    for (const item of picture.items) {
      seen.add(item.id);
      let known = this.itemsSeen.get(item.id);
      if (!known) {
        known = { kind: item.kind, cell: { x: item.x, y: item.y }, bornAt: now };
        this.itemsSeen.set(item.id, known);
      }
      const age = now - known.bornAt;
      const [x, z] = [midX(item.x), midZ(item.y)];
      const { color } = ITEM_LOOKS[item.kind];
      const up = age < 420 ? arch(age / 420) * 0.9 : 0;
      this.marks.put(x, z, { shape: 'disc', color: '#ffffff', size: 0.62, alpha: 0.75 });
      this.marks.put(x, z, {
        shape: 'ring',
        color,
        size: 0.42 + Math.sin(now / 260 + item.id) * 0.02,
        alpha: 0.95,
      });
      const n = counts[item.kind]++;
      if (n >= MOST_ITEMS) continue;
      // Turned up to face the camera, swaying rather than spinning so it always reads.
      this.quat.copy(this.camera.quaternion);
      const sway = new Quaternion().setFromAxisAngle(this.up, Math.sin(now / 520 + item.id) * 0.5);
      this.scratch.compose(
        this.spot.set(x, 0.46 + up + Math.sin(now / 300 + item.id) * 0.06, z),
        this.quat.multiply(sway),
        this.bulk.setScalar(1.12 * backOut(age / 380)),
      );
      this.items[item.kind].setMatrixAt(n, this.scratch);
    }
    for (const kind of Object.keys(counts) as ItemKind[])
      this.laid(this.items[kind], Math.min(MOST_ITEMS, counts[kind]));
    for (const [id, { kind, cell }] of this.itemsSeen) {
      if (seen.has(id)) continue;
      this.itemsSeen.delete(id);
      const [x, z] = [midX(cell.x), midZ(cell.y)];
      const taker = picture.players.find((p) => {
        const at = cellOf(p);
        return p.out === null && Math.abs(at.x - cell.x) + Math.abs(at.y - cell.y) <= 1;
      });
      if (!taker || picture.rows[cell.y]?.[cell.x] === 'x') {
        this.puff(x, z, '#ffffff', 3, 0.8);
        continue;
      }
      const { color } = ITEM_LOOKS[kind];
      this.sparks(x, z, 0.6, 8, 2.6, [color, '#ffffff']);
      this.spray(x, 0.5, z, 5, 1.2, 3, () => ({
        shape: 'star',
        color,
        size: 0.2,
        ms: 620,
        gravity: 3,
      }));
      this.onEvent({ kind: 'gain', x: x / HALF_W, seat: taker.seat, item: kind });
    }
  }

  // --- the garden itself ---------------------------------------------------------------------

  /** Pinwheels that spin (faster in a gust), butterflies, drifting petals, and the winner's shower of them. */
  private syncAmbience({ picture, me, now, dt }: FrameInput) {
    this.wheelSpeed += (1.6 - this.wheelSpeed) * Math.min(1, dt * 0.9);
    this.wheel += this.wheelSpeed * (0.8 + 0.4 * Math.sin(now / 1700)) * dt;
    PINWHEELS.forEach(([x, y, z], i) => {
      this.quat.setFromEuler(this.euler.set(-0.35, i === 0 ? 0.35 : -0.35, -this.wheel - i, 'YXZ'));
      this.scratch.compose(this.spot.set(x, y, z), this.quat, this.bulk.setScalar(1.15));
      this.pinwheels.setMatrixAt(i, this.scratch);
    });
    this.laid(this.pinwheels, PINWHEELS.length);

    const flying = this.low || this.calm ? 0 : 3;
    for (let i = 0; i < flying; i++) {
      const t = now / 1000 + i * 40;
      const x =
        (i % 2 ? 1 : -1) * (HALF_W + 2.4) + Math.sin(t * 0.31) * 1.8 + Math.sin(t * 1.3) * 0.3;
      const z = Math.sin(t * 0.23 + i) * 3.4 + Math.cos(t * 1.1) * 0.3;
      const y = 1 + Math.sin(t * 1.7) * 0.25;
      const facing = Math.sin(t * 0.4) * 2.4;
      const flap = Math.sin(now / 48 + i) * 0.95 + 0.25;
      for (const side of [0, 1]) {
        this.quat.setFromEuler(this.euler.set(0, facing + (side ? Math.PI : 0), flap, 'YXZ'));
        this.scratch.compose(this.spot.set(x, y, z), this.quat, this.bulk.setScalar(1.35));
        this.wings.setMatrixAt(i * 2 + side, this.scratch);
      }
    }
    this.laid(this.wings, flying * 2);
    if (flying && Math.random() < dt * 1.4)
      this.particles.add(
        this.spot.set((Math.random() - 0.75) * 22, 2.4, (Math.random() - 0.6) * 12),
        {
          shape: 'leaf',
          color: Math.random() < 0.6 ? '#ffc2d8' : '#fff0f5',
          size: 0.16,
          ms: 4200,
          opacity: 0.95,
          out: { x: 1.1, y: -0.35, z: 0.35 },
          spin: 0.6,
        },
      );

    const own = this.buddies[me];
    if (own && own.outAt === null && !this.winners.length && !this.splash) {
      const begins = 1 - clamp01((picture.tick - picture.startAt - COUNTDOWN_TICKS) / 20);
      const beat = (now % 900) / 900;
      const { x, z } = own.rig.group.position;
      this.marks.put(x, z, { shape: 'ring', color: '#ffffff', size: 0.58, alpha: 0.9 });
      this.marks.put(x, z, {
        shape: 'ring',
        color: '#ffffff',
        size: 0.56 + ease(beat) * 0.9,
        alpha: (1 - beat) * begins,
      });
    }
    if (!this.winners.length || now < this.confettiAt || now - this.wonAt > 2800) return;
    this.confettiAt = now + (this.low ? 160 : 60);
    for (const seat of this.winners) {
      const at = this.buddies[seat]?.rig.group.position;
      if (!at) continue;
      for (let i = 0; i < 4; i++)
        this.particles.add(
          this.spot.set(
            at.x + (Math.random() - 0.5) * 4,
            3 + Math.random(),
            at.z + (Math.random() - 0.5) * 3,
          ),
          {
            shape: i % 2 ? 'leaf' : 'scrap',
            color: ['#ff9cc0', '#ffd23d', '#ffffff', ...this.colors][
              Math.floor(Math.random() * 7)
            ] as string,
            size: 0.18,
            ms: 2200,
            out: { x: (Math.random() - 0.5) * 1.6, y: 0.6, z: (Math.random() - 0.5) * 1.6 },
            gravity: 2.2,
            drag: 1.1,
          },
        );
    }
  }

  /** Draws a moment of a Match by itself, for the Hub's art: from closer and to the right of the picture. */
  stage(state: State) {
    const tick = state.startAt + COUNTDOWN_TICKS + 200;
    const picture: Picture = {
      ...state,
      tick,
      players: state.players.map((p) => ({ ...p, walking: p.move !== 'none' })),
    };
    this.camera.setViewOffset(
      this.width,
      this.height,
      -this.width * 0.175,
      this.height * 0.02,
      this.width,
      this.height,
    );
    this.distance *= 0.78;
    this.splash = true;
    for (let i = 0; i <= 14; i++) {
      const players = picture.players.map((p) => {
        const back = (14 - i) * 0.05;
        const { dx, dy } = p.move === 'none' ? { dx: 0, dy: 0 } : DELTA[p.move];
        return { ...p, x: p.x - dx * back, y: p.y - dy * back };
      });
      this.draw({
        picture: { ...picture, players, blasts: i < 6 ? [] : picture.blasts },
        me: -1,
        mine: null,
        held: 'none',
        ghosts: [],
        serverTick: tick,
        now: 4000 + i * 16,
        dt: 0.016,
      });
    }
  }

  private layers() {
    return [this.marks, this.flames, this.crystals, this.ribbons, this.bolts, this.bars];
  }

  /** Draws the empty garden, before any snapshot has come. */
  idle() {
    for (const layer of this.layers()) layer.begin();
    for (const layer of this.layers()) layer.end();
    this.renderer.render(this.scene, this.camera);
  }

  /** Draws one frame. */
  draw(input: FrameInput) {
    const { dt, now, picture } = input;
    for (const layer of this.layers()) layer.begin();
    this.flames.setTime(now);
    this.particles.update(dt);
    const bombs = this.bombsOf(input);
    this.layScars(now);
    this.warn(input, bombs);
    this.syncTiles(picture, now);
    this.syncItems(picture, now);
    this.syncBombs(input, bombs);
    this.syncShows(picture, now);
    this.syncAmbience(input);
    this.moveCamera(input);
    this.syncBuddies(input);
    this.syncZaps(picture, now);
    this.debris.update(dt);
    this.particles.end();
    for (const layer of this.layers()) layer.end();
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
