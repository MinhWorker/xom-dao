/**
 * The table in Three.js. Every tile is an instance of one block: those on the table cast shadows,
 * those in the player's hand face the viewer in a second mesh. `sync` compares what a view shows
 * with what is on the table and sends each tile to its place, so any view can follow any other;
 * nothing is drawn while nothing moves. Every animation returns a promise that settles once it
 * has played (at once in a hidden tab).
 */
import {
  CanvasTexture,
  Color,
  DirectionalLight,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearMipmapLinearFilter,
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
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { HandResult, Meld, View } from '../server/game/model.js';
import { kindOf, type Tile } from '../server/game/tiles.js';
import { type ConsoleLook, paintConsole, paintFaces, paintFelt } from './art.js';
import {
  CONSOLE,
  discardSpot,
  layoutTable,
  type NearSpot,
  rackSpots,
  type Spot3,
  seatLine,
  type TableLayout,
  TILE_D,
  TILE_H,
} from './layout.js';
import {
  clamp,
  DEAL_FLY,
  DEAL_GAP,
  DRAW_MS,
  ease,
  hop,
  lerp,
  REVEAL_MS,
  SHUFFLE_MS,
  smooth,
  stirAt,
  TAKE_MS,
  THROW_MS,
  TIDY_MS,
  throwAt,
} from './motion.js';
import { Particles } from './particles.js';
import { roundedBlock, tileGeometry, tileMaterial } from './tile.js';

const MOST = 150;
const PAPERS = ['#ffd45e', '#f0503c', '#ff9db0', '#5fc7b2', '#fff0c4', '#6fa8f0'];

interface Pose {
  at: Vector3;
  turn: Quaternion;
  scale: number;
  /** In the player's hand, facing the viewer. */
  near: boolean;
}

interface TileView extends Pose {
  tile: Tile | null;
  /** How gilded its rim is. */
  gild: number;
  /** How far it is raised, and should be (of its height; the player's own). */
  lift: number;
  raise: number;
  hidden: boolean;
  /** Counts its journeys: a new one ends the last. */
  trip: number;
}

interface Tween {
  start: number;
  ms: number;
  step: (k: number) => void;
  done: () => void;
}

export type Cue = (
  name: 'draw' | 'throw' | 'take' | 'shuffle' | 'deal' | 'reveal' | 'flower',
  seat: number,
) => void;

/** What of a view the table shows. */
export type Shown = Pick<
  View,
  | 'rack'
  | 'counts'
  | 'melds'
  | 'discards'
  | 'flowers'
  | 'drawn'
  | 'drew'
  | 'turn'
  | 'phase'
  | 'last'
> & { result?: HandResult };

const LIE = {
  flat: new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0)),
  down: new Quaternion().setFromEuler(new Euler(Math.PI / 2, 0, 0)),
  stand: new Quaternion(),
};
const UP = new Vector3(0, 1, 0);

export class TableView {
  readonly renderer: WebGLRenderer;
  layout: TableLayout = layoutTable(844, 390);
  cue: Cue = () => {};
  /** Where a flower flies to on screen (the seat's plate). */
  flowerSpot: (seat: number) => { x: number; y: number } = () => ({ x: 0, y: 0 });

  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(28, 1, 1, 300);
  private readonly far: InstancedMesh;
  private readonly close: InstancedMesh;
  private readonly farLook: InstancedBufferAttribute;
  private readonly closeLook: InstancedBufferAttribute;
  private readonly faces: CanvasTexture;
  private readonly sun = new DirectionalLight('#fff0d8', 3);
  private readonly felt = new Mesh(
    new PlaneGeometry(1, 1),
    new MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.25 }),
  );
  private readonly rails: Mesh[] = [];
  private readonly console: Mesh;
  private readonly screen = document.createElement('canvas');
  private readonly screenMap: CanvasTexture;
  private readonly particles = new Particles();
  private readonly tweens = new Set<Tween>();
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Tiles known by number, and the backs of each seat's hidden ones, in order. */
  private readonly known = new Map<Tile, TileView>();
  private backs: TileView[][] = [[], [], [], []];
  private readonly loose = new Set<TileView>();
  private viewer = 0;
  private shown: Shown | null = null;
  private most: number[] = [0, 0, 0, 0];

  private numbers = true;
  private low = false;
  private hidden = false;
  private raf = 0;
  private ticked = 0;
  private width = 844;
  private height = 390;
  private feltKey = '';
  private consoleKey = '';
  private dragged: { view: TileView; px: number; py: number } | null = null;

  constructor(canvas: HTMLCanvasElement) {
    const r = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = SRGBColorSpace;
    r.toneMapping = NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.setClearColor('#0c0f12');
    this.renderer = r;
    canvas.addEventListener('webglcontextrestored', () => this.invalidate());

    this.faces = new CanvasTexture(paintFaces(this.cell(), this.numbers));
    this.faces.colorSpace = SRGBColorSpace;
    this.faces.minFilter = LinearMipmapLinearFilter;
    this.faces.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy());
    const mesh = (): [InstancedMesh, InstancedBufferAttribute] => {
      const geometry = tileGeometry();
      const look = new InstancedBufferAttribute(new Float32Array(MOST * 2), 2);
      look.setUsage(DynamicDrawUsage);
      geometry.setAttribute('look', look);
      const m = new InstancedMesh(geometry, tileMaterial(this.faces), MOST);
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.frustumCulled = false;
      m.count = 0;
      this.scene.add(m);
      return [m, look];
    };
    [this.far, this.farLook] = mesh();
    [this.close, this.closeLook] = mesh();
    this.far.castShadow = this.far.receiveShadow = true;

    this.screen.width = this.screen.height = 512;
    paintConsole(this.screen, { winds: [], turn: -1, big: '', small: '', urgent: false });
    this.screenMap = new CanvasTexture(this.screen);
    this.screenMap.colorSpace = SRGBColorSpace;
    this.screenMap.anisotropy = this.faces.anisotropy;
    const top = new Mesh(
      new PlaneGeometry(2 * CONSOLE - 0.24, 2 * CONSOLE - 0.24),
      new MeshBasicMaterial({ map: this.screenMap, toneMapped: false }),
    );
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.2255;
    this.console = new Mesh(
      roundedBlock(2 * CONSOLE, 0.45, 2 * CONSOLE, 0.12, 3),
      new MeshStandardMaterial({ color: '#c79a4e', metalness: 0.85, roughness: 0.32 }),
    );
    this.console.castShadow = true;
    this.console.receiveShadow = true;
    this.console.add(top);
    this.furnish();
    this.scene.add(this.console, this.particles.points);
  }

  private cell() {
    const wide = Math.min(screen.width, screen.height) * Math.min(2, devicePixelRatio) > 900;
    return wide && !this.low ? 208 : 144;
  }

  private ratio() {
    return Math.min(devicePixelRatio || 1, this.low ? 1.25 : 2);
  }

  /** The lamp, the room it lights and the table. */
  private furnish() {
    const room = new Scene();
    room.background = new Color('#1c1a18');
    const panel = (color: string, power: number, w: number, h: number, at: Vector3) => {
      const m = new Mesh(
        new PlaneGeometry(w, h),
        new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide }),
      );
      m.position.copy(at);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    panel('#ffe2b4', 8, 5, 2.4, new Vector3(-3, 7, -6));
    panel('#ffd3a0', 3, 9, 1.6, new Vector3(6, 6, 3));
    panel('#86b4d9', 1.8, 4, 5, new Vector3(-9, 3, 2));
    const maker = new PMREMGenerator(this.renderer);
    this.scene.environment = maker.fromScene(room, 0.03).texture;
    maker.dispose();

    const { sun } = this;
    sun.position.set(-9, 26, 9);
    sun.castShadow = true;
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.025;
    sun.shadow.radius = 3;
    this.scene.add(sun, sun.target, new HemisphereLight('#fff4e2', '#2b4a48', 1.15));

    this.felt.rotation.x = -Math.PI / 2;
    this.felt.receiveShadow = true;
    this.scene.add(this.felt);
    const wood = new MeshStandardMaterial({
      color: '#5a2f1a',
      roughness: 0.36,
      envMapIntensity: 0.9,
    });
    for (let i = 0; i < 4; i++) {
      const rail = new Mesh(undefined, wood);
      rail.castShadow = rail.receiveShadow = true;
      this.rails.push(rail);
      this.scene.add(rail);
    }
  }

  // ------------------------------------------------------------------------------ The window

  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setPixelRatio(this.ratio());
    this.renderer.setSize(this.width, this.height, false);
    this.arrange();
    if (this.shown) this.put(this.shown);
    this.invalidate();
  }

  /** Sets the lens and the table for the window and the number of discards. */
  private arrange() {
    this.layout = layoutTable(this.width, this.height, this.most);
    const { eye, half } = this.layout;
    const { camera } = this;
    camera.fov = (2 * Math.atan(this.height / 2 / eye.focal) * 180) / Math.PI;
    camera.aspect = this.width / this.height;
    camera.position.set(0, eye.distance * eye.sin, eye.distance * eye.cos);
    camera.lookAt(0, 0, 0);
    camera.near = eye.distance * 0.3;
    camera.far = eye.distance * 2.5;
    camera.setViewOffset(
      this.width,
      this.height,
      this.width / 2 - eye.cx,
      this.height / 2 - eye.cy,
      this.width,
      this.height,
    );
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.particles.setScale(eye.focal * this.ratio());

    const reach = Math.max(half.x, half.z) + 1;
    Object.assign(this.sun.shadow.camera, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 5,
      far: 60,
    });
    this.sun.shadow.camera.updateProjectionMatrix();
    const map = this.low ? 1024 : 2048;
    if (this.sun.shadow.mapSize.x !== map) {
      this.sun.shadow.mapSize.set(map, map);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }

    const key = `${half.x.toFixed(2)} ${half.z.toFixed(2)}`;
    if (key === this.feltKey) return;
    this.feltKey = key;
    this.felt.scale.set(2 * half.x, 2 * half.z, 1);
    const { material } = this.felt;
    material.map?.dispose();
    material.map = new CanvasTexture(paintFelt(half.x, half.z, this.low ? 1024 : 2048));
    material.map.colorSpace = SRGBColorSpace;
    material.map.anisotropy = 4;
    material.needsUpdate = true;
    const [near, right, far, left] = this.rails as [Mesh, Mesh, Mesh, Mesh];
    for (const rail of this.rails) rail.geometry.dispose();
    const long = 2 * half.x + 1.6;
    near.geometry = roundedBlock(long, 0.9, 0.9, 0.3, 3);
    far.geometry = near.geometry.clone();
    right.geometry = roundedBlock(0.9, 0.9, 2 * half.z + 0.4, 0.3, 3);
    left.geometry = right.geometry.clone();
    near.position.set(0, 0.05, half.z + 0.4);
    far.position.set(0, 0.05, -half.z - 0.4);
    right.position.set(half.x + 0.4, 0.05, 0);
    left.position.set(-half.x - 0.4, 0.05, 0);
  }

  setGraphics(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    if (low) this.particles.clear();
    this.feltKey = '';
    this.repaint();
    this.resize(this.width, this.height);
  }

  /** Shows the small numbers on the tiles or not. */
  setNumbers(numbers: boolean) {
    if (numbers === this.numbers) return;
    this.numbers = numbers;
    this.repaint();
    this.invalidate();
  }

  private repaint() {
    this.faces.dispose();
    this.faces.image = paintFaces(this.cell(), this.numbers);
    this.faces.needsUpdate = true;
  }

  // ------------------------------------------------------------------------------ Where tiles go

  private side(seat: number) {
    return (seat - this.viewer + 4) % 4;
  }

  private ground(s: Spot3): Pose {
    const turn = new Quaternion().setFromAxisAngle(UP, s.yaw).multiply(LIE[s.lie]);
    return { at: new Vector3(s.x, s.y, s.z), turn, scale: s.scale, near: false };
  }

  /** A tile in the hand: it faces the viewer, leaning back a little. */
  private inHand(s: NearSpot): Pose {
    const { eye } = this.layout;
    const scale = 1;
    const depth = (eye.focal * scale) / s.w - s.level * TILE_D;
    const near = eye.distance * 0.5;
    // Kept at half the table's distance, so it is always in front of what lies on it.
    const k = near / ((eye.focal * scale) / s.w);
    const p = eye.unproject(s.px, s.py, depth * k);
    return {
      at: new Vector3(p.x, p.y, p.z),
      turn: this.camera.quaternion.clone(),
      scale: scale * k,
      near: true,
    };
  }

  /** The middle of the table, where tiles come up out of the machine. */
  private well(seat: number): Pose {
    const a = (this.side(seat) * Math.PI) / 2;
    return {
      at: new Vector3(Math.sin(a) * CONSOLE * 0.8, 0.35, Math.cos(a) * CONSOLE * 0.8),
      turn: LIE.down.clone(),
      scale: 0.6,
      near: false,
    };
  }

  /** Where everything of a view belongs: known tiles, and each seat's backs. */
  private places(v: Shown) {
    const known = new Map<Tile, Pose>();
    const backs: Pose[][] = [[], [], [], []];
    const { plan } = this.layout;
    for (let seat = 0; seat < 4; seat++) {
      const side = this.side(seat);
      for (const [i, t] of (v.discards[seat] ?? []).entries())
        known.set(t, this.ground(discardSpot(plan, side, i)));
      const melds = v.melds[seat] ?? [];
      const sizes = melds.map((m) => m.tiles.length);
      const mine = side === 0 && !!v.rack.length;
      const tiles = v.result?.hands[seat] ?? (mine ? v.rack : null);
      const count = tiles?.length ?? v.counts[seat] ?? 0;
      const apart = v.turn === seat && v.drew && !v.result;
      if (side === 0) {
        const spots = rackSpots(this.layout, count, apart, sizes);
        const order = this.order(tiles ?? [], apart ? v.drawn : null);
        for (const [i, s] of spots.concealed.entries()) {
          const t = order[i];
          if (t !== undefined) known.set(t, this.inHand(s));
        }
        this.setMelds(known, melds, (m, i) => this.inHand(spots.melds[m]?.[i] as NearSpot));
        continue;
      }
      const line = seatLine(plan, side, count, apart, !!v.result, sizes);
      for (const [i, s] of line.concealed.entries()) {
        const t = tiles?.[i];
        if (t !== undefined) known.set(t, this.ground(s));
        else (backs[seat] as Pose[]).push(this.ground(s));
      }
      this.setMelds(known, melds, (m, i) => this.ground(line.melds[m]?.[i] as Spot3));
    }
    return { known, backs };
  }

  private setMelds(
    known: Map<Tile, Pose>,
    melds: readonly Meld[],
    spot: (meld: number, i: number) => Pose,
  ) {
    for (const [m, meld] of melds.entries())
      for (const [i, t] of meld.tiles.entries()) known.set(t, spot(m, i));
  }

  /** The hand as it is shown: the tile just drawn stands last. */
  private order(rack: readonly Tile[], drawn: Tile | null) {
    return drawn === null ? [...rack] : [...rack.filter((t) => t !== drawn), drawn];
  }

  private fresh(tile: Tile | null, pose: Pose): TileView {
    return {
      at: pose.at.clone(),
      turn: pose.turn.clone(),
      scale: pose.scale,
      near: pose.near,
      tile,
      gild: 0,
      lift: 0,
      raise: 0,
      hidden: false,
      trip: 0,
    };
  }

  setViewer(seat: number) {
    this.viewer = Math.max(0, seat);
    this.clear();
  }

  clear() {
    this.known.clear();
    this.backs = [[], [], [], []];
    this.loose.clear();
    this.dragged = null;
    this.shown = null;
    this.invalidate();
  }

  /** Makes room for the discards; true if the table had to change. */
  private grow(v: Shown) {
    const most = [0, 1, 2, 3].map((side) => {
      const n = v.discards[(side + this.viewer) % 4]?.length ?? 0;
      return Math.max(n, 0);
    });
    this.most = most;
    const before = this.layout.plan;
    const next = layoutTable(this.width, this.height, most).plan;
    if (next.rows === before.rows && next.columns === before.columns) return false;
    if (next.across !== before.across) return false;
    this.arrange();
    return true;
  }

  /** Shows a view at once. */
  put(v: Shown) {
    this.grow(v);
    this.shown = v;
    const { known, backs } = this.places(v);
    this.known.clear();
    this.loose.clear();
    this.dragged = null;
    for (const [t, pose] of known) this.known.set(t, this.fresh(t, pose));
    this.backs = backs.map((list) => list.map((pose) => this.fresh(null, pose)));
    this.markLast(v);
    this.invalidate();
  }

  private markLast(v: Shown) {
    for (const [t, view] of this.known) view.gild = v.last?.tile === t ? 1 : 0;
  }

  /** Sends every tile to where a new view has it. */
  async sync(v: Shown) {
    const was = this.shown;
    this.grow(v);
    this.shown = v;
    const { known, backs } = this.places(v);
    const all: Promise<void>[] = [];
    const thrown = v.last && v.last.tile !== was?.last?.tile ? v.last : null;

    // Tiles that have just been seen for the first time come from someone's hand, or are drawn.
    const owner = (t: Tile) => {
      for (let s = 0; s < 4; s++) {
        if (v.discards[s]?.includes(t)) return s;
        if (v.melds[s]?.some((m) => m.tiles.includes(t))) return s;
        if (v.result?.hands[s]?.includes(t)) return s;
      }
      return -1;
    };
    for (const [t, pose] of known) {
      let view = this.known.get(t);
      if (view) {
        if (thrown?.tile === t) all.push(this.fling(view, pose, thrown.seat));
        else if (!same(view, pose))
          all.push(this.go(view, pose, view.near === pose.near ? TIDY_MS : TAKE_MS));
        continue;
      }
      const seat = owner(t);
      const mine = this.backs[seat];
      if (mine?.length) {
        const from = v.result ? 0 : Math.floor(Math.random() * mine.length);
        view = mine.splice(from, 1)[0] as TileView;
        view.tile = t;
        this.known.set(t, view);
        if (thrown?.tile === t) all.push(this.fling(view, pose, thrown.seat));
        else all.push(this.go(view, pose, v.result ? REVEAL_MS : TAKE_MS, v.result ? 0.4 : 0.8));
        continue;
      }
      view = this.fresh(t, this.well(seat < 0 ? v.turn : seat));
      this.known.set(t, view);
      this.cue('draw', v.turn);
      all.push(this.go(view, pose, DRAW_MS, 0.6));
    }
    for (const [seat, poses] of backs.entries()) {
      const mine = this.backs[seat] as TileView[];
      while (mine.length > poses.length) mine.pop();
      for (const [i, pose] of poses.entries()) {
        let view = mine[i];
        if (!view) {
          view = this.fresh(null, this.well(seat));
          mine.push(view);
          this.cue('draw', seat);
          all.push(this.go(view, pose, DRAW_MS, 0.9));
        } else if (!same(view, pose)) all.push(this.go(view, pose, TIDY_MS));
      }
    }
    for (const t of [...this.known.keys()]) if (!known.has(t)) this.known.delete(t);
    for (const [seat, flowers] of v.flowers.entries())
      for (const t of flowers.slice(was?.flowers[seat]?.length ?? 0))
        all.push(this.flower(t, seat));
    this.markLast(v);
    if (v.result && !was?.result) this.cue('reveal', v.result.winner);
    if (v.melds.some((m, s) => m.length > (was?.melds[s]?.length ?? 0))) this.cue('take', v.turn);
    this.invalidate();
    await Promise.all(all);
  }

  /** Carries a tile to a place, over the others. */
  private go(view: TileView, to: Pose, ms: number, high = 0.25, delay = 0): Promise<void> {
    const trip = ++view.trip;
    return this.wait(delay).then(() => {
      if (view.trip !== trip) return;
      const at = view.at.clone();
      const turn = view.turn.clone();
      const { scale } = view;
      // Between the hand and the table it is drawn over everything until it is down.
      const flies = view.near !== to.near;
      view.near = view.near || to.near;
      return this.tween(ms, (k) => {
        if (view.trip !== trip) return;
        const e = flies ? smooth(k) : ease(k);
        view.at.lerpVectors(at, to.at, e);
        view.at.y += hop(k) * high * (to.near ? 0.3 : 1);
        view.turn.slerpQuaternions(turn, to.turn, e);
        view.scale = lerp(scale, to.scale, e);
        if (k >= 1) view.near = to.near;
      });
    });
  }

  /** Throws a discard down on the table. */
  private fling(view: TileView, to: Pose, seat: number) {
    const trip = ++view.trip;
    const at = view.at.clone();
    const turn = view.turn.clone();
    const { scale } = view;
    let landed = false;
    view.raise = view.lift = 0;
    return this.tween(THROW_MS, (k) => {
      if (view.trip !== trip) return;
      const { along, up } = throwAt(k);
      view.at.lerpVectors(at, to.at, along);
      view.at.y += up * 1.3;
      view.turn.slerpQuaternions(turn, to.turn, ease(clamp(k / 0.7)));
      view.scale = lerp(scale, to.scale, along);
      if (k > 0.4) view.near = false;
      if (k >= 0.78 && !landed) {
        landed = true;
        this.cue('throw', seat);
        this.dust(to.at);
      }
    });
  }

  /** A flower shows itself over the table, then goes to its owner's plate. */
  private async flower(t: Tile, seat: number) {
    const view = this.fresh(t, this.well(seat));
    this.loose.add(view);
    const { eye, rack } = this.layout;
    const spot = this.flowerSpot(seat);
    const c = eye.project(0, 0, 0);
    const mid = this.inHand({
      px: lerp(c.x, spot.x, 0.45),
      py: lerp(c.y, spot.y, 0.45),
      w: rack.w * 0.95,
      level: 0,
    });
    this.cue('flower', seat);
    await this.go(view, mid, 260, 0.4);
    await this.wait(260);
    const end = this.inHand({ px: spot.x, py: spot.y, w: rack.w * 0.14, level: 0 });
    await this.go(view, end, 240, 0);
    this.loose.delete(view);
    this.invalidate();
  }

  /** A new hand: the old tiles are stirred face down in the middle, then dealt out by fours. */
  async deal(v: Shown) {
    const old = [...this.known.values(), ...this.backs.flat()];
    this.known.clear();
    this.backs = [[], [], [], []];
    this.loose.clear();
    this.most = [0, 0, 0, 0];
    this.arrange();
    const n = this.low ? 40 : 66;
    const { half } = this.layout;
    const stirred = Array.from({ length: n }, (_, i) => old[i] ?? this.fresh(null, this.well(0)));
    const from = stirred.map((s) => ({
      at: s.at.clone(),
      turn: s.turn.clone(),
      scale: s.scale,
    }));
    for (const s of stirred) {
      s.trip++;
      s.near = false;
      s.gild = 0;
      this.loose.add(s);
    }
    this.cue('shuffle', -1);
    const spin = new Quaternion();
    await this.tween(this.calm ? 500 : SHUFFLE_MS, (k) => {
      const join = smooth(clamp(k / 0.2));
      const gone = smooth(clamp((k - 0.86) / 0.14));
      for (const [i, s] of stirred.entries()) {
        const p = stirAt(k, i, n, half.x * 0.72, half.z * 0.72);
        const f = from[i] as (typeof from)[number];
        const y = (TILE_D / 2) * 0.9 + (i % 5 === 0 ? 0.12 * hop((k * 3 + i * 0.13) % 1) : 0);
        s.at.lerpVectors(
          f.at,
          new Vector3(p.x * (1 - gone * 0.8), y, p.z * (1 - gone * 0.8)),
          join,
        );
        spin.setFromAxisAngle(UP, p.yaw).multiply(LIE.down);
        s.turn.slerpQuaternions(f.turn, spin, join);
        s.scale = lerp(f.scale, 0.9 * (1 - gone), join);
      }
    });
    for (const s of stirred) this.loose.delete(s);

    this.shown = v;
    const { known, backs } = this.places(v);
    const first = v.turn;
    const flights: Promise<void>[] = [];
    let slot = 0;
    const mine = [...known].filter(([, p]) => p.near);
    for (let round = 0; round < 4; round++)
      for (let turn = 0; turn < 4; turn++) {
        const seat = (first + turn) % 4;
        const at = slot++ * DEAL_GAP;
        const [a, b] = round < 3 ? [round * 4, round * 4 + 4] : [12, 14];
        const own = this.side(seat) === 0 && mine.length > 0;
        const list = own
          ? mine.slice(a, b).map(([t, pose]) => {
              const view = this.fresh(t, this.well(seat));
              this.known.set(t, view);
              return { view, pose };
            })
          : (backs[seat] as Pose[]).slice(a, b).map((pose) => {
              const view = this.fresh(null, this.well(seat));
              (this.backs[seat] as TileView[]).push(view);
              return { view, pose };
            });
        for (const [i, { view, pose }] of list.entries()) {
          view.hidden = true;
          flights.push(
            this.wait(at + i * 14).then(() => {
              view.hidden = false;
              return this.go(view, pose, DEAL_FLY, 0.9);
            }),
          );
        }
        if (list.length) window.setTimeout(() => this.cue('deal', seat), at + 120);
      }
    await Promise.all(flights);
    await Promise.all(
      v.flowers.flatMap((list, seat) =>
        list.map((t, i) => this.wait(seat * 60 + i * 110).then(() => this.flower(t, seat))),
      ),
    );
  }

  // ------------------------------------------------------------------------------ The player's hand

  /** The player's tile under a point of the window. */
  tileAt(px: number, py: number): Tile | null {
    const v = this.shown;
    if (!v?.rack.length || v.result) return null;
    const order = this.hand();
    const spots = this.handSpots();
    let best: Tile | null = null;
    let least = 1;
    for (const [i, s] of spots.entries()) {
      const h = s.w * TILE_H;
      const d = Math.max(Math.abs(px - s.px) / (s.w * 0.56), Math.abs(py - s.py + 4) / (h * 0.62));
      if (d < least) {
        least = d;
        best = order[i] ?? null;
      }
    }
    return best;
  }

  private hand() {
    const v = this.shown;
    if (!v) return [];
    const apart = this.side(v.turn) === 0 && v.drew;
    return this.order(v.rack, apart ? v.drawn : null);
  }

  private handSpots() {
    const v = this.shown;
    if (!v) return [];
    const apart = this.side(v.turn) === 0 && v.drew;
    const sizes = (v.melds[this.viewer] ?? []).map((m) => m.tiles.length);
    return rackSpots(this.layout, v.rack.length, apart, sizes).concealed;
  }

  /** Where one of the player's tiles is on screen. */
  handSpot(t: Tile): NearSpot | null {
    return this.handSpots()[this.hand().indexOf(t)] ?? null;
  }

  /** Raises one of the player's tiles (null: none), and another a little (`hover`). */
  raise(tile: Tile | null, hover: Tile | null) {
    for (const t of this.shown?.rack ?? []) {
      const view = this.known.get(t);
      if (!view) continue;
      view.raise = t === tile ? 0.24 : t === hover ? 0.08 : 0;
    }
    this.invalidate();
  }

  /** The player's tile follows the pointer (null: it goes back). */
  drag(tile: Tile | null, px = 0, py = 0) {
    if (tile === null) {
      const d = this.dragged;
      this.dragged = null;
      const s = d && d.view.tile !== null ? this.handSpot(d.view.tile) : null;
      if (d && s) void this.go(d.view, this.inHand(s), 180, 0);
      return;
    }
    const view = this.known.get(tile);
    if (!view) return;
    if (this.dragged?.view !== view) view.trip++;
    this.dragged = { view, px, py };
    this.invalidate();
  }

  // ------------------------------------------------------------------------------ Effects

  /** The middle of a seat's own side of the table, on screen. */
  seatPoint(seat: number) {
    const side = this.side(seat);
    const { eye, plan, rack, tall } = this.layout;
    if (side === 0) return { x: this.width / 2, y: rack.top - rack.w * (tall ? 1.6 : 1) };
    const spots = seatLine(plan, side, 13, false, false, []).concealed;
    const s = spots[6] as Spot3;
    const p = eye.project(s.x * (side === 2 ? 1 : 0.86), 0.4, s.z + (side === 2 ? 1.2 : 0));
    return { x: p.x, y: p.y };
  }

  private dust(at: Vector3) {
    if (this.low || this.hidden || this.calm) return;
    for (let i = 0; i < 7; i++) {
      const a = Math.random() * Math.PI * 2;
      this.particles.add(at.x + Math.cos(a) * 0.5, 0.08, at.z + Math.sin(a) * 0.65, {
        shape: 'dust',
        color: '#cfe8dc',
        size: 0.3,
        grow: 2.2,
        opacity: 0.16,
        ms: 340 + Math.random() * 160,
        out: [Math.cos(a) * 1.6, 0.2, Math.sin(a) * 1.6],
        drag: 4,
      });
    }
    this.invalidate();
  }

  /** The winning tile glows, with sparks round it. */
  crown(tile: Tile) {
    const view = this.known.get(tile);
    if (!view) return;
    view.gild = 1;
    if (this.low || this.hidden) return this.invalidate();
    for (let i = 0; i < (this.calm ? 10 : 34); i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = (1.6 + Math.random() * 3.4) * view.scale;
      this.particles.add(view.at.x, view.at.y + 0.2, view.at.z, {
        shape: i % 3 ? 'spark' : 'dust',
        color: i % 2 ? '#ffd76a' : '#fff1bf',
        size: (0.24 + Math.random() * 0.3) * view.scale,
        ms: 600 + Math.random() * 600,
        out: [Math.cos(a) * speed, (1.5 + Math.random() * 3) * view.scale, Math.sin(a) * speed],
        gravity: 4,
        drag: 1.3,
        floor: -9,
      });
    }
    this.invalidate();
  }

  confetti() {
    if (this.low || this.hidden || this.calm) return;
    const { x, z } = this.layout.half;
    for (let i = 0; i < 150; i++)
      this.particles.add(
        (Math.random() * 2 - 1) * x,
        6 + Math.random() * 7,
        (Math.random() * 2 - 1) * z,
        {
          shape: 'scrap',
          color: PAPERS[i % PAPERS.length] as string,
          size: 0.3 + Math.random() * 0.2,
          ms: 2600 + Math.random() * 1500,
          out: [(Math.random() - 0.5) * 3, -1 - Math.random() * 2, (Math.random() - 0.5) * 3],
          gravity: 1.2,
          drag: 0.5,
          floor: 0.05,
        },
      );
    this.invalidate();
  }

  /** What the machine in the middle shows. */
  setConsole(look: ConsoleLook) {
    const key = JSON.stringify(look);
    if (key === this.consoleKey) return;
    this.consoleKey = key;
    paintConsole(this.screen, look);
    this.screenMap.needsUpdate = true;
    this.invalidate();
  }

  /** The sheet of faces, for tiles shown in the page. */
  get sheet() {
    return this.faces.image as HTMLCanvasElement;
  }

  /** Splash art: a won hand stands on the table among scattered tiles, seen low and close. */
  splash(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, height, false);
    this.arrange();
    this.clear();
    const { camera } = this;
    camera.fov = 31;
    camera.position.set(2.2, 7.6, 15.5);
    camera.lookAt(0.2, 0.55, -0.6);
    camera.setViewOffset(width, height, -width * 0.19, 0, width, height);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.console.visible = false;
    this.felt.scale.set(80, 80, 1);
    this.felt.material.map?.dispose();
    this.felt.material.map = new CanvasTexture(paintFelt(40, 40, 4096));
    this.felt.material.map.colorSpace = SRGBColorSpace;
    this.felt.material.map.anisotropy = 8;
    for (const rail of this.rails) rail.visible = false;
    const lay = (kind: number, x: number, y: number, z: number, lie: Spot3['lie'], yaw = 0) => {
      const view = this.fresh(
        kind < 0 ? null : kind < 34 ? kind * 4 : kind + 102,
        this.ground({ x, y, z, scale: 1, lie, yaw }),
      );
      this.loose.add(view);
      return view;
    };
    const standing = [0, 1, 2, 12, 13, 14, 20, 20, 20, 31, 31, 31, 27];
    for (const [i, k] of standing.entries())
      lay(k, (i - 6) * 1.03, TILE_H / 2, -1.4 + ((i - 6) * 0.1) ** 2, 'stand', -(i - 6) * 0.018);
    lay(27, 1.1, TILE_D / 2, 1.5, 'flat', 0.24).gild = 1;
    for (const [k, x, z, yaw] of [
      [9, -2.6, 1.9, -0.35],
      [32, -0.9, 3.1, 0.5],
      [18, 3.5, 2.4, -0.2],
      [38, 5.3, 1.1, 0.42],
      [8, 3.1, 4.4, 0.7],
      [24, -4.7, 3.4, 0.3],
      [-1, 5.9, 3.5, -0.5],
      [30, 0.6, 5, -0.4],
    ] as const)
      lay(k, x, TILE_D / 2, z, k < 0 ? 'down' : 'flat', yaw);
    for (let i = 0; i < 30; i++) {
      const x = (i - 14) * 1.04;
      lay(-1, x, TILE_D / 2, -4.6, 'down');
      lay(-1, x, TILE_D * 1.5, -4.6, 'down');
    }
    this.draw();
  }

  // ------------------------------------------------------------------------------ Each frame

  pause(hidden: boolean) {
    this.hidden = hidden;
    if (!hidden) {
      this.invalidate();
      return;
    }
    for (const t of [...this.tweens]) {
      this.tweens.delete(t);
      t.step(1);
      t.done();
    }
    this.particles.clear();
  }

  private wait(ms: number) {
    if (this.hidden || ms <= 0) return Promise.resolve();
    return new Promise<void>((done) => window.setTimeout(done, ms));
  }

  private tween(ms: number, step: (k: number) => void) {
    if (this.hidden) {
      step(1);
      return Promise.resolve();
    }
    step(0);
    return new Promise<void>((done) => {
      this.tweens.add({ start: performance.now(), ms, step, done });
      this.invalidate();
    });
  }

  invalidate() {
    if (!this.raf && !this.hidden) this.raf = requestAnimationFrame((now) => this.tick(now));
  }

  private tick(now: number) {
    this.raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - this.ticked) / 1000));
    this.ticked = now;
    for (const t of [...this.tweens]) {
      const k = clamp((now - t.start) / t.ms);
      t.step(k);
      if (k >= 1) {
        this.tweens.delete(t);
        t.done();
      }
    }
    let moving = this.tweens.size > 0;
    for (const view of this.known.values()) {
      if (view.lift === view.raise) continue;
      view.lift =
        Math.abs(view.raise - view.lift) < 0.004
          ? view.raise
          : lerp(view.lift, view.raise, 1 - Math.exp(-24 * dt));
      moving = true;
    }
    if (this.dragged) {
      const { view, px, py } = this.dragged;
      const to = this.inHand({ px, py, w: this.layout.rack.w * 1.06, level: 0 });
      view.near = true;
      view.at.lerp(to.at, 0.55);
      view.scale = lerp(view.scale, to.scale, 0.4);
      if (view.at.distanceTo(to.at) > 0.002) moving = true;
    }
    if (this.particles.busy) {
      this.particles.update(dt);
      moving = true;
    }
    this.draw();
    if (moving) this.invalidate();
  }

  private readonly m = new Matrix4();
  private readonly p = new Vector3();
  private readonly s = new Vector3();

  /** Draws one frame now. */
  draw() {
    let far = 0;
    let near = 0;
    const lay = (view: TileView) => {
      if (view.hidden || far >= MOST || near >= MOST) return;
      const mesh = view.near ? this.close : this.far;
      const look = view.near ? this.closeLook : this.farLook;
      const i = view.near ? near++ : far++;
      this.p.copy(view.at);
      if (view.lift)
        this.p.addScaledVector(
          this.s.set(0, 1, 0).applyQuaternion(view.turn),
          view.lift * TILE_H * view.scale,
        );
      this.m.compose(this.p, view.turn, this.s.setScalar(view.scale));
      mesh.setMatrixAt(i, this.m);
      look.setXY(i, view.tile === null ? -1 : kindOf(view.tile), view.gild);
    };
    for (const view of this.known.values()) lay(view);
    for (const list of this.backs) for (const view of list) lay(view);
    for (const view of this.loose) lay(view);
    for (const [mesh, look, n] of [
      [this.far, this.farLook, far],
      [this.close, this.closeLook, near],
    ] as const) {
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      look.needsUpdate = true;
    }
    this.renderer.render(this.scene, this.camera);
  }
}

const same = (a: Pose, b: Pose) =>
  a.near === b.near &&
  a.at.distanceToSquared(b.at) < 1e-5 &&
  Math.abs(a.turn.dot(b.turn)) > 0.9999 &&
  Math.abs(a.scale - b.scale) < 1e-3;
