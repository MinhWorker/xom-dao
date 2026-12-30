/**
 * The field in Three.js. The rules' state is drawn as it is each frame; what only passes (shots, blood, fire) comes
 * from the events. Day and night are one scene whose light goes from one to the other.
 */
import * as THREE from 'three';
import {
  type ArmId,
  type BuildId,
  foeOf,
  type LandId,
  TOWER_IDS,
  type TowerId,
} from '../server/game/content.js';
import { cellOf, middleOf, natureAt } from '../server/game/field.js';
import {
  BOW,
  type Event,
  type FoeState,
  H,
  type State,
  TICK_RATE,
  W,
} from '../server/game/model.js';
import { cityHp, foeHp, placeAt, placeOf, stoneReach, towerHp } from '../server/game/power.js';
import { FLAME, OIL } from '../server/game/tuning.js';
import { BEASTS, sculpt } from './beasts.js';
import { Crowd, jointed, type Pose } from './crowd.js';
import { Fx, tint } from './fx.js';
import { Ground, LAMPS, noiseTexture, type Shine } from './ground.js';
import { onWindow, type Room, type View, viewFor } from './layout.js';
import { LOOKS, type Look } from './looks.js';
import { hash, Model } from './model.js';
import { clamp, ease, lobbed, smooth, turnTo } from './motion.js';
import { Overlay } from './overlay.js';
import { BLOCKS, city, PLATFORM, TORCHES, TREES } from './town.js';
import { archerShape, elephant, MAIN, shapeOf, WORKS } from './works.js';

/** What a foe on screen remembers. */
interface Seen {
  x: number;
  y: number;
  heading: number;
  walk: number;
  stride: number;
  bite: number;
  flash: number;
  age: number;
  hp: number;
}
interface Fallen {
  k: number;
  x: number;
  y: number;
  heading: number;
  age: number;
}
interface TowerSeen {
  heading: number;
  kick: number;
  risen: number;
  lv: number;
}

const HEAD = 0.5;
const STILL: Pose = { walk: 0, stride: 0, bite: 0, idle: 0 };
/** How high a flier is. */
const ALOFT = 1.25;

const spot = new THREE.Vector3();
const ray = new THREE.Raycaster();
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
const mixed = new THREE.Color();

/** Which cells are shown how while building. */
export interface Plan {
  on: boolean;
  free: (at: number) => boolean;
  wanted: ReadonlySet<number>;
  refused: ReadonlySet<number>;
  picked: number | null;
  reach: { x: number; y: number; r: number } | null;
}

export class FieldView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(24, 1, 4, 160);
  private readonly sun = new THREE.DirectionalLight();
  private readonly sky = new THREE.HemisphereLight();
  private readonly fog = new THREE.Fog('#000', 60, 110);
  private readonly shine: Shine = {
    lamps: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4()) },
    time: { value: 0 },
    dark: { value: 0 },
  };
  private readonly rim = { rim: { value: 0 } };
  private readonly solid = jointed(this.rim);
  private readonly still = jointed({ rim: { value: 0 } }, false);
  private readonly ground = new Ground(noiseTexture(), this.shine);
  private readonly overlay = new Overlay();
  readonly fx = new Fx();
  private readonly foes = new Map<number, Crowd>();
  private readonly works = new Map<BuildId | 'archer' | 'elephant', Crowd>();
  private readonly arms = new Map<ArmId, Crowd>();
  private readonly bolts: THREE.InstancedMesh;
  private readonly tufts: THREE.InstancedMesh;
  private woods: THREE.Group | null = null;
  private place = -1;
  private look: Look = LOOKS[0] as Look;
  private readonly seen = new Map<number, Seen>();
  private fallen: Fallen[] = [];
  private readonly towers = new Map<number, TowerSeen>();
  private flights: {
    from: THREE.Vector3;
    to: THREE.Vector3;
    age: number;
    long: number;
    stone: boolean;
  }[] = [];
  private glares: { x: number; y: number; r: number; power: number; age: number; long: number }[] =
    [];
  private view: View = viewFor(1, 1, { left: 0, right: 1, top: 0, bottom: 1 });
  private size = { width: 1, height: 1 };
  private room: Room | undefined;
  /** Another place for the camera, for the Hub's art. */
  pose: { at: [number, number, number]; to: [number, number, number]; fov: number } | null = null;
  private now = 0;
  private dark = 0;
  /** Overrides how dark it is, for pictures. */
  gloom: number | null = null;
  private recoil = 0;
  private heading = 0;
  private armed = 0;
  private shake = 0;
  private flare = 0;
  private low = false;
  private sharp = 1;
  private slow = 0;
  private stirred = 0;
  private laid = '';
  private smokeDue = 0;
  plan: Plan | null = null;
  /** Where the pointer is on the field, while it shows. */
  aim: { x: number; y: number } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 1024);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    const box = this.sun.shadow.camera;
    Object.assign(box, { left: -19, right: 17, top: 13, bottom: -11, near: 1, far: 70 });
    this.sun.position.set(W / 2 - 10, 22, H / 2 + 12);
    this.sun.target.position.set(W / 2, 0, H / 2);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color();

    const town = new THREE.Mesh(city().build(), this.still);
    town.castShadow = true;
    town.receiveShadow = true;
    for (const id of TOWER_IDS) this.addWork(id, shapeOf(WORKS[id]), 40);
    this.addWork('archer', archerShape(), 40);
    this.addWork('elephant', shapeOf(elephant), 24);
    this.addWork('chong', shapeOf(WORKS.chong), 220);
    this.addWork('dau', shapeOf(WORKS.dau), 220);
    for (const id of Object.keys(MAIN) as ArmId[]) {
      const crowd = new Crowd(shapeOf(MAIN[id]), this.solid, 1);
      this.arms.set(id, crowd);
      this.scene.add(crowd.mesh);
    }
    this.bolts = new THREE.InstancedMesh(
      new THREE.ConeGeometry(0.055, 0.62, 5).rotateZ(-Math.PI / 2),
      new THREE.MeshBasicMaterial(),
      260,
    );
    this.bolts.frustumCulled = false;
    this.bolts.setColorAt(0, mixed.set('#fff'));
    this.tufts = new THREE.InstancedMesh(tuft(), this.grassy(), 900);
    this.tufts.frustumCulled = false;
    this.scene.add(this.sun, this.sun.target, this.sky, town, this.ground.mesh, this.ground.water);
    this.scene.add(this.overlay.mesh, this.bolts, this.tufts, this.fx.mesh);
  }

  private addWork(id: BuildId | 'archer' | 'elephant', shape: THREE.BufferGeometry, most: number) {
    const crowd = new Crowd(shape, this.solid, most);
    crowd.mesh.castShadow = true;
    this.works.set(id, crowd);
    this.scene.add(crowd.mesh);
  }

  /** Blades that sway. */
  private grassy() {
    const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.time = this.shine.time;
      // Both faces of a blade are lit like the ground it stands on.
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <normal_fragment_begin>',
        '#include <normal_fragment_begin>\nnormal = normalize(vNormal);',
      );
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float time;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          transformed.x += sin(time * 1.7 + instanceMatrix[3][0] * 1.3 + instanceMatrix[3][2]) * .05 * position.y * 3.;`,
        );
    };
    return material;
  }

  setGraphics(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    this.fx.low = low;
    this.sun.castShadow = !low;
    this.ground.changed = true;
    this.resize(this.size.width, this.size.height, this.room);
  }

  resize(width: number, height: number, room?: Room) {
    this.size = { width, height };
    this.room = room;
    this.view = viewFor(width, height, room ?? { left: 0, right: width, top: 0, bottom: height });
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.low ? 1 : 2) * this.sharp);
    this.renderer.setSize(width, height, false);
    if (this.pose) this.view = { ...this.view, ...this.pose, shift: { x: 0, y: 0 } };
    const { at, to, fov, shift } = this.view;
    this.camera.fov = fov;
    this.camera.aspect = width / height;
    this.camera.position.set(...at);
    this.camera.up.set(0, 1, 0);
    this.camera.lookAt(...to);
    this.camera.setViewOffset(width, height, -shift.x * width, -shift.y * height, width, height);
    this.camera.updateMatrixWorld();
    const far = this.camera.position.distanceTo(spot.set(...to));
    this.fog.near = far + 6;
    this.fog.far = far + 34;
    this.camera.far = far + 60;
    this.camera.near = Math.max(1, far - 40);
    this.camera.updateProjectionMatrix();
  }

  get tall() {
    return this.view.tall;
  }

  /** Where a place of the field is in the window. */
  at(x: number, y: number, high = 0) {
    return onWindow(this.view, [x, high, y], this.size.width, this.size.height);
  }

  /** What place of the field is under a place of the window, `high` above the ground. */
  under(px: number, py: number, high = 0): { x: number; y: number } | null {
    ray.setFromCamera(
      new THREE.Vector2((px / this.size.width) * 2 - 1, 1 - (py / this.size.height) * 2),
      this.camera,
    );
    plane.constant = -high;
    const hit = ray.ray.intersectPlane(plane, spot);
    return hit && { x: hit.x, y: hit.z };
  }

  /** Forgets what was on screen: another run, or the server's own copy of this one. */
  reset(state: State) {
    this.seen.clear();
    this.towers.clear();
    this.fallen = [];
    this.flights = [];
    this.glares = [];
    this.fx.clear();
    this.dark = state.phase === 'night' ? 1 : 0;
    this.move(state, true);
    this.lay(state, true);
  }

  /** The woods and rocks of the place the state is in. */
  private move(state: State, force = false) {
    const place = placeAt(state.night);
    if (place === this.place && !force) return;
    this.place = place;
    this.look = LOOKS[place] ?? (LOOKS[0] as Look);
    this.ground.dress(this.look);
    this.laid = '';
    if (this.woods) {
      this.woods.traverse((o) => o instanceof THREE.Mesh && o.geometry.dispose());
      this.scene.remove(this.woods);
    }
    const near = new Model();
    const map = placeOf(state.night);
    for (let at = 0; at < W * H; at++) {
      if (natureAt(map, at) !== '#') continue;
      const { x, y } = middleOf(at);
      const turn = Math.floor(hash(at, 5) * 4) * (Math.PI / 2);
      near.group(
        {
          at: [x, 0, y],
          turn: [0, turn, 0],
          scale: (this.look.block === 'tre' ? 0.72 : 0.95) + hash(at, 6) * 0.15,
        },
        (m) => BLOCKS[this.look.block](m, at % 7),
      );
    }
    // Woods all around; low bushes where they would stand before the field.
    for (let i = 0; i < 150; i++) {
      const edge = hash(i, place, 1);
      const deep = hash(i, place, 2);
      let x = 3.6 + hash(i, place, 3) * 24;
      let y = -0.9 - deep * 6.5;
      if (edge < 0.4) {
        x = W + 0.6 + deep * 8;
        y = -5 + hash(i, place, 4) * 22;
      } else if (edge < 0.62) y = H + 0.7 + deep * 5;
      const low = (y > H && deep < 0.75) || (x > W - 1 && x < W + 1.6 && y > 1 && y < H - 1);
      const id = low ? 'bui' : (this.look.trees[Math.floor(hash(i, place, 6) * 4)] ?? 'bui');
      near.group(
        {
          at: [
            x,
            Math.min(1.4, Math.max(0, x - W + 0.5, -y - 0.5, y - H - 0.5) ** 2 * 0.035) - 0.05,
            y,
          ],
          turn: [0, hash(i, place, 7) * 6, 0],
          scale: low ? 0.7 + hash(i, 8) * 0.4 : 0.85 + hash(i, 8) * 0.55,
        },
        (m) => TREES[id](m, i % 9),
      );
    }
    this.woods = new THREE.Group();
    const mesh = new THREE.Mesh(near.build(), this.still);
    mesh.castShadow = true;
    this.woods.add(mesh);
    this.scene.add(this.woods);
  }

  /** The shape of the ground, and grass where nothing was built. */
  private lay(state: State, atOnce: boolean) {
    const key = `${this.place}:${state.lands.map((land) => `${land.at}${land.kind}${land.kind === 'luy' && land.hp <= 0 ? 'x' : ''}`).join()}|${state.towers.map((it) => it.at).join()}`;
    if (key === this.laid) return;
    this.laid = key;
    const map = placeOf(state.night);
    const kinds = new Map<number, LandId>();
    for (const land of state.lands)
      if (land.kind !== 'luy' || land.hp > 0) kinds.set(land.at, land.kind);
    const water = new Set<number>();
    for (let at = 0; at < W * H; at++) if (natureAt(map, at) === '~') water.add(at);
    this.ground.set(kinds, water, atOnce);
    const taken = new Set([...kinds.keys(), ...water, ...state.towers.map((tower) => tower.at)]);
    const place = new THREE.Matrix4();
    const [light, deep] = [
      new THREE.Color(this.look.grass[0]),
      new THREE.Color(this.look.grass[1]),
    ];
    let n = 0;
    for (let i = 0; i < 900; i++) {
      const x = 3.2 + hash(i, this.place, 11) * (W - 2.5);
      const y = -1.2 + hash(i, this.place, 12) * (H + 2.4);
      const inside = y > 0 && y < H && x < W;
      if (inside && (taken.has(cellOf(x, y)) || natureAt(map, cellOf(x, y)) === '#')) continue;
      const size = 0.6 + hash(i, 13) * 0.8;
      place
        .makeRotationY(hash(i, 14) * 6)
        .scale(spot.set(size, size * (0.8 + hash(i, 15) * 0.6), size));
      place.setPosition(x, 0, y);
      this.tufts.setMatrixAt(n, place);
      this.tufts.setColorAt(n++, mixed.lerpColors(deep, light, 0.3 + hash(i, 16) * 0.9));
    }
    this.tufts.count = this.low ? Math.floor(n / 3) : n;
    this.tufts.instanceMatrix.needsUpdate = true;
    if (this.tufts.instanceColor) this.tufts.instanceColor.needsUpdate = true;
    this.ground.changed = true;
  }

  private crowdOf(k: number): Crowd {
    let crowd = this.foes.get(k);
    if (!crowd) {
      crowd = new Crowd(sculpt(foeOf(k).id), this.solid, foeOf(k).boss ? 3 : 100);
      this.foes.set(k, crowd);
      this.scene.add(crowd.mesh);
    }
    return crowd;
  }

  private glare(x: number, y: number, r: number, power: number, long: number) {
    if (this.glares.length < 12) this.glares.push({ x, y, r, power, age: 0, long });
  }

  private headOf(foe: { k: number }) {
    return foeOf(foe.k).gait === 'fly' ? ALOFT : HEAD * (BEASTS[foeOf(foe.k).id]?.size ?? 1);
  }

  /** Where shots leave the player's weapon. */
  private muzzle(far = 1): THREE.Vector3 {
    return new THREE.Vector3(
      BOW.x + Math.cos(this.heading) * far,
      PLATFORM + 0.5,
      BOW.y + Math.sin(this.heading) * far,
    );
  }

  happen(event: Event, state: State) {
    const { fx } = this;
    switch (event.kind) {
      case 'come': {
        const foe = state.foes.find((it) => it.id === event.id);
        if (foe && foe.x < W) fx.puff(foe.x, 0.4, foe.y, 5, '#b7a8f0', 0.6);
        break;
      }
      case 'shot':
        this.recoil = 1;
        if (event.arm === 'lua') this.spit();
        else if (event.arm === 'da') fx.puff(BOW.x, PLATFORM + 0.3, BOW.y, 3, '#cdb79a', 0.4);
        else if (event.arm === 'no') {
          const { x, y, z } = this.muzzle(1.1);
          fx.flash(x, y, z, 0.5, '#ffce6a', 0.08);
        }
        break;
      case 'tower':
        this.towerShoots(event.at, event.x, event.y, state);
        break;
      case 'hit':
        this.hit(event, state);
        break;
      case 'boom':
        fx.flash(event.x, 0.4, event.y, event.r * 1.5, '#ffd9a0', 0.16);
        fx.ring(event.x, event.y, event.r * 2.1, '#ffe2b0', 0.32, 0.4);
        fx.puff(event.x, 0.2, event.y, 7, '#b99a78', event.r * 0.75, event.r * 1.6, 0.9);
        fx.lumps(event.x, 0.2, event.y, 8, '#7d5a40', 2.6 + event.r, 0.13);
        this.jolt(0.05 * event.r);
        break;
      case 'bolt': {
        const [first] = event.path;
        if (!first) break;
        const path = event.path.map(({ x, y }) => ({ x, y: 0.5, z: y }));
        const strike = path[1] ?? path[0];
        if (!strike) break;
        const cloud = { x: strike.x + 1.2, y: 11, z: strike.z - 1.5 };
        fx.bolt([cloud, strike]);
        fx.bolt(path.slice(1));
        fx.flash(strike.x, 0.5, strike.z, 2.6, '#8fc4ff', 0.2);
        fx.sparks(strike.x, 0.4, strike.z, 8, '#bfe2ff', 4);
        this.glare(strike.x, strike.z, 6, 1, 0.2);
        this.flare = Math.min(1, this.flare + 0.5);
        break;
      }
      case 'slain': {
        const shown = this.seen.get(event.id);
        this.seen.delete(event.id);
        const size = BEASTS[foeOf(event.k).id]?.size ?? 1;
        const y = foeOf(event.k).gait === 'fly' ? ALOFT : 0.35;
        this.fallen.push({
          k: event.k,
          x: shown?.x ?? event.x,
          y: shown?.y ?? event.y,
          heading: shown?.heading ?? Math.PI,
          age: 0,
        });
        fx.puff(
          event.x,
          y,
          event.y,
          foeOf(event.k).boss ? 26 : 5,
          '#cdbcff',
          0.42 * size,
          1.1 * size,
          1.2,
        );
        fx.sparks(
          event.x,
          y,
          event.y,
          event.lucky ? 16 : 4,
          event.lucky ? '#ffe14d' : '#c9b8ff',
          3,
        );
        if (foeOf(event.k).boss) {
          fx.ring(event.x, event.y, 9, '#ffe2b0', 0.9);
          fx.flash(event.x, 1, event.y, 8, '#fff0c4', 0.5);
          this.jolt(0.5);
        }
        break;
      }
      case 'bite': {
        const k = Math.min(1, event.dmg / 40);
        fx.lumps(2.9, 0.6, event.y, 5, '#b96a45', 2, 0.12);
        fx.puff(2.9, 0.5, event.y, 2, '#d9b79a', 0.4);
        this.jolt(0.05 + k * 0.1);
        this.biteOf(state, event.x, event.y);
        break;
      }
      case 'hack': {
        const { x, y } = middleOf(event.at);
        fx.lumps(x + 0.4, 0.5, y, 4, '#a8683a', 2, 0.1);
        this.biteOf(state, x + 0.8, y);
        break;
      }
      case 'broken': {
        const { x, y } = middleOf(event.at);
        fx.lumps(x, 0.4, y, 16, '#a8683a', 3, 0.16);
        fx.puff(x, 0.3, y, 8, '#cdb79a', 0.7, 1.5);
        this.jolt(0.12);
        break;
      }
      case 'ablaze': {
        const { x, y } = middleOf(event.at);
        for (let i = 0; i < 8; i++)
          fx.flame(x + Math.random() - 0.5, 0.2, y + Math.random() - 0.5, 0.7, 2.6);
        break;
      }
      case 'trick':
        this.trick(event.id, event.what, state);
        break;
      case 'storm':
        fx.flash(BOW.x, PLATFORM + 0.6, BOW.y, 6, '#ffe9a0', 0.5);
        fx.ring(BOW.x, BOW.y, 8, '#ffe14d', 0.7);
        this.flare = 0.8;
        break;
      case 'built':
      case 'razed': {
        const { x, y } = middleOf(event.at);
        fx.puff(x, 0.15, y, 6, '#d9b98c', 0.5, 1.1, 0.5);
        fx.lumps(x, 0.2, y, 5, this.look.dug, 2, 0.09);
        break;
      }
      case 'raised': {
        const { x, y } = middleOf(event.at);
        fx.ring(x, y, 2, '#ffe14d', 0.5);
        fx.sparks(x, 0.8, y, 12, '#ffe9a0', 3);
        break;
      }
      case 'moved':
      case 'reborn':
        this.move(state);
        this.lay(state, true);
        break;
    }
  }

  private jolt(by: number) {
    this.shake = Math.min(0.45, this.shake + by);
  }

  private biteOf(state: State, x: number, y: number) {
    for (const foe of state.foes) {
      const shown = this.seen.get(foe.id);
      if (shown && Math.abs(foe.x - x) < 0.9 && Math.abs(foe.y - y) < 0.7) shown.bite = 1;
    }
  }

  private hit({ id, x, y, harm, hard }: Extract<Event, { kind: 'hit' }>, state: State) {
    const shown = this.seen.get(id);
    if (shown) shown.flash = 1;
    const foe = state.foes.find((it) => it.id === id);
    const high = foe ? this.headOf(foe) : HEAD;
    if (hard) {
      this.fx.flash(x, high, y, 1.5, '#fff0a0', 0.16);
      this.fx.sparks(x, high, y, 9, '#ffe14d', 4.5, 0.08);
    } else if (harm === 'ten') {
      const armoured = foe && (foeOf(foe.k).takes?.ten ?? 1) < 0.5;
      this.fx.sparks(
        x,
        high,
        y,
        armoured ? 5 : 2,
        armoured ? '#ffffff' : '#ffc98a',
        armoured ? 3.5 : 2,
        0.05,
      );
    }
  }

  private spit() {
    const from = this.muzzle(1);
    const [c, s] = [Math.cos(this.heading), Math.sin(this.heading)];
    for (let i = 0; i < (this.low ? 5 : 11); i++) {
      const spread = (Math.random() - 0.5) * 0.34;
      const v = 10 + Math.random() * 6;
      const long = (FLAME.range / v) * (0.8 + Math.random() * 0.4);
      this.fx.spawn({
        ...{
          look: 'soft',
          x: from.x,
          y: from.y - 0.1,
          z: from.z,
          from: 0.35,
          to: 1.5 + Math.random() * 0.6,
        },
        ...{
          color: '#ffb53d',
          fade: '#d8301a',
          add: 0.5,
          alpha: 0.4,
          long,
          late: Math.random() * 0.12,
        },
        ...{ vx: (c - s * spread) * v, vy: -1.6 / long, vz: (s + c * spread) * v },
      });
    }
    this.glare(from.x + c * 3.5, from.z + s * 3.5, 5, 0.9, 0.3);
  }

  private towerShoots(at: number, x: number, y: number, state: State) {
    const tower = state.towers.find((it) => it.at === at);
    const shown = this.towers.get(at);
    if (!tower || !shown) return;
    shown.kick = 1;
    const middle = middleOf(at);
    const base = this.ground.heightAt(middle.x, middle.y);
    const { fx } = this;
    if (tower.kind === 'choi' || tower.kind === 'coi') {
      shown.heading = Math.atan2(y - middle.y, x - middle.x);
      const stone = tower.kind === 'coi';
      this.flights.push({
        from: new THREE.Vector3(middle.x, base + (stone ? 0.9 : 1.0), middle.y),
        to: new THREE.Vector3(x, 0.4, y),
        age: 0,
        long: stone ? 0.22 : 0.09,
        stone,
      });
    } else if (tower.kind === 'be') {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * Math.PI * 2 + Math.random();
        fx.flame(
          middle.x + Math.cos(a) * 0.4,
          base + 0.4,
          middle.y + Math.sin(a) * 0.4,
          0.75,
          0.9,
          Math.cos(a) * 4.5,
          Math.sin(a) * 4.5,
        );
      }
    } else if (tower.kind === 'chieng') {
      fx.ring(middle.x, middle.y, 6.6, '#ffe2a0', 0.55, 0.8);
      fx.ring(middle.x, middle.y, 4.2, '#fff6d8', 0.4, 0.8);
    }
  }

  private trick(id: number, what: string, state: State) {
    const foe = state.foes.find((it) => it.id === id);
    if (!foe) return;
    const { fx } = this;
    const shown = this.seen.get(id);
    if (shown) shown.bite = 1;
    if (what === 'heal') {
      fx.ring(foe.x, foe.y, 5, '#7dffb0', 0.6, 0.8);
      for (let i = 0; i < 10; i++)
        fx.spawn({
          look: 'soft',
          x: foe.x + (Math.random() - 0.5) * 4,
          y: 0.2,
          z: foe.y + (Math.random() - 0.5) * 4,
          from: 0.24,
          to: 0.1,
          color: '#7dffb0',
          add: 1,
          long: 0.9,
          vy: 1.4,
        });
    } else if (what === 'crow' || what === 'jam') {
      const color = what === 'jam' ? '#7fd0ee' : '#ffffff';
      for (let i = 0; i < 3; i++)
        fx.spawn({
          look: 'flatring',
          x: foe.x,
          y: 0.6,
          z: foe.y,
          from: 1,
          to: 16 + i * 4,
          color,
          add: 0.7,
          long: 0.8,
          late: i * 0.14,
        });
      this.jolt(0.2);
      if (what === 'jam')
        for (const tower of state.towers)
          if (tower.jam > 0) {
            const { x, y } = middleOf(tower.at);
            fx.puff(x, 1, y, 8, '#9fe0f5', 0.5, 1.2);
          }
    } else if (what === 'dash') fx.puff(foe.x, 0.3, foe.y, 12, '#cfe6ff', 0.8, 2);
    else fx.puff(foe.x, 0.8, foe.y, 12, '#d9c8ff', 0.7, 2);
  }

  draw(state: State, dt: number, alpha: number, unseen = false) {
    this.now += dt;
    this.shine.time.value = this.now;
    this.pace(dt);
    this.move(state);
    this.lay(state, false);
    const digging = this.ground.step(dt);
    this.lighten(state, dt);
    this.fx.begin(this.camera);
    if (dt > 0 || !this.stirred) {
      this.drawTowers(state, dt);
      this.drawFoes(state, dt, alpha);
      this.drawMain(state, dt);
      this.drawShots(state, dt, alpha);
      this.atmosphere(state, dt);
      this.stirred = 1;
    }
    this.fx.move(dt);
    this.fx.drawBeams(dt);
    this.fx.end();
    this.drawPlan(dt);
    if (this.ground.changed && !this.low) {
      // While digging, the shadows follow a few times a second.
      this.renderer.shadowMap.needsUpdate = true;
      if (!digging) this.ground.changed = false;
    }
    this.shake = ease(this.shake, 0, dt, 7);
    const k = this.shake;
    const [x, y, z] = this.view.at;
    this.camera.position.set(
      x + Math.sin(this.now * 71) * k,
      y + Math.sin(this.now * 57) * k * 0.6,
      z + Math.sin(this.now * 83) * k,
    );
    this.camera.updateMatrixWorld();
    if (!unseen) this.renderer.render(this.scene, this.camera);
  }

  /** Lowers the sharpness when frames are slow for a while. */
  private pace(dt: number) {
    if (dt <= 0) return;
    this.slow = this.slow * 0.97 + (dt > 0.026 ? 1 : 0) * 0.03;
    if (this.slow < 0.75 || this.sharp < 0.65) return;
    this.sharp *= 0.85;
    this.slow = 0;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.low ? 1 : 2) * this.sharp);
    this.renderer.setSize(this.size.width, this.size.height, false);
  }

  private lighten(state: State, dt: number) {
    const goal = this.gloom ?? (state.phase === 'night' ? 1 : 0);
    this.dark =
      this.gloom ??
      clamp(
        this.dark + Math.sign(goal - this.dark) * dt * 0.9,
        Math.min(this.dark, goal),
        Math.max(this.dark, goal),
      );
    const k = smooth(this.dark);
    const { look } = this;
    this.shine.dark.value = k;
    this.rim.rim.value = k;
    this.fx.dark.value = k;
    this.flare = ease(this.flare, 0, dt, 9);
    this.sun.color.copy(tint(look.sun)).lerp(tint(look.moon), k);
    this.sun.intensity = 2.7 - k * 1.95 + this.flare * 2.4;
    this.sky.color.copy(tint('#fff6e0')).lerp(tint(look.moon), k);
    this.sky.groundColor.copy(tint(look.grass[1])).lerp(tint(look.night), k);
    this.sky.intensity = 1.5 - k * 0.98 + this.flare;
    mixed.copy(tint(look.sky)).lerp(tint(look.night), k);
    this.fog.color.copy(mixed);
    (this.scene.background as THREE.Color).copy(mixed);
    this.glares = this.glares.filter((it) => {
      it.age += dt;
      return it.age < it.long;
    });
    const lamps = this.shine.lamps.value;
    const flicker = (i: number) =>
      0.88 + Math.sin(this.now * (7 + i * 1.3) + i * 2) * 0.07 + Math.sin(this.now * 17 + i) * 0.05;
    const list: [number, number, number, number][] = [
      [BOW.x + 1.4, BOW.y, 7.5, 0.95 * k * flicker(1)],
      ...TORCHES.slice(1, 5).map((z, i): [number, number, number, number] => [
        3.2,
        z,
        4.4,
        0.9 * k * flicker(i + 2),
      ]),
      ...this.glares.map(({ x, y, r, power, age, long }): [number, number, number, number] => [
        x,
        y,
        r,
        power * (1 - age / long),
      ]),
      ...state.lands
        .filter((land) => land.kind === 'dau' && land.hp > 0)
        .slice(0, 3)
        .map((land): [number, number, number, number] => {
          const { x, y } = middleOf(land.at);
          return [x, y, 4.5, 0.9 * flicker(land.at)];
        }),
      ...state.towers
        .filter((tower) => tower.kind === 'be' && tower.hp > 0)
        .slice(0, 3)
        .map((tower): [number, number, number, number] => {
          const { x, y } = middleOf(tower.at);
          return [x, y, 4, 0.8 * k * flicker(tower.at)];
        }),
    ];
    for (const [i, lamp] of lamps.entries()) lamp.set(...(list[i] ?? [0, 0, 1, 0]));
  }

  private drawTowers(state: State, dt: number) {
    for (const crowd of this.works.values()) crowd.begin();
    const { fx } = this;
    const live = new Set<number>();
    for (const tower of state.towers) {
      live.add(tower.at);
      let shown = this.towers.get(tower.at);
      if (!shown) {
        shown = { heading: 0, kick: 0, risen: this.stirred ? 0 : 1, lv: tower.lv };
        this.towers.set(tower.at, shown);
      }
      shown.kick = ease(shown.kick, 0, dt, tower.kind === 'chieng' ? 3 : 6);
      shown.risen = clamp(shown.risen + dt * 3.2);
      const { x, y } = middleOf(tower.at);
      const high = this.ground.heightAt(x, y);
      const size =
        (0.94 + tower.lv * 0.025) *
        (0.35 + 0.65 * smooth(shown.risen)) *
        (1 + Math.sin(shown.risen * Math.PI) * 0.18);
      if (tower.hp <= 0) {
        // Only its smoking heap is left till dawn.
        if (Math.random() < dt * 3) fx.puff(x, 0.2, y, 1, '#6d6270', 0.6, 0.2, 1.2, 1.4);
        fx.put('flat', x, 0.09, y, 1.3, tint('#241613'), 0.8, 0);
        continue;
      }
      const jammed = tower.jam > 0;
      const wobble =
        tower.kind === 'chieng'
          ? Math.sin(this.now * 26) * shown.kick
          : tower.kind === 'be'
            ? (Math.sin(this.now * 5 + x) + 1) / 2
            : shown.kick;
      const pose: Pose = { ...STILL, bite: wobble, chill: jammed ? 1 : 0, idle: this.now * 2 + x };
      // A gong shows its face.
      const gong = this.view.tall ? 2.5 : -1;
      const turn = tower.kind === 'coi' ? shown.heading : tower.kind === 'chieng' ? gong : 0;
      this.works.get(tower.kind)?.put(x, high, y, turn, size, pose);
      if (tower.kind === 'choi')
        this.works.get('archer')?.put(x, high, y, shown.heading, size, pose);
      if (
        tower.kind === 'voi' &&
        state.herd.every((it) => Math.abs(it.y - y) > 0.1 || it.x > x + 9)
      )
        this.works.get('elephant')?.put(x - 0.05, high, y, 0, 0.62, { ...pose, stride: 0 });
      if (tower.kind === 'be' && !jammed && Math.random() < dt * 14)
        fx.flame(x + (Math.random() - 0.5) * 0.2, high + 0.75, y, 0.42, 1.5);
      if (jammed && Math.random() < dt * 5)
        fx.spawn({
          look: 'soft',
          x: x + Math.random() - 0.5,
          y: high + 1.2,
          z: y,
          from: 0.18,
          to: 0.05,
          color: '#9fe0f5',
          add: 0.8,
          long: 0.6,
          vy: 0.5,
        });
      const full = towerHp(state, tower);
      if (tower.hp < full * 0.995)
        fx.put('bar', x, high + 1.75, y, 0.9, tint('#ffce6a'), 1, 0, tower.hp / full);
    }
    for (const at of this.towers.keys()) if (!live.has(at)) this.towers.delete(at);
    for (const land of state.lands) {
      const { x, y } = middleOf(land.at);
      if (land.kind === 'chong') this.works.get('chong')?.put(x, -0.02, y, Math.PI, 1, STILL);
      else if (land.kind === 'dau') {
        this.works.get('dau')?.put(x, 0, y, 0, 1, STILL);
        if (land.hp > 0) {
          const strong = Math.min(1, land.hp / 20);
          for (let i = Math.random() < dt * 22 * strong ? 0 : 1; i < 1; i++)
            fx.flame(
              x + (Math.random() - 0.5) * 0.9,
              -0.05,
              y + (Math.random() - 0.5) * 0.9,
              0.85,
              2.1,
            );
          fx.put('flat', x, 0.05, y, 1.9, tint('#ff8a2e'), 0.55 * strong, 1);
        } else if (land.hp < 0 && Math.random() < (dt * -land.hp) / (OIL.dry * TICK_RATE))
          fx.puff(x, 0, y, 1, '#4a4048', 0.5, 0.2, 0.9, 1.2);
      } else if (land.kind === 'luy' && land.hp > 0 && state.phase === 'night') {
        const full = this.fullLand(state);
        if (land.hp < full * 0.995)
          fx.put('bar', x, 1.2, y, 0.8, tint('#e2a05a'), 0.95, 0, land.hp / full);
      }
    }
    for (const beast of state.herd) {
      this.works.get('elephant')?.put(beast.x, 0, beast.y, 0, 1.15, {
        ...STILL,
        walk: beast.x * 3.4,
        stride: 1,
        idle: this.now * 9,
      });
      if (Math.random() < dt * 16)
        fx.puff(beast.x - 0.5, 0.1, beast.y, 1, '#cdb79a', 0.6, 0.6, 0.6);
    }
    for (const crowd of this.works.values()) crowd.end();
  }

  /** What a rampart of tonight stands: none is higher than a whole one. */
  private fullLand(state: State): number {
    if (this.wholeOf !== state.ups.nen) {
      this.wholeOf = state.ups.nen;
      this.whole = Math.max(...state.lands.map((land) => (land.kind === 'luy' ? land.hp : 0)), 1);
    }
    return this.whole;
  }
  private wholeOf = -1;
  private whole = 1;

  private drawFoes(state: State, dt: number, alpha: number) {
    for (const crowd of this.foes.values()) crowd.begin();
    const { fx } = this;
    const live = new Set<number>();
    const shade = tint('#0b0712');
    for (const foe of state.foes) {
      live.add(foe.id);
      const shown = this.follow(foe, state, dt, alpha);
      const { gait, boss } = foeOf(foe.k);
      const size =
        (BEASTS[foeOf(foe.k).id]?.size ?? 1) * 1.12 * (0.3 + 0.7 * smooth(shown.age * 3));
      const hop = gait === 'hop' ? Math.abs(Math.sin(shown.walk * 0.55)) : 0;
      const wet = gait !== 'fly' && this.ground.heightAt(shown.x, shown.y) < -0.3;
      const high =
        gait === 'fly'
          ? ALOFT + Math.sin(this.now * 5 + foe.id) * 0.12
          : hop * (boss ? 0.7 : 0.45) +
            Math.max(-0.28, this.ground.heightAt(shown.x, shown.y)) * (hop > 0.2 ? 0.4 : 1);
      const squash =
        gait === 'hop'
          ? 1 + (hop - 0.45) * 0.25
          : 1 + Math.sin(shown.walk * 2) * 0.03 * shown.stride;
      this.crowdOf(foe.k).put(
        ...([shown.x, high, shown.y, -shown.heading, size] as const),
        {
          ...{ walk: shown.walk, stride: shown.stride, bite: Math.sin(shown.bite * Math.PI) },
          idle: this.now * (gait === 'fly' ? 17 : 3) + foe.id,
          ...{
            flash: shown.flash * (boss ? 0.3 : 0.8),
            burn: foe.burn > 0 ? 1 : 0,
            chill: foe.slow > 0 || foe.stun > 0 ? 1 : 0,
          },
        },
        ...([foe.stun > 0 ? Math.sin(this.now * 20) * 0.06 : 0, size * squash] as const),
      );
      fx.put('flat', shown.x, 0.07, shown.y, size * 1.15, shade, gait === 'fly' ? 0.4 : 0.62, 0);
      if (foe.burn > 0 && Math.random() < dt * 14)
        fx.flame(
          shown.x + (Math.random() - 0.5) * 0.4 * size,
          high + 0.4 * size,
          shown.y,
          0.45 * size,
          1.6,
        );
      if (wet && Math.random() < dt * 5) fx.ring(shown.x, shown.y, 1.1 * size, '#cfeaf5', 0.5, 0.3);
      if (foe.dash > 0 && Math.random() < dt * 30)
        fx.puff(shown.x + 0.6, 0.3, shown.y, 1, '#cfe6ff', 0.7);
      const full = foeHp(foe.k, state.night);
      if (!boss && foe.hp < full * 0.995)
        fx.put(
          'bar',
          shown.x,
          high + 1.12 * size,
          shown.y,
          0.85,
          tint(foe.hp < full * 0.35 ? '#ff5a3d' : '#f4e06a'),
          1,
          0,
          foe.hp / full,
        );
    }
    for (const id of this.seen.keys()) if (!live.has(id)) this.seen.delete(id);
    this.fallen = this.fallen.filter((it) => {
      it.age += dt * (foeOf(it.k).boss ? 1.1 : 3.4);
      if (it.age >= 1) return false;
      const size = (BEASTS[foeOf(it.k).id]?.size ?? 1) * (1 - it.age * it.age);
      const high = foeOf(it.k).gait === 'fly' ? ALOFT * (1 - it.age * it.age) : 0;
      this.crowdOf(it.k).put(
        it.x + it.age * 0.3,
        high,
        it.y,
        -it.heading,
        size,
        { ...STILL, flash: 1 - it.age },
        it.age * 1.3,
        size * (1 - it.age * 0.5),
      );
      return true;
    });
    for (const crowd of this.foes.values()) crowd.end();
  }

  /** Where a foe is shown: on its way to where the rules have it. */
  private follow(foe: FoeState, state: State, dt: number, alpha: number): Seen {
    let shown = this.seen.get(foe.id);
    if (!shown) {
      shown = {
        x: foe.x,
        y: foe.y,
        heading: Math.PI,
        walk: foe.id * 1.7,
        stride: 0,
        bite: 0,
        flash: 0,
        age: this.stirred ? 0 : 1,
        hp: foe.hp,
      };
      this.seen.set(foe.id, shown);
    }
    const k = 1 - Math.exp(-dt * 18);
    // A tick's part ahead, as the clock is.
    const ahead = (foeOf(foe.k).speed / TICK_RATE) * alpha * (state.phase === 'night' ? 1 : 0);
    const dx = (foe.x - ahead * 0.5 - shown.x) * k;
    const dy = (foe.y - shown.y) * k;
    const far = Math.hypot(dx, dy);
    if (far > 3) {
      shown.x = foe.x;
      shown.y = foe.y;
    } else {
      shown.x += dx;
      shown.y += dy;
    }
    const pace = dt > 0 ? far / dt : 0;
    if (pace > 0.12)
      shown.heading += turnTo(shown.heading, Math.atan2(dy, dx)) * (1 - Math.exp(-dt * 9));
    else shown.heading += turnTo(shown.heading, Math.PI) * (1 - Math.exp(-dt * 4));
    const size = BEASTS[foeOf(foe.k).id]?.size ?? 1;
    shown.walk += (far * 7.5) / size;
    shown.stride = ease(shown.stride, clamp(pace * 1.4), dt, 10);
    shown.bite = Math.max(0, shown.bite - dt * 3.4);
    shown.flash = Math.max(0, shown.flash - dt * 9);
    shown.age += dt;
    return shown;
  }

  /** Where the pointer is, or, with nobody holding the bow, where the rules aim. */
  private drawMain(state: State, dt: number) {
    const aim = this.aim ?? state.aim;
    const goal = Math.atan2(aim.y - BOW.y, Math.max(0.8, aim.x - BOW.x));
    this.heading += turnTo(this.heading, goal) * (1 - Math.exp(-dt * 26));
    this.recoil = ease(this.recoil, 0, dt, state.arm === 'no' ? 16 : 6);
    this.armed = clamp(this.armed + dt * 4);
    if (this.shownArm !== state.arm) {
      if (this.shownArm) this.fx.puff(BOW.x, PLATFORM + 0.4, BOW.y, 8, '#ffe2b0', 0.6, 1.5);
      this.shownArm = state.arm;
      this.armed = 0;
    }
    for (const [id, crowd] of this.arms) {
      crowd.begin();
      if (id === state.arm) {
        const back = id === 'no' || id === 'lua' ? this.recoil * 0.14 : 0;
        crowd.put(
          ...([
            BOW.x - Math.cos(this.heading) * back,
            PLATFORM + 0.02,
            BOW.y - Math.sin(this.heading) * back,
          ] as const),
          ...([
            -this.heading,
            1.35 * (0.5 + 0.5 * smooth(this.armed)),
            { ...STILL, bite: this.recoil, flash: state.storm > 0 ? 0.1 : 0 },
          ] as const),
        );
      }
      crowd.end();
    }
    if (state.phase !== 'night') return;
    // What the weapon would reach.
    const { fx } = this;
    const gold = tint('#ffe9b0');
    if (state.arm === 'no' || state.arm === 'lua') {
      const reach =
        state.arm === 'lua' ? FLAME.range : Math.min(24, Math.hypot(aim.x - BOW.x, aim.y - BOW.y));
      for (let far = 2.4; far < reach; far += 0.8)
        fx.put(
          'hard',
          BOW.x + Math.cos(this.heading) * far,
          0.35,
          BOW.y + Math.sin(this.heading) * far,
          0.09,
          gold,
          0.5 * (1 - (far / reach) * 0.5),
          0.6,
        );
    }
    if (this.aim) {
      const r = state.arm === 'da' ? stoneReach(state) * 2 : state.arm === 'set' ? 3.2 : 0.8;
      if (state.arm !== 'lua') fx.put('flatring', aim.x, 0.16, aim.y, r, gold, 0.75, 0.5);
    }
  }
  private shownArm: ArmId | null = null;

  private drawShots(state: State, dt: number, alpha: number) {
    const { fx } = this;
    const place = new THREE.Matrix4();
    let n = 0;
    const arrow = (
      x: number,
      y: number,
      z: number,
      way: THREE.Vector3,
      size: number,
      color: string,
    ) => {
      if (n >= 260) return;
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), way);
      place.compose(new THREE.Vector3(x, y, z), turn, new THREE.Vector3(size, size, size));
      this.bolts.setMatrixAt(n, place);
      this.bolts.setColorAt(n++, tint(color));
    };
    const way = new THREE.Vector3();
    for (const bolt of state.bolts) {
      const x = bolt.x + bolt.dx * (alpha - 1);
      const y = bolt.y + bolt.dy * (alpha - 1);
      const far = Math.hypot(x - BOW.x, y - BOW.y);
      // Down from the bastion to the height of a chest.
      const high = 0.45 + (PLATFORM + 0.05) * (1 - smooth(far / 6.5));
      way.set(bolt.dx, far < 6.5 ? -0.12 : 0, bolt.dy).normalize();
      arrow(x, high, y, way, bolt.gold ? 1.5 : 1.05, bolt.gold ? '#fff0a0' : '#ffe6bd');
      const tail = bolt.gold ? 2.6 : 1.2;
      fx.put(
        'streak',
        x - way.x * tail * 0.5,
        high,
        y - way.z * tail * 0.5,
        bolt.gold ? 0.24 : 0.11,
        tint(bolt.gold ? '#ffc42e' : '#ffb35c'),
        bolt.gold ? 0.9 : 0.6,
        1,
        0,
        [way.x * tail, way.y * tail, way.z * tail],
      );
    }
    const stone = tint('#cfc6b8');
    for (const lob of state.lobs) {
      const far = Math.hypot(lob.x - BOW.x, lob.y - BOW.y);
      const long = 12 + far * 1.1;
      const k = clamp(1 - (lob.t - alpha) / long);
      const x = BOW.x + (lob.x - BOW.x) * k;
      const y = BOW.y + (lob.y - BOW.y) * k;
      const high = (PLATFORM + 1.1) * (1 - k) + 0.3 * k + lobbed(k) * (1.4 + far * 0.16);
      fx.put('hard', x, high, y, 0.42, stone, 1, 0);
      fx.put('flat', x, 0.09, y, 0.9, tint('#0b0712'), 0.5, 0);
      if (Math.random() < dt * 30) fx.puff(x, high, y, 1, '#cdb79a', 0.35, 0.1, 0.1, 0.4);
    }
    this.flights = this.flights.filter((it) => {
      it.age += dt;
      const k = it.age / it.long;
      if (k >= 1) return false;
      spot.lerpVectors(it.from, it.to, k);
      if (it.stone) fx.put('hard', spot.x, spot.y + lobbed(k) * 1.2, spot.z, 0.26, stone, 1, 0);
      else {
        way.subVectors(it.to, it.from).normalize();
        arrow(spot.x, spot.y, spot.z, way, 0.7, '#ffe6bd');
        fx.put('streak', spot.x, spot.y, spot.z, 0.08, tint('#ffd9a0'), 0.7, 1, 0, [
          way.x * 0.9,
          way.y * 0.9,
          way.z * 0.9,
        ]);
      }
      return true;
    });
    this.bolts.count = n;
    this.bolts.visible = n > 0;
    this.bolts.instanceMatrix.needsUpdate = true;
    if (this.bolts.instanceColor) this.bolts.instanceColor.needsUpdate = true;
  }

  /** Torches, mist, eyes in the dark, fireflies, and a city that burns when it is hurt. */
  private atmosphere(state: State, dt: number) {
    const { fx } = this;
    const k = smooth(this.dark);
    for (const [i, z] of TORCHES.entries()) {
      fx.put(
        'soft',
        2.75,
        1.95,
        z,
        1.5 + Math.sin(this.now * 9 + i) * 0.12,
        tint('#ff9a3d'),
        0.25 + 0.4 * k,
        1,
      );
      if (Math.random() < dt * 9) fx.flame(2.72, 1.92, z, 0.3, 1.1);
    }
    if (k > 0.05) {
      const mist = tint(this.look.moon);
      for (let i = 0; i < 15; i++) {
        const drift = Math.sin(this.now * 0.13 + i * 1.9);
        fx.put(
          'puff',
          W + 0.2 + hash(i, 1) * 3.4 + drift * 0.6,
          0.6 + hash(i, 2) * 0.7,
          -1.5 + i * 1.08 + drift,
          3.4 + hash(i, 3) * 1.6,
          mist,
          0.13 * k,
          0.15,
          hash(i, 4),
        );
      }
      // Who waits there looks out.
      for (let i = 0; i < 7; i++) {
        const beat = this.now * 0.23 + hash(i, 9) * 7;
        const turn = Math.floor(beat);
        const open =
          smooth(clamp(Math.sin((beat % 1) * Math.PI) * 4 - 1)) *
          (Math.sin(this.now * 2.2 + i * 4) > -0.96 ? 1 : 0);
        const [x, y] = [W + 1.2 + hash(i, turn) * 2.2, 0.4 + hash(i, turn, 1) * (H - 0.8)];
        const color = tint(i % 3 ? '#ffd23f' : '#ff5a3d');
        for (const s of [-0.1, 0.1])
          fx.put(
            'hard',
            x + (this.view.tall ? 0 : s),
            0.7 + hash(i, turn, 2) * 0.5,
            y + (this.view.tall ? s : 0),
            0.13,
            color,
            open * k,
            1,
          );
      }
      if (Math.random() < dt * 5 * k)
        fx.spawn({
          look: 'soft',
          x: 4 + Math.random() * 20,
          y: 0.3 + Math.random(),
          z: Math.random() * H,
          from: 0.13,
          to: 0.1,
          color: '#d9ff7a',
          add: 1,
          long: 2.4,
          vx: Math.random() - 0.5,
          vz: Math.random() - 0.5,
          vy: 0.12,
        });
    }
    const share = state.hp / cityHp(state);
    this.smokeDue += dt * (share < 0.7 ? (0.75 - share) * 26 : 0);
    while (this.smokeDue > 1) {
      this.smokeDue--;
      const z = 0.5 + hash(Math.floor(Math.random() * 5), 4) * (H - 1);
      fx.puff(2.3, 1.3, z, 1, '#40363c', 1, 0.3, 2.2, 1.6);
      if (share < 0.45) fx.flame(2.4, 1.2, z + (Math.random() - 0.5) * 0.6, 0.9, 2.2);
    }
  }

  private drawPlan(dt: number) {
    const { plan, overlay } = this;
    overlay.move(plan?.on ? 1 : 0, dt);
    overlay.mesh.visible = overlay.shown > 0.01 || Boolean(plan?.picked != null || plan?.reach);
    if (!plan) {
      overlay.ring(0, 0, 0);
      return;
    }
    overlay.set(plan);
    overlay.ring(plan.reach?.x ?? 0, plan.reach?.y ?? 0, plan.reach?.r ?? 0);
  }

  /** Lets everything on screen come to rest, for a picture. */
  settle(state: State, seconds = 1) {
    for (let t = 0; t < seconds; t += 1 / 30) this.draw(state, 1 / 30, 0, true);
    this.draw(state, 0.001, 0);
  }
}

/** Three blades of grass. */
function tuft(): THREE.BufferGeometry {
  const spots: number[] = [];
  const facing: number[] = [];
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    spots.push(
      c * 0.05 - s * 0.025,
      0,
      s * 0.05 + c * 0.025,
      c * 0.05 + s * 0.025,
      0,
      s * 0.05 - c * 0.025,
      c * 0.13,
      0.17 + (i % 2) * 0.07,
      s * 0.13,
    );
    for (let j = 0; j < 3; j++) facing.push(0, 1, 0);
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(spots), 3));
  shape.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from(facing), 3));
  return shape;
}
export const cellAt = (spotAt: { x: number; y: number }): number | null =>
  spotAt.x >= 0 && spotAt.x < W && spotAt.y >= 0 && spotAt.y < H
    ? cellOf(spotAt.x, spotAt.y)
    : null;
export const towerIs = (id: BuildId): id is TowerId =>
  (TOWER_IDS as readonly string[]).includes(id);
