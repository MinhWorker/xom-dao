/**
 * The pond in Three.js: a full-moon night in the Mid-Autumn festival, built from primitives in
 * code (no model files). `PondView.draw` takes one frame's fish and lines and moves everything to
 * match; `happen` adds the splashes, hops and sparks of what has just happened on a line.
 */
import {
  CircleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  FrontSide,
  Group,
  HemisphereLight,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  type Object3D,
  PerspectiveCamera,
  Quaternion,
  Scene,
  type Texture,
  Vector3,
  WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import {
  FISH_KINDS,
  type Fish,
  type FishKind,
  jettyOf,
  KINDS,
  type Kind,
  onWater,
  POND,
  REACH,
} from '../server/game/model.js';
import { bedTexture, lampTexture, skyTexture, waveTexture } from './art.js';
import { Marks, Shoal, Strings, waterMaterial } from './fx.js';
import {
  BURST_MS,
  backOut,
  castAt,
  clamp01,
  ease,
  floatAt,
  follow,
  hop,
  lerp,
  REEL_MS,
  reelAt,
  rodAt,
  smooth,
} from './motion.js';
import { Particles } from './particles.js';
import {
  anglerModel,
  basketAt,
  basketModel,
  DECK_Y,
  fishModel,
  floatModel,
  JOINTS,
  LIGHTS,
  LOTUS,
  lotusModel,
  quirk,
  SILK,
  sandalModel,
  shoreModel,
  silkModel,
  skyModel,
  starAt,
  starModel,
} from './pieces.js';
import type { LineEvent, ShownLine } from './present.js';
import { TICK_MS } from './sync.js';

/** One colour per seat; each also has its own headdress (`pieces.ts`). */
export const SEAT_COLORS = ['#ef5a41', '#4a9bf0', '#f5b92e', '#4fbf6b'] as const;
const colorOf = (seat: number) => SEAT_COLORS[seat % SEAT_COLORS.length] as string;

/** How long each fish is drawn, nose to the root of its tail (m). */
const LENGTH: Record<FishKind, number> = { gold: 1.42, carp: 1.32, perch: 1.06, fry: 0.74 };
/** Camera pitch above the water, radians. */
const PITCH = MathUtils.degToRad(47);
const ANGLER_SCALE = 1.42;
const ROD = 2.05;
/** How far the float hangs under the rod's tip with the line in. */
const HANG = 0.8;
/** The camera's way in as a Match opens, and out to the winner as it ends (ms). */
export const OPENING_MS = 2600;
const ROD_POINTS = 9;
const LINE_POINTS = 14;
const SPARKS: Record<FishKind, readonly string[]> = {
  gold: ['#fff3b0', '#ffc93c', '#ffffff'],
  carp: ['#ffd9c4', '#ff8a5c', '#ffffff'],
  perch: ['#e9efb4', '#b6e07a', '#ffffff'],
  fry: ['#d6ecfa', '#ffffff'],
};
const PAPER = ['#ff5a4a', '#ffc93c', '#6cc8ff', '#8ee07a', '#ff9ad0'];

interface FishView {
  kind: FishKind;
  /** When it came up from the deep. */
  born: number;
  stroke: number;
  curl: number;
  wide: number;
  y: number;
  deep: number;
  dir: number;
  x: number;
  z: number;
  /** How far its mouth is drawn to the float, 0 to 1. */
  near: number;
  tick: number;
}

interface Angler {
  group: Group;
  lean: Group;
  head: Mesh;
  arms: [Mesh, Mesh];
  yaw: number;
  lift: number;
  bend: number;
  tip: Vector3;
  float: Vector3;
  sandal: Mesh;
  caughtAt: number;
  missAt: number;
  /** What it caught last, on show in the basket. */
  basket: FishKind[];
  /** When a bite last threw up water. */
  churnAt: number;
}

interface Ripple {
  x: number;
  z: number;
  born: number;
  life: number;
  size: number;
  alpha: number;
}

/** What `draw` needs for one frame. */
export interface DrawInput {
  fish: Fish[];
  lines: readonly ShownLine[];
  /** The viewer's seat, or -1. */
  me: number;
  /** Whether the viewer may cast now (shows how far they reach). */
  canCast: boolean;
  now: number;
  dt: number;
  /** How long ago the Match opened (ms). */
  opened: number;
}

export class PondView {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(36, 1, 0.5, 90);
  private readonly painted = new MeshLambertMaterial({ vertexColors: true, side: DoubleSide });
  private readonly solid = new MeshLambertMaterial({ vertexColors: true, side: FrontSide });
  private readonly shining = new MeshBasicMaterial({ vertexColors: true, side: DoubleSide });
  private readonly waves: Texture = waveTexture();
  private readonly lamps: Texture = lampTexture();
  private readonly water: Mesh;
  private readonly under = new Marks();
  private readonly over = new Marks();
  private readonly shoal: Shoal;
  private readonly strings = new Strings();
  private readonly particles = new Particles();
  private readonly fishShapes = Object.fromEntries(
    FISH_KINDS.map((kind) => [kind, fishModel(kind)]),
  ) as Record<FishKind, ReturnType<typeof fishModel>>;
  private readonly sandalShape = sandalModel();
  private readonly lotuses: InstancedMesh;
  private readonly stars: InstancedMesh;
  private readonly baskets: InstancedMesh;
  private readonly floats: InstancedMesh;
  private readonly sky: InstancedMesh;
  private shore: Mesh | null = null;
  private readonly fishes = new Map<number, FishView>();
  private readonly anglers: Angler[] = [];
  private readonly ripples: Ripple[] = [];
  private aimed: { x: number; z: number } | null = null;
  private aimShown = 0;
  private reachShown = 0;
  private winners: number[] = [];
  private endedAt = Number.POSITIVE_INFINITY;
  private confettiAt = 0;
  private kick = 0;
  private count = 0;
  private width = 1;
  private height = 1;
  private ratio: number;
  private slow = 0;
  private low = false;
  private staged = false;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  /** Where the camera stands and looks when nothing is going on. */
  private readonly home = { eye: new Vector3(0, 12, 12), look: new Vector3() };
  /** Metres across one CSS pixel at the pond. */
  private pixel = 0.02;
  private readonly m = new Matrix4();
  private readonly m2 = new Matrix4();
  private readonly q = new Quaternion();
  private readonly v = new Vector3();
  private readonly w = new Vector3();
  private readonly up = new Vector3(0, 1, 0);
  private readonly path = Array.from({ length: LINE_POINTS }, () => new Vector3());

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.ratio = Math.min(devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.ratio);
    this.scene.background = new Color('#0b1c2c');

    this.scene.add(new HemisphereLight(LIGHTS.sky, LIGHTS.ground, LIGHTS.ambient));
    for (const { color, power, from } of [LIGHTS.moon, LIGHTS.lamps]) {
      const light = new DirectionalLight(color, power);
      light.position.set(from[0], from[1], from[2]);
      this.scene.add(light);
    }

    const bed = new Mesh(
      new CircleGeometry(1, 72).rotateX(-Math.PI / 2),
      new MeshBasicMaterial({ map: bedTexture() }),
    );
    bed.scale.set(POND.rx + 0.3, 1, POND.rz + 0.3);
    bed.position.y = -0.45;
    this.water = new Mesh(
      new CircleGeometry(1, 72).rotateX(-Math.PI / 2),
      waterMaterial(this.waves, this.lamps, false),
    );
    this.water.scale.set(POND.rx + 0.02, 1, POND.rz + 0.02);
    this.shoal = new Shoal(this.fishShapes);

    this.lotuses = this.instanced(lotusModel(), this.shining, LOTUS.length);
    this.stars = this.instanced(starModel(), this.shining, SEAT_COLORS.length);
    this.baskets = this.instanced(basketModel(), this.painted, SEAT_COLORS.length);
    this.floats = this.instanced(floatModel(), this.painted, SEAT_COLORS.length);
    this.sky = this.instanced(skyModel(), this.shining, 14);
    this.sky.visible = false;
    SEAT_COLORS.forEach((color, seat) => {
      this.stars.setColorAt(seat, new Color(color).offsetHSL(0, 0.1, 0.06));
      this.floats.setColorAt(seat, new Color(color).offsetHSL(0, 0.1, 0.08));
    });

    // Under the surface first, then the surface, then what lies on it, then what flies.
    [this.under.mesh, this.water, this.over.mesh, this.particles.points].forEach((mesh, i) => {
      mesh.renderOrder = i + 1;
    });
    this.scene.add(
      bed,
      new Mesh(silkModel(), this.shining),
      ...this.shoal.meshes,
      this.under.mesh,
      this.water,
      this.over.mesh,
      this.strings.mesh,
      this.particles.points,
    );
  }

  private instanced(
    shape: ReturnType<typeof lotusModel>,
    material: MeshBasicMaterial | MeshLambertMaterial,
    count: number,
  ) {
    const mesh = new InstancedMesh(shape, material, count);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    return mesh;
  }

  /** The Hub's Đồ họa level: `low` drops the moon's glints, fireflies, sway and most particles. */
  setGraphics(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    (this.water.material as MeshBasicMaterial).dispose();
    this.water.material = waterMaterial(this.waves, this.lamps, low);
    this.ratio = low ? 1 : Math.min(devicePixelRatio || 1, 2);
    this.slow = 0;
    this.resize(this.width, this.height);
  }

  /** Forgets the Match on screen: the next frame is drawn as it is, with nothing splashing. */
  reset() {
    this.fishes.clear();
    this.ripples.length = 0;
    this.particles.clear();
    this.winners = [];
    this.endedAt = Number.POSITIVE_INFINITY;
    this.sky.visible = false;
    this.kick = 0;
    for (const a of this.anglers) {
      a.caughtAt = a.missAt = -1e9;
      a.basket = [];
    }
  }

  /** Fills the baskets with what each seat has caught so far. */
  fillBaskets(bags: Record<Kind, number>[]) {
    bags.forEach((bag, seat) => {
      const a = this.anglers[seat];
      if (a)
        a.basket = [...FISH_KINDS]
          .reverse()
          .flatMap((kind) => Array.from({ length: Math.min(3, bag[kind]) }, () => kind))
          .slice(-3);
    });
  }

  /** Sets the seats: a jetty, an angler with a rod, a star lantern and a basket each. */
  setSeats(count: number) {
    if (count === this.count) return;
    for (const a of this.anglers) this.scene.remove(a.group, a.sandal);
    this.anglers.length = 0;
    this.count = count;
    if (this.shore) {
      this.scene.remove(this.shore);
      this.shore.geometry.dispose();
    }
    this.shore = new Mesh(shoreModel(count), this.shining);
    this.scene.add(this.shore);
    for (let seat = 0; seat < count; seat++) this.anglers.push(this.makeAngler(seat));
    this.stars.count = this.baskets.count = this.floats.count = count;
    this.fit();
  }

  private makeAngler(seat: number): Angler {
    const parts = anglerModel(seat, colorOf(seat));
    const part = (shape: typeof parts.body, x: number, y: number) => {
      const mesh = new Mesh(shape, this.painted);
      mesh.position.set(x, y, 0);
      return mesh;
    };
    const head = part(parts.head, 0, JOINTS.neck);
    const arms: [Mesh, Mesh] = [
      part(parts.arm, -JOINTS.shoulderX, JOINTS.shoulderY),
      part(parts.arm, JOINTS.shoulderX, JOINTS.shoulderY),
    ];
    const lean = new Group();
    lean.add(part(parts.body, 0, 0), head, ...arms);
    const group = new Group();
    group.add(lean);
    group.scale.setScalar(ANGLER_SCALE);
    const end = jettyOf(seat, this.count);
    group.position.set(end.x - 0.08, DECK_Y, end.z + 0.62);
    const sandal = new Mesh(this.sandalShape, this.solid);
    sandal.visible = false;
    this.scene.add(group, sandal);
    return {
      group,
      lean,
      head,
      arms,
      yaw: Math.PI,
      lift: 1,
      bend: 0,
      tip: new Vector3(),
      float: new Vector3(end.x, 1, end.z),
      sandal,
      caughtAt: -1e9,
      missAt: -1e9,
      basket: [],
      churnAt: 0,
    };
  }

  /** Each seat's face as a picture, `size` pixels square. */
  portraits(count: number, size: number): HTMLCanvasElement[] {
    return this.pictures(count, size, (seat) => {
      const { body, head } = anglerModel(seat, colorOf(seat));
      const top = new Mesh(head, this.painted);
      top.position.y = JOINTS.neck;
      const group = new Group();
      group.add(new Mesh(body, this.painted), top);
      group.rotation.y = 0.32;
      group.position.y = -0.86;
      return group;
    });
  }

  /** Each kind of fish as a picture, `size` pixels square, in the order of `FISH_KINDS`. */
  fishPictures(size: number): HTMLCanvasElement[] {
    return this.pictures(FISH_KINDS.length, size, (i) => {
      const mesh = new Mesh(this.fishShapes[FISH_KINDS[i] as FishKind], this.painted);
      mesh.position.set(0.17, 0, 0);
      mesh.scale.setScalar(1.02);
      const group = new Group();
      group.add(mesh);
      group.rotation.set(0.75, 0.35, 0.3);
      return group;
    });
  }

  private pictures(count: number, size: number, make: (i: number) => Object3D) {
    const target = new WebGLRenderTarget(size, size, { samples: 4 });
    const scene = new Scene();
    scene.add(new HemisphereLight('#ffffff', '#8c94a8', 2.5));
    const key = new DirectionalLight('#fff0d8', 2);
    key.position.set(-1.5, 2, 3);
    scene.add(key);
    const camera = new PerspectiveCamera(24, 1, 0.1, 10);
    camera.position.set(0, 0.35, 2.55);
    camera.lookAt(0, 0, 0);
    const pixels = new Uint8Array(size * size * 4);
    const made: HTMLCanvasElement[] = [];
    for (let i = 0; i < count; i++) {
      const object = make(i);
      scene.add(object);
      this.renderer.setRenderTarget(target);
      this.renderer.setClearColor(0, 0);
      this.renderer.clear();
      this.renderer.render(scene, camera);
      this.renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
      scene.remove(object);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = size;
      const c = canvas.getContext('2d') as CanvasRenderingContext2D;
      const image = c.createImageData(size, size);
      for (let y = 0; y < size; y++)
        for (let x = 0; x < size; x++) {
          const from = ((size - 1 - y) * size + x) * 4;
          const to = (y * size + x) * 4;
          for (let k = 0; k < 3; k++) {
            // The target holds linear light.
            const v = (pixels[from + k] as number) / 255;
            image.data[to + k] =
              255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
          }
          image.data[to + 3] = pixels[from + 3] as number;
        }
      c.putImageData(image, 0, 0);
      made.push(canvas);
    }
    this.renderer.setRenderTarget(null);
    target.dispose();
    return made;
  }

  // -------------------------------------------------------------------------------- What happens

  /** Shows what has just happened on a line. */
  happen(event: LineEvent, me: number, now: number) {
    const { kind, seat, x, z, what } = event;
    const a = this.anglers[seat];
    if (!a) return;
    const mine = seat === me;
    if (kind === 'land') {
      this.ripple(x, z, 0.75, now, 1000);
      this.ripple(x, z, 0.45, now + 130, 800);
      this.splash(x, z, 0.35);
    } else if (kind === 'bite') {
      this.ripple(x, z, 1.1, now, 700);
      this.splash(x, z, 0.6);
      a.churnAt = now;
    } else if (kind === 'strike') {
      this.ripple(x, z, 1.9, now + BURST_MS, 1100);
      this.ripple(x, z, 1.2, now + BURST_MS + 110, 900);
      this.splash(x, z, what === 'gold' ? 1.7 : what === 'fry' ? 0.8 : 1.2);
      if (mine) this.kick = 1;
    } else if (kind === 'miss') {
      a.missAt = now;
      this.ripple(x, z, 1.5, now, 1100);
      this.splash(x, z, 0.9);
    } else if (kind === 'caught') {
      a.caughtAt = now;
      if (what && what !== 'sandal') {
        a.basket = [...a.basket, what].slice(-3);
        this.cheer(seat, what);
      }
    }
  }

  private ripple(x: number, z: number, size: number, born: number, life: number, alpha = 0.5) {
    this.ripples.push({ x, z, size, born, life, alpha });
  }

  /** Water thrown up at a spot. */
  private splash(x: number, z: number, power: number) {
    const n = Math.round((this.low ? 5 : 15) * power);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const out = (0.3 + Math.random() * 0.9) * (0.6 + power * 0.5);
      this.particles.add(this.v.set(x, 0.05, z), {
        shape: 'drop',
        color: i % 3 ? '#cfeef5' : '#ffffff',
        size: 0.07 + Math.random() * 0.08,
        ms: 900,
        opacity: 0.9,
        out: { x: Math.cos(a) * out, y: 1.5 + Math.random() * 2.3 * power, z: Math.sin(a) * out },
        gravity: 7.5,
      });
    }
    this.particles.add(this.v.set(x, 0.12, z), {
      shape: 'mist',
      color: '#d8f2f6',
      size: 0.6 * power,
      grow: 2.4,
      ms: 420,
      opacity: 0.4,
    });
  }

  /** Sparks from the basket, more for a better fish. */
  private cheer(seat: number, what: FishKind) {
    const [x, y, z] = basketAt(seat, this.count);
    const colors = SPARKS[what];
    const n = (this.low ? 3 : 6) * KINDS[what].points;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const out = 0.4 + Math.random() * (what === 'gold' ? 1.7 : 0.8);
      this.particles.add(this.v.set(x, y + 0.4, z), {
        shape: 'spark',
        color: colors[i % colors.length] as string,
        size: 0.16 + Math.random() * 0.2,
        ms: 500 + Math.random() * (what === 'gold' ? 900 : 350),
        out: { x: Math.cos(a) * out, y: 1.4 + Math.random() * 1.9, z: Math.sin(a) * out },
        gravity: 3.2,
        drag: 1.2,
      });
    }
  }

  /** The end of the Match: the winners dance under sky lanterns. */
  celebrate(winners: number[], now: number) {
    this.winners = winners;
    this.endedAt = now;
    this.sky.visible = true;
  }

  // -------------------------------------------------------------------------- Screen and camera

  /** Where a screen point (CSS px) meets the water, or null off the pond. */
  waterAt(x: number, y: number) {
    const { v, camera } = this;
    v.set((x / this.width) * 2 - 1, 1 - (y / this.height) * 2, 0.5).unproject(camera);
    v.sub(camera.position);
    if (v.y > -1e-6) return null;
    const t = -camera.position.y / v.y;
    return { x: camera.position.x + v.x * t, z: camera.position.z + v.z * t };
  }

  /** A world point on screen, in CSS px. */
  screen(x: number, y: number, z: number) {
    const p = this.w.set(x, y, z).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.width, y: ((1 - p.y) / 2) * this.height };
  }

  /** Where seat `seat`'s name goes on screen: on the boards behind its angler. */
  nameSpot(seat: number) {
    const g = this.anglers[seat]?.group.position;
    return g ? this.screen(g.x + 0.08, DECK_Y, g.z + 0.86) : null;
  }

  /** Where seat `seat`'s basket is on screen. */
  basketSpot(seat: number) {
    const [x, y, z] = basketAt(seat, Math.max(1, this.count));
    return this.screen(x, y + 1.2, z);
  }

  /** How far right (-1 to 1) a spot on the water is, for its sound. */
  panOf(x: number) {
    return MathUtils.clamp(x / POND.rx, -1, 1);
  }

  /** Shows (or hides, with null) where a tap would cast. */
  aim(at: { x: number; z: number } | null) {
    this.aimed = at ?? this.aimed;
    if (!at) this.aimShown = Math.min(this.aimShown, 0.999);
    this.aiming = !!at;
  }
  private aiming = false;

  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.fit();
  }

  /** Frames the pond and the jetties as large as the screen allows, below the clock. */
  private fit() {
    const { camera } = this;
    const dir = new Vector3(0, Math.sin(PITCH), Math.cos(PITCH));
    const points: Vector3[] = [];
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      const out = Math.sin(a) < 0 ? 0.25 : 0.1;
      points.push(new Vector3(Math.cos(a) * (POND.rx + out), 0, Math.sin(a) * (POND.rz + out)));
    }
    for (let seat = 0; seat < Math.max(1, this.count); seat++) {
      const j = jettyOf(seat, Math.max(1, this.count));
      points.push(new Vector3(j.x, DECK_Y, j.z + 1.95));
    }
    const [top, bottom] = [0.8, -0.985];
    const look = new Vector3(0, 0, 0.8);
    let distance = 22;
    camera.up.copy(this.up);
    camera.clearViewOffset();
    for (let i = 0; i < 14; i++) {
      camera.position.copy(look).addScaledVector(dir, distance);
      camera.lookAt(look);
      camera.updateMatrixWorld();
      camera.updateProjectionMatrix();
      let [wide, high, low] = [0, -9, 9];
      for (const p of points) {
        const q = this.v.copy(p).project(camera);
        wide = Math.max(wide, Math.abs(q.x));
        high = Math.max(high, q.y);
        low = Math.min(low, q.y);
      }
      const worst = Math.max(wide / 0.97, (high - low) / (top - bottom));
      // A point further up the screen is further away: look there until both margins match.
      const off = (high + low) / 2 - (top + bottom) / 2;
      look.z -= (off * distance * Math.tan(MathUtils.degToRad(camera.fov / 2))) / Math.sin(PITCH);
      distance *= worst;
    }
    this.home.look.copy(look);
    this.home.eye.copy(look).addScaledVector(dir, distance);
    const tall = 2 * Math.tan(MathUtils.degToRad(camera.fov / 2));
    this.pixel = (distance * tall) / this.height;
    this.particles.setScale((this.height * this.ratio) / tall);
    camera.position.copy(this.home.eye);
    camera.lookAt(look);
    camera.updateMatrixWorld();
  }

  private moveCamera(now: number, dt: number, opened: number) {
    if (this.staged) return;
    const { camera, home } = this;
    const look = this.w.copy(home.look);
    camera.position.copy(home.eye);
    if (!this.calm) {
      const away = 1 - smooth(opened / OPENING_MS);
      if (away > 0) {
        camera.position.x += away * 2.6;
        camera.position.y -= away * home.eye.y * 0.4;
        camera.position.z -= away * 2;
        look.z -= away * 2.2;
      }
      const end = smooth((now - this.endedAt - 200) / 1500);
      const star = this.anglers[this.winners[0] ?? -1];
      if (end > 0 && star && this.winners.length === 1) {
        look.lerp(this.v.set(star.group.position.x, 0.7, star.group.position.z - 1.4), end * 0.75);
        camera.position.lerp(
          this.v.set(star.group.position.x * 0.55, home.eye.y * 0.52, home.eye.z * 0.86),
          end * 0.8,
        );
      }
      if (!this.low) {
        camera.position.x += Math.sin(now / 5200) * 0.12;
        camera.position.y += Math.sin(now / 6900) * 0.07;
      }
      this.kick *= 1 - follow(7, dt);
      camera.position.lerp(look, this.kick * 0.035);
    }
    camera.lookAt(look);
    camera.updateMatrixWorld();
  }

  // ----------------------------------------------------------------------------------- One frame

  /** Draws one frame. */
  draw(input: DrawInput) {
    const { fish, lines, me, canCast, now, dt, opened } = input;
    this.govern(dt);
    this.moveCamera(now, dt, opened);
    const time = (this.water.material as ReturnType<typeof waterMaterial>).uniforms.time;
    if (time) time.value = now / 1000;
    this.under.begin();
    this.over.begin();
    this.shoal.begin();
    this.strings.begin(this.camera.position);

    this.drawFish(fish, lines, now, dt);
    this.anglers.forEach((a, seat) => {
      const line = lines[seat];
      if (line) this.drawAngler(a, seat, line, fish, me, now, dt);
    });
    this.drawAim(lines[me], me, canCast, now, dt);
    this.drawLights(now);
    this.drawRipples(now);
    if (now >= this.endedAt) this.drawParty(now);

    this.under.end();
    this.over.end();
    this.shoal.end();
    this.strings.end();
    for (const mesh of [this.floats, this.baskets, this.stars, this.lotuses])
      mesh.instanceMatrix.needsUpdate = true;
    this.particles.update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private drawFish(fish: Fish[], lines: readonly ShownLine[], now: number, dt: number) {
    const drift = Math.max(0, now - this.endedAt) / 1000;
    for (const seen of fish) {
      // No more snapshots come once the Match is over: the fish swim on by themselves.
      const x = seen.x + Math.cos(seen.dir) * drift * 0.4;
      const z = seen.z + Math.sin(seen.dir) * drift * 0.4;
      const f: Fish = !drift
        ? seen
        : { ...seen, mode: 'swim', of: -1, ...(onWater(x, z, 0.7) ? { x, z } : {}) };
      let view = this.fishes.get(f.id);
      if (!view) {
        view = {
          kind: f.kind,
          born: this.fishes.size && !this.staged ? now : -1e9,
          stroke: quirk(f.id) * 6,
          curl: 0,
          wide: 0.25,
          y: -0.3,
          deep: 0.3,
          dir: f.dir,
          x: f.x,
          z: f.z,
          near: 0,
          tick: 0,
        };
        this.fishes.set(f.id, view);
      }
      view.tick = now;
      const line = f.of >= 0 ? lines[f.of] : undefined;
      // Already on its way out of the water.
      if (line?.phase === 'reel' && line.what && line.fish === f.id) continue;
      this.swim(view, f, line, now, dt);
    }
    for (const [id, view] of this.fishes) if (view.tick !== now) this.fishes.delete(id);
  }

  /** Draws one fish where it is: about the pond, nosing at a float, or fighting the hook. */
  private swim(view: FishView, f: Fish, line: ShownLine | undefined, now: number, dt: number) {
    const long = LENGTH[f.kind];
    const hooked = line?.phase === 'bite' && line.fish === f.id;
    const nosing = f.mode === 'nibble' || hooked;
    const moved = Math.hypot(f.x - view.x, f.z - view.z);
    const speed = dt > 0 ? Math.min(4, moved / dt) : 0;
    view.x = f.x;
    view.z = f.z;
    const turned = MathUtils.euclideanModulo(f.dir - view.dir + Math.PI, Math.PI * 2) - Math.PI;
    const dir = view.dir + turned * follow(9, dt);
    view.dir = dir;
    view.curl += (MathUtils.clamp(-turned * 0.7, -0.55, 0.55) - view.curl) * follow(6, dt);
    view.stroke += dt * (hooked ? 34 : 4.5 + speed * 8);
    const wide = hooked ? 0.62 : 0.2 + Math.min(0.24, speed * 0.16);
    view.wide += (wide - view.wide) * follow(8, dt);
    const near = line && f.mode !== 'swim' && f.mode !== 'flee';
    const gap = line ? Math.hypot(line.x - f.x, line.z - f.z) : 9;
    view.near += ((near ? clamp01(1.5 - gap) : 0) - view.near) * follow(7, dt);
    const y = nosing ? -0.13 : f.mode === 'approach' ? -0.2 : -0.3;
    view.y += (y - view.y) * follow(5, dt);
    const risen = ease((now - view.born) / 1100);
    const deep = (hooked ? 0.03 : nosing ? 0.07 : 0.14) + (1 - risen) * 0.75;
    view.deep += (deep - view.deep) * follow(8, dt);

    let [x, z] = [f.x, f.z];
    if (line && view.near > 0.001) {
      const poke = nosing && !hooked ? Math.max(0, Math.sin(now / 105)) ** 3 * 0.07 - 0.04 : 0;
      const back = long * 0.5 + 0.03 - poke;
      x = lerp(x, line.x - Math.cos(dir) * back, view.near);
      z = lerp(z, line.z - Math.sin(dir) * back, view.near);
    }
    if (hooked) {
      x += Math.sin(now / 47) * 0.05;
      z += Math.cos(now / 39) * 0.05;
    }
    const size = long * (0.7 + 0.3 * risen);
    this.q.setFromAxisAngle(this.up, -dir);
    this.m.compose(this.v.set(x, view.y, z), this.q, this.w.setScalar(size));
    this.shoal.put(f.kind, this.m, view);
    this.under.put(x + 0.12, -0.42, z + 0.16, {
      shape: 'disc',
      color: '#02222e',
      size: size * 0.62,
      alpha: 0.5 * risen,
    });
    if (f.kind === 'gold') {
      this.under.put(x, -0.41, z, {
        shape: 'disc',
        color: '#ffb52e',
        size: size * 1.05,
        alpha: (0.42 + Math.sin(now / 260) * 0.08) * risen,
        light: 1,
      });
      if (!this.low && Math.random() < dt * 5)
        this.particles.add(
          this.v.set(x + (Math.random() - 0.5) * size, 0.06, z + (Math.random() - 0.5) * 0.5),
          { shape: 'spark', color: '#fff0a0', size: 0.24, ms: 620, out: { x: 0, y: 0.25, z: 0 } },
        );
    }
    if (f.mode === 'flee' && !this.low && Math.random() < dt * 9)
      this.ripple(x, z, 0.42, now, 700, 0.3);
  }

  private drawAngler(
    a: Angler,
    seat: number,
    line: ShownLine,
    fish: Fish[],
    me: number,
    now: number,
    dt: number,
  ) {
    const { phase, age } = line;
    const loaded = phase === 'reel' && line.what !== null;
    const won = now >= this.endedAt && this.winners.includes(seat);
    const at = a.group.position;

    // Facing: the float when it is out, where the player points before a cast, else the pond.
    let [fx, fz] = [line.x, line.z];
    if (phase === 'idle') {
      const aim = seat === me && this.aiming ? this.aimed : null;
      [fx, fz] = aim ? [aim.x, aim.z] : [at.x * 0.6, -1];
    }
    let yaw = Math.atan2(fx - at.x, fz - at.z);
    if (won) yaw = at.x * -0.05;
    const swing = MathUtils.euclideanModulo(yaw - a.yaw + Math.PI, Math.PI * 2) - Math.PI;
    a.yaw += swing * follow(phase === 'fly' ? 22 : 7, dt);

    const pose = rodAt(phase, age, loaded);
    if (won) pose.lift = MathUtils.degToRad(74 + Math.sin(now / 130) * 8);
    const quick = follow(phase === 'idle' || phase === 'wait' ? 9 : 40, dt);
    a.lift += (pose.lift - a.lift) * quick;
    a.bend += (pose.bend - a.bend) * quick;

    // The body: leans with the rod, hops for a catch, hangs its head for a miss.
    const since = now - a.caughtAt;
    const sad = clamp01(1 - Math.abs(now - a.missAt - 450) / 450);
    const jump =
      hop(since, 330) * 0.24 +
      hop(since - 330, 230) * 0.09 +
      (won ? Math.abs(Math.sin((now - this.endedAt) / 190)) * 0.36 : 0);
    const breath = Math.sin(now / 520 + seat * 1.7) * 0.012;
    a.group.position.y = DECK_Y + jump;
    a.group.rotation.y = a.yaw;
    const squash = 1 + breath + jump * 0.25 - (jump > 0 && jump < 0.05 ? 0.06 : 0);
    a.lean.scale.set(2 - squash, squash, 2 - squash);
    a.lean.rotation.x =
      (MathUtils.degToRad(50) - a.lift) * 0.2 -
      (phase === 'bite' ? 0.16 + Math.sin(age / 34) * 0.03 : 0) +
      sad * 0.1;
    a.head.rotation.set(sad * 0.55 - jump * 0.5, sad > 0 ? Math.sin(now / 70) * 0.25 * sad : 0, 0);
    a.group.updateMatrixWorld(true);

    // The rod, from both hands to its tip, bending towards the float.
    const base = this.v.set(0.02, 0.38 + (won ? 0.2 : 0), 0.26);
    this.hold(a.arms[1], base);
    const grip = this.w.set(0, Math.sin(a.lift), Math.cos(a.lift)).multiplyScalar(0.17).add(base);
    if (won) grip.set(-0.42, 0.95 + Math.sin(now / 95) * 0.08, 0.05);
    this.hold(a.arms[0], grip);
    const root = a.lean.localToWorld(base.clone());
    const forward = new Vector3(Math.sin(a.yaw), 0, Math.cos(a.yaw));
    const ahead = forward.clone().multiplyScalar(Math.cos(a.lift));
    ahead.y = Math.sin(a.lift);
    const pull = a.float.clone().sub(root).normalize();
    const rod = this.path.slice(0, ROD_POINTS);
    rod.forEach((p, i) => {
      const k = i / (ROD_POINTS - 1);
      p.copy(root)
        .addScaledVector(ahead, (k * 1.08 - 0.08) * ROD)
        .addScaledVector(pull, a.bend * k * k * 0.95);
    });
    a.tip.copy(rod[ROD_POINTS - 1] as Vector3);
    this.strings.put(
      rod,
      Math.max(0.075, this.pixel * 2.6),
      Math.max(0.028, this.pixel * 1.2),
      '#8a5a2c',
      '#f2d79a',
    );

    this.placeFloat(a, seat, line, fish, forward, now);
    this.drawLine(a, line);
    this.drawBasket(a, seat, now);
    this.over.put(at.x + 0.06, DECK_Y + 0.012, at.z + 0.05, {
      shape: 'disc',
      color: '#160c08',
      size: 0.52 - jump * 0.3,
      alpha: 0.62 - jump * 0.5,
    });
  }

  /** Points an arm's hand at a spot in the body's own space. */
  private hold(arm: Mesh, hand: Vector3) {
    const reach = hand.clone().sub(arm.position);
    const long = reach.length();
    arm.quaternion.setFromUnitVectors(new Vector3(0, -1, 0), reach.divideScalar(long));
    arm.scale.set(1, MathUtils.clamp(long / JOINTS.arm, 0.7, 1.35), 1);
  }

  /** Where the float is by its line's phase, with what comes in on the hook. */
  private placeFloat(
    a: Angler,
    seat: number,
    line: ShownLine,
    fish: Fish[],
    forward: Vector3,
    now: number,
  ) {
    const { phase, age, x, z } = line;
    const { float, tip } = a;
    const rest = tip.clone();
    const sway =
      Math.sin(age / 210) * 0.4 * Math.exp(-age / 700) + Math.sin(now / 900 + seat) * 0.03;
    rest.addScaledVector(forward, sway * HANG);
    rest.y -= HANG * Math.cos(sway);
    a.sandal.visible = false;
    if (phase === 'idle') float.copy(rest);
    else if (phase === 'fly') {
      const flown = castAt(age);
      if (!flown) {
        const back = ease(age / 150);
        float.copy(rest).addScaledVector(forward, -0.45 * back);
        float.y += 0.35 * back;
      } else {
        const { along, high } = flown;
        float.set(lerp(tip.x, x, along), lerp(tip.y, 0, along) + high, lerp(tip.z, z, along));
        this.over.put(x, 0.012, z, {
          shape: 'disc',
          color: '#02222e',
          size: 0.16,
          alpha: 0.4 * along,
        });
      }
    } else if (phase === 'reel') {
      const { along, high } = reelAt(age, line.what !== null);
      if (line.what) this.bringIn(a, seat, line, rest, now);
      else {
        const lift = smooth((along - 0.55) / 0.45);
        float.set(lerp(x, rest.x, along), lerp(0.02, rest.y, lift) + high, lerp(z, rest.z, along));
        if (lift < 0.1 && now - a.churnAt > 90) {
          a.churnAt = now;
          this.ripple(float.x, float.z, 0.4, now, 600, 0.35);
        }
      }
    } else {
      const nibbling = fish.some((f) => f.id === line.fish && f.mode === 'nibble');
      float.set(x, 0.02 + floatAt(phase, age, nibbling), z);
      if (phase === 'bite') {
        float.x += Math.sin(age / 47) * 0.05;
        float.z += Math.cos(age / 39) * 0.05;
        if (now - a.churnAt > 170) {
          a.churnAt = now;
          this.ripple(x, z, 0.9, now, 620, 0.45);
          this.splash(x, z, 0.28);
        }
      } else if (nibbling && now - a.churnAt > 660) {
        a.churnAt = now;
        this.ripple(x, z, 0.5, now, 800, 0.36);
      }
    }
    // Lies along the line when it is pulled, stands up in the water.
    const tilt = phase === 'reel' || phase === 'fly' ? 0.7 : Math.sin(now / 460 + seat) * 0.09;
    this.q.setFromAxisAngle(this.w.set(1, 0, 0), tilt);
    this.m.compose(float, this.q, this.w.setScalar(1.1));
    this.floats.setMatrixAt(seat, this.m);
  }

  /** The catch leaps from the water into the basket, trailing drops. */
  private bringIn(a: Angler, seat: number, line: ShownLine, rest: Vector3, now: number) {
    const [bx, by, bz] = basketAt(seat, this.count);
    const what = line.what as Kind;
    const spot = (age: number, out: Vector3) => {
      const { along, high } = reelAt(age, true);
      return out.set(
        lerp(line.x, bx, along),
        lerp(-0.1, by + 0.35, along) + high,
        lerp(line.z, bz, along),
      );
    };
    const at = spot(line.age, new Vector3());
    const nose = spot(Math.min(REEL_MS, line.age + 24), new Vector3()).sub(at);
    if (nose.lengthSq() < 1e-8) nose.set(0, -1, 0);
    nose.normalize();
    const side = nose.clone().cross(this.up).normalize();
    const back = side.clone().cross(nose);
    const k = line.age / REEL_MS;
    const long = what === 'sandal' ? 0.85 : LENGTH[what];
    const size = long * (1 - 0.5 * smooth((k - 0.72) / 0.28));
    this.m.makeBasis(nose, back, side);
    if (what === 'sandal') this.m.multiply(this.m2.makeRotationX(line.age / 90));
    this.m.scale(this.w.setScalar(size)).setPosition(at);
    if (what === 'sandal') {
      a.sandal.visible = k < 1;
      a.sandal.matrixAutoUpdate = false;
      a.sandal.matrix.copy(this.m);
    } else if (k < 1)
      this.shoal.put(what, this.m, {
        stroke: line.age / 26,
        wide: 0.6,
        curl: Math.sin(line.age / 120) * 0.25,
        deep: 0.1 * (1 - clamp01(k * 5)),
      });
    a.float
      .copy(at)
      .addScaledVector(nose, size * 0.8)
      .lerp(rest, smooth((k - 0.7) / 0.3));
    if (!this.low && Math.random() < 0.55 && k > 0.12 && k < 0.8)
      this.particles.add(at, {
        shape: what === 'gold' ? 'spark' : 'drop',
        color: what === 'gold' ? '#ffe07a' : '#d6f2f8',
        size: what === 'gold' ? 0.3 : 0.09,
        ms: 620,
        out: { x: Math.random() - 0.5, y: 0, z: Math.random() - 0.5 },
        gravity: 5,
      });
    if (what === 'gold') this.particles.glow(at.x, at.y, at.z, '#ffc23c', 3.2, 0.6);
    if (now - a.churnAt > 60 && k < 0.2) a.churnAt = now;
  }

  /** The line from the rod's tip to the float, slack while it lies on the water. */
  private drawLine(a: Angler, line: ShownLine) {
    const slack =
      line.phase === 'wait' ? 0.42 : line.phase === 'fly' ? 0.28 : line.phase === 'bite' ? 0.02 : 0;
    this.path.forEach((p, i) => {
      const k = i / (LINE_POINTS - 1);
      p.lerpVectors(a.tip, a.float, k);
      p.y = Math.max(p.y + 0.3 * k - Math.sin(k * Math.PI) * slack, 0.02);
    });
    const wide = this.pixel * 1.15;
    this.strings.put(this.path, wide, wide, '#e6f1f4', '#ffffff');
  }

  private drawBasket(a: Angler, seat: number, now: number) {
    const [x, y, z] = basketAt(seat, this.count);
    const since = now - a.caughtAt;
    const pop =
      since < 420 ? Math.sin((since / 420) * Math.PI * 2.5) * 0.24 * (1 - since / 420) : 0;
    this.q.identity();
    this.m.compose(this.v.set(x, y, z), this.q, this.w.set(1.25 + pop, 1.25 - pop, 1.25 + pop));
    this.baskets.setMatrixAt(seat, this.m);
    this.over.put(x + 0.05, y + 0.01, z + 0.04, {
      shape: 'disc',
      color: '#160c08',
      size: 0.42,
      alpha: 0.5,
    });
    a.basket.forEach((kind, i) => {
      const fresh = i === a.basket.length - 1;
      const turn = i * 2.1 + seat;
      const flap = fresh ? Math.exp(-since / 1400) : 0;
      const nose = new Vector3(Math.cos(turn) * 0.3, -1, Math.sin(turn) * 0.3).normalize();
      const side = nose
        .clone()
        .cross(this.v.set(Math.sin(turn), 0, Math.cos(turn)))
        .normalize();
      const back = side.clone().cross(nose);
      const grow = fresh ? backOut(since / 260) : 1;
      this.m.makeBasis(nose, back, side);
      this.m.scale(this.w.setScalar(LENGTH[kind] * 0.5 * Math.max(0.01, grow)));
      this.m.setPosition(x - Math.cos(turn) * 0.1, y + 0.42, z - Math.sin(turn) * 0.1);
      this.shoal.put(kind, this.m, {
        stroke: now / 60 + i,
        wide: 0.05 + flap * 0.5,
        curl: 0,
        deep: 0,
      });
    });
  }

  /** How far the player reaches, where they point, and how long a bite will still hold. */
  private drawAim(
    line: ShownLine | undefined,
    me: number,
    canCast: boolean,
    now: number,
    dt: number,
  ) {
    this.reachShown += ((canCast ? 1 : 0) - this.reachShown) * follow(8, dt);
    if (me >= 0 && this.count) {
      const end = jettyOf(me, this.count);
      this.over.put(end.x, 0.015, end.z, {
        shape: 'reach',
        color: '#ffffff',
        size: REACH,
        alpha: this.reachShown * 0.5,
      });
    }
    this.aimShown += ((this.aiming ? 1 : 0) - this.aimShown) * follow(12, dt);
    if (this.aimed && this.aimShown > 0.01)
      this.over.put(this.aimed.x, 0.02, this.aimed.z, {
        shape: 'ring',
        color: '#ffffff',
        size: 0.42 + Math.sin(now / 240) * 0.03 + (1 - this.aimShown) * 0.3,
        alpha: this.aimShown * 0.85,
      });
    if (!line) return;
    if (line.phase === 'fly') {
      const k = clamp01(line.age / 600);
      this.over.put(line.x, 0.02, line.z, {
        shape: 'ring',
        color: '#ffffff',
        size: lerp(0.8, 0.26, ease(k)),
        alpha: 0.8 * smooth(k * 5),
      });
    }
    if (line.phase !== 'bite') return;
    const kind = this.fishes.get(line.fish)?.kind ?? 'sandal';
    const left = clamp01(1 - line.age / (KINDS[kind].window * TICK_MS));
    this.over.put(line.x, 0.03, line.z, {
      shape: 'ring',
      color: left > 0.4 ? '#ffffff' : '#ff6a4a',
      size: 0.34 + left * 1.05,
      alpha: 0.95,
    });
  }

  /** Lanterns, candles, stars and fireflies, with the light they throw on the water. */
  private drawLights(now: number) {
    const { particles } = this;
    for (const [i, { x, y, z, color }] of SILK.entries())
      particles.glow(x, y, z + 0.2, color, 1.9, 0.5 + Math.sin(now / 700 + i * 2) * 0.06);
    LOTUS.forEach(([x0, z0], i) => {
      const t = now / 1000 + i * 9;
      const x = x0 + Math.sin(t * 0.13) * 0.45;
      const z = z0 + Math.cos(t * 0.17) * 0.28;
      const y = 0.02 + Math.sin(t * 1.3) * 0.014;
      this.q.setFromAxisAngle(this.up, t * 0.1);
      this.m.compose(this.v.set(x, y, z), this.q, this.w.setScalar(1.25));
      this.lotuses.setMatrixAt(i, this.m);
      const flicker = 0.92 + Math.sin(now / 90 + i * 3) * 0.05 + Math.sin(now / 37 + i) * 0.03;
      this.over.put(x, 0.01, z, {
        shape: 'disc',
        color: '#ff9c52',
        size: 1.35,
        alpha: 0.42 * flicker,
        light: 1,
      });
      particles.glow(x, 0.34, z, '#ffb84a', 1.15 * flicker, 0.7);
    });
    for (let seat = 0; seat < this.count; seat++) {
      const [x, y, z] = starAt(seat, this.count);
      const turn = Math.sin(now / 1300 + seat * 1.9) * 0.5;
      this.q.setFromAxisAngle(this.up, turn);
      this.m.compose(this.v.set(x, y, z), this.q, this.w.setScalar(1.12));
      this.stars.setMatrixAt(seat, this.m);
      particles.glow(x, y, z - 0.1, colorOf(seat), 1.6, 0.4);
      this.over.put(x, 0.012, z - 0.4, {
        shape: 'disc',
        color: colorOf(seat),
        size: 1.1,
        alpha: 0.3,
        light: 1,
      });
    }
    if (this.low) return;
    for (let i = 0; i < 14; i++) {
      const a = quirk(i, 51) * Math.PI * 2;
      const t = now / 1000 + i * 7;
      const x = Math.cos(a) * (POND.rx + 0.9) + Math.sin(t * 0.31) * 0.9;
      const z = Math.sin(a) * (POND.rz + 0.7) + Math.cos(t * 0.27) * 0.7;
      const blink = Math.max(0, Math.sin(t * 1.4)) ** 2;
      particles.glow(x, 0.7 + Math.sin(t * 0.6) * 0.35, z, '#d8ff7a', 0.34, 0.95 * blink);
    }
  }

  private drawRipples(now: number) {
    let kept = 0;
    for (const r of this.ripples) {
      const k = (now - r.born) / r.life;
      if (k >= 1) continue;
      this.ripples[kept++] = r;
      if (k < 0) continue;
      this.over.put(r.x, 0.016, r.z, {
        shape: 'ripple',
        color: '#dff6fa',
        size: r.size * (0.18 + 0.82 * ease(k)),
        alpha: r.alpha * (1 - k) ** 1.4,
      });
    }
    this.ripples.length = kept;
  }

  /** Sky lanterns rise and paper falls over the winners. */
  private drawParty(now: number) {
    const age = now - this.endedAt;
    for (let i = 0; i < this.sky.count; i++) {
      const t = Math.max(0, age - i * 110) / 1000;
      const x = -8 + quirk(i, 61) * 16 + Math.sin(t * 0.9 + i) * 0.3;
      const y = 0.1 + t * (0.75 + quirk(i, 62) * 0.55);
      const z = -5.4 + quirk(i, 63) * 6.4;
      const size = smooth(t * 2) * (0.95 + quirk(i, 64) * 0.4);
      this.q.setFromAxisAngle(this.w.set(0, 0, 1), Math.sin(t * 1.2 + i) * 0.12);
      this.m.compose(this.v.set(x, y, z), this.q, this.w.setScalar(Math.max(0.001, size)));
      this.sky.setMatrixAt(i, this.m);
      this.particles.glow(x, y + 0.25, z, '#ff9c3c', 1.7 * size, 0.6);
    }
    this.sky.instanceMatrix.needsUpdate = true;
    if (age > 2600 || now - this.confettiAt < (this.low ? 120 : 45)) return;
    this.confettiAt = now;
    for (const seat of this.winners) {
      const g = this.anglers[seat]?.group.position;
      if (!g) continue;
      for (let i = 0; i < 2; i++)
        this.particles.add(
          this.v.set(g.x + (Math.random() - 0.5) * 2.4, 3.1, g.z + (Math.random() - 0.5) * 1.6),
          {
            shape: 'scrap',
            color: PAPER[Math.floor(Math.random() * PAPER.length)] as string,
            size: 0.17,
            ms: 2400,
            out: { x: (Math.random() - 0.5) * 0.9, y: 0.3, z: (Math.random() - 0.5) * 0.5 },
            gravity: 1.7,
            drag: 0.9,
          },
        );
    }
  }

  /** Lowers the render resolution when frames keep taking too long (a slow phone). */
  private govern(dt: number) {
    if (this.staged) return;
    this.slow = dt > 0.026 ? this.slow + 1 : Math.max(0, this.slow - 1);
    if (this.slow > 45 && this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio - 0.5);
      this.slow = 0;
      this.resize(this.width, this.height);
    }
  }

  // ------------------------------------------------------------------------------- The Hub's art

  /** Draws one staged moment, low over the water under the full moon, right of the middle. */
  stage(input: Omit<DrawInput, 'now' | 'dt' | 'opened'>, events: LineEvent[]) {
    this.staged = true;
    this.scene.background = skyTexture(this.width, this.height);
    const { camera } = this;
    camera.fov = 34;
    camera.position.set(1.2, 5.1, 14.2);
    camera.lookAt(0.3, 1.1, -1.6);
    const { width, height } = this;
    camera.setViewOffset(width, height, -width * 0.16, 0, width, height);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.pixel = 14 / this.height;
    this.particles.setScale(this.height / (2 * Math.tan(MathUtils.degToRad(17))));
    const began = 5000;
    let now = began;
    for (const e of events) this.happen(e, -1, now);
    for (let i = 0; i < 26; i++) {
      now += 16;
      this.draw({
        ...input,
        lines: input.lines.map((l) => ({ ...l, age: l.age + now - began })),
        now,
        dt: 0.016,
        opened: 1e9,
      });
    }
  }
}
