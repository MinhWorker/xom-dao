/**
 * The lot in Three.js. The rules' state is always ahead: each move is timed as it comes, after what still stands in
 * its way on screen, and so are the hand-overs, one after another at the pick-up point. What stands still is one mesh;
 * a frame is drawn only while something moves, and now and then for a customer who looks about.
 */
import * as THREE from 'three';
import type { Level } from '../server/game/levels.js';
import {
  cellsOf,
  type Dir,
  type Drive,
  isLocked,
  LENGTH,
  type Move,
  type No,
  next,
  type Parked,
  parkedAt,
  standing,
  type Vehicle,
} from '../server/game/lot.js';
import { Bits } from './bits.js';
import { ground } from './ground.js';
import {
  AIM,
  cellUnder,
  middleOf,
  OUTSIDE,
  type Room,
  roomOf,
  type Site,
  type Spot,
  siteOf,
  wayOut,
} from './layout.js';
import { LOOKS, type Look } from './looks.js';
import { arch, clamp, farAfter, smooth, timeFor, turnTo, Way } from './motion.js';
import { customer, keeper, SHOULDER } from './people.js';
import { town } from './town.js';
import { chain, padlock, SADDLE, SHACKLED, vehicle } from './vehicles.js';

const PITCH = (57 * Math.PI) / 180;
const FOV = 25;
/** Between two hand-overs of a chain, and how much sooner each next one comes. */
const HAND = 0.44;
const HASTE = 0.03;
/** How long a customer takes to jump on. */
const JUMP = 0.17;

/** What the ear and the words hear about. */
export type Beat =
  | { kind: 'go'; vehicle: number }
  | { kind: 'bump'; vehicle: number; into: number; hard: boolean }
  | { kind: 'shove' }
  | { kind: 'bay'; vehicle: number }
  /** Customer `who` drives off; it is number `n` of the chain of one move. */
  | { kind: 'hand'; who: number; vehicle: number; n: number }
  | { kind: 'no'; vehicle: number; why: No }
  | { kind: 'unlock'; vehicle: number }
  | { kind: 'joy' };

interface Track {
  from: number;
  to: number;
  run(t: number, k: number): void;
  end?: (() => void) | undefined;
}

interface Actor {
  mesh: THREE.Mesh;
  at: { x: number; y: number; z: number };
  heading: number;
  pitch: number;
  roll: number;
  size: number;
  /** The clock time its last move ends. */
  free: number;
}

const headingOf = (dir: Dir) => Math.atan2(-AIM[dir].z, AIM[dir].x);
const vector = new THREE.Vector3();

export class LotView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  /** Turned a quarter on a tall window. */
  private readonly stage = new THREE.Group();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 90);
  private readonly sun = new THREE.DirectionalLight('#fff', 2.5);
  private readonly sky = new THREE.HemisphereLight('#fff', '#888', 1.25);
  private readonly skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.52 });
  private readonly dull = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  private readonly shine = new THREE.MeshBasicMaterial({ vertexColors: true });
  private readonly bits = new Bits();
  private readonly links = chain();
  private readonly lock = padlock();
  private readonly arrows: { mesh: THREE.Mesh; dir: Dir }[] = [];
  private readonly arrowInk = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthTest: false,
    fog: false,
  });
  private readonly keeper: { body: Actor; arm: THREE.Mesh };

  private level: Level | null = null;
  private place = 0;
  site: Site = siteOf({
    width: 1,
    height: 1,
    bays: 1,
    queue: [],
    blocked: [],
    fences: [],
    vehicles: [],
  });
  private still: THREE.Object3D[] = [];
  private cars: Actor[] = [];
  private people: Actor[] = [];
  private chains: (THREE.Mesh | null)[] = [];
  /** Who sits on which vehicle. */
  private riders = new Map<Actor, { car: Actor; kind: Vehicle['kind'] }>();
  private parked: Parked = { noses: [], bays: [], served: 0 };
  /** Customers gone as far as the picture shows. */
  private shown = 0;
  private now = 0;
  private tracks: Track[] = [];
  /** By cell, when the picture has it empty. */
  private clear: number[] = [];
  /** The waiting place each vehicle has taken. */
  private readonly bayOf = new Map<number, Spot>();
  private lastHand = 0;
  private lastBay = 0;
  private asked: { vehicle: number; dirs: Dir[]; hint: boolean } | null = null;
  private size = { width: 1, height: 1 };
  private shift = { x: 0, y: 0 };
  /** Overrides where the lot goes, for the Hub's art. */
  room: Room | null = null;
  tall = false;
  private shake = 0;
  private rest = 1;
  private low = false;
  private dirty = true;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly heard: (beat: Beat) => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.02;
    this.scene.add(this.sun, this.sun.target, this.sky, this.stage);
    this.stage.add(this.bits.mesh);
    for (const dir of ['R', 'D', 'L', 'U'] as const) {
      const mesh = new THREE.Mesh(arrowShape(), this.arrowInk);
      mesh.renderOrder = 5;
      mesh.visible = false;
      mesh.rotation.y = headingOf(dir);
      this.arrows.push({ mesh, dir });
      this.stage.add(mesh);
    }
    const { body, arm } = keeper();
    this.keeper = { body: this.actor(body), arm: new THREE.Mesh(arm, this.skin) };
    this.keeper.arm.position.set(...SHOULDER);
    this.keeper.arm.castShadow = true;
    this.keeper.body.mesh.add(this.keeper.arm);
  }

  private actor(shape: THREE.BufferGeometry): Actor {
    const mesh = new THREE.Mesh(shape, this.skin);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.rotation.order = 'YZX';
    this.stage.add(mesh);
    return {
      mesh,
      at: { x: 0, y: 0, z: 0 },
      heading: 0,
      pitch: 0,
      roll: 0,
      size: 1,
      free: 0,
    };
  }

  setGraphics(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    this.bits.low = low;
    this.sun.castShadow = !low;
    this.build();
    this.resize(this.size.width, this.size.height);
  }

  resize(width: number, height: number) {
    this.size = { width, height };
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.low ? 1 : 2));
    this.renderer.setSize(width, height, false);
    if (height > width !== this.tall) {
      this.tall = height > width;
      this.build();
    }
    this.aim();
    this.dirty = true;
  }

  /** Puts a level on screen as `parked` has it, at once. */
  load(level: Level, place: number, parked: Parked) {
    this.level = level;
    this.place = place;
    this.site = siteOf(level);
    for (const a of [...this.cars, ...this.people]) this.stage.remove(a.mesh);
    this.cars = level.vehicles.map((v) => this.actor(vehicle(v.kind, v.colour)));
    this.people = level.queue.map((colour, i) => this.actor(customer(colour, i * 3 + place)));
    this.chains = level.vehicles.map((v, i) => {
      if (!v.locked) return null;
      const { wheel, x, y } = SHACKLED[v.kind];
      const mesh = new THREE.Mesh(this.links, this.skin);
      mesh.castShadow = true;
      mesh.position.x = wheel;
      const lock = new THREE.Mesh(this.lock, this.skin);
      lock.castShadow = true;
      lock.position.set(x - wheel, y, 0);
      mesh.add(lock);
      (this.cars[i] as Actor).mesh.add(mesh);
      return mesh;
    });
    this.bits.clear();
    this.ask(null);
    this.build();
    this.set(parked);
    this.aim();
  }

  private build() {
    const { level, site } = this;
    if (!level) return;
    for (const o of this.still) {
      this.stage.remove(o);
      if (!(o instanceof THREE.Mesh)) continue;
      o.geometry.dispose();
      const skin = o.material as THREE.MeshStandardMaterial;
      if (skin.map) {
        skin.map.dispose();
        skin.dispose();
      }
    }
    const look = LOOKS[this.place] ?? (LOOKS[0] as Look);
    const { solid, lit } = town(level, site, look, this.tall);
    const body = new THREE.Mesh(solid, this.dull);
    body.castShadow = body.receiveShadow = true;
    this.still = [ground(level, site, look, this.low), body];
    if (lit) this.still.push(new THREE.Mesh(lit, this.shine));
    this.stage.add(...this.still);
    this.stage.rotation.y = this.tall ? Math.PI / 2 : 0;
    this.scene.background = new THREE.Color(look.sky);
    this.scene.fog = new THREE.Fog(look.haze, 24, 46);
    this.sun.color.set(look.sun);
    this.sun.intensity = look.power;
    this.sun.position.set(...look.from);
    this.sky.color.set(look.fill);
    this.sky.groundColor.set(look.under);
    this.sky.intensity = look.fillPower;
    const { left, right, top, bottom } = site.box;
    const middle = this.toStage({ x: (left + right) / 2, z: (top + bottom) / 2 });
    this.sun.position.x += middle.x;
    this.sun.position.z += middle.z;
    this.sun.target.position.set(middle.x, 0, middle.z);
    const reach = Math.max(right - left, bottom - top) / 2 + 3.5;
    const cam = this.sun.shadow.camera;
    Object.assign(cam, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 1,
      far: 42,
    });
    cam.updateProjectionMatrix();
    const { body: man } = this.keeper;
    man.at = { ...site.keeper, y: 0 };
    man.heading = this.toEye(0.5);
    for (const [i, p] of this.people.entries()) if (!this.riders.has(p)) p.heading = this.facing(i);
    this.dirty = true;
  }

  /** From the lot's own ground to the turned one. */
  private toStage = ({ x, z }: Spot): Spot => (this.tall ? { x: z, z: -x } : { x, z });
  /** A heading that looks at the eye, `off` to a side. */
  private toEye = (off: number) => -Math.PI / 2 + off - this.stage.rotation.y;
  /** Those in the queue look at the lot and a little at the player. */
  private facing = (i: number) => this.toEye(this.tall ? 0.25 : -0.55 + ((i * 7) % 5) * 0.08);

  /** Everyone where `parked` says; `soft` lets them hop there. */
  set(parked: Parked, soft = false) {
    const { level, site, now } = this;
    if (!level) return;
    this.tracks = [];
    this.parked = parked;
    this.shown = parked.served;
    this.riders.clear();
    this.clear = new Array<number>(site.width * site.height).fill(0);
    this.lastHand = this.lastBay = now;
    this.keeper.body.at.y = 0;
    const put = (a: Actor, to: Spot | null, heading: number, size: number) => {
      const was = a.mesh.visible;
      a.mesh.visible = to !== null;
      a.free = now;
      a.pitch = a.roll = 0;
      if (!to) return;
      const from = { ...a.at };
      const [h, s] = [a.heading, a.size];
      a.at = { ...to, y: 0 };
      a.heading = heading;
      a.size = size;
      if (!soft || !was || Math.hypot(from.x - to.x, from.z - to.z) < 0.01) return;
      this.track(now, 0.2, (_, k) => {
        const e = smooth(k);
        a.at = {
          x: from.x + (to.x - from.x) * e,
          y: arch(k) * 0.35,
          z: from.z + (to.z - from.z) * e,
        };
        a.heading = h + turnTo(h, heading) * e;
        a.size = s + (size - s) * e;
      });
    };
    level.vehicles.forEach((v, i) => {
      const nose = parked.noses[i] as number;
      const bay = site.bays[parked.bays.indexOf(i)];
      if (bay) this.bayOf.set(i, bay);
      const car = this.cars[i] as Actor;
      if (nose >= 0) put(car, middleOf(site, v, nose), headingOf(v.dir), 1);
      else put(car, bay ?? null, 0, OUTSIDE);
    });
    this.people.forEach((p, i) => {
      put(p, i < parked.served ? null : (site.queue[i - parked.served] ?? null), this.facing(i), 1);
    });
    this.chainUp();
    this.dirty = true;
  }

  private chainUp() {
    const { level } = this;
    if (!level) return;
    this.chains.forEach((mesh, i) => {
      if (!mesh) return;
      mesh.visible = isLocked(level, { ...this.parked, served: this.shown }, i);
      const [lock] = mesh.children;
      if (lock) lock.rotation.y = -this.stage.rotation.y - (this.cars[i] as Actor).heading;
    });
  }

  /** Calls `run` from `from` on for `long` seconds, and once more at the end. */
  private track(from: number, long: number, run: Track['run'], end?: () => void) {
    this.tracks.push({ from, to: from + long, run, end });
  }
  private later = (at: number, run: () => void) => this.track(at, 0, () => {}, run);

  /** Whether all that has happened has been shown. */
  get caught() {
    return !this.tracks.length;
  }

  play(made: Drive) {
    const { level, site, now } = this;
    const v = level?.vehicles[made.vehicle];
    const car = this.cars[made.vehicle];
    if (!level || !v || !car) return;
    this.ask(null);
    const before = this.parked;
    this.parked = made.now;
    const nose = before.noses[made.vehicle] as number;
    const cells = cellsOf(level, v, nose);
    const long = LENGTH[v.kind];
    const start = middleOf(site, v, nose);
    const aim = AIM[made.dir];

    // It sets out when the picture has its way clear.
    let from = Math.max(now, car.free);
    let lead = (made.dir === v.dir || v.kind === 'dap' ? cells[0] : cells.at(-1)) as number;
    const lane: number[] = [];
    for (let i = 0; i < made.steps; i++) {
      lead = next(level, lead, made.dir);
      lane.push(lead);
      from = Math.max(from, (this.clear[lead] ?? 0) - timeFor(i));
    }
    for (const { vehicle: other } of made.shoved)
      from = Math.max(from, this.cars[other]?.free ?? 0);
    this.later(from, () => this.heard({ kind: 'go', vehicle: made.vehicle }));
    const behind = { x: start.x - (aim.x * long) / 2, z: start.z - (aim.z * long) / 2 };
    this.later(from + 0.03, () =>
      this.bits.burst(
        v.kind === 'dap' || v.kind === 'lo' ? 'dust' : 'smoke',
        behind.x,
        0.18,
        behind.z,
        6,
        {
          x: -aim.x,
          z: -aim.z,
        },
      ),
    );

    if (!made.out) {
      this.creep(made, v, car, start, from, cells);
      return;
    }
    const gone = made.steps + long / 2;
    for (const c of [...cells, ...lane]) this.clear[c] = from + timeFor(made.steps + long + 0.4);
    const bay = site.bays[made.bay];
    const goal = bay ?? site.pick;
    const way = new Way([...wayOut(site, start, made.dir, goal.z), ...(bay ? [bay] : [])]);
    const least = timeFor(way.length) + 0.06;
    const there = Math.max(from + least, bay ? this.lastBay + 0.16 : this.lastHand + HAND);
    const h0 = v.kind === 'dap' ? car.heading : headingOf(v.dir);
    const backwards = v.kind === 'lo' && made.dir !== v.dir;
    this.ride(car, way, from, there, {
      heading: h0,
      turn: backwards ? [gone + 0.1, 1.7] : [0, v.kind === 'dap' ? 0.55 : 0.2],
      shrink: [gone, 1.2],
    });
    car.free = there;
    if (bay) {
      this.bayOf.set(made.vehicle, bay);
      this.lastBay = there;
      this.later(there, () => {
        this.heard({ kind: 'bay', vehicle: made.vehicle });
        this.bits.burst('dust', bay.x + 0.7, 0.05, bay.z, 5);
      });
      this.nudge(car, there, 0.09);
      return;
    }
    made.handed.forEach((i, n) => {
      const at = n ? this.lastHand + HAND - Math.min(4, n) * HASTE : there;
      this.hand(
        i,
        before.served + n,
        n + 1,
        n ? Math.max(at, (this.cars[i]?.free ?? 0) + 0.3) : at,
      );
    });
  }

  /** Moves a vehicle along a way so that it is at its end at `there`. */
  private ride(
    car: Actor,
    way: Way,
    from: number,
    there: number,
    {
      heading,
      turn,
      shrink,
    }: { heading: number; turn: [number, number]; shrink?: [number, number] },
  ) {
    const long = there - from;
    const own = timeFor(way.length);
    // It spreads what it has to wait over the way.
    this.track(from, long, (t, k) => {
      const s = farAfter((t / long) * own, way.length);
      const at = way.at(s);
      const ahead = way.heading(s);
      const before = way.heading(Math.max(0, s - 0.3));
      const e = smooth((s - turn[0]) / turn[1]);
      car.at = { ...at, y: 0 };
      car.heading = heading + turnTo(heading, ahead) * e;
      car.roll = clamp(turnTo(before, ahead) * 0.55, -0.42, 0.42) * e;
      car.pitch = Math.max(0, 1 - t / 0.16) * 0.12;
      if (shrink) car.size = 1 + (OUTSIDE - 1) * smooth((s - shrink[0]) / shrink[1]);
      if (k >= 1) car.roll = car.pitch = 0;
    });
  }

  /** Vehicle `i` is handed over to customer `who` at `at`. */
  private hand(i: number, who: number, n: number, at: number) {
    const { level, site } = this;
    const car = this.cars[i] as Actor;
    const person = this.people[who] as Actor;
    const kind = level?.vehicles[i]?.kind ?? 'may';
    this.lastHand = at;
    // Out of its waiting place backwards, then round to the pick-up point.
    const bay = n > 1 ? this.bayOf.get(i) : undefined;
    if (bay) {
      const way = new Way([bay, { x: site.ring.x, z: bay.z }, site.pick]);
      const long = timeFor(way.length) + 0.12;
      this.ride(car, way, at - long, at, { heading: 0, turn: [1.1, 1.2] });
    }
    const seat = SADDLE[kind];
    const leave = at + JUMP;
    this.track(at - 0.05, JUMP + 0.05, (_, k) => {
      const from = site.queue[0] as Spot;
      const to = { x: site.pick.x, z: site.pick.z + seat.x * -OUTSIDE };
      const e = smooth(k);
      person.at = {
        x: from.x + (to.x - from.x) * e,
        y: arch(k) * 0.75 + e * seat.y * OUTSIDE * 0.6,
        z: from.z + (to.z - from.z) * e,
      };
      person.heading = this.facing(who) + turnTo(this.facing(who), -Math.PI / 2) * e;
      person.roll = arch(k) * 0.4;
    });
    this.later(at, () => {
      this.shown = who + 1;
      this.heard({ kind: 'hand', who, vehicle: i, n });
      this.unlocked();
      this.queueUp(who + 1);
    });
    this.later(leave, () => {
      this.riders.set(person, { car, kind });
      this.bits.burst('smoke', site.pick.x, 0.15, site.pick.z - 0.6, 7, { x: 0, z: -1.6 });
      if (n > 1) this.bits.burst('paper', site.pick.x, 0.8, site.pick.z, 5 + n * 5);
    });
    this.track(
      leave,
      0.95,
      (t) => {
        const far = farAfter(t, 14);
        car.at = { x: site.pick.x, y: 0, z: site.pick.z + far };
        car.heading = -Math.PI / 2;
        car.roll = 0;
        car.pitch = Math.min(1, t * 14) * Math.exp(-t * 4) * (kind === 'gac' ? 0.3 : 0.62);
      },
      () => {
        car.mesh.visible = false;
        person.mesh.visible = false;
        this.riders.delete(person);
      },
    );
    car.free = leave + 1;
  }

  /** Everyone still in the queue moves up behind customer `first`. */
  private queueUp(first: number) {
    const { site, now } = this;
    for (let i = first; i < this.people.length; i++) {
      const p = this.people[i] as Actor;
      const to = site.queue[i - first] as Spot;
      const from = { ...p.at };
      this.track(now + (i - first) * 0.022, 0.24, (_, k) => {
        // The next move up takes over from where this one is.
        if (this.shown !== first) return;
        p.at = {
          x: from.x + (to.x - from.x) * smooth(k),
          y: Math.abs(Math.sin(k * Math.PI * 2)) * 0.1,
          z: from.z + (to.z - from.z) * smooth(k),
        };
        p.roll = Math.sin(k * Math.PI * 2) * 0.12;
        if (k >= 1) p.at.y = p.roll = 0;
      });
    }
  }

  /** Chains of those whose owner is now the first fall off. */
  private unlocked() {
    const { level } = this;
    this.chains.forEach((mesh, i) => {
      if (!mesh || !level) return;
      const shut = isLocked(level, { ...this.parked, served: this.shown }, i);
      if (mesh.visible && !shut) {
        const { x, z } = (this.cars[i] as Actor).at;
        this.bits.burst('link', x, 0.5, z, 16);
        this.nudge(this.cars[i] as Actor, this.now, 0.16);
        this.heard({ kind: 'unlock', vehicle: i });
      }
      mesh.visible = shut;
    });
  }

  /** A run that ends inside the lot, with whatever it shoves. */
  private creep(made: Drive, v: Vehicle, car: Actor, start: Spot, from: number, was: number[]) {
    const { level, site } = this;
    if (!level) return;
    const { steps, shoved } = made;
    const aim = AIM[made.dir];
    const slow = shoved.length ? 2.1 : 1.15;
    const long = timeFor(steps) * slow + 0.02;
    const end = from + long;
    const h0 = car.heading;
    const h1 = v.kind === 'dap' ? headingOf(made.dir) : h0;
    const others = shoved.map(({ vehicle: i, from: step }) => {
      const nose = made.now.noses[i] as number;
      const goal = middleOf(site, level.vehicles[i] as Vehicle, nose);
      const far = steps - step;
      return {
        car: this.cars[i] as Actor,
        step,
        at: { x: goal.x - aim.x * far, z: goal.z - aim.z * far },
      };
    });
    for (const { step } of others)
      this.later(from + timeFor(step) * slow, () => this.heard({ kind: 'shove' }));
    this.track(from, long, (t, k) => {
      const far = k >= 1 ? steps : farAfter(t / slow, steps);
      car.at = { x: start.x + aim.x * far, y: 0, z: start.z + aim.z * far };
      if (h1 !== h0) car.heading = h0 + turnTo(h0, h1) * smooth(t / 0.12);
      for (const o of others) {
        const by = Math.max(0, far - o.step);
        o.car.at = { x: o.at.x + aim.x * by, y: 0, z: o.at.z + aim.z * by };
        o.car.roll = by && k < 1 ? Math.sin(t * 60) * 0.06 : 0;
      }
    });
    for (const o of others) o.car.free = end;
    for (const c of was) this.clear[c] = end;
    for (let c = 0; c < this.clear.length; c++)
      if (others.length) this.clear[c] = Math.max(this.clear[c] ?? 0, end);
    car.free = end;
    const nose = made.now.noses[made.vehicle] as number;
    const cells = cellsOf(level, v, nose);
    const front = (made.dir === v.dir || v.kind === 'dap' ? cells[0] : cells.at(-1)) as number;
    const to = next(level, front, made.dir);
    const into = to < 0 ? -1 : (standing(level, made.now.noses)[to] ?? -1);
    this.bump(made.vehicle, into, made.dir, end, steps > 1);
  }

  /** Stops short against something, which feels it too. */
  private bump(i: number, into: number, dir: Dir, at: number, hard: boolean) {
    const car = this.cars[i] as Actor;
    const aim = AIM[dir];
    const base = { ...car.at };
    const power = hard ? 1 : 0.55;
    this.later(at, () => {
      Object.assign(base, car.at);
      this.heard({ kind: 'bump', vehicle: i, into, hard });
      const long = LENGTH[this.level?.vehicles[i]?.kind ?? 'may'] / 2;
      this.bits.burst('spark', base.x + aim.x * long, 0.35, base.z + aim.z * long, hard ? 9 : 4);
      if (hard) this.shake = Math.max(this.shake, 0.6);
    });
    this.track(at + 0.001, 0.26, (_, k) => {
      const swing = Math.sin(k * Math.PI * 2.5) * (1 - k) * power;
      car.at = { x: base.x + aim.x * swing * 0.06, y: 0, z: base.z + aim.z * swing * 0.06 };
      car.pitch = -swing * 0.13;
      if (k >= 1) {
        car.at = { ...base, y: 0 };
        car.pitch = 0;
      }
    });
    const other = this.cars[into];
    if (other) this.sway(other, at + 0.02, 0.16 * power);
  }

  private sway(car: Actor, at: number, by: number) {
    this.track(at, 0.45, (_, k) => {
      car.roll = Math.sin(k * Math.PI * 4) * (1 - k) * by;
      if (k >= 1) car.roll = 0;
    });
  }

  private nudge(car: Actor, at: number, high: number) {
    this.track(at, 0.2, (_, k) => {
      car.at.y = arch(k) * high;
    });
  }

  /** A move that is none: it says why. */
  refuse({ vehicle: i, dir }: Move, why: No) {
    const { level } = this;
    const v = level?.vehicles[i];
    const car = this.cars[i];
    if (!level || !v || !car || (this.parked.noses[i] ?? -1) < 0) return;
    const at = Math.max(this.now, car.free);
    if (why === 'stuck') {
      const cells = cellsOf(level, v, this.parked.noses[i] as number);
      const front = (dir === v.dir || v.kind === 'dap' ? cells[0] : cells.at(-1)) as number;
      const to = next(level, front, dir);
      const into = to < 0 ? -1 : (standing(level, this.parked.noses)[to] ?? -1);
      this.bump(i, into, dir, at, false);
    } else {
      this.sway(car, at, 0.14);
      if (why === 'full')
        for (const p of this.parked.bays)
          if (this.cars[p]) this.nudge(this.cars[p] as Actor, at, 0.14);
      this.later(at, () => this.heard({ kind: 'no', vehicle: i, why }));
    }
    car.free = at + 0.26;
  }

  celebrate() {
    const { site } = this;
    const at = Math.max(this.now, this.lastHand + 0.75);
    this.later(at, () => this.heard({ kind: 'joy' }));
    for (let n = 0; n < 7; n++)
      this.later(at + n * 0.12, () => {
        const x = (Math.random() - 0.5) * site.half.x * 2;
        this.bits.burst('paper', x, 0.6, (Math.random() - 0.5) * site.half.z * 2, 22);
      });
    const { body, arm } = this.keeper;
    this.track(at, 1.5, (t, k) => {
      body.at.y = Math.abs(Math.sin(t * 9)) * 0.28 * (1 - k * 0.5);
      body.heading = this.toEye(0.5) + smooth(k * 1.4) * Math.PI * 4;
      arm.rotation.x = Math.sin(t * 22) * 0.35;
      if (k >= 1) {
        body.at.y = 0;
        body.heading = this.toEye(0.5);
      }
    });
  }

  /** The man waves his arm for `long` seconds. */
  wave(long = 0.8) {
    const { arm } = this.keeper;
    this.track(this.now, long, (t, k) => {
      arm.rotation.x = k >= 1 ? 0 : Math.sin(t * 18) * 0.4;
    });
  }

  /** Arrows round a vehicle, to choose a way by; as a hint one of them, which keeps moving. */
  ask(what: { vehicle: number; dirs: Dir[]; hint?: boolean } | null) {
    this.asked = what && { hint: false, ...what };
    this.dirty = true;
  }

  /** The way whose arrow is at a point of the window. */
  askedAt(px: number, py: number): Move | null {
    const { asked } = this;
    if (!asked) return null;
    const grip = Math.max(26, this.scale * 0.42);
    let best: Move | null = null;
    let least = grip;
    for (const { mesh, dir } of this.arrows) {
      if (!asked.dirs.includes(dir)) continue;
      const p = this.onScreen(mesh.position, mesh.position.y);
      const d = Math.hypot(p.x - px, p.y - py);
      if (d >= least) continue;
      least = d;
      best = { vehicle: asked.vehicle, dir };
    }
    return best;
  }

  private drawArrows() {
    const { asked, level } = this;
    const v = asked && level?.vehicles[asked.vehicle];
    const car = asked && this.cars[asked.vehicle];
    let moving = false;
    for (const { mesh, dir } of this.arrows) {
      mesh.visible = !!asked?.dirs.includes(dir);
      if (!mesh.visible || !v || !car) continue;
      const along = v.kind === 'dap' || dir === v.dir || dir === opposite(v.dir);
      const far = (along ? LENGTH[v.kind] / 2 : 0.5) + 0.42;
      const by = asked?.hint ? 0.14 * Math.sin(this.now * 7) + 0.1 : 0;
      const { x, z } = AIM[dir];
      mesh.position.set(car.at.x + x * (far + by), 0.62, car.at.z + z * (far + by));
      mesh.scale.setScalar(asked?.hint ? 1.15 : 0.92);
      moving = moving || !!asked?.hint;
    }
    return moving;
  }

  /** Moves everything on by `dt` seconds and draws, if there is anything to see. */
  draw(dt: number) {
    if (!this.level) return;
    // While much waits to be shown, it hurries.
    const behind = this.tracks.reduce((m, t) => Math.max(m, t.to), 0) - this.now;
    this.now += dt * (behind > 3 ? 1.8 : 1);
    const { now } = this;
    let busy = this.dirty || this.tracks.length > 0;
    for (const track of [...this.tracks].sort((a, b) => a.from - b.from)) {
      if (now < track.from || !this.tracks.includes(track)) continue;
      const long = track.to - track.from;
      track.run(Math.min(long, now - track.from), long ? clamp((now - track.from) / long) : 1);
      if (now >= track.to) {
        this.tracks.splice(this.tracks.indexOf(track), 1);
        track.end?.();
      }
    }
    if (this.bits.busy) busy = true;
    this.bits.move(dt);
    if (this.drawArrows()) busy = true;
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 4.5);
      this.view(this.shake * Math.sin(now * 80) * 3);
      busy = true;
    }
    if (!busy) {
      this.idle(dt);
      return;
    }
    this.dirty = false;
    for (const [person, { car, kind }] of this.riders) {
      const seat = SADDLE[kind];
      const [c, s] = [Math.cos(car.heading), Math.sin(car.heading)];
      const x = seat.x * car.size;
      person.at = {
        x: car.at.x + c * x,
        y: car.at.y + (seat.y - 0.22) * car.size + car.pitch * 0.35,
        z: car.at.z - s * x,
      };
      person.heading = car.heading;
      person.pitch = car.pitch;
      person.roll = 0;
    }
    for (const a of [...this.cars, ...this.people, this.keeper.body]) {
      const { mesh } = a;
      if (!mesh.visible) continue;
      mesh.position.set(a.at.x, a.at.y + Math.max(0, a.pitch) * 0.55 * a.size, a.at.z);
      mesh.rotation.set(a.roll, a.heading, a.pitch);
      mesh.scale.setScalar(a.size);
    }
    if (this.sun.castShadow) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  /** Someone who waits gets restless. */
  private idle(dt: number) {
    this.rest -= dt;
    if (this.rest > 0) return;
    this.rest = (this.low ? 3 : 0.7) + Math.random() * 1.4;
    const left = this.people.length - this.shown;
    if (Math.random() < 0.2 || !left) {
      this.wave();
      return;
    }
    const n = Math.random() < 0.45 ? 0 : Math.floor(Math.random() * left);
    const p = this.people[this.shown + n] as Actor;
    const home = this.facing(this.shown + n);
    const hop = Math.random() < 0.5 || n === 0;
    const by = (Math.random() < 0.5 ? -1 : 1) * 0.7;
    this.track(this.now, hop ? 0.36 : 0.9, (_, k) => {
      if (hop) p.at.y = Math.abs(Math.sin(k * Math.PI * 2)) * 0.13;
      else p.heading = home + arch(k) * by;
      if (k >= 1) {
        p.at.y = 0;
        p.heading = home;
      }
    });
  }

  private scale = 40;

  private aim() {
    if (!this.level) return;
    const { width, height } = this.size;
    const { camera, site } = this;
    const room = this.room ?? roomOf(width, height);
    camera.aspect = width / height;
    camera.clearViewOffset();
    const { left, right, top, bottom } = site.box;
    const points = [
      [left, 0, top],
      [left, 0, bottom],
      [right, 0, bottom],
      [right, this.tall ? 0.9 : 0, top],
      [left, 0, top],
    ].map(([x = 0, y = 0, z = 0]) => {
      const s = this.toStage({ x, z });
      return new THREE.Vector3(s.x, y, s.z);
    });
    const middle = this.toStage({ x: (left + right) / 2, z: (top + bottom) / 2 });
    let far = 20;
    const look = () => {
      camera.position.set(middle.x, Math.sin(PITCH) * far, middle.z + Math.cos(PITCH) * far);
      camera.lookAt(middle.x, 0, middle.z);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
    };
    for (let n = 0; n < 7; n++) {
      look();
      const box = new THREE.Box2();
      for (const p of points) {
        const q = vector.copy(p).project(camera);
        box.expandByPoint(new THREE.Vector2(((q.x + 1) / 2) * width, ((1 - q.y) / 2) * height));
      }
      const [bw, bh] = [box.max.x - box.min.x, box.max.y - box.min.y];
      const fit = Math.max(bw / (room.right - room.left), bh / (room.bottom - room.top));
      this.shift = {
        x: (room.left + room.right) / 2 - (box.min.x + box.max.x) / 2,
        y: (room.top + room.bottom) / 2 - (box.min.y + box.max.y) / 2,
      };
      this.scale = height / (2 * Math.tan((FOV * Math.PI) / 360) * far);
      far *= Math.max(fit, n > 2 ? this.scale / Math.min(128, Math.min(width, height) * 0.19) : 0);
    }
    look();
    camera.far = far + 60;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = far + 7;
      this.scene.fog.far = far + 24;
    }
    this.view(0);
  }

  private view(shake: number) {
    const { width, height } = this.size;
    this.camera.setViewOffset(width, height, -this.shift.x + shake, -this.shift.y, width, height);
    this.camera.updateMatrixWorld();
  }

  /** Where a point over the ground is on the screen (CSS px). */
  private onScreen(spot: Spot, y: number) {
    const { x, z } = this.toStage(spot);
    const q = vector.set(x, y, z).project(this.camera);
    return { x: ((q.x + 1) / 2) * this.size.width, y: ((1 - q.y) / 2) * this.size.height };
  }

  /** The vehicle under a point of the window, as the rules have it. */
  carAt(px: number, py: number): number {
    const { level, site, camera } = this;
    if (!level) return -1;
    const { width, height } = this.size;
    const dir = vector
      .set((px / width) * 2 - 1, 1 - (py / height) * 2, 0.5)
      .unproject(camera)
      .sub(camera.position);
    const k = (0.3 - camera.position.y) / dir.y;
    const [x, z] = [camera.position.x + dir.x * k, camera.position.z + dir.z * k];
    const cell = cellUnder(site, this.tall ? { x: -z, z: x } : { x, z });
    return cell < 0 ? -1 : (standing(level, this.parked.noses)[cell] ?? -1);
  }

  /** Where a vehicle can be tapped, for tests. */
  spotOf(i: number) {
    const v = this.level?.vehicles[i];
    if (!v) return { x: 0, y: 0 };
    return this.onScreen(middleOf(this.site, v, this.parked.noses[i] ?? 0), 0.3);
  }

  overCar = (i: number) => this.onScreen(this.cars[i]?.at ?? { x: 0, z: 0 }, 1.15);
  /** Over the head of the customer who is `n`th in the queue, and over the keeper's. */
  overHead = (n: number) => this.onScreen(this.site.queue[n] ?? this.site.pick, 1.15);
  overKeeper = () => this.onScreen(this.site.keeper, 1.25);
  overPick = () => this.onScreen(this.site.pick, 1);

  /** The state a level starts in, for the Hub's art. */
  fresh = () => this.level && this.set(parkedAt(this.level));

  get cost() {
    const { calls, triangles } = this.renderer.info.render;
    return { calls, triangles };
  }
}

const opposite = (dir: Dir): Dir => ({ R: 'L', L: 'R', U: 'D', D: 'U' })[dir] as Dir;

/** A fat arrow lying flat, pointing at +x, with a dark rim. */
function arrowShape(): THREE.BufferGeometry {
  const make = (g: number, y: number, color: string) => {
    const s = new THREE.Shape();
    s.moveTo(-0.3 - g, -0.13 - g);
    s.lineTo(0.02 - g * 0.4, -0.13 - g);
    s.lineTo(0.02 - g * 0.4, -0.33 - g * 2);
    s.lineTo(0.4 + g * 1.7, 0);
    s.lineTo(0.02 - g * 0.4, 0.33 + g * 2);
    s.lineTo(0.02 - g * 0.4, 0.13 + g);
    s.lineTo(-0.3 - g, 0.13 + g);
    const shape = new THREE.ShapeGeometry(s)
      .rotateX(-Math.PI / 2)
      .translate(0, y, 0)
      .toNonIndexed();
    const c = new THREE.Color(color);
    const list = Array.from({ length: shape.getAttribute('position').count }, () => [
      c.r,
      c.g,
      c.b,
    ]);
    shape.setAttribute('color', new THREE.Float32BufferAttribute(list.flat(), 3));
    return shape;
  };
  const [rim, face] = [make(0.06, 0, '#23242c'), make(0, 0.01, '#ffffff')];
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'color'])
    out.setAttribute(
      name,
      new THREE.Float32BufferAttribute(
        [
          ...(rim.getAttribute(name).array as Float32Array),
          ...(face.getAttribute(name).array as Float32Array),
        ],
        3,
      ),
    );
  return out;
}
