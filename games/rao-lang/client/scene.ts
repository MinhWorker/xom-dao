/**
 * The yard in Three.js: animals, fences and marks over a painted ground, with a village round it.
 * The village never turns: spots are laid out from the viewer's edge (`aim.ts`). A frame is drawn
 * only while something moves, and the shadow map only when what casts one has. Every animation
 * returns a promise that settles once it has played.
 */
import {
  Color,
  DirectionalLight,
  DynamicDrawUsage,
  Fog,
  HemisphereLight,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  NeutralToneMapping,
  Path,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Quaternion,
  Raycaster,
  Scene,
  Shape,
  ShapeGeometry,
  SRGBColorSpace,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { type Edge, SIZE, type State } from '../server/game/model.js';
import { type Aim, aimAt, cellSpot, type Spot, slotSpot } from './aim.js';
import { GROUND_SPAN, groundTexture, markTexture, YARD, yardTexture } from './art.js';
import { animalOf } from './colors.js';
import {
  animalGeometry,
  FENCE_LONG,
  fenceGeometry,
  rimGeometry,
  tieGeometry,
  villageGeometry,
} from './models.js';
import {
  BUILD_HITS,
  BUILD_MS,
  backOut,
  buildAt,
  cheerAt,
  easeOut,
  headTo,
  hopAt,
  hopMs,
  landed,
  lerp,
  smooth,
} from './motion.js';
import { Particles } from './particles.js';

const FOV = 27;
const HALF = SIZE / 2;
/** Behind the far left corner, late in the afternoon. */
const SUN = new Vector3(-6.5, 10, -5.5);
const UP = new Vector3(0, 1, 0);
const PAPER = ['#f2b632', '#d8412c', '#3a72c4', '#fff4d8', '#5e9a3a'];
const MOST_FENCES = 21;
const SKY = '#6d8246';

/** A part of the window, in CSS pixels. */
export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Animal {
  mesh: Mesh;
  x: number;
  z: number;
  lift: number;
  tall: number;
  tip: number;
  yaw: number;
  size: number;
  /** Goes by its own animation, not by what the State says. */
  moving: boolean;
}

interface Stake extends Spot {
  slot: number;
  by: number;
  upright: boolean;
  lift: number;
  lean: number;
  sink: number;
}

interface Tween {
  start: number;
  ms: number;
  step: (k: number) => void;
  done: () => void;
}

/** What the yard shows besides animals and fences. */
export interface Marks {
  /** The plots to step on, and the one under the mouse. */
  steps: readonly number[];
  over: number | null;
  /** The fence being placed; `ok` when it can stand there. */
  ghost: { slot: number; ok: boolean } | null;
  /** The index of whose turn it is. */
  turn: number | null;
}

const NOTHING: Marks = { steps: [], over: null, ghost: null, turn: null };

export type Cue = (name: 'hop' | 'land' | 'build', x: number) => void;

export class YardView {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 1, 120);
  private readonly raycaster = new Raycaster();
  private readonly tweens = new Set<Tween>();
  private readonly sun = new DirectionalLight('#ffe2ad', 3.5);
  private readonly ground: Mesh<PlaneGeometry, MeshLambertMaterial>;
  private readonly fences: InstancedMesh;
  private readonly ties: InstancedMesh;
  private readonly ghost: Mesh<ReturnType<typeof fenceGeometry>, MeshLambertMaterial>;
  private readonly track: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly pads: InstancedMesh;
  private readonly ring: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly particles = new Particles();
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private animals: Animal[] = [];
  private stakes: Stake[] = [];
  private marks = NOTHING;
  private markedAt = 0;
  private viewer: Edge = 0;
  private painted = '';
  private cheering: { by: number; from: number; party: boolean } | null = null;
  private confettiAt = 0;
  private width = 1;
  private height = 1;
  private ratio = Math.min(window.devicePixelRatio || 1, 2);
  private low = false;
  private hidden = false;
  private staged = false;
  private raf = 0;
  private drawn = 0;
  private slow = 0;
  private shaded = false;
  private readonly look = new Vector3();
  private distance = 22;
  private elevation = 1;
  private swing = { yaw: 0, tip: 0, zoom: 1 };

  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly q2 = new Quaternion();
  private readonly v = new Vector3();
  private readonly s = new Vector3();

  constructor(private readonly canvas: HTMLCanvasElement) {
    const r = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = SRGBColorSpace;
    r.toneMapping = NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    this.renderer = r;
    const { scene, sun } = this;
    scene.background = new Color(SKY);
    scene.fog = new Fog(SKY, 34, 60);
    scene.add(new HemisphereLight('#e6efff', '#8c7a48', 1.55));
    sun.position.copy(SUN).multiplyScalar(2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const reach = { left: -13, right: 13, bottom: -10, top: 11, near: 4, far: 46 };
    Object.assign(sun.shadow.camera, reach);
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 2.5;
    scene.add(sun, sun.target);

    const flat = (mesh: Mesh, y: number) => {
      mesh.rotation.x = -Math.PI / 2;
      mesh.position.y = y;
      scene.add(mesh);
      return mesh;
    };
    // The village's ground has a hole where the yard lies, so the two never fight for a pixel.
    const square = (Kind: typeof Shape | typeof Path, r: number) =>
      new Kind(
        [
          [-r, -r],
          [r, -r],
          [r, r],
          [-r, r],
        ].map(([x, y]) => new Vector2(x, y)),
      );
    const around = square(Shape, 45) as Shape;
    around.holes.push(square(Path, YARD / 2 - 0.02));
    const far = new ShapeGeometry(around);
    const uv = far.getAttribute('uv');
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) / GROUND_SPAN, uv.getY(i) / GROUND_SPAN);
    const village = new MeshLambertMaterial({ map: groundTexture(768) });
    flat(new Mesh(far, village), -0.02).receiveShadow = true;
    this.ground = new Mesh(new PlaneGeometry(YARD, YARD), new MeshLambertMaterial());
    flat(this.ground, 0).receiveShadow = true;

    const solid = new MeshLambertMaterial({ vertexColors: true });
    for (const shape of [villageGeometry(), rimGeometry(YARD / 2)]) {
      const still = new Mesh(shape, solid);
      still.castShadow = still.receiveShadow = true;
      scene.add(still);
    }

    const stake = fenceGeometry();
    const many = (mesh: InstancedMesh) => {
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    };
    this.fences = many(new InstancedMesh(stake, solid, MOST_FENCES));
    this.ties = many(new InstancedMesh(tieGeometry(), solid.clone(), MOST_FENCES));
    for (const mesh of [this.fences, this.ties]) mesh.castShadow = mesh.receiveShadow = true;

    this.pads = many(
      new InstancedMesh(
        new PlaneGeometry(0.84, 0.84).rotateX(-Math.PI / 2),
        new MeshBasicMaterial({ map: markTexture('plot'), transparent: true, depthWrite: false }),
        12,
      ),
    );
    this.pads.renderOrder = 1;
    this.ring = new Mesh(
      new PlaneGeometry(1.12, 1.12),
      new MeshBasicMaterial({ map: markTexture('ring'), transparent: true, depthWrite: false }),
    );
    flat(this.ring, 0.014).renderOrder = 1;
    this.track = new Mesh(
      new PlaneGeometry(FENCE_LONG + 0.2, 0.36),
      new MeshBasicMaterial({ transparent: true, opacity: 0.9, depthWrite: false }),
    );
    flat(this.track, 0.018).renderOrder = 2;
    this.ghost = new Mesh(
      stake,
      new MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.78 }),
    );
    this.ghost.renderOrder = 3;
    scene.add(this.ghost, this.particles.points);
  }

  // ----------------------------------------------------------------------------- Size and camera

  /** Sizes the drawing to the window and fits the yard into `region`. */
  resize(width: number, height: number, region: Region) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    if (this.staged) this.frameStage();
    else this.fit(region);
    this.particles.setScale(
      (this.height * this.ratio) / (2 * Math.tan(MathUtils.degToRad(this.camera.fov / 2))),
    );
    this.invalidate(true);
  }

  private fit(region: Region) {
    const { camera } = this;
    camera.clearViewOffset();
    this.elevation = MathUtils.degToRad(region.width > region.height ? 59 : 64);
    this.look.set(0, 0, 0);
    const out = YARD / 2 - 0.12;
    const corners = [
      [-out, 0, -out],
      [out, 0, -out],
      [-out, 0, out],
      [out, 0, out],
      // An animal in the far row stands over the edge.
      [0, 0.95, -HALF + 0.5],
    ].map(([x, y, z]) => new Vector3(x, y, z));
    const box = () => {
      const seen = corners.map((p) => p.clone().project(camera));
      const xs = seen.map((p) => ((p.x + 1) / 2) * this.width);
      const ys = seen.map((p) => ((1 - p.y) / 2) * this.height);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, width: x1 - x0, height: y1 - y0 };
    };
    this.distance = 26;
    for (let i = 0; i < 10; i++) {
      this.placeCamera(0, 0, 1);
      const seen = box();
      this.distance *= Math.max(seen.width / region.width, seen.height / region.height);
    }
    this.placeCamera(0, 0, 1);
    const middle = box();
    camera.setViewOffset(
      this.width,
      this.height,
      middle.x - (region.x + region.width / 2),
      middle.y - (region.y + region.height / 2),
      this.width,
      this.height,
    );
    const fog = this.scene.fog as Fog;
    fog.near = this.distance * 1.15;
    fog.far = this.distance * 2.2;
  }

  private placeCamera(yaw: number, tip: number, zoom: number) {
    const { camera } = this;
    const up = this.elevation + tip;
    camera.position.set(Math.sin(yaw) * Math.cos(up), Math.sin(up), Math.cos(yaw) * Math.cos(up));
    camera.position.multiplyScalar(this.distance * zoom).add(this.look);
    camera.lookAt(this.look);
    camera.updateMatrixWorld();
  }

  setGraphics(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    this.setRatio(low ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.sun.shadow.mapSize.setScalar(low ? 1024 : 2048);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.invalidate(true);
  }

  private setRatio(ratio: number) {
    this.ratio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(this.width, this.height, false);
  }

  // --------------------------------------------------------------------------------------- State

  /** Shows a State at once, from the side of `viewer`. */
  show(state: State, viewer: Edge) {
    this.viewer = viewer;
    const pens: (string | null)[] = [null, null, null, null];
    for (const [i, r] of state.runners.entries())
      if (!r.left) pens[(r.edge + 2 - viewer + 4) % 4] = animalOf(i).color;
    if (pens.join() !== this.painted) {
      this.painted = pens.join();
      this.ground.material.map?.dispose();
      const small = Math.min(screen.width, screen.height) < 700;
      this.ground.material.map = yardTexture(small ? 1280 : 2048, pens);
      this.ground.material.needsUpdate = true;
    }
    while (this.animals.length > state.runners.length) {
      const gone = this.animals.pop();
      if (gone) this.scene.remove(gone.mesh);
    }
    for (const [i, r] of state.runners.entries()) {
      const spot = cellSpot(r.cell, viewer);
      let animal = this.animals[i];
      if (!animal) {
        const mesh = new Mesh(
          animalGeometry(i, animalOf(i).color),
          new MeshLambertMaterial({ vertexColors: true }),
        );
        mesh.castShadow = mesh.receiveShadow = true;
        this.scene.add(mesh);
        animal = { mesh, ...spot, lift: 0, tall: 1, tip: 0, yaw: 0, size: 1, moving: false };
        this.animals[i] = animal;
      }
      if (animal.moving) continue;
      const yaw = state.last?.kind === 'step' && state.last.by === i ? animal.yaw : null;
      Object.assign(animal, spot, { lift: 0, tall: 1, tip: 0, size: r.left ? 0 : 1 });
      animal.yaw = yaw ?? this.homeward(r.edge);
    }
    const known = new Map(this.stakes.map((f) => [f.slot, f]));
    this.stakes = state.fences.map(({ slot, by }) => {
      const spot = slotSpot(slot, viewer);
      const old = known.get(slot);
      if (old && old.lift > 0) return old;
      return { slot, by, ...spot, lift: 0, lean: 0, sink: 0 };
    });
    this.invalidate(true);
  }

  /** The heading of an animal that looks at its pen. */
  private homeward = (edge: Edge) => {
    const away = (edge - this.viewer + 4) % 4;
    return [Math.PI, Math.PI / 2, 0, -Math.PI / 2][away] as number;
  };

  /** Forgets the Match. */
  reset() {
    for (const t of [...this.tweens]) this.finish(t);
    for (const { mesh } of this.animals) this.scene.remove(mesh);
    this.animals = [];
    this.stakes = [];
    this.cheering = null;
    this.particles.clear();
    this.swing = { yaw: 0, tip: 0, zoom: 1 };
    this.setMarks(NOTHING);
  }

  /** Opens a Match: the camera comes down while the animals hop in one after another. */
  async open(cue: Cue) {
    if (this.calm || this.hidden) return;
    void this.tween(1300, (k) => {
      const left = 1 - easeOut(k);
      this.swing = { yaw: left * 0.4, tip: -left * 0.28, zoom: 1 + left * 0.22 };
    });
    await Promise.all(
      this.animals.map(async (a, i) => {
        a.moving = true;
        const home = { x: a.x, z: a.z };
        const from = { x: a.x * 1.75, z: a.z * 1.75 };
        Object.assign(a, from);
        await this.wait(250 + i * 170);
        cue('hop', a.x);
        await this.hop(a, from, home, 2, 560, () => cue('land', a.x));
        a.moving = false;
      }),
    );
  }

  private async hop(a: Animal, from: Spot, to: Spot, far: number, ms: number, onLand: () => void) {
    let down = false;
    await this.tween(ms, (k) => {
      const pose = hopAt(k, far);
      a.x = lerp(from.x, to.x, pose.along);
      a.z = lerp(from.z, to.z, pose.along);
      Object.assign(a, { lift: pose.lift, tall: pose.tall, tip: pose.tip });
      if (down || !landed(k)) return;
      down = true;
      this.dust(to.x, to.z, 7, 0.26);
      onLand();
    });
    Object.assign(a, { ...to, lift: 0, tall: 1, tip: 0 });
  }

  /** An animal turns and hops from one plot to another. */
  async step(by: number, from: number, to: number, cue: Cue) {
    const a = this.animals[by];
    if (!a) return;
    const [s, e] = [cellSpot(from, this.viewer), cellSpot(to, this.viewer)];
    a.moving = true;
    const yaw = a.yaw;
    const want = headTo(yaw, Math.atan2(e.x - s.x, e.z - s.z));
    if (Math.abs(want - yaw) > 0.05)
      await this.tween(110, (k) => {
        a.yaw = lerp(yaw, want, smooth(k));
      });
    a.yaw = want;
    cue('hop', s.x);
    const far = Math.hypot(e.x - s.x, e.z - s.z);
    await this.hop(a, s, e, far, hopMs(far), () => cue('land', e.x));
    a.moving = false;
  }

  /** A fence drops from above and is driven into the ground. */
  async build(slot: number, by: number, cue: Cue) {
    const stake: Stake = { slot, by, ...slotSpot(slot, this.viewer), lift: 2, lean: 0, sink: 0 };
    this.stakes.push(stake);
    let hit = false;
    await this.tween(BUILD_MS, (k) => {
      Object.assign(stake, buildAt(k));
      if (hit || k < BUILD_HITS) return;
      hit = true;
      cue('build', stake.x);
      for (let i = -3; i <= 3; i++) {
        const off = (i / 3) * (FENCE_LONG / 2);
        this.dust(
          stake.x + (stake.upright ? 0 : off),
          stake.z + (stake.upright ? off : 0),
          2,
          0.08,
        );
      }
    });
    Object.assign(stake, { lift: 0, lean: 0, sink: 0 });
  }

  /** An animal whose player left goes away. */
  async leave(by: number) {
    const a = this.animals[by];
    if (!a) return;
    this.dust(a.x, a.z, 12, 0.3);
    await this.tween(320, (k) => {
      a.size = 1 - smooth(k);
    });
  }

  setMarks(marks: Marks) {
    if (marks.steps.join() !== this.marks.steps.join()) this.markedAt = performance.now();
    this.marks = marks;
    this.invalidate();
  }

  /** The winner hops for joy, with paper falling when it is the viewer's own win. */
  cheer(by: number, party: boolean) {
    if (this.calm) return;
    const from = performance.now();
    this.cheering = { by, from, party: party && !this.low };
    this.confettiAt = from;
    const a = this.animals[by];
    if (a) a.yaw = 0;
    this.invalidate(true);
  }

  private dust(x: number, z: number, many: number, r: number) {
    if (this.low || this.calm) return;
    for (let i = 0; i < many; i++) {
      const a = ((i + Math.random()) / many) * Math.PI * 2;
      this.particles.add(x + Math.cos(a) * r, 0.05, z + Math.sin(a) * r, {
        shape: 'dust',
        color: '#ecd9ab',
        size: 0.2,
        grow: 2.4,
        ms: 420,
        opacity: 0.4,
        out: [Math.cos(a) * 1.1, 0.5, Math.sin(a) * 1.1],
        drag: 4,
      });
    }
  }

  // --------------------------------------------------------------------------------------- Touch

  /** What a point of the window stands for: a plot of `steps`, a fence's place, or nothing. */
  aimAt(clientX: number, clientY: number, steps: readonly number[]): Aim | null {
    const rect = this.canvas.getBoundingClientRect();
    this.raycaster.setFromCamera(
      new Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((clientY - rect.top) / rect.height) * 2,
      ),
      this.camera,
    );
    const hit = this.raycaster.ray.intersectPlane(new Plane(UP, 0), new Vector3());
    return hit && aimAt({ x: hit.x, z: hit.z }, this.viewer, steps);
  }

  private screenOf({ x, z }: Spot) {
    const p = new Vector3(x, 0, z).project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: rect.left + ((p.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - p.y) / 2) * rect.height,
    };
  }

  cellAt = (cell: number) => this.screenOf(cellSpot(cell, this.viewer));
  /** A little off a fence's middle, where only the one lying that way is meant. */
  slotAt = (slot: number) => {
    const { x, z, upright } = slotSpot(slot, this.viewer);
    return this.screenOf(upright ? { x, z: z + 0.3 } : { x: x + 0.3, z });
  };

  // --------------------------------------------------------------------------------------- Frames

  pause(hidden: boolean) {
    this.hidden = hidden;
    if (hidden) for (const t of [...this.tweens]) this.finish(t);
    else this.invalidate(true);
  }

  private finish(t: Tween) {
    this.tweens.delete(t);
    t.step(1);
    t.done();
  }

  private wait = (ms: number) => this.tween(ms, () => {});

  private tween(ms: number, step: (k: number) => void) {
    if (this.hidden) {
      step(1);
      return Promise.resolve();
    }
    return new Promise<void>((done) => {
      this.tweens.add({ start: performance.now(), ms, step, done });
      this.invalidate();
    });
  }

  /** Asks for a frame; `solid` when what casts a shadow has changed. */
  private invalidate(solid = false) {
    if (solid) this.shaded = false;
    if (!this.raf && !this.hidden && !this.staged)
      this.raf = requestAnimationFrame((now) => this.frame(now));
  }

  private frame(now: number) {
    this.raf = 0;
    const gap = now - this.drawn;
    this.drawn = now;
    this.govern(gap);
    let busy = this.tweens.size > 0;
    if (busy) this.shaded = false;
    for (const t of [...this.tweens]) {
      const k = Math.min(1, (now - t.start) / t.ms);
      if (k < 0) continue;
      t.step(k);
      if (k < 1) continue;
      this.tweens.delete(t);
      t.done();
    }
    if (this.cheering) busy = this.rejoice(now) || busy;
    this.particles.update(Math.min(0.05, gap / 1000));
    busy = this.particles.busy || busy;
    if (now - this.markedAt < 260) busy = true;
    this.draw(now);
    if (busy) this.invalidate();
  }

  private rejoice(now: number) {
    const { by, from, party } = this.cheering as NonNullable<typeof this.cheering>;
    const a = this.animals[by];
    const age = now - from;
    const done = age > 520 * 6;
    if (a && !a.moving) Object.assign(a, done ? { lift: 0, tall: 1 } : cheerAt(age));
    this.shaded = false;
    if (done) this.cheering = null;
    else if (party && age < 2400 && now > this.confettiAt) {
      this.confettiAt = now + 40;
      for (let i = 0; i < 3; i++)
        this.particles.add((Math.random() - 0.5) * 12, 6, (Math.random() - 0.55) * 10, {
          shape: 'scrap',
          color: PAPER[Math.floor(Math.random() * PAPER.length)] as string,
          size: 0.28,
          ms: 2700,
          out: [(Math.random() - 0.5) * 2, -0.4, (Math.random() - 0.5) * 2],
          gravity: 2.4,
          drag: 0.9,
        });
    }
    return !done;
  }

  private draw(now: number) {
    this.drawMarks(now);
    if (!this.shaded) {
      this.shaded = true;
      this.pose();
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (!this.staged) this.placeCamera(this.swing.yaw, this.swing.tip, this.swing.zoom);
    this.renderer.render(this.scene, this.camera);
  }

  private drawMarks(now: number) {
    const { steps, over, ghost, turn } = this.marks;
    const color = new Color();
    for (const [i, cell] of steps.entries()) {
      const { x, z } = cellSpot(cell, this.viewer);
      const grown = this.staged ? 1 : Math.max(0.01, backOut((now - this.markedAt - i * 30) / 220));
      const size = grown * (cell === over ? 1.08 : 0.94);
      this.m.compose(this.v.set(x, 0.016, z), this.q.identity(), this.s.set(size, 1, size));
      this.pads.setMatrixAt(i, this.m);
      this.pads.setColorAt(i, color.set(cell === over ? '#ffffff' : '#ffe9a6'));
    }
    this.pads.count = steps.length;
    this.pads.instanceMatrix.needsUpdate = true;
    if (this.pads.instanceColor) this.pads.instanceColor.needsUpdate = true;

    const active = turn === null ? undefined : this.animals[turn];
    this.ring.visible = !!active && active.size > 0;
    if (active) {
      this.ring.position.set(active.x, 0.014, active.z);
      this.ring.material.color.set(animalOf(turn as number).color);
    }

    this.ghost.visible = this.track.visible = !!ghost;
    if (!ghost) return;
    const { x, z, upright } = slotSpot(ghost.slot, this.viewer);
    this.ghost.position.set(x, 0.05, z);
    this.ghost.rotation.y = upright ? Math.PI / 2 : 0;
    this.ghost.material.color.set(ghost.ok ? '#ffffff' : '#ff6a50');
    this.track.position.set(x, 0.018, z);
    this.track.rotation.z = upright ? Math.PI / 2 : 0;
    this.track.material.color.set(ghost.ok ? '#ffffff' : '#e23a22');
  }

  /** Writes where every animal and fence is. */
  private pose() {
    for (const a of this.animals) {
      const { mesh } = a;
      mesh.visible = a.size > 0.01;
      mesh.position.set(a.x, a.lift, a.z);
      mesh.rotation.set(a.tip, a.yaw, 0, 'YXZ');
      const wide = a.size / Math.sqrt(a.tall);
      mesh.scale.set(wide, a.size * a.tall, wide);
    }
    const color = new Color();
    for (const [i, f] of this.stakes.entries()) {
      this.q.setFromAxisAngle(UP, f.upright ? Math.PI / 2 : 0);
      this.q.multiply(this.q2.setFromAxisAngle(this.v.set(1, 0, 0), f.lean));
      this.m.compose(this.v.set(f.x, f.lift - f.sink, f.z), this.q, this.s.setScalar(1));
      this.fences.setMatrixAt(i, this.m);
      this.ties.setMatrixAt(i, this.m);
      this.ties.setColorAt(i, color.set(animalOf(f.by).color));
    }
    for (const mesh of [this.fences, this.ties]) {
      mesh.count = this.stakes.length;
      mesh.instanceMatrix.needsUpdate = true;
    }
    if (this.ties.instanceColor) this.ties.instanceColor.needsUpdate = true;
  }

  /** Lowers the sharpness when frames keep taking too long. */
  private govern(gap: number) {
    if (gap > 200) return;
    this.slow = Math.max(0, this.slow + (gap > 26 ? gap : -gap));
    if (this.slow < 900 || this.ratio <= 1) return;
    this.slow = 0;
    this.setRatio(Math.max(1, this.ratio - 0.5));
  }

  // ------------------------------------------------------------------------------- The Hub's art

  /** `?splash`: a staged moment seen from low over the yard, right of the middle. */
  stage(state: State, marks: Marks) {
    this.staged = true;
    this.show(state, 0);
    this.marks = marks;
  }

  private frameStage() {
    const { camera, width, height } = this;
    camera.fov = 24;
    this.elevation = MathUtils.degToRad(33);
    this.distance = 14.5;
    this.look.set(0.2, 0.2, 0.4);
    this.placeCamera(-0.5, 0, 1);
    camera.setViewOffset(width, height, -width * 0.18, 0, width, height);
  }

  /** Draws one frame now. */
  drawStage() {
    this.shaded = false;
    this.draw(performance.now());
  }
}
