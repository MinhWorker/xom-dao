/**
 * The board in Three.js: a crossroads of a small town at night. What stands still is one mesh; all
 * arms of all wires, their light, the pots, the lamps' glows and the sparks are one instanced draw
 * call each. A frame is drawn only while something turns, lights up or sparks.
 */
import * as THREE from 'three';
import { type Flow, wiresOf } from '../server/game/circuit.js';
import { sidesOf } from '../server/game/hex.js';
import type { Level, Line } from '../server/game/model.js';
import { at, hash, Model } from './build.js';
import { angleOf, type Board, boardOf, cellAt, REACH, roomOf } from './layout.js';
import {
  dangerTexture,
  glowTexture,
  groundTexture,
  NIGHT,
  nightSky,
  shine,
  stripTexture,
  waterTexture,
} from './light.js';
import {
  archArm,
  arm,
  armCore,
  armHalo,
  boat,
  boltedPot,
  flatten,
  gearPot,
  house,
  LINE_GLOW,
  neighbour,
  type Panes,
  pot,
  SLAB_Y,
  slab,
  socket,
  source,
  TEETH,
  WIRE_Y,
} from './pieces.js';
import { Sparks } from './sparks.js';

/** How steeply the camera looks down. */
const PITCH = (57 * Math.PI) / 180;
const FOV = 24;
/** The town's houses are lit in this many groups, one after another. */
const BLOCKS = 9;
const TOWN = 100;
/** The most faults marked at once. */
const MOST_FAULTS = 6;
/** Current sets out this long after a turn, and takes this long for each wire (s). */
const SET_OUT = 0.13;
const PER_WIRE = 0.055;
const FAULT_RED = '#ff3d2a';
const WARM = '#ffb45e';

/** A light on its way to being on or off. */
interface Lamp {
  now: number;
  goal: number;
  wait: number;
  tint: THREE.Color;
}

interface Arm {
  cell: number;
  wire: number;
  side: number;
}

const newLamp = (): Lamp => ({ now: 0, goal: 0, wait: 0, tint: new THREE.Color() });
const scratch = new THREE.Matrix4();
const colour = new THREE.Color();
const vector = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const up = new THREE.Vector3(0, 1, 0);

export class BoardView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 90);
  private readonly moon = new THREE.DirectionalLight('#9db8f5', 1.55);
  private readonly sky = new THREE.HemisphereLight('#7f95c4', '#4a3f38', 0.95);
  private readonly glow = glowTexture();
  private readonly strip = stripTexture();
  private readonly paving = groundTexture();
  private readonly sparks = new Sparks(this.glow);
  private readonly matte = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  private readonly glaze = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.28 });
  private readonly metal = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.38,
    metalness: 0.55,
  });
  private readonly water = new THREE.MeshStandardMaterial({
    map: waterTexture(),
    roughness: 0.12,
    metalness: 0.2,
    emissive: '#5fc8ff',
    emissiveIntensity: 0,
  });
  private readonly ring: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;

  private group = new THREE.Group();
  private level: Level | null = null;
  board: Board = { tall: false, spots: [], half: { x: 1, z: 1 } };
  private size = { width: 1, height: 1 };
  /** Shifts the board's room, for the Hub's art. */
  room: { left: number; right: number; top: number; bottom: number } | null = null;

  /** How far each cell is turned on screen, and where to (radians). */
  private turned: number[] = [];
  private goals: number[] = [];
  private pots: { mesh: THREE.InstancedMesh; cells: number[] }[] = [];
  private flat: Arm[] = [];
  private arched: Arm[] = [];
  private armMeshes: { list: Arm[]; solid: THREE.InstancedMesh; lights: THREE.InstancedMesh[] }[] =
    [];
  private wires: Lamp[][] = [];
  private lamps = new Map<number, Lamp>();
  private panes: Panes = { model: new Model(), runs: [] };
  private paneMesh: THREE.Mesh | null = null;
  private paneFull = new Float32Array();
  private pools: { mesh: THREE.InstancedMesh; cells: number[] } | null = null;
  private halos: THREE.InstancedMesh | null = null;
  private faults: { x: number; z: number }[] = [];
  private faultGlow = newLamp();
  private readonly signs = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({
      map: dangerTexture(),
      transparent: true,
      depthTest: false,
      fog: false,
    }),
    MOST_FAULTS,
  );
  private shake = 0;
  private party = newLamp();
  private ringLeft = 0;
  private ringStays = false;
  private low = false;
  private dirty = true;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.background = new THREE.Color(NIGHT);
    this.scene.environment = nightSky(this.renderer);
    this.scene.environmentIntensity = 0.55;
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(2048, 2048);
    this.moon.shadow.bias = -0.0006;
    this.moon.shadow.normalBias = 0.02;
    this.ring = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, fog: false }),
    );
    this.ring.visible = false;
    this.signs.frustumCulled = false;
    this.signs.renderOrder = 4;
    this.scene.add(this.signs);
    this.scene.add(this.moon, this.moon.target, this.sky, this.sparks.points, this.ring);
  }

  setGraphics(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    this.moon.castShadow = !low;
    this.resize(this.size.width, this.size.height);
  }

  resize(width: number, height: number) {
    this.size = { width, height };
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.low ? 1 : 2));
    this.renderer.setSize(width, height, false);
    const { tall } = roomOf(width, height);
    if (this.level && tall !== this.board.tall) {
      this.build(this.level, tall);
      if (this.shown) this.power(this.shown, { at: true });
    }
    this.aim();
    this.dirty = true;
  }

  /** Puts a level on the board, its boxes turned as `turns` says. */
  load(level: Level, turns: readonly number[]) {
    this.level = level;
    this.wires = level.cells.map((cell) => wiresOf(cell).map(newLamp));
    this.lamps = new Map();
    this.party = newLamp();
    this.shown = null;
    this.turned = turns.map((n) => (n * Math.PI) / 3);
    this.goals = this.turned.slice();
    this.faults = [];
    this.faultGlow = newLamp();
    this.shake = 0;
    this.sparks.clear();
    this.ring.visible = false;
    this.ringStays = false;
    this.build(level, roomOf(this.size.width, this.size.height).tall);
    this.aim();
    this.dirty = true;
  }

  private build(level: Level, tall: boolean) {
    for (const child of [...this.group.children] as THREE.Mesh[]) {
      child.geometry?.dispose();
      if (child instanceof THREE.InstancedMesh) child.dispose();
    }
    this.scene.remove(this.group);
    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.board = boardOf(level, tall);
    const { spots, half } = this.board;
    const still = new Model();
    this.panes = { model: new Model(), runs: [] };
    const puddles: number[] = [];
    level.cells.forEach((cell, i) => {
      const { x, z } = spots[i] as { x: number; z: number };
      slab(still, x, z, tall, i, cell.kind);
      if (cell.kind === 'puddle') {
        puddles.push(i);
        if (hash(cell.q, cell.r, 8) < 0.45) boat(still, x, z, hash(cell.q, 4) * 2 - 1);
      }
      if (cell.kind !== 'house' && cell.kind !== 'source') return;
      (cell.kind === 'house' ? house : source)(still, this.panes, i, x, z, cell.line);
      for (const side of sidesOf(cell.arms)) socket(still, x, z, angleOf(side, tall), cell.line);
    });
    this.town(still, half);
    this.put(new THREE.Mesh(still.build(), this.matte), true, true);
    this.floor(half);
    if (puddles.length) {
      const surface = new THREE.CircleGeometry(0.76, 6, tall ? Math.PI / 6 : 0);
      surface.rotateX(-Math.PI / 2);
      this.put(this.instances(surface, this.water, puddles, 0.155), false, true);
    }
    this.buildBoxes(level, tall);
    this.buildLights(level);
    this.ring.geometry.dispose();
    this.ring.geometry = flatten(
      new THREE.RingGeometry(0.86, 0.97, 6, 1, tall ? Math.PI / 6 : 0).rotateX(-Math.PI / 2),
    );
    const reach = Math.max(half.x, half.z) + 4;
    const cam = this.moon.shadow.camera;
    Object.assign(cam, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 1,
      far: 50,
    });
    cam.updateProjectionMatrix();
    this.moon.position.set(-9, 17, -5);
    this.renderer.shadowMap.needsUpdate = true;
  }

  private put(mesh: THREE.Mesh, casts: boolean, catches: boolean) {
    mesh.castShadow = casts;
    mesh.receiveShadow = catches;
    this.group.add(mesh);
    return mesh;
  }

  private instances(shape: THREE.BufferGeometry, skin: THREE.Material, cells: number[], y = 0) {
    const mesh = new THREE.InstancedMesh(shape, skin, Math.max(1, cells.length));
    mesh.count = cells.length;
    cells.forEach((cell, n) => {
      const s = this.board.spots[cell];
      mesh.setMatrixAt(n, at(s?.x ?? 0, y, s?.z ?? 0));
    });
    mesh.frustumCulled = false;
    return mesh;
  }

  private floor(half: { x: number; z: number }) {
    const size = 60;
    const plane = new THREE.PlaneGeometry(size, size);
    plane.rotateX(-Math.PI / 2);
    this.paving.repeat.set(size / 5, size / 5);
    const skin = new THREE.MeshStandardMaterial({ map: this.paving, roughness: 0.92 });
    this.put(new THREE.Mesh(plane, skin), false, true);
    this.scene.fog = new THREE.Fog(NIGHT, 1, 2);
    this.fogSpan = Math.hypot(half.x, half.z);
  }
  private fogSpan = 5;

  /** The dark town around the board; the houses in front of it are low. */
  private town(out: Model, half: { x: number; z: number }) {
    const step = 1.5;
    const wide = Math.ceil((half.x + 11) / step);
    const back = Math.ceil((half.z + 12) / step);
    for (let gx = -wide; gx <= wide; gx++) {
      for (let gz = -back; gz <= back; gz++) {
        const r = (n: number) => hash(gx, gz, n, 77);
        const x = gx * step + (r(1) - 0.5) * 0.3;
        const z = gz * step + (r(2) - 0.5) * 0.3;
        const near = Math.max(Math.abs(x) - half.x, Math.abs(z) - half.z);
        if (near < 1.05 || gx % 5 === 2) continue;
        if (r(3) < 0.14) {
          for (const [dx, dy, s] of [
            [0, 0.62, 0.42],
            [0.24, 0.5, 0.3],
            [-0.2, 0.48, 0.32],
          ] as const) {
            const crown = new THREE.IcosahedronGeometry(s, 1);
            out.add(crown, dy > 0.6 ? '#2f5a45' : '#274c3d', at(x + dx, dy, z + dx * 0.4));
          }
          out.post(0.06, 0.5, x, 0, z, '#4a3b30', 6);
          continue;
        }
        const front = z > half.z;
        const h = front ? 0.45 + r(4) * 0.35 : 0.8 + r(4) * Math.min(1.5, 0.5 + near * 0.25);
        const size = { x, z, w: 0.95 + r(5) * 0.3, d: 0.85 + r(6) * 0.3, h };
        const owner = TOWN + Math.min(BLOCKS - 1, Math.floor(near * 0.8 + r(7) * 2));
        neighbour(out, this.panes, owner, size);
      }
    }
  }

  private buildBoxes(level: Level, tall: boolean) {
    const kinds: Record<'plain' | 'bolted' | 'geared', number[]> = {
      plain: [],
      bolted: [],
      geared: [],
    };
    this.flat = [];
    this.arched = [];
    level.cells.forEach((cell, i) => {
      if (cell.kind === 'puddle') return;
      if (cell.kind === 'box') {
        kinds[cell.bolted ? 'bolted' : cell.gear >= 0 ? 'geared' : 'plain'].push(i);
      }
      wiresOf(cell).forEach((mask, wire) => {
        const list = wire === 1 ? this.arched : this.flat;
        for (const side of sidesOf(mask)) list.push({ cell: i, wire, side });
      });
    });
    const make = { plain: pot, bolted: () => boltedPot(tall), geared: gearPot };
    this.pots = (Object.keys(kinds) as (keyof typeof kinds)[])
      .filter((kind) => kinds[kind].length)
      .map((kind) => {
        const skin = kind === 'bolted' ? this.matte : this.glaze;
        const mesh = this.instances(make[kind](), skin, kinds[kind]);
        this.put(mesh, true, true);
        return { mesh, cells: kinds[kind] };
      });
    this.armMeshes = [false, true]
      .map((arch) => {
        const list = arch ? this.arched : this.flat;
        const count = Math.max(1, list.length);
        const solid = new THREE.InstancedMesh(arch ? archArm() : arm(), this.metal, count);
        const core = new THREE.InstancedMesh(armCore(arch), shine(), count);
        const halo = new THREE.InstancedMesh(armHalo(arch), shine({ map: this.strip }), count);
        const lights = [core, halo];
        for (const mesh of [solid, ...lights]) {
          mesh.count = list.length;
          mesh.frustumCulled = false;
        }
        this.put(solid, true, false);
        for (const mesh of lights) {
          mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3);
          this.group.add(mesh);
        }
        halo.renderOrder = 2;
        return { list, solid, lights };
      })
      .filter(({ list }) => list.length);
    this.placeBoxes();
  }

  private buildLights(level: Level) {
    const shape = this.panes.model.build();
    this.paneFull = Float32Array.from(shape.attributes.color?.array ?? []);
    const skin = new THREE.MeshBasicMaterial({ vertexColors: true });
    this.paneMesh = this.put(new THREE.Mesh(shape, skin), false, false);
    const cells = level.cells
      .map((_, i) => i)
      .filter((i) => /house|source/.test(level.cells[i]?.kind ?? ''));
    const plane = new THREE.PlaneGeometry(3.4, 3.4);
    plane.rotateX(-Math.PI / 2);
    const pool = this.instances(plane, shine({ map: this.glow }), cells, SLAB_Y + 0.03);
    cells.forEach((cell, n) => {
      const s = this.board.spots[cell];
      pool.setMatrixAt(n, at(s?.x ?? 0, SLAB_Y + 0.03, (s?.z ?? 0) + 0.42));
    });
    pool.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cells.length * 3), 3);
    pool.renderOrder = 1;
    this.group.add(pool);
    this.pools = { mesh: pool, cells };
    // One more for each fault there can be.
    const halo = shine({ map: this.glow, depthTest: false });
    this.halos = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1, 1),
      halo,
      cells.length + MOST_FAULTS,
    );
    this.halos.instanceColor = new THREE.InstancedBufferAttribute(
      new Float32Array((cells.length + MOST_FAULTS) * 3),
      3,
    );
    this.halos.frustumCulled = false;
    this.halos.renderOrder = 3;
    this.group.add(this.halos);
  }

  /** Finds the camera's distance and shift that fit the board into its room. */
  private aim() {
    const { width, height } = this.size;
    const { camera, board } = this;
    const room = this.room ?? roomOf(width, height);
    camera.aspect = width / height;
    camera.clearViewOffset();
    const points: THREE.Vector3[] = [];
    this.level?.cells.forEach((cell, i) => {
      const s = board.spots[i] as { x: number; z: number };
      for (const [dx, dz] of [
        [-1, 0],
        [1, 0],
        [0, -1],
        [0, 1],
      ] as const)
        points.push(new THREE.Vector3(s.x + dx * 0.95, 0.2, s.z + dz * 0.95));
      if (cell.kind === 'house' || cell.kind === 'source')
        points.push(new THREE.Vector3(s.x, 1.75, s.z - 0.1));
    });
    let far = 20;
    let shift = { x: 0, y: 0 };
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
      const [w, h] = [box.max.x - box.min.x, box.max.y - box.min.y];
      const fit = Math.max(w / (room.right - room.left), h / (room.bottom - room.top));
      shift = {
        x: (room.left + room.right) / 2 - (box.min.x + box.max.x) / 2,
        y: (room.top + room.bottom) / 2 - (box.min.y + box.max.y) / 2,
      };
      // Small boards stay small enough to look like part of the town.
      const cell = (height / (2 * Math.tan((FOV * Math.PI) / 360) * far)) * 2;
      const most = Math.min(210, Math.min(width, height) * 0.36);
      far *= Math.max(fit, n > 2 ? cell / most : 0);
    }
    camera.position.set(0, Math.sin(PITCH) * far, Math.cos(PITCH) * far);
    camera.lookAt(0, 0, 0);
    camera.far = far + 60;
    camera.setViewOffset(width, height, -shift.x, -shift.y, width, height);
    camera.updateMatrixWorld();
    this.shiftNow = shift;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = far + this.fogSpan * 0.6;
      this.scene.fog.far = far + this.fogSpan + 13;
    }
  }
  private shiftNow = { x: 0, y: 0 };

  /** The player's turn, or a hint's: the boxes go round by `by` sixths. */
  turn(boxes: readonly { cell: number; by: number }[]) {
    for (const { cell, by } of boxes) {
      this.goals[cell] = (this.goals[cell] ?? 0) + (by * Math.PI) / 3;
    }
    this.dirty = true;
  }

  /** Shows where the current goes now; `tripped`: a short circuit has just happened. */
  power(now: Flow, { at: once = false, tripped = false } = {}) {
    const level = this.level;
    if (!level) return;
    this.shown = now;
    let start = Number.POSITIVE_INFINITY;
    now.live.forEach((list, i) => {
      list.forEach((live, w) => {
        const lamp = this.wires[i]?.[w];
        if (live && lamp && lamp.goal < 1) start = Math.min(start, live.far);
      });
    });
    const set = (lamp: Lamp, goal: number, wait: number, tint: THREE.ColorRepresentation) => {
      if (goal > 0) lamp.tint.set(tint);
      if (goal !== lamp.goal) lamp.wait = once ? 0 : wait;
      lamp.goal = goal;
      if (once) lamp.now = goal;
    };
    level.cells.forEach((cell, i) => {
      const dead = now.dead[i];
      now.live[i]?.forEach((live, w) => {
        const lamp = this.wires[i]?.[w];
        if (!lamp) return;
        const wait = live ? SET_OUT + (live.far - start) * PER_WIRE : 0;
        if (live) set(lamp, 1, wait, LINE_GLOW[live.line as Line]);
        else set(lamp, dead ? 0.24 : 0, dead ? SET_OUT : 0, FAULT_RED);
      });
      if (cell.kind !== 'house' && cell.kind !== 'source') return;
      const lamp = this.lamps.get(i) ?? newLamp();
      this.lamps.set(i, lamp);
      const far = now.live[i]?.[0]?.far ?? 0;
      const on = cell.kind === 'source' ? !dead : now.lit[i];
      set(lamp, on ? 1 : 0, on ? SET_OUT + (far - start) * PER_WIRE + 0.1 : 0, WARM);
    });
    this.faults = now.faults.map(({ cell, side }) => {
      const s = this.board.spots[cell] as { x: number; z: number };
      const a = angleOf(side, this.board.tall);
      return { x: s.x + Math.cos(a) * REACH, z: s.z + Math.sin(a) * REACH };
    });
    set(this.faultGlow, this.faults.length ? 1 : 0, SET_OUT, '#ff6a3c');
    if (tripped) this.sparkIn = SET_OUT;
    this.dirty = true;
  }
  private sparkIn = -1;
  private shown: Flow | null = null;

  /** The whole town gets its power back. */
  celebrate(once = false) {
    this.party.goal = BLOCKS + 1;
    if (once) this.party.now = this.party.goal;
    this.dirty = true;
  }

  /** What the last frame cost. */
  get cost() {
    const { calls, triangles } = this.renderer.info.render;
    return { calls, triangles };
  }

  /** Marks a cell: the one under the pointer or the arrow keys, or in red one that will not turn. */
  mark(cell: number, kind: 'aim' | 'stuck' | 'hint' | null) {
    const s = this.board.spots[cell];
    if (!s || !kind) {
      if (this.ringStays) this.ring.visible = false;
      this.ringStays = false;
      this.dirty = true;
      return;
    }
    this.ring.visible = true;
    this.ring.position.set(s.x, SLAB_Y + 0.05, s.z);
    this.ring.material.color.set(
      kind === 'aim' ? '#dfe9ff' : kind === 'hint' ? '#7dffb0' : FAULT_RED,
    );
    this.ring.material.opacity = kind === 'aim' ? 0.55 : 1;
    this.ringStays = kind === 'aim';
    this.ringLeft = kind === 'aim' ? 0 : 0.7;
    this.dirty = true;
  }

  /** The cell under a point of the window. */
  pick(px: number, py: number): number {
    const { width, height } = this.size;
    const from = new THREE.Vector3((px / width) * 2 - 1, 1 - (py / height) * 2, 0.5);
    const dir = from.unproject(this.camera).sub(this.camera.position);
    const k = (SLAB_Y + 0.1 - this.camera.position.y) / dir.y;
    const { x, z } = this.camera.position;
    return cellAt(this.board, x + dir.x * k, z + dir.z * k);
  }

  /** Where a cell is on the window. */
  screenOf(cell: number) {
    const s = this.board.spots[cell] ?? { x: 0, z: 0 };
    const p = vector.set(s.x, SLAB_Y + 0.1, s.z).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.size.width, y: ((1 - p.y) / 2) * this.size.height };
  }

  private placeBoxes() {
    const { spots, tall } = this.board;
    const cells = this.level?.cells ?? [];
    const lift = (i: number) =>
      Math.min(0.1, Math.abs((this.goals[i] ?? 0) - (this.turned[i] ?? 0)) * 0.16);
    const spin = new THREE.Quaternion();
    const put = (mesh: THREE.InstancedMesh, n: number, i: number, turn: number) => {
      const s = spots[i] as { x: number; z: number };
      vector.set(s.x, lift(i), s.z);
      mesh.setMatrixAt(n, scratch.compose(vector, spin.setFromAxisAngle(up, turn), one));
    };
    for (const { mesh, cells: list } of this.pots) {
      list.forEach((i, n) => {
        const cell = cells[i];
        // Of two cogwheels one stands half a tooth on, so that they mesh.
        const mesh2 = cell?.kind === 'box' && cell.gear > i ? Math.PI / TEETH : 0;
        const base = tall ? Math.PI / 2 : 0;
        put(mesh, n, i, base + mesh2 - (this.turned[i] ?? 0));
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
    for (const { list, solid, lights } of this.armMeshes) {
      list.forEach(({ cell, side }, n) => {
        const turn = -angleOf(side, tall) - (this.turned[cell] ?? 0);
        for (const mesh of [solid, ...lights]) put(mesh, n, cell, turn);
      });
      for (const mesh of [solid, ...lights]) mesh.instanceMatrix.needsUpdate = true;
    }
  }

  private paintLights(flicker: number) {
    for (const { list, lights } of this.armMeshes) {
      list.forEach(({ cell, wire }, n) => {
        const lamp = this.wires[cell]?.[wire];
        lights.forEach((mesh, k) => {
          colour.copy(lamp?.tint ?? colour).multiplyScalar((lamp?.now ?? 0) * (k ? 0.7 : 0.62));
          mesh.setColorAt(n, colour);
        });
      });
      for (const mesh of lights) if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    const glow = this.paneMesh?.geometry.attributes.color as THREE.BufferAttribute | undefined;
    if (glow) {
      const dark = [0.018, 0.03, 0.058];
      for (const [first, count, owner] of this.panes.runs) {
        const on =
          owner >= TOWN
            ? Math.min(1, Math.max(0, this.party.now - (owner - TOWN)))
            : (this.lamps.get(owner)?.now ?? 0);
        for (let i = first * 3; i < (first + count) * 3; i++) {
          const off = dark[i % 3] as number;
          const full = (this.paneFull[i] as number) * (owner >= TOWN ? 0.8 : 1.15);
          (glow.array as Float32Array)[i] = off + (full - off) * on;
        }
      }
      glow.needsUpdate = true;
    }
    const { pools, halos } = this;
    if (pools && halos) {
      const face = this.camera.quaternion;
      pools.cells.forEach((cell, n) => {
        const lamp = this.lamps.get(cell);
        const kind = this.level?.cells[cell];
        const isHouse = kind?.kind === 'house';
        colour.set(isHouse || kind?.kind !== 'source' ? WARM : LINE_GLOW[kind.line]);
        pools.mesh.setColorAt(n, colour.multiplyScalar((lamp?.now ?? 0) * (isHouse ? 0.5 : 0.28)));
        const s = this.board.spots[cell] as { x: number; z: number };
        vector.set(s.x, 0.75, s.z + 0.2);
        halos.setMatrixAt(n, scratch.compose(vector, face, new THREE.Vector3(2.6, 2.6, 1)));
        halos.setColorAt(n, colour.multiplyScalar(isHouse ? 0.42 : 0.3));
      });
      for (let n = 0; n < MOST_FAULTS; n++) {
        const f = this.faults[n];
        const size = f ? 1.5 + flicker * 2.4 : 0;
        vector.set(f?.x ?? 0, WIRE_Y, f?.z ?? 0);
        const i = pools.cells.length + n;
        halos.setMatrixAt(i, scratch.compose(vector, face, new THREE.Vector3(size, size, 1)));
        colour.set('#ff5a30').lerp(new THREE.Color('#e8f4ff'), flicker);
        halos.setColorAt(i, colour.multiplyScalar(this.faultGlow.now));
        // Pops up as the sparks fly.
        const k = f ? this.faultGlow.now * (0.62 + flicker * 0.3) : 0;
        vector.y += 0.42;
        this.signs.setMatrixAt(n, scratch.compose(vector, face, new THREE.Vector3(k, k, 1)));
      }
      this.signs.instanceMatrix.needsUpdate = true;
      halos.instanceMatrix.needsUpdate = true;
      if (pools.mesh.instanceColor) pools.mesh.instanceColor.needsUpdate = true;
      if (halos.instanceColor) halos.instanceColor.needsUpdate = true;
    }
    this.sky.intensity = 0.95 + (this.party.now / (BLOCKS + 1)) * 0.7;
  }

  /** Moves everything on by `dt` seconds and draws, if there is anything new to see. */
  draw(dt: number) {
    let moving = false;
    let turning = false;
    this.turned.forEach((now, i) => {
      const left = (this.goals[i] ?? 0) - now;
      if (left === 0) return;
      turning = true;
      this.turned[i] = Math.abs(left) < 0.004 ? now + left : now + left * (1 - Math.exp(-dt * 21));
    });
    const go = (lamp: Lamp, rise: number, fall: number) => {
      if (lamp.now === lamp.goal) return;
      moving = true;
      if (lamp.wait > 0) {
        lamp.wait -= dt;
        return;
      }
      const step = dt * (lamp.goal > lamp.now ? rise : fall);
      const left = lamp.goal - lamp.now;
      lamp.now = Math.abs(left) <= step ? lamp.goal : lamp.now + Math.sign(left) * step;
    };
    for (const list of this.wires) for (const lamp of list) go(lamp, 9, 14);
    for (const lamp of this.lamps.values()) go(lamp, 4.5, 9);
    go(this.faultGlow, 12, 8);
    go(this.party, 7.5, 7.5);
    if (this.sparkIn >= 0) {
      moving = true;
      this.sparkIn -= dt;
      if (this.sparkIn < 0) {
        this.shake = 1;
        for (const f of this.faults) this.sparks.burst(f.x, WIRE_Y, f.z, this.low ? 24 : 60);
      }
    }
    if (this.shake > 0) {
      moving = true;
      this.shake = Math.max(0, this.shake - dt * 3);
    }
    if (this.ringLeft > 0) {
      moving = true;
      this.ringLeft = Math.max(0, this.ringLeft - dt);
      this.ring.material.opacity = Math.min(1, this.ringLeft * 3);
      if (this.ringLeft === 0 && !this.ringStays) this.ring.visible = false;
    }
    if (this.sparks.busy) moving = true;
    if (!moving && !turning && !this.dirty) return false;
    this.dirty = false;
    this.sparks.move(dt);
    if (turning) {
      this.placeBoxes();
      this.renderer.shadowMap.needsUpdate = !this.low;
    }
    this.water.emissiveIntensity = this.shake * 0.5;
    this.paintLights(this.shake);
    const jolt = this.shake ** 2 * 5;
    const { width, height } = this.size;
    this.camera.setViewOffset(
      width,
      height,
      -this.shiftNow.x + (Math.random() - 0.5) * jolt,
      -this.shiftNow.y + (Math.random() - 0.5) * jolt,
      width,
      height,
    );
    this.renderer.render(this.scene, this.camera);
    return true;
  }
}
