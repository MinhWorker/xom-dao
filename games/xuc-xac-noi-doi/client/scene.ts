/**
 * The table in Three.js, seen from the viewer's seat: a lacquered table with a brass inlay, a bowl
 * for each seat and everyone's dice as instances of one mesh. `layout.ts` says in px where things
 * go; here each place is found on the table under its pixel (`ground`), and what lies there is drawn
 * at the size asked for. Nothing is drawn while nothing moves. Every animation returns a promise
 * that settles once it has played (at once in a hidden tab).
 */
import {
  Color,
  DirectionalLight,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Raycaster,
  Scene,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { bowlTexture, COLORS, dieTexture, inlayTexture, woodTexture } from './art.js';
import { inBowl, inRow, type TableLayout } from './layout.js';
import {
  ease,
  hopAt,
  lerp,
  loseAt,
  openAt,
  SHAKE_MS,
  SLAM,
  shakeAt,
  shakeOf,
  smooth,
} from './motion.js';
import { Particles } from './particles.js';
import { bowlGeometry, dieGeometry, faceUp } from './pieces.js';

const MOST = 30;
/** How far the eye is above the table's edge, and how far away. */
const ANGLE = 1.03;
const FAR = 34;
/** Pixels to a unit of the table at its middle, for a layout of scale 1. */
const UNIT = 40;
const SHAKE = 1300;
const OPEN = 640;
const CONFETTI = ['#ffd45e', '#f4553d', '#4cb8c4', '#fff0c4', '#8fd16a'];

export type Cue = (name: 'shake' | 'slam' | 'lift' | 'fling', seat: number) => void;

interface Tween {
  start: number;
  ms: number;
  step: (k: number) => void;
  done: () => void;
}

interface DieView {
  value: number;
  /** Where it is, in die widths from its seat's middle. */
  x: number;
  y: number;
  z: number;
  size: number;
  turn: Quaternion;
  /** 1: counted, or on the face the viewer is thinking of. */
  glow: number;
  /** 1: it does not count. */
  dim: number;
  gone: boolean;
}

interface SeatView {
  dice: DieView[];
  /** Where its middle is on the table, and how wide a die is there. */
  at: Vector3;
  size: number;
  /** Where its bowl waits out of the way. */
  rest: Vector3;
  bowl: Mesh;
  /** Whether the bowl covers the dice. */
  covered: boolean;
}

const LIT = new Color(1.75, 1.36, 0.6);
const DIMMED = new Color(0.34, 0.31, 0.33);

export class TableView {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(20, 1, 8, 90);
  private readonly sun = new DirectionalLight('#ffeed6', 3.2);
  private readonly dice: InstancedMesh;
  private readonly faces: MeshStandardMaterial;
  private readonly inlay: Mesh;
  private readonly bowls: Mesh[];
  private readonly particles = new Particles();
  private readonly tweens = new Set<Tween>();
  private seats: SeatView[] = [];
  private base = 0;
  private layout: TableLayout | null = null;
  private wild: boolean | null = null;
  private raf = 0;
  private last = 0;
  private paused = false;
  private low = false;
  private struck = Number.NEGATIVE_INFINITY;
  private blow = 0;
  private readonly eye = new Vector3();
  private readonly ray = new Raycaster();
  cue: Cue = () => {};

  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly e = new Euler();
  private readonly v = new Vector3();
  private readonly s = new Vector3();
  private readonly c = new Color();

  constructor(canvas: HTMLCanvasElement) {
    const r = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = SRGBColorSpace;
    r.toneMapping = NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.setClearColor('#170805');
    this.renderer = r;
    canvas.addEventListener('webglcontextrestored', () => this.invalidate());

    this.faces = new MeshStandardMaterial({ roughness: 0.42, envMapIntensity: 0.3 });
    this.dice = new InstancedMesh(dieGeometry(), this.faces, MOST);
    this.dice.instanceMatrix.setUsage(DynamicDrawUsage);
    this.dice.setColorAt(0, new Color(1, 1, 1));
    this.dice.castShadow = this.dice.receiveShadow = true;
    this.dice.frustumCulled = false;
    this.dice.count = 0;

    const shape = bowlGeometry();
    this.bowls = COLORS.map((color) => {
      const bowl = new Mesh(
        shape,
        new MeshStandardMaterial({ map: bowlTexture(color), roughness: 0.18, side: DoubleSide }),
      );
      bowl.castShadow = bowl.receiveShadow = true;
      bowl.visible = false;
      return bowl;
    });

    const wood = woodTexture();
    wood.repeat.set(9, 9);
    const table = new Mesh(
      new PlaneGeometry(120, 120),
      new MeshStandardMaterial({
        map: wood,
        color: '#a8807c',
        roughness: 0.62,
        envMapIntensity: 0.16,
      }),
    );
    this.inlay = new Mesh(
      new PlaneGeometry(2, 2),
      new MeshStandardMaterial({
        map: inlayTexture(),
        transparent: true,
        roughness: 0.4,
        envMapIntensity: 0.7,
      }),
    );
    this.inlay.position.y = 0.012;
    for (const flat of [table, this.inlay]) {
      flat.rotation.x = -Math.PI / 2;
      flat.receiveShadow = true;
    }
    this.scene.add(table, this.inlay, this.dice, ...this.bowls, this.particles.points);
    this.light();
  }

  /** A lantern over the table to the left, and the dim room it is seen in. */
  private light() {
    const room = new Scene();
    room.background = new Color('#1d120d');
    const panel = (color: string, power: number, w: number, h: number, at: Vector3) => {
      const mesh = new Mesh(
        new PlaneGeometry(w, h),
        new MeshBasicMaterial({
          color: new Color(color).multiplyScalar(power),
          side: DoubleSide,
        }),
      );
      mesh.position.copy(at);
      mesh.lookAt(0, 0, 0);
      room.add(mesh);
    };
    panel('#ffd9a0', 11, 4, 3, new Vector3(-4, 7, -5));
    panel('#ffb978', 3, 8, 1.6, new Vector3(7, 6, 2));
    panel('#6fa9c9', 1.6, 4, 5, new Vector3(-9, 3, 3));
    const maker = new PMREMGenerator(this.renderer);
    this.scene.environment = maker.fromScene(room, 0.03).texture;
    maker.dispose();
    const { sun } = this;
    sun.position.set(-9, 22, -8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 4;
    this.scene.add(sun, sun.target, new HemisphereLight('#fff0e0', '#4a2c26', 0.8));
  }

  // ------------------------------------------------------------------------------- Window and seats

  setGraphics(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    this.sun.shadow.mapSize.setScalar(low ? 1024 : 2048);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.renderer.setPixelRatio(this.ratio());
    this.invalidate();
  }

  private ratio() {
    return Math.min(window.devicePixelRatio || 1, this.low ? 1.25 : 2);
  }

  /** Fits the picture to the window; `layout` has a spot for each seat from the viewer's on. */
  resize(w: number, h: number, layout: TableLayout) {
    this.layout = layout;
    const { renderer: r, camera, sun } = this;
    r.setPixelRatio(this.ratio());
    r.setSize(w, h, false);
    const unit = UNIT * layout.scale;
    camera.aspect = w / h;
    camera.fov = (Math.atan(h / unit / 2 / FAR) * 360) / Math.PI;
    this.eye.set(0, Math.sin(ANGLE) * FAR, Math.cos(ANGLE) * FAR);
    camera.position.copy(this.eye);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    const [wide, deep] = [w / unit / 2 + 2, h / unit / 2 / Math.sin(ANGLE) + 3];
    const reach = Math.max(wide, deep);
    Object.assign(sun.shadow.camera, {
      left: -wide - 1,
      right: wide + 1,
      top: deep + 2,
      bottom: -deep - 2,
      near: 1,
      far: 30 + reach * 2,
    });
    sun.shadow.camera.updateProjectionMatrix();
    this.particles.setScale((h * r.getPixelRatio()) / 2 / Math.tan((camera.fov * Math.PI) / 360));
    const { claim } = layout;
    const middle = this.ground(claim.x + claim.w / 2, claim.y + claim.h * 0.5);
    this.inlay.position.set(middle.x, 0.012, middle.z);
    this.inlay.scale.setScalar(this.wide(middle, layout.scale * 116));
    this.place();
    this.invalidate();
  }

  /** The point of the table under a pixel. */
  private ground(x: number, y: number) {
    const { clientWidth: w, clientHeight: h } = this.renderer.domElement;
    this.ray.setFromCamera(new Vector2((x / w) * 2 - 1, 1 - (y / h) * 2), this.camera);
    const { origin, direction } = this.ray.ray;
    return origin.clone().addScaledVector(direction, -origin.y / direction.y);
  }

  /** How many units `px` pixels are at a point of the table. */
  private wide(at: Vector3, px: number) {
    const depth = this.v.copy(at).applyMatrix4(this.camera.matrixWorldInverse).z;
    return (px * -depth) / (FAR * UNIT * (this.layout?.scale ?? 1));
  }

  /** Finds each seat's place on the table. */
  private place() {
    const { layout, seats } = this;
    if (!layout) return;
    for (const [s, seat] of seats.entries()) {
      const i = (s - this.base + seats.length) % seats.length;
      const spot = layout.spots[i];
      if (!spot) continue;
      seat.at.copy(this.ground(spot.x, spot.y));
      seat.size = this.wide(seat.at, spot.die);
      const { plate } = spot;
      const rest = i
        ? { x: plate.x + plate.w / 2, y: plate.y + plate.h * 0.7 }
        : { x: spot.x, y: spot.y + spot.die * 6 };
      seat.rest.copy(this.ground(rest.x, rest.y));
      if (seat.covered) this.cover(seat, true);
    }
  }

  /** Seats `count` players, the one at `base` nearest the viewer. */
  setSeats(count: number, base: number, wild: boolean) {
    for (const bowl of this.bowls) bowl.visible = false;
    this.base = base;
    this.seats = Array.from({ length: count }, (_, s) => ({
      dice: [],
      at: new Vector3(),
      size: 1,
      rest: new Vector3(),
      bowl: this.bowls[s] as Mesh,
      covered: false,
    }));
    if (wild !== this.wild) {
      this.wild = wild;
      this.faces.map?.dispose();
      this.faces.map = dieTexture(wild);
      this.faces.needsUpdate = true;
    }
    this.place();
    this.invalidate();
  }

  // ------------------------------------------------------------------------------------------- Dice

  private die(value: number, i: number, n: number): DieView {
    return {
      value,
      x: inRow(i, n),
      y: 0.5,
      z: 0,
      size: 1,
      turn: faceUp(value, 0),
      glow: 0,
      dim: 0,
      gone: false,
    };
  }

  /** Puts everything as it lies, with no animation: bowls over dice not known (`null`). */
  set(dice: (readonly number[] | null)[], counts: readonly number[]) {
    // Whoever waits for what was moving goes on, and finds the table changed.
    const stopped = [...this.tweens];
    this.tweens.clear();
    for (const t of stopped) t.done();
    this.particles.clear();
    for (const [s, seat] of this.seats.entries()) {
      const known = dice[s];
      seat.dice = (known ?? []).map((d, i, all) => this.die(d, i, all.length));
      this.cover(seat, !known && (counts[s] ?? 0) > 0);
    }
    this.invalidate();
  }

  private cover(seat: SeatView, covered: boolean) {
    seat.covered = seat.bowl.visible = covered;
    seat.bowl.position.copy(seat.at);
    seat.bowl.rotation.set(0, 0, 0);
    seat.bowl.scale.setScalar(seat.size);
  }

  /** Everyone with dice shakes them under their bowl; the viewer looks under theirs. */
  async roll(counts: readonly number[], own: readonly number[] | null) {
    const jobs = this.seats.map(async (seat, s) => {
      seat.dice = [];
      if (!counts[s]) {
        this.cover(seat, false);
        return;
      }
      const mine = s === this.base;
      await this.wait(mine ? 0 : ((s * 37) % 5) * 26);
      if (this.seats[s] !== seat) return;
      this.cue('shake', s);
      seat.covered = seat.bowl.visible = true;
      let down = false;
      await this.tween(SHAKE, (k) => {
        const at = shakeAt(k);
        const { bowl, size } = seat;
        bowl.position.lerpVectors(seat.rest, seat.at, at.come);
        bowl.position.x += at.side * size;
        bowl.position.y = at.lift * size;
        bowl.rotation.set(0, 0, -at.tilt);
        const grown = mine ? 1 : 0.35 + 0.65 * at.come;
        bowl.scale.set(1 + at.squash, 1 - at.squash, 1 + at.squash).multiplyScalar(size * grown);
        if (k < SLAM || down) return;
        down = true;
        this.cue('slam', s);
        this.dust(seat);
        if (mine) this.knock(0.35);
      });
      if (this.seats[s] !== seat) return;
      this.cover(seat, true);
      if (mine && own) await this.open(s, own);
    });
    await Promise.all(jobs);
  }

  /** Takes a seat's bowl off and spreads its dice into a row. */
  async open(s: number, dice: readonly number[], delay = 0) {
    const seat = this.seats[s];
    if (!seat?.covered) return;
    await this.wait(delay);
    if (this.seats[s] !== seat) return;
    this.cue('lift', s);
    seat.covered = false;
    seat.dice = dice.map((d, i) => this.die(d, i, dice.length));
    const starts = seat.dice.map((_, i) => {
      const at = inBowl(i, dice.length);
      return { ...at, yaw: (((i * 71 + s * 37) % 50) / 50 - 0.5) * 2.4 };
    });
    const spread = this.tween(OPEN, (k) => {
      const t = smooth((k - 0.22) / 0.7);
      for (const [i, die] of seat.dice.entries()) {
        const from = starts[i] as (typeof starts)[number];
        die.x = lerp(from.x, inRow(i, dice.length), t);
        die.z = lerp(from.z, 0, t);
        die.y = 0.5 + Math.sin(Math.PI * t) * 0.16;
        die.turn.copy(faceUp(die.value, from.yaw * (1 - t)));
      }
    });
    const lift = this.tween(OPEN, (k) => {
      const at = openAt(k);
      const { bowl, size } = seat;
      bowl.position.lerpVectors(seat.at, seat.rest, at.away);
      bowl.position.y = at.lift * size * (1 - at.away * 0.4);
      bowl.rotation.set(s === this.base ? at.tilt : -at.tilt, 0, 0);
      bowl.scale.setScalar(size * (s === this.base ? 1 : 1 - at.away * 0.7));
      bowl.visible = k < 1;
    });
    await Promise.all([spread, lift]);
  }

  /** Counts one die: it hops and stays lit. */
  async count(s: number, i: number) {
    const seat = this.seats[s];
    const die = seat?.dice[i];
    if (!seat || !die) return;
    this.sparkle(seat, die);
    await this.tween(400, (k) => {
      const at = hopAt(k);
      die.y = 0.5 + at.lift;
      die.size = at.grow;
      die.glow = ease(k * 3);
      die.dim = 0;
    });
  }

  /** Shows a die as counted, or as one that doesn't count, at once. */
  mark(s: number, i: number, counted: boolean) {
    const die = this.seats[s]?.dice[i];
    if (!die) return;
    die.glow = counted ? 1 : 0;
    die.dim = counted ? 0 : 1;
    this.invalidate();
  }

  /** Darkens every die but those that will be counted. */
  async dim(counts: (value: number) => boolean) {
    const idle = this.seats.flatMap((seat) => seat.dice.filter((d) => !counts(d.value)));
    await this.tween(260, (k) => {
      for (const die of idle) die.dim = smooth(k);
    });
  }

  /** Lifts the viewer's dice that are good for what they are thinking of claiming. */
  think(counts: ((value: number) => boolean) | null) {
    const dice = this.seats[this.base]?.dice ?? [];
    const from = dice.map((d) => d.glow);
    const to = dice.map((d) => (counts?.(d.value) ? 0.62 : 0));
    if (from.every((g, i) => g === to[i])) return;
    void this.tween(150, (k) => {
      for (const [i, die] of dice.entries()) {
        die.glow = lerp(from[i] ?? 0, to[i] ?? 0, smooth(k));
        die.y = 0.5 + die.glow * 0.2;
      }
    });
  }

  /** Takes a die off a seat: it is flicked over the edge, and the others close up. */
  async lose(s: number, i: number) {
    const seat = this.seats[s];
    const die = seat?.dice[i];
    if (!seat || !die) return;
    const from = { x: die.x, z: die.z };
    const middle = this.inlay.position;
    const off = this.v.copy(seat.at).sub(middle).setY(0).normalize();
    // Straight down is where the viewer's own things are: theirs goes off to the side.
    const way = s === this.base ? { x: -0.75, z: 0.66 } : { x: off.x, z: off.z };
    const far = 24 / Math.max(0.3, seat.size);
    const turn = die.turn.clone();
    let flung = false;
    die.dim = 0;
    await this.tween(1000, (k) => {
      const at = loseAt(k);
      die.x = from.x + at.shake + way.x * at.along * far;
      die.z = from.z + way.z * at.along * far;
      die.y = 0.5 + at.lift;
      die.turn.setFromEuler(this.e.set(at.spin, at.spin * 0.6, 0)).multiply(turn);
      if (at.along > 0 && !flung) {
        flung = true;
        this.cue('fling', s);
      }
    });
    die.gone = true;
    seat.dice = seat.dice.filter((d) => d !== die);
    const starts = seat.dice.map((d) => d.x);
    await this.tween(220, (k) => {
      for (const [j, d] of seat.dice.entries())
        d.x = lerp(starts[j] ?? 0, inRow(j, seat.dice.length), smooth(k));
    });
  }

  // ---------------------------------------------------------------------------------------- Effects

  /** Shakes the picture, as when someone strikes the table. */
  knock(power = 1) {
    if (this.low) return;
    this.struck = performance.now();
    this.blow = power;
    this.invalidate();
  }

  private dust(seat: SeatView) {
    if (this.low) return;
    const { at, size } = seat;
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + Math.random() * 0.4;
      const [x, z] = [Math.cos(a), Math.sin(a)];
      this.particles.add(at.x + x * size * 1.7, 0.1, at.z + z * size * 1.7, {
        shape: 'dust',
        color: '#d9b48a',
        size: size * 0.55,
        grow: 2.2,
        ms: 480 + Math.random() * 160,
        opacity: 0.2,
        out: [x * size * 2.6, size * 0.5, z * size * 2.6],
        drag: 4,
      });
    }
  }

  private sparkle(seat: SeatView, die: DieView) {
    const { at, size } = seat;
    for (let i = 0; i < (this.low ? 3 : 7); i++) {
      const a = Math.random() * Math.PI * 2;
      this.particles.add(at.x + die.x * size, size * 1.2, at.z + die.z * size, {
        shape: 'spark',
        color: '#ffcf6a',
        size: size * (0.25 + Math.random() * 0.3),
        ms: 420 + Math.random() * 260,
        out: [Math.cos(a) * size * 2.4, size * (2 + Math.random() * 3), Math.sin(a) * size * 1.6],
        gravity: size * 9,
        drag: 1.4,
      });
    }
  }

  /** Paper scraps rain over the winner. */
  confetti() {
    const half = this.camera.aspect * Math.tan((this.camera.fov * Math.PI) / 360) * FAR;
    for (let i = 0; i < (this.low ? 60 : 190); i++)
      this.particles.add(
        (Math.random() - 0.5) * 2 * half,
        6 + Math.random() * 12,
        -4 + Math.random() * 9,
        {
          shape: 'scrap',
          color: CONFETTI[i % CONFETTI.length] as string,
          size: 0.32 + Math.random() * 0.2,
          ms: 2600 + Math.random() * 1600,
          out: [(Math.random() - 0.5) * 3, -Math.random() * 2, (Math.random() - 0.5) * 2],
          gravity: 3.4,
          drag: 0.9,
        },
      );
    this.invalidate();
  }

  // ---------------------------------------------------------------------------------------- Drawing

  pause(paused: boolean) {
    this.paused = paused;
    if (paused) {
      for (const t of [...this.tweens]) this.end(t);
      this.particles.clear();
    } else this.invalidate();
  }

  private end(t: Tween) {
    this.tweens.delete(t);
    t.step(1);
    t.done();
  }

  private tween(ms: number, step: (k: number) => void) {
    return new Promise<void>((done) => {
      if (this.paused || document.hidden) {
        step(1);
        this.invalidate();
        done();
        return;
      }
      this.tweens.add({ start: performance.now(), ms, step, done });
      step(0);
      this.invalidate();
    });
  }

  private wait(ms: number) {
    return ms > 0 ? this.tween(ms, () => {}) : Promise.resolve();
  }

  private invalidate() {
    if (this.raf || this.paused) return;
    this.raf = requestAnimationFrame(this.frame);
  }

  private readonly frame = (now: number) => {
    this.raf = 0;
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    for (const t of [...this.tweens]) {
      const k = (now - t.start) / t.ms;
      if (k >= 1) this.end(t);
      else t.step(Math.max(0, k));
    }
    if (this.particles.busy) this.particles.update(dt);
    this.draw(now);
    if (this.tweens.size || this.particles.busy || now - this.struck < SHAKE_MS) this.invalidate();
  };

  draw(now = performance.now()) {
    let n = 0;
    for (const seat of this.seats)
      for (const die of seat.dice) {
        if (die.gone || n >= MOST) continue;
        const { at, size } = seat;
        this.v.set(at.x + die.x * size, die.y * size, at.z + die.z * size);
        this.m.compose(this.v, this.q.copy(die.turn), this.s.setScalar(die.size * size));
        this.dice.setMatrixAt(n, this.m);
        this.c.setScalar(1).lerp(DIMMED, die.dim).lerp(LIT, die.glow);
        this.dice.setColorAt(n++, this.c);
      }
    this.dice.count = n;
    this.dice.instanceMatrix.needsUpdate = true;
    if (this.dice.instanceColor) this.dice.instanceColor.needsUpdate = true;
    const shake = shakeOf(now - this.struck) * this.blow * 0.2;
    this.camera.position.set(this.eye.x + shake, this.eye.y + shake * 0.6, this.eye.z);
    this.renderer.render(this.scene, this.camera);
  }
}
