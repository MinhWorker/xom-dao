/**
 * The reef in Three.js, about 20 draw calls: crusts, floors, each kind of coral and creature, urchins, buoys,
 * numbers and marks are an instanced mesh each. Matrices are written only while something moves; between
 * moves the water still sways 30 times a second, and on low graphics nothing is drawn at all.
 */
import * as THREE from 'three';
import type { Kind, Level } from '../server/game/level.js';
import {
  CLOSED,
  type Event,
  HIT,
  type Hint,
  MARKED,
  SHOWN,
  type State,
} from '../server/game/model.js';
import { leftOf, levelAt } from '../server/game/rules.js';
import { hash } from './build.js';
import { Bubbles, Schools } from './fx.js';
import { type Board, boardOf, cellAt, type Room, roomOf } from './layout.js';
import {
  buoyModel,
  CORALS,
  CREATURES,
  CRUST,
  crustModel,
  FAN,
  FLOOR,
  floorModel,
  NUMBER_Y,
  urchinModel,
} from './models.js';
import { crust, drop, grow, OPENING, rise, shiver, smooth, waveAt } from './motion.js';
import { numberMesh, sandTexture, sea, wet } from './water.js';
import { WATERS } from './waters.js';

/** How steeply the camera looks down. */
const PITCH = (63 * Math.PI) / 180;
const FOV = 24;
const MOST = 90;
const LONG_AGO = 99;
const BONE = new THREE.Color('#ddd9cf');

const COLOURS = {
  aim: new THREE.Color('#ffffff'),
  scope: new THREE.Color('#ffe45c'),
  clue: new THREE.Color('#ffb01f'),
  safe: new THREE.Color('#4dffa0'),
  urchin: new THREE.Color('#ff5a4a'),
};

/** What a cell looks like and since when; times in seconds, below 0 until its turn. */
interface Look {
  /** Since it opened; `null` while it is shut. */
  open: number | null;
  /** Since the buoy was put down, or since it left. */
  buoy: number | null;
  leaving: number | null;
  /** Since its urchin showed, and whether somebody stepped on it. */
  urchin: number | null;
  hit: boolean;
  shake: number;
}

/** A coral at the rim of a cell, or on the ground around the reef, where it is pale until its cell opens. */
interface Sprig {
  cell: number;
  wild: boolean;
  x: number;
  z: number;
  size: number;
  turn: number;
  tint: THREE.Color;
  late: number;
}

const matrix = new THREE.Matrix4();
const place = new THREE.Vector3();
const spin = new THREE.Quaternion();
const size = new THREE.Vector3();
const colour = new THREE.Color();
const up = new THREE.Vector3(0, 1, 0);

export interface Wave {
  /** Which wave after the player's own cell, and how many cells it opens. */
  wave: number;
  cells: number;
  /** From -1 to 1 across the window. */
  pan: number;
}

export class ReefView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 120);
  private readonly sun = new THREE.DirectionalLight('#ffffff', 2);
  private readonly sky = new THREE.HemisphereLight('#ffffff', '#888888', 1.4);
  private readonly glow = { value: 0 };
  private readonly sand: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>;
  private readonly crusts: THREE.InstancedMesh;
  private readonly floors: THREE.InstancedMesh;
  private readonly corals: THREE.InstancedMesh[];
  private readonly creatures: Record<Exclude<Kind, 'coral'>, THREE.InstancedMesh>;
  private readonly urchins: THREE.InstancedMesh;
  private readonly buoys: THREE.InstancedMesh;
  private readonly rocks: THREE.InstancedMesh;
  private readonly marks: THREE.InstancedMesh;
  private readonly numbers = numberMesh(MOST);
  private readonly bubbles = new Bubbles();
  private readonly schools = new Schools();

  private level: Level | null = null;
  private zone = 0;
  board: Board = { spots: [], half: { x: 1, z: 1 } };
  private looks: Look[] = [];
  private cells: number[] = [];
  private sprigs: Sprig[][] = CORALS.map(() => []);
  private waves: (Wave & { left: number; first: number })[] = [];
  private window = { width: 1, height: 1 };
  /** The board's room, for the Hub's art. */
  room: Room | null = null;
  private shift = { x: 0, y: 0 };

  private aimed = -1;
  private focused = -1;
  private hint: Hint | null = null;
  /** The reef is alive: no number has anything left to say. */
  private over = false;
  private pulse = 0;
  private quake = 0;
  private low = false;
  private dirty = true;
  /** How long things keep moving. */
  private busy = 0;
  private idle = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly tell: { wave(wave: Wave): void } = { wave() {} },
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.background = new THREE.Color();
    this.scene.fog = new THREE.Fog('#000000', 1, 2);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0008;
    this.sun.shadow.normalBias = 0.025;

    const painted = { vertexColors: true };
    const many = (
      shape: THREE.BufferGeometry,
      skin: THREE.Material,
      most = MOST,
      tinted = false,
    ) => {
      const mesh = new THREE.InstancedMesh(shape, skin, most);
      mesh.count = 0;
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      if (tinted)
        mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3), 3);
      this.scene.add(mesh);
      return mesh;
    };
    const sandMap = sandTexture();
    sandMap.repeat.set(14, 14);
    this.sand = new THREE.Mesh(
      new THREE.PlaneGeometry(90, 90).rotateX(-Math.PI / 2),
      wet({ map: sandMap }, { rim: 0 }),
    );
    this.sand.receiveShadow = true;
    this.scene.add(this.sand);
    this.crusts = many(crustModel(), wet(painted, { rim: 0.12 }), MOST, true);
    this.floors = many(floorModel(), wet(painted, { rim: 0 }), MOST, true);
    this.floors.castShadow = false;
    this.corals = CORALS.map((make, i) =>
      many(
        make(),
        wet(painted, { sway: [0.05, 0, 0.03, 0.16, 0.22][i] ?? 0, glow: this.glow }),
        420,
        true,
      ),
    );
    const skin = wet(painted, { glow: { value: 0.12 } });
    const living = Object.entries(CREATURES).map(([kind, make]) => [kind, many(make(), skin)]);
    this.creatures = Object.fromEntries(living) as typeof this.creatures;
    this.urchins = many(urchinModel(), wet(painted, { rim: 0.5 }));
    this.buoys = many(buoyModel(), wet(painted, { glow: { value: 0.12 } }));
    this.rocks = many(new THREE.DodecahedronGeometry(1, 1), wet({ flatShading: true }), 120, true);

    this.marks = new THREE.InstancedMesh(
      markShape(),
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthTest: false,
        depthWrite: false,
        fog: false,
      }),
      MOST * 2,
    );
    this.marks.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 6), 3);
    this.marks.frustumCulled = false;
    this.marks.renderOrder = 4;
    this.scene.add(this.marks, this.numbers.mesh, this.bubbles.mesh, this.schools.mesh);
    this.scene.add(this.sun, this.sun.target, this.sky);
  }

  setGraphics(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    this.sun.castShadow = !low;
    this.resize(this.window.width, this.window.height);
    if (this.level) this.grow();
  }

  resize(width: number, height: number) {
    this.window = { width, height };
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.low ? 1 : 2));
    this.renderer.setSize(width, height, false);
    this.fit();
    this.dirty = true;
  }

  /** Puts a level on the sea floor as `state` has it, with nothing moving. */
  show(state: State, zone: number) {
    const level = levelAt(state.level);
    this.level = level;
    this.zone = zone;
    this.board = boardOf(level);
    this.cells = state.cells.slice();
    this.looks = level.cells.map((cell, i) => {
      const now = state.cells[i];
      const found = cell.kind === null && (state.done || now === HIT);
      return {
        open: now === SHOWN || found ? LONG_AGO : null,
        buoy: now === MARKED && !state.done ? LONG_AGO : null,
        leaving: null,
        urchin: found ? LONG_AGO : null,
        hit: now === HIT,
        shake: 0,
      };
    });
    this.waves = [];
    this.focused = -1;
    this.aimed = -1;
    this.hint = state.hint;
    this.over = state.done;
    this.quake = 0;
    this.busy = 0;
    this.bubbles.clear();
    this.schools.clear();
    this.paint();
    this.grow();
    this.fit();
    this.dirty = true;
  }

  private paint() {
    const water = WATERS[this.zone] ?? (WATERS[0] as (typeof WATERS)[number]);
    (this.scene.background as THREE.Color).set(water.deep);
    this.scene.fog?.color.set(water.deep);
    this.sun.color.set(water.sun);
    this.sun.intensity = water.sunlight;
    this.sky.color.set(water.sky);
    this.sky.groundColor.set(water.ground);
    this.sky.intensity = water.ambient;
    this.sand.material.color.set(water.sand);
    sea.strength.value = water.caustics;
    sea.rim.value.set(water.sky);
    this.glow.value = water.glow;
  }

  /** Plants the corals of this level: always the same ones. */
  private grow() {
    const { spots, half } = this.board;
    const seed = this.level?.cells.length ?? 0;
    const water = WATERS[this.zone] ?? (WATERS[0] as (typeof WATERS)[number]);
    const tints = water.corals.map((c) => new THREE.Color(c));
    this.sprigs = CORALS.map(() => []);
    /** Corals of one colour and kind grow near each other. */
    const kindAt = (x: number, z: number, n: number) => {
      const drift = Math.sin(x * 0.55 + seed) + Math.cos(z * 0.6 + seed * 2) + hash(n, 9) * 1.1;
      return Math.floor(((drift + 2) / 5.1) * CORALS.length * 1.99) % CORALS.length;
    };
    const tintAt = (x: number, z: number, n: number) => {
      const drift =
        Math.sin(x * 0.42 + z * 0.3 + seed * 3) * 1.3 + Math.cos(z * 0.5 - seed) + hash(n, 4);
      const at = (((drift + 4) / 7.3) * tints.length * 1.6) % tints.length;
      const tint = (tints[Math.floor(at)] as THREE.Color).clone();
      return tint.offsetHSL((hash(n, 5) - 0.5) * 0.04, 0, (hash(n, 6) - 0.5) * 0.1);
    };
    const plant = (sprig: Omit<Sprig, 'tint' | 'turn' | 'late'>, n: number) => {
      const kind = kindAt(sprig.x, sprig.z, n);
      this.sprigs[kind]?.push({
        ...sprig,
        tint: tintAt(sprig.x, sprig.z, n),
        // A fan shows its face.
        turn: kind === FAN ? (hash(n, 1) - 0.5) * 1.6 : hash(n, 1) * Math.PI * 2,
        late: hash(n, 2) * 0.22,
      });
    };
    spots.forEach((s, cell) => {
      for (let corner = 0; corner < 6; corner++) {
        const n = cell * 6 + corner;
        if (hash(n, seed, 7) < 0.2) continue;
        const a = ((corner + 0.5) / 6) * Math.PI * 2 + (hash(n, 8) - 0.5) * 0.3;
        const front = Math.sin(a);
        plant(
          {
            cell,
            wild: false,
            x: s.x + Math.cos(a) * 0.8,
            z: s.z + Math.sin(a) * 0.76,
            size: (front > 0.6 ? 0.4 : 0.52) + hash(n, 3) * 0.2,
          },
          n,
        );
      }
    });
    // The ground around: thick near the reef, then less and less.
    const rocks: THREE.Matrix4[] = [];
    const [wide, deep] = [Math.ceil(half.x + 9), Math.ceil(half.z + 10)];
    const step = this.low ? 1.7 : 1.15;
    for (let gx = -wide; gx <= wide; gx += step) {
      for (let gz = -deep; gz <= deep; gz += step) {
        const n = Math.round((gx + 40) * 97 + (gz + 40) * 1013);
        const x = gx + (hash(n, 11) - 0.5) * 1.1;
        const z = gz + (hash(n, 12) - 0.5) * 1.1;
        let cell = 0;
        let near = 99;
        spots.forEach((s, i) => {
          const d = Math.hypot(s.x - x, s.z - z);
          if (d < near) {
            near = d;
            cell = i;
          }
        });
        if (near < 1.4) continue;
        const thick = 0.86 - (near - 1.4) * 0.1;
        if (hash(n, 13) > Math.max(0.16, thick)) continue;
        if (hash(n, 14) < 0.1 && near > 1.9) {
          const r = 0.3 + hash(n, 15) * 0.5;
          spin.setFromAxisAngle(up, hash(n, 16) * 6);
          rocks.push(
            new THREE.Matrix4().compose(
              place.set(x, r * 0.2, z),
              spin,
              size.set(r, r * 0.7, r * 0.9),
            ),
          );
          continue;
        }
        plant({ cell, wild: true, x, z, size: 0.5 + hash(n, 17) * 0.75 }, n);
      }
    }
    rocks.slice(0, 120).forEach((m, i) => {
      this.rocks.setMatrixAt(i, m);
      this.rocks.setColorAt(
        i,
        colour.set(water.sand).lerp(new THREE.Color(water.deep), 0.45 + hash(i, 3) * 0.2),
      );
    });
    this.rocks.count = Math.min(120, rocks.length);
    this.rocks.instanceMatrix.needsUpdate = true;
    if (this.rocks.instanceColor) this.rocks.instanceColor.needsUpdate = true;
    this.dirty = true;
  }

  /** Finds the camera's distance and shift that fit the board into its room. */
  private fit() {
    const { width, height } = this.window;
    const { camera, board } = this;
    const room = this.room ?? roomOf(width, height);
    camera.aspect = width / height;
    camera.clearViewOffset();
    let far = 20;
    for (let n = 0; n < 7; n++) {
      camera.position.set(0, Math.sin(PITCH) * far, Math.cos(PITCH) * far);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const box = new THREE.Box2();
      for (const s of board.spots) {
        for (const [dx, dz] of [
          [-0.95, 0],
          [0.95, 0],
          [0, -1.05],
          [0, 1],
        ] as const) {
          const p = place.set(s.x + dx, CRUST, s.z + dz).project(camera);
          box.expandByPoint(new THREE.Vector2(((p.x + 1) / 2) * width, ((1 - p.y) / 2) * height));
        }
      }
      const [w, h] = [box.max.x - box.min.x, box.max.y - box.min.y];
      this.shift = {
        x: (room.left + room.right) / 2 - (box.min.x + box.max.x) / 2,
        y: (room.top + room.bottom) / 2 - (box.min.y + box.max.y) / 2,
      };
      // Small reefs stay small enough to be a part of the sea.
      const cell = (height / (2 * Math.tan((FOV * Math.PI) / 360) * far)) * 2;
      const most = Math.min(150, Math.min(width, height) * 0.24);
      far *= Math.max(
        w / (room.right - room.left),
        h / (room.bottom - room.top),
        n > 2 ? cell / most : 0,
      );
    }
    camera.position.set(0, Math.sin(PITCH) * far, Math.cos(PITCH) * far);
    camera.lookAt(0, 0, 0);
    camera.far = far + 80;
    this.offset(0, 0);
    camera.updateMatrixWorld();
    const span = Math.hypot(board.half.x, board.half.z);
    const fog = this.scene.fog as THREE.Fog;
    fog.near = far + span * 0.35;
    fog.far = far + span + 15;
    const reach = Math.max(board.half.x, board.half.z) + 5;
    Object.assign(this.sun.shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 1,
      far: 60,
    });
    this.sun.shadow.camera.updateProjectionMatrix();
    this.sun.position.set(-8, 22, -7);
  }

  private offset(x: number, y: number) {
    const { width, height } = this.window;
    this.camera.setViewOffset(width, height, -this.shift.x + x, -this.shift.y + y, width, height);
  }

  /** What the last frame cost. */
  get cost() {
    const { calls, triangles } = this.renderer.info.render;
    return { calls, triangles };
  }

  /** The cell under a point of the window. */
  pick(px: number, py: number): number {
    const { width, height } = this.window;
    const from = new THREE.Vector3((px / width) * 2 - 1, 1 - (py / height) * 2, 0.5);
    const dir = from.unproject(this.camera).sub(this.camera.position);
    const on = (y: number) => {
      const k = (y - this.camera.position.y) / dir.y;
      return cellAt(
        this.board,
        this.camera.position.x + dir.x * k,
        this.camera.position.z + dir.z * k,
      );
    };
    // A closed cell stands over the floor behind it.
    const high = on(CRUST);
    return high >= 0 && this.cells[high] !== SHOWN ? high : on(FLOOR);
  }

  /** Where a cell is on the window. */
  screenOf(cell: number) {
    const s = this.board.spots[cell] ?? { x: 0, z: 0 };
    const y = this.cells[cell] === SHOWN ? FLOOR : CRUST;
    const p = place.set(s.x, y, s.z).project(this.camera);
    return { x: ((p.x + 1) / 2) * this.window.width, y: ((1 - p.y) / 2) * this.window.height };
  }

  aim(cell: number) {
    if (cell === this.aimed) return;
    this.aimed = cell;
    this.dirty = true;
  }

  /** Lights up the cells a creature counts. */
  focus(cell: number) {
    if (cell === this.focused) return;
    this.focused = cell;
    this.pulse = 0;
    this.dirty = true;
  }

  /** A cell that cannot do what was asked shakes. */
  refuse(cell: number) {
    const look = this.looks[cell];
    if (look) look.shake = 0.001;
    this.keep(0.5);
  }

  private keep(seconds: number) {
    this.busy = Math.max(this.busy, seconds);
    this.dirty = true;
  }

  private puff(cell: number, count: number) {
    const s = this.board.spots[cell];
    if (s) this.bubbles.puff(s.x, s.z, this.low ? Math.ceil(count / 3) : count);
  }

  happen(event: Event, state: State) {
    this.cells = state.cells.slice();
    this.hint = state.hint;
    this.pulse = 0;
    this.dirty = true;
    switch (event.kind) {
      case 'mark': {
        const look = this.looks[event.cell] as Look;
        if (event.on) {
          look.buoy = 0;
          look.leaving = null;
        } else {
          look.buoy = null;
          look.leaving = 0;
        }
        this.keep(0.6);
        break;
      }
      case 'bloom': {
        let last = 0;
        event.waves.forEach((cells, wave) => {
          const at = waveAt(wave);
          for (const i of cells) {
            const look = this.looks[i] as Look;
            look.open = -at - hash(i, wave) * 0.05;
            if (look.buoy !== null) {
              look.buoy = null;
              look.leaving = look.open;
            }
          }
          const first = cells[0] ?? 0;
          const pan = (this.board.spots[first]?.x ?? 0) / this.board.half.x;
          this.waves.push({ wave, cells: cells.length, pan, left: at, first });
          last = at;
        });
        const count = event.waves.flat().length;
        if (count >= 8)
          this.visit(event.waves.flat()[Math.floor(count / 2)] ?? 0, Math.min(26, count));
        this.keep(last + OPENING);
        break;
      }
      case 'hit':
        for (const i of event.cells) {
          Object.assign(this.looks[i] as Look, {
            open: 0,
            urchin: 0,
            hit: true,
            buoy: null,
            leaving: null,
          });
          this.puff(i, 14);
        }
        this.quake = 1;
        this.keep(1.2);
        break;
      case 'done':
        break;
    }
  }

  private visit(cell: number, count: number) {
    const s = this.board.spots[cell];
    if (!s || this.low) return;
    const colours = WATERS[this.zone]?.corals ?? [];
    this.schools.send(s.x, s.z, this.board.half.x + 9, count, colours.slice(1));
  }

  /** The urchins come out, their buoys leave, and the whole ground around wakes. Says how long it takes. */
  celebrate(from: number): number {
    const s = this.board.spots[from] ?? { x: 0, z: 0 };
    let last = 0;
    this.over = true;
    this.level?.cells.forEach((cell, i) => {
      if (cell.kind !== null) return;
      const look = this.looks[i] as Look;
      if (look.urchin !== null) return;
      const b = this.board.spots[i] as { x: number; z: number };
      const at = 0.55 + Math.hypot(b.x - s.x, b.z - s.z) * 0.075;
      look.open = -at;
      look.urchin = -at - 0.05;
      if (look.buoy !== null) {
        look.buoy = null;
        look.leaving = -at;
      }
      last = Math.max(last, at);
    });
    this.visit(from, 34);
    this.keep(last + OPENING);
    return last;
  }

  /** Moves everything on by `dt` seconds and draws, if there is anything new to see. */
  draw(dt: number) {
    if (!this.level) return;
    this.pulse += dt;
    let moved = this.dirty;
    if (this.busy > 0) {
      this.busy -= dt;
      moved = true;
      for (const look of this.looks) {
        if (look.open !== null) look.open += dt;
        if (look.buoy !== null) look.buoy += dt;
        if (look.leaving !== null) look.leaving += dt;
        if (look.urchin !== null) look.urchin += dt;
        if (look.shake > 0) look.shake = look.shake > 0.5 ? 0 : look.shake + dt;
      }
    }
    for (const wave of this.waves) {
      wave.left -= dt;
      if (wave.left > 0) continue;
      this.tell.wave(wave);
      this.puff(wave.first, wave.wave ? 3 : 7);
    }
    this.waves = this.waves.filter((wave) => wave.left > 0);
    this.quake = Math.max(0, this.quake - dt * 2.6);
    const passing = this.bubbles.busy || this.schools.busy || this.quake > 0;
    const blinking = this.hint !== null || (this.focused >= 0 && this.pulse < 0.4);
    if (!this.low) {
      sea.time.value += dt;
      this.idle += dt;
    }
    if (!moved && !passing && !(blinking && this.idle > 0.03) && (this.low || this.idle < 0.032))
      return;
    this.idle = 0;
    if (moved) {
      this.pose();
      this.renderer.shadowMap.needsUpdate = !this.low;
    }
    if (moved || blinking) this.light();
    if (this.bubbles.busy || passing) this.bubbles.move(dt, this.camera.quaternion);
    if (this.schools.busy || passing) this.schools.move(dt);
    const jolt = this.quake ** 2 * 9;
    this.offset((Math.random() - 0.5) * jolt, (Math.random() - 0.5) * jolt);
    this.dirty = false;
    this.renderer.render(this.scene, this.camera);
  }

  /** Writes where every instance is. */
  private pose() {
    const { level, looks, cells } = this;
    const { spots } = this.board;
    if (!level) return;
    const water = WATERS[this.zone] ?? (WATERS[0] as (typeof WATERS)[number]);
    const meshes = [
      this.crusts,
      this.floors,
      this.urchins,
      this.buoys,
      ...Object.values(this.creatures),
      ...this.corals,
    ];
    for (const mesh of meshes) mesh.count = 0;
    const put = (
      mesh: THREE.InstancedMesh,
      x: number,
      y: number,
      z: number,
      turn: number,
      s: number,
      tall = s,
    ) => {
      if (s <= 0.001 || tall <= 0.001) return -1;
      const n = mesh.count++;
      spin.setFromAxisAngle(up, turn);
      mesh.setMatrixAt(n, matrix.compose(place.set(x, y, z), spin, size.set(s, tall, s)));
      return n;
    };
    let numbers = 0;
    level.cells.forEach((cell, i) => {
      const look = looks[i] as Look;
      const s = spots[i] as { x: number; z: number };
      const t = look.open ?? -1;
      const shell = look.open === null ? 1 : crust(t);
      const x = s.x + shiver(look.shake) * 0.1;
      if (shell > 0) {
        const n = put(
          this.crusts,
          x,
          0,
          s.z,
          (Math.floor(hash(i, 1) * 6) * Math.PI) / 3,
          0.965 + Math.min(0, shell - 1) * 0.12,
          shell * (0.94 + hash(i, 2) * 0.12),
        );
        this.crusts.setColorAt(n, colour.set('#ffffff').multiplyScalar(0.93 + hash(i, 3) * 0.07));
      }
      if (t > 0.04) {
        const n = put(this.floors, s.x, 0, s.z, 0, 1);
        colour.set(look.hit ? '#7c1f33' : water.floor);
        if (cell.kind === null && !look.hit) colour.lerp(new THREE.Color(water.corals[2]), 0.3);
        // The light of the opening runs out over the floor.
        const flash = Math.max(0, 1 - t / 0.55);
        this.floors.setColorAt(
          n,
          colour.offsetHSL(0, 0, hash(i, 4) * 0.02).lerp(new THREE.Color('#ffffff'), flash * 0.55),
        );
      }
      if (look.urchin !== null)
        put(this.urchins, s.x, FLOOR, s.z, hash(i, 5) * 6, grow(look.urchin) * 0.98);
      if (look.buoy !== null) {
        const fall = drop(look.buoy);
        put(
          this.buoys,
          x,
          CRUST + fall * 1.3,
          s.z,
          0,
          smooth(look.buoy / 0.09) * 0.92,
          (1 - Math.max(0, 0.16 - Math.abs(look.buoy - 0.19)) * 1.6) * 0.92,
        );
      } else if (look.leaving !== null && look.leaving < 0.8) {
        put(
          this.buoys,
          s.x,
          CRUST + rise(look.leaving),
          s.z,
          0,
          0.92 * (1 - smooth((look.leaving - 0.25) / 0.5)),
        );
      }
      const { kind } = cell;
      if (!kind || t <= 0.1) return;
      const pop = grow(t - 0.1);
      if (kind !== 'coral') {
        const turn =
          kind === 'fish' ? (-cell.way * Math.PI) / 3 : kind === 'clam' ? hash(i, 6) * 6 : 0;
        put(this.creatures[kind], s.x, FLOOR, s.z, turn, pop * 0.98);
      }
      const count = level.counts[i] ?? 0;
      if (kind === 'clam' || (kind === 'coral' && !count)) return;
      const live =
        !this.over &&
        (leftOf(level, cells, i) !== 0 || (level.scopes[i] ?? []).some((j) => cells[j] === CLOSED));
      place.set(s.x, NUMBER_Y[kind], s.z);
      const wide = pop * (kind === 'coral' ? 1.06 : 0.86);
      this.numbers.mesh.setMatrixAt(
        numbers,
        matrix.compose(place, spin.identity(), size.setScalar(Math.max(0.001, wide))),
      );
      this.numbers.looks.setXY(numbers, Math.min(19, count), live ? 1 : 0);
      numbers++;
    });
    this.numbers.mesh.count = numbers;
    this.numbers.mesh.instanceMatrix.needsUpdate = true;
    this.numbers.looks.needsUpdate = true;

    this.sprigs.forEach((list, k) => {
      const mesh = this.corals[k] as THREE.InstancedMesh;
      for (const sprig of list) {
        if (mesh.count >= 420) break;
        const look = looks[sprig.cell] as Look;
        const t = (look.open ?? -1) - 0.06 - sprig.late;
        if (!sprig.wild) {
          const n = put(mesh, sprig.x, FLOOR * 0.6, sprig.z, sprig.turn, grow(t) * sprig.size);
          if (n >= 0)
            mesh.setColorAt(
              n,
              look.hit ? colour.copy(BONE).multiplyScalar(0.6) : colour.copy(sprig.tint),
            );
          continue;
        }
        // What stands around is there from the start, and wakes with its cell.
        const awake = look.hit ? 0 : smooth((t - 0.1) / 0.6);
        const swell = 1 + (t > 0 ? Math.sin(Math.min(1, t / 0.7) * Math.PI) * 0.22 : 0);
        const n = put(mesh, sprig.x, 0, sprig.z, sprig.turn, sprig.size * swell);
        if (n >= 0)
          mesh.setColorAt(n, colour.copy(BONE).multiplyScalar(0.8).lerp(sprig.tint, awake));
      }
    });
    for (const mesh of meshes) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
  }

  /** Writes the marks: what is aimed at, what a creature counts, what a hint shows. */
  private light() {
    let n = 0;
    const put = (cell: number, tint: THREE.Color, scale = 1) => {
      const s = this.board.spots[cell];
      if (!s || n >= MOST * 2) return;
      const y = this.cells[cell] === SHOWN ? FLOOR + 0.03 : CRUST + 0.03;
      this.marks.setMatrixAt(
        n,
        matrix.compose(place.set(s.x, y, s.z), spin.identity(), size.setScalar(scale)),
      );
      this.marks.setColorAt(n++, tint);
    };
    const { hint, focused, level } = this;
    const beat = this.low ? 1 : 0.95 + Math.sin(this.pulse * 5) * 0.05;
    if (hint) {
      for (const i of hint.clues) put(i, COLOURS.clue);
      for (const i of hint.cells) put(i, hint.urchin ? COLOURS.urchin : COLOURS.safe, beat);
    }
    if (focused >= 0 && level) {
      const s = this.board.spots[focused] as { x: number; z: number };
      for (const i of level.scopes[focused] ?? []) {
        if (hint?.cells.includes(i)) continue;
        const b = this.board.spots[i] as { x: number; z: number };
        // They light up from the creature outwards.
        const k = smooth((this.pulse - Math.hypot(b.x - s.x, b.z - s.z) * 0.02) / 0.14);
        if (k > 0) put(i, COLOURS.scope, 0.7 + 0.3 * k);
      }
    }
    if (this.aimed >= 0 && this.aimed !== focused) put(this.aimed, COLOURS.aim);
    if (focused >= 0) put(focused, COLOURS.aim);
    this.marks.count = n;
    this.marks.instanceMatrix.needsUpdate = true;
    if (this.marks.instanceColor) this.marks.instanceColor.needsUpdate = true;
  }
}

/** A hexagon with a strong edge and a faint middle. */
function markShape(): THREE.BufferGeometry {
  const positions: number[] = [];
  const colours: number[] = [];
  const corner = (i: number, r: number) => {
    const a = ((i + 0.5) / 6) * Math.PI * 2;
    return [Math.cos(a) * r, 0, Math.sin(a) * r];
  };
  const add = (points: number[][], strong: number[]) => {
    points.forEach((p, i) => {
      positions.push(...p);
      colours.push(1, 1, 1, strong[i] ?? 0);
    });
  };
  for (let i = 0; i < 6; i++) {
    const [a, b] = [corner(i, 0.95), corner(i + 1, 0.95)];
    const [c, d] = [corner(i, 0.85), corner(i + 1, 0.85)];
    add([a, c, b], [0.95, 0.95, 0.95]);
    add([b, c, d], [0.95, 0.95, 0.95]);
    add([c, [0, 0, 0], d], [0.34, 0.12, 0.34]);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(colours, 4));
  return out;
}
