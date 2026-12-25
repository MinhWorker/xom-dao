/**
 * The yard in Three.js. The rules' state is always ahead: each step is a `Show` in a queue, played one after
 * another (faster while more wait). What stands still is one mesh; boxes, the kid and the puppies are one each. A
 * frame is drawn only while something moves, and now and then for a blink or a bark.
 */
import * as THREE from 'three';
import type { Level } from '../server/game/levels.js';
import { type Dir, gatesOpen, type Push, type Step, SUNK, type Yard } from '../server/game/yard.js';
import { Kid, Pup } from './actors.js';
import { Bits } from './bits.js';
import { heart } from './figures.js';
import { buildLand, type Land } from './land.js';
import { AIM, across, type Plot, plotOf, type Room, roomOf, type Spot } from './layout.js';
import { LOOKS, type Look } from './looks.js';
import {
  arch,
  BUMP,
  clamp,
  PUSH,
  rollAt,
  rollTime,
  SINK,
  Spring,
  STEP,
  smooth,
  spell,
} from './motion.js';
import { BARREL, barrel, crate, GATE, TALL } from './props.js';

const PITCH = (60 * Math.PI) / 180;
const FOV = 25;
/** While more than a few steps wait, the one on screen hurries. */
const HURRY = 1.7;
/** The top of a box that fills water, and how far its walkers stand below the floor. */
const DECK = -0.05;

/** What the ear and the words hear about. */
export type Beat =
  | { kind: 'step' }
  | { kind: 'push'; barrel: boolean; cells: number }
  | { kind: 'stuck' }
  | { kind: 'clank'; cells: number }
  | { kind: 'splash' }
  | { kind: 'plate'; on: boolean }
  | { kind: 'gate'; open: boolean }
  | { kind: 'bark'; pup: number }
  | { kind: 'found'; pup: number }
  | { kind: 'joy' };

type Show =
  | { kind: 'step'; dir: Dir; step: Step }
  | { kind: 'set'; yard: Yard; trail: number[] }
  | { kind: 'joy' };

interface Box {
  mesh: THREE.Mesh;
  barrel: boolean;
  at: Spot;
  sunk: boolean;
  /** How far a barrel has turned, and which way its axis lies. */
  turned: number;
  track: { from: Spot; to: Spot; aim: Spot; start: number; long: number; cells: number } | null;
  sinking: number;
  squash: Spring;
}

const vector = new THREE.Vector3();

export class YardView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 90);
  private readonly sun = new THREE.DirectionalLight('#fff', 2.5);
  private readonly sky = new THREE.HemisphereLight('#fff', '#8a7a50', 1.25);
  private readonly skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 });
  private readonly shapes = { crate: crate(), barrel: barrel() };
  private readonly bits = new Bits();
  private readonly arrow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly mark: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private readonly hearts: { mesh: THREE.Mesh; at: number }[];
  private readonly kid = new Kid(this.skin);
  private level: Level | null = null;
  private look: Look = LOOKS[0] as Look;
  private place = 0;
  private plot: Plot = plotOf({ width: 1, height: 1 }, false);
  private land: Land | null = null;
  private boxes: Box[] = [];
  private pups: Pup[] = [];
  private yard: Yard = { kid: 0, boxes: [], filled: [], found: [] };
  /** The cells the kid has left, the last one first. */
  private trail: number[] = [];
  private readonly gate = new Spring(200, 19);
  private pressed: boolean[] = [];
  private size = { width: 1, height: 1 };
  private shift = { x: 0, y: 0 };
  /** Overrides where the yard goes, for the Hub's art. */
  room: Room | null = null;
  private now = 0;
  private shows: Show[] = [];
  private until = 0;
  private due: { at: number; run: () => void }[] = [];
  private shake = 0;
  private hinted: { cell: number; dir: Dir } | null = null;
  private marked: { cell: number; at: number } | null = null;
  private rest = 1.5;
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
    this.scene.environment = daylight(this.renderer);
    this.scene.environmentIntensity = 0.3;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.025;
    const flat = { transparent: true, depthTest: false, fog: false } as const;
    this.arrow = new THREE.Mesh(
      arrowShape(),
      new THREE.MeshBasicMaterial({ vertexColors: true, ...flat }),
    );
    this.arrow.renderOrder = 5;
    this.arrow.visible = false;
    this.mark = new THREE.Mesh(
      new THREE.RingGeometry(0.24, 0.33, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false }),
    );
    this.mark.visible = false;
    const shape = heart();
    this.hearts = Array.from({ length: 6 }, () => ({
      mesh: new THREE.Mesh(shape, this.skin),
      at: -9,
    }));
    for (const { mesh } of this.hearts) {
      mesh.visible = false;
      this.scene.add(mesh);
    }
    this.scene.add(this.sun, this.sun.target, this.sky, this.bits.mesh, this.arrow, this.mark);
    this.scene.add(this.kid.rig.group);
  }

  setGraphics(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    this.bits.low = low;
    this.sun.castShadow = !low;
    this.build();
    this.resize(this.size.width, this.size.height);
  }

  get over() {
    return this.plot.over;
  }

  resize(width: number, height: number) {
    this.size = { width, height };
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.low ? 1 : 2));
    this.renderer.setSize(width, height, false);
    if (this.level && plotOf(this.level, height > width).over !== this.plot.over) {
      // Laid out anew: whatever was on its way is there.
      for (const show of this.shows.splice(0)) if (show.kind !== 'joy') this.skip(show);
      this.build();
    }
    this.aim();
    this.dirty = true;
  }

  private skip(show: Exclude<Show, { kind: 'joy' }>) {
    if (show.kind === 'set') {
      this.yard = show.yard;
      this.trail = show.trail;
      return;
    }
    if (show.step.moved) this.trail = [show.step.from, ...this.trail].slice(0, 4);
    this.yard = show.step.yard;
  }

  /** Puts a level on screen as `yard` has it, at once. */
  load(level: Level, place: number, yard: Yard, trail: number[]) {
    this.level = level;
    this.place = place;
    this.yard = yard;
    this.trail = trail;
    this.shows = [];
    this.due = [];
    this.until = 0;
    this.hinted = null;
    this.marked = null;
    this.rest = 1;
    this.bits.clear();
    this.kid.mood = 'calm';
    this.build();
    this.aim();
  }

  private build() {
    const { level } = this;
    if (!level) return;
    if (this.land) {
      this.land.group.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        const skin = o.material as THREE.MeshStandardMaterial;
        skin.map?.dispose();
        skin.dispose();
        if (o instanceof THREE.InstancedMesh) o.dispose();
      });
      this.scene.remove(this.land.group);
    }
    for (const { mesh } of this.boxes) this.scene.remove(mesh);
    for (const pup of this.pups) this.scene.remove(pup.rig.group);
    this.look = LOOKS[this.place] ?? (LOOKS[0] as Look);
    this.plot = plotOf(level, this.size.height > this.size.width);
    this.land = buildLand(level, this.plot, this.look, this.low);
    this.scene.add(this.land.group);
    this.boxes = level.boxes.map(({ kind }, i) => {
      const mesh = new THREE.Mesh(this.shapes[kind], this.skin);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (kind === 'barrel') mesh.rotation.y = i % 2 ? Math.PI / 2 : 0;
      this.scene.add(mesh);
      return {
        mesh,
        barrel: kind === 'barrel',
        at: { x: 0, z: 0 },
        sunk: false,
        turned: 0.6 + i,
        track: null,
        sinking: -9,
        squash: new Spring(360, 15),
      };
    });
    this.pups = level.pups.map((_, i) => new Pup(i, this.skin));
    for (const pup of this.pups) this.scene.add(pup.rig.group);
    this.set();

    const { sky, haze, sun, from, power, fill, dim, land } = this.look;
    this.scene.background = new THREE.Color(sky);
    this.scene.fog = new THREE.Fog(haze, 24, 46);
    this.sun.color.set(sun);
    this.sun.intensity = power;
    this.sun.position.set(...from);
    this.sky.color.set(fill);
    this.sky.groundColor.set(land);
    this.sky.intensity = dim;
    const reach = Math.max(this.plot.columns, this.plot.rows) / 2 + 5;
    const cam = this.sun.shadow.camera;
    Object.assign(cam, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 1,
      far: 40,
    });
    cam.updateProjectionMatrix();
    this.dirty = true;
  }

  private spot = (cell: number): Spot => this.plot.spots[cell] ?? { x: 0, z: 0 };
  /** How far below the floor one stands there. */
  private depth = (cell: number) => (this.level?.ground[cell] === 'water' ? -DECK : 0);

  /** Everything where `yard` says, with no way there. */
  private set() {
    const { level, yard } = this;
    if (!level) return;
    this.kid.put(this.spot(yard.kid), this.depth(yard.kid));
    const looks = this.pupTowards(yard.kid);
    if (looks) this.kid.face(looks);
    this.setBoxes();
    this.pups.forEach((pup, i) => {
      const cell = this.pupCell(i);
      pup.found = yard.found.includes(i);
      pup.put(this.spot(cell), this.depth(cell));
      this.turnToKid(pup, cell);
    });
    this.press(false);
    this.gate.rest(gatesOpen(level, yard) ? 1 : 0);
  }

  private setBoxes() {
    const { level, yard } = this;
    // Which of the sunk boxes lies in which water does not matter, as long as each lies in one.
    const filled = [...yard.filled];
    this.boxes.forEach((box, i) => {
      const cell = yard.boxes[i] ?? SUNK;
      box.sunk = cell === SUNK;
      box.track = null;
      box.sinking = -9;
      box.squash.rest();
      box.at = this.spot(box.sunk ? (filled.shift() ?? 0) : cell);
      if (box.barrel && !box.sunk) box.turned = 0.6 + (level?.boxes[i]?.at ?? 0);
    });
  }

  private pupCell(i: number): number {
    const order = this.yard.found.indexOf(i);
    return order < 0
      ? (this.level?.pups[i] ?? 0)
      : (this.trail[Math.min(order, this.trail.length - 1)] ?? this.yard.kid);
  }

  private pupTowards(cell: number): Spot | null {
    const left = this.pups.findIndex((_, i) => !this.yard.found.includes(i));
    const to = this.level?.pups[left];
    if (to === undefined) return null;
    const [a, b] = [this.spot(cell), this.spot(to)];
    // Three quarters to the viewer, whichever way it looks.
    return { x: Math.sign(b.x - a.x) || 0.4, z: 1.3 };
  }

  private turnToKid(pup: Pup, cell: number) {
    const [a, b] = [this.spot(cell), this.spot(this.yard.kid)];
    pup.face({ x: clamp((b.x - a.x) * 0.5, -1, 1), z: b.z < a.z - 1 ? 0.5 : 1.1 });
  }

  play(dir: Dir, step: Step) {
    this.hint(null);
    this.shows.push({ kind: 'step', dir: across(dir, this.plot.over), step });
  }

  /** Taken back, or begun again. */
  back(yard: Yard, trail: number[]) {
    this.hint(null);
    this.shows.push({ kind: 'set', yard, trail });
  }

  celebrate() {
    this.shows.push({ kind: 'joy' });
  }

  /** Whether all that has happened has been shown. */
  get caught() {
    return !this.shows.length && this.now >= this.until;
  }

  /** Whether another step now would follow on from the last without a stop. */
  get ready() {
    return !this.shows.length && this.until - this.now < 0.05;
  }

  hint(at: { cell: number; dir: Dir } | null) {
    this.hinted = at && { cell: at.cell, dir: across(at.dir, this.plot.over) };
    this.arrow.visible = at !== null;
    this.dirty = true;
  }

  /** Shows where a tap sent the kid. */
  goal(cell: number) {
    this.marked = { cell, at: this.now };
    this.dirty = true;
  }

  private later(at: number, run: () => void) {
    this.due.push({ at, run });
    this.due.sort((a, b) => a.at - b.at);
  }

  private begin(show: Show) {
    // One step follows on from the other, whatever the frames.
    const now = this.now - this.until < 0.06 ? this.until : this.now;
    if (show.kind === 'joy') {
      this.kid.feel('joy', now);
      this.kid.face({ x: 0, z: 1 });
      this.pups.forEach((pup, i) => {
        pup.feel('joy', now);
        pup.face({ x: i % 2 ? -0.3 : 0.3, z: 1 });
      });
      const { x, z } = this.kid.at;
      for (let n = 0; n < 4; n++)
        this.later(now + n * 0.3, () => this.bits.burst('petal', x, 1, z, 18));
      this.heard({ kind: 'joy' });
      this.until = now + 1.35;
      return;
    }
    if (show.kind === 'set') {
      this.yard = show.yard;
      this.trail = show.trail;
      this.kid.low = this.depth(this.yard.kid);
      this.kid.mood = 'calm';
      this.kid.go(this.spot(this.yard.kid), now, 0.2, 'back');
      this.pups.forEach((pup, i) => {
        const cell = this.pupCell(i);
        pup.found = this.yard.found.includes(i);
        pup.low = this.depth(cell);
        pup.mood = 'calm';
        pup.go(this.spot(cell), now, 0.2, 'back');
        this.turnToKid(pup, cell);
      });
      this.setBoxes();
      for (const box of this.boxes) box.squash.speed = -1.6;
      this.press(true);
      this.until = now + 0.2;
      return;
    }
    this.step(show.dir, show.step, now);
  }

  private step(dir: Dir, { moved, from, to, push, stuck, pup, yard }: Step, now: number) {
    const aim = AIM[dir];
    const at = this.spot(from);
    if (!moved) {
      this.kid.go({ x: at.x + aim.x, z: at.z + aim.z }, now, BUMP, 'bump');
      this.later(now + BUMP * 0.5, () => {
        const box = this.boxes[stuck];
        if (box) {
          box.squash.speed -= 1.4;
          this.bits.burst('dust', at.x + aim.x * 0.5, 0.2, at.z + aim.z * 0.5, 4);
        }
        this.heard({ kind: 'stuck' });
      });
      this.later(now + BUMP, () => this.kid.feel('stuck', this.now));
      this.until = now + BUMP + 0.02;
      return;
    }
    this.yard = yard;
    const long = push ? PUSH : STEP;
    this.kid.go(this.spot(to), now, long, push ? 'push' : 'walk');
    this.kid.low = this.depth(to);
    // Those found walk in the kid's steps.
    const followers = yard.found.filter((i) => i !== pup);
    this.trail = [from, ...this.trail].slice(0, 4);
    followers.forEach((i, order) => {
      const cell = this.trail[order];
      const dog = this.pups[i];
      if (cell === undefined || !dog) return;
      dog.low = this.depth(cell);
      dog.go(this.spot(cell), now + 0.03, long);
    });
    let end = now + long;
    if (push) end = Math.max(end, this.pushed(push, aim, now, long));
    else this.heard({ kind: 'step' });
    if (pup >= 0) {
      const dog = this.pups[pup] as Pup;
      // It makes room, and is hugged.
      this.later(now + long * 0.6, () => {
        dog.found = true;
        dog.feel('found', this.now);
        this.love(this.spot(to));
        this.heard({ kind: 'found', pup });
      });
      const behind = this.trail[followers.length] ?? from;
      dog.low = this.depth(behind);
      dog.go(this.spot(behind), now, long + 0.1, 'back');
      end = Math.max(end, now + long + 0.25);
    }
    this.until = end;
  }

  /** A box on its way; says when it is there. */
  private pushed({ box: index, from, to, sunk }: Push, aim: Spot, now: number, step: number) {
    const box = this.boxes[index] as Box;
    const [a, b] = [this.spot(from), this.spot(to)];
    const cells = Math.abs(b.x - a.x) + Math.abs(b.z - a.z);
    const long = box.barrel ? Math.max(step, rollTime(cells)) : step;
    box.track = { from: a, to: b, aim, start: now, long, cells };
    box.at = a;
    if (box.barrel) box.mesh.rotation.y = aim.x ? Math.PI / 2 : 0;
    this.heard({ kind: 'push', barrel: box.barrel, cells });
    this.bits.burst('dust', a.x - aim.x * 0.3, 0.05, a.z - aim.z * 0.3, 4);
    this.later(now + long, () => {
      box.track = null;
      box.at = b;
      if (sunk) {
        box.sunk = true;
        box.sinking = this.now;
        this.bits.burst('water', b.x, 0, b.z, 30);
        this.heard({ kind: 'splash' });
      } else if (box.barrel) {
        box.squash.speed -= 1.5;
        if (cells > 1) this.shake = Math.max(this.shake, 0.5);
        this.bits.burst('dust', b.x + aim.x * 0.4, 0.2, b.z + aim.z * 0.4, 6);
        this.heard({ kind: 'clank', cells });
      }
      this.press(true);
    });
    return now + long + (sunk ? SINK * 0.6 : 0);
  }

  /** Plates go down under boxes, and the gates with them. */
  private press(aloud: boolean) {
    const { level, yard } = this;
    if (!level) return;
    const now = this.land?.plates.map((p) => yard.boxes.includes(p.cell)) ?? [];
    now.forEach((on, i) => {
      const plate = this.land?.plates[i];
      if (!plate) return;
      plate.top.position.y = on ? -0.03 : 0;
      plate.rim.material.color.set(on ? '#45d06c' : '#ffc42e');
      if (aloud && on !== this.pressed[i]) this.heard({ kind: 'plate', on });
    });
    this.pressed = now;
    const open = gatesOpen(level, yard) ? 1 : 0;
    if (aloud && level.ground.includes('gate') && open !== this.gate.goal) {
      this.heard({ kind: 'gate', open: open === 1 });
      for (const { position } of this.land?.gates ?? [])
        this.bits.burst('dust', position.x, 0.05, position.z, 8);
    }
    this.gate.goal = open;
    this.dirty = true;
  }

  private love({ x, z }: Spot) {
    this.hearts.forEach((h, i) => {
      h.at = this.now + i * 0.12;
      h.mesh.position.set(x + (i % 2 ? 0.25 : -0.25) + (i - 2.5) * 0.06, 0, z + 0.1);
    });
  }

  /** Moves everything on by `dt` seconds and draws, if there is anything to see. */
  draw(dt: number) {
    if (!this.level) return;
    const rate = this.shows.length > 3 ? HURRY : 1;
    this.now += dt * rate;
    const due = () => {
      while (this.due.length && (this.due[0]?.at ?? 0) <= this.now) this.due.shift()?.run();
    };
    due();
    if (this.shows.length && this.now >= this.until) this.begin(this.shows.shift() as Show);

    let busy = this.dirty || this.shows.length > 0 || this.due.length > 0;
    if (this.kid.step(this.now, dt * rate)) busy = true;
    for (const pup of this.pups) if (pup.step(this.now, dt * rate)) busy = true;
    for (const box of this.boxes) if (this.moveBox(box, dt * rate)) busy = true;
    if (!this.gate.still) busy = true;
    this.gate.step(dt);
    for (const { position } of this.land?.gates ?? [])
      position.y = -clamp(this.gate.value, -0.08, 1.02) * (GATE + 0.04);
    if (this.bits.busy) busy = true;
    this.bits.move(dt);
    for (const { mesh, at } of this.hearts) {
      const t = (this.now - at) / 1.1;
      const on = t > 0 && t < 1;
      if (on || mesh.visible) busy = true;
      mesh.visible = on;
      if (!on) continue;
      mesh.position.y = 0.95 + t * 0.9;
      mesh.rotation.set(-0.7, Math.sin(t * 9 + at) * 0.4, 0);
      mesh.scale.setScalar(Math.min(1, t * 6) * smooth((1 - t) * 3) * 0.95);
    }
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 4);
      this.view(this.shake * Math.sin(this.now * 70) * 3);
      busy = true;
    }
    if (this.marked) {
      const t = (this.now - this.marked.at) / 0.45;
      this.mark.visible = t < 1;
      const { x, z } = this.spot(this.marked.cell);
      this.mark.position.set(x, 0.03, z);
      this.mark.scale.setScalar(1.25 - 0.45 * smooth(t));
      this.mark.material.opacity = 0.9 * (1 - smooth(t));
      if (t >= 1) this.marked = null;
      busy = true;
    } else this.mark.visible = false;
    if (this.hinted) {
      const t = (this.now * 1.1) % 1;
      const { x, z } = AIM[this.hinted.dir];
      const at = this.spot(this.hinted.cell);
      const go = (smooth(t) - 0.5) * 0.6;
      this.arrow.position.set(at.x + x * go, 0.95, at.z + z * go);
      this.arrow.scale.setScalar(0.72);
      this.arrow.rotation.set(0, Math.atan2(-z, x), 0);
      this.arrow.material.opacity = 0.4 + spell(t, 1, 0.3) * 0.6;
      busy = true;
    }
    if (!busy) {
      this.idle(dt);
      return;
    }
    this.dirty = false;
    if (this.sun.castShadow) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  private moveBox(box: Box, dt: number): boolean {
    const { mesh, track } = box;
    let busy = track !== null || !box.squash.still;
    if (track) {
      const k = clamp((this.now - track.start) / track.long);
      const far = box.barrel ? rollAt(this.now - track.start, track.cells) : k * track.cells;
      const gone = clamp(far, 0, track.cells);
      const before = Math.abs(box.at.x - track.from.x) + Math.abs(box.at.z - track.from.z);
      box.at = { x: track.from.x + track.aim.x * gone, z: track.from.z + track.aim.z * gone };
      box.turned += ((gone - before) / BARREL) * (track.aim.x + track.aim.z);
    }
    box.squash.step(dt);
    const s = clamp(box.squash.value, -0.3, 0.3);
    const rest = box.barrel ? BARREL : 0;
    let y = rest;
    let size = 1;
    if (box.sunk) {
      const t = this.now - box.sinking;
      const down = clamp(t / SINK);
      if (t < SINK + 0.5) busy = true;
      const bob = t > SINK ? Math.sin((t - SINK) * 14) * 0.05 * smooth(1 - (t - SINK) * 2) : 0;
      const deck = box.barrel ? DECK - BARREL * 1.25 : DECK - TALL;
      y = rest + (deck - rest) * down * down + bob - arch(down) * 0.02;
      size = 1 + 0.16 * down;
    }
    mesh.position.set(box.at.x, y, box.at.z);
    mesh.scale.set(
      size * (1 - s * 0.4),
      box.sunk && box.barrel ? 1.25 : 1 + s,
      size * (1 - s * 0.4),
    );
    if (box.barrel) mesh.rotation.set(box.turned, mesh.rotation.y, 0, 'YXZ');
    return busy;
  }

  private idle(dt: number) {
    this.rest -= dt;
    if (this.rest > 0) return;
    this.rest = (this.low ? 2.6 : 1.1) + Math.random() * 1.5;
    const r = Math.random();
    const lost = this.pups.filter((p) => p.idle && !p.found);
    const dog = lost[Math.floor(Math.random() * lost.length)];
    if (r < 0.35 && dog) {
      dog.feel('bark', this.now);
      this.heard({ kind: 'bark', pup: dog.index });
    } else if (r < 0.7) {
      const any = this.pups[Math.floor(Math.random() * this.pups.length)];
      if (any?.idle)
        any.feel(
          (['wag', 'wag', 'blink', 'look', 'scratch'] as const)[Math.floor(Math.random() * 5)] ??
            'wag',
          this.now,
        );
    } else if (this.kid.idle) this.kid.feel(r < 0.9 ? 'blink' : 'look', this.now);
  }

  private aim() {
    if (!this.level) return;
    const { width, height } = this.size;
    const { camera, plot } = this;
    const room = this.room ?? roomOf(width, height);
    camera.aspect = width / height;
    camera.clearViewOffset();
    const [w, d] = [plot.columns / 2 + 0.12, plot.rows / 2 + 0.12];
    const points = [
      [-w, 0.2, -d],
      [w, 0.2, -d],
      [-w, 0.75, -d + 0.4],
      [w, 0.75, -d + 0.4],
      [-w, 0.2, d],
      [w, 0.2, d],
    ].map(([x = 0, y = 0, z = 0]) => new THREE.Vector3(x, y, z));
    let far = 20;
    for (let n = 0; n < 7; n++) {
      camera.position.set(0, Math.sin(PITCH) * far, Math.cos(PITCH) * far);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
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
      // A small yard stays a yard in its street, not a wall of tiles.
      const cell = height / (2 * Math.tan((FOV * Math.PI) / 360) * far);
      far *= Math.max(
        fit,
        n > 2 && !this.room ? cell / Math.min(170, Math.min(width, height) * 0.19) : 0,
      );
    }
    camera.position.set(0, Math.sin(PITCH) * far, Math.cos(PITCH) * far);
    camera.lookAt(0, 0, 0);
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
  private onScreen({ x, z }: Spot, y: number) {
    const q = vector.set(x, y, z).project(this.camera);
    return { x: ((q.x + 1) / 2) * this.size.width, y: ((1 - q.y) / 2) * this.size.height };
  }

  headOf(who: 'kid' | number) {
    const walker = who === 'kid' ? this.kid : this.pups[who];
    return this.onScreen(walker?.at ?? { x: 0, z: 0 }, who === 'kid' ? 1.2 : 0.95);
  }

  cellAt(cell: number) {
    return this.onScreen(this.spot(cell), 0);
  }

  /** The cell under a point of the window (CSS px), a box standing in front of others; -1 for none. */
  cellUnder(x: number, y: number): number {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(
      new THREE.Vector2((x / this.size.width) * 2 - 1, 1 - (y / this.size.height) * 2),
      this.camera,
    );
    const at = (height: number) => {
      const p = ray.ray.intersectPlane(
        new THREE.Plane(new THREE.Vector3(0, 1, 0), -height),
        vector,
      );
      return p
        ? this.plot.spots.findIndex((s) => Math.abs(s.x - p.x) <= 0.5 && Math.abs(s.z - p.z) <= 0.5)
        : -1;
    };
    for (const height of [TALL, TALL / 2]) {
      const cell = at(height);
      if (cell >= 0 && this.yard.boxes.includes(cell)) return cell;
    }
    return at(0);
  }

  /** For the Hub's art: the kid at a box, and the puppies glad. */
  pose() {
    const { x, z } = this.kid.at;
    this.kid.go({ x: x + 1, z }, 0, 9, 'push');
    for (const pup of this.pups) pup.feel(pup.index ? 'bark' : 'joy', -0.1);
  }

  get cost() {
    const { calls, triangles } = this.renderer.info.render;
    return { calls, triangles };
  }
}

/** A sky to be mirrored in water and paint. */
function daylight(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  const el = document.createElement('canvas');
  el.width = 32;
  el.height = 64;
  const g = el.getContext('2d') as CanvasRenderingContext2D;
  const fade = g.createLinearGradient(0, 0, 0, 64);
  fade.addColorStop(0, '#ffffff');
  fade.addColorStop(0.45, '#cfe9ff');
  fade.addColorStop(0.55, '#a9c08a');
  fade.addColorStop(1, '#5f5236');
  g.fillStyle = fade;
  g.fillRect(0, 0, 32, 64);
  const map = new THREE.CanvasTexture(el);
  map.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(20, 24, 16),
    new THREE.MeshBasicMaterial({ map, side: THREE.BackSide }),
  );
  scene.add(dome);
  const maker = new THREE.PMREMGenerator(renderer);
  const { texture } = maker.fromScene(scene, 0.03);
  maker.dispose();
  map.dispose();
  return texture;
}

/** A fat arrow lying flat, pointing at +x, with a dark rim. */
function arrowShape(): THREE.BufferGeometry {
  const make = (grow: number, y: number, color: string) => {
    const s = new THREE.Shape();
    const g = grow;
    s.moveTo(-0.62 - g, -0.17 - g);
    s.lineTo(0.12 - g * 0.4, -0.17 - g);
    s.lineTo(0.12 - g * 0.4, -0.46 - g * 2);
    s.lineTo(0.72 + g * 1.7, 0);
    s.lineTo(0.12 - g * 0.4, 0.46 + g * 2);
    s.lineTo(0.12 - g * 0.4, 0.17 + g);
    s.lineTo(-0.62 - g, 0.17 + g);
    const shape = new THREE.ShapeGeometry(s)
      .rotateX(-Math.PI / 2)
      .translate(0, y, 0)
      .toNonIndexed();
    const c = new THREE.Color(color);
    const colors = Array.from({ length: shape.getAttribute('position').count }, () => [
      c.r,
      c.g,
      c.b,
    ]);
    shape.setAttribute('color', new THREE.Float32BufferAttribute(colors.flat(), 3));
    return shape;
  };
  const [rim, face] = [make(0.075, 0, '#4a2411'), make(0, 0.01, '#fff6da')];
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
