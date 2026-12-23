/**
 * The battle in Three.js: two seas on open water with a lit rock between them, the player's own on
 * the left and the other's under fog. The camera hangs over one sea at a time and glides to the
 * other; a second one looks straight down on the player's own sea and its picture is copied to the
 * minimap's canvas. All of it is about ten draw calls: the water (`water.ts`), both charts with
 * the fog (`chart.ts`), the solids and their shadows (`ships.ts`), the marks under and over them
 * (`marks.ts`) and the particles. While nothing happens it draws 30 times a second, and on low
 * graphics not at all.
 */
import {
  Euler,
  MathUtils,
  OrthographicCamera,
  PerspectiveCamera,
  Plane,
  Quaternion,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { cellsOf, index, pointOf } from '../server/game/fleet.js';
import {
  type Mark as CellMark,
  Clear,
  FLEET,
  Hit,
  Miss,
  PACE,
  type Placement,
  type Point,
  type Scan,
  SIZE,
  Unknown,
} from '../server/game/model.js';
import { glyph, glyphTexture, noiseTexture } from './art.js';
import { Charts, MARGIN, SPAN } from './chart.js';
import { Effects } from './effects.js';
import { linear, shared } from './light.js';
import { Marks } from './marks.js';
import {
  bump,
  clamp,
  easeInOut,
  easeOut,
  type Flight,
  flightAt,
  type Glide,
  glide,
  mix,
  nearestTurn,
  pitchFor,
  rests,
  SINK_MS,
  shake,
  sinking,
} from './motion.js';
import { Particles } from './particles.js';
import { SOLID, Solids } from './ships.js';
import { Water } from './water.js';

export type Side = 'home' | 'enemy';
const SIDES = ['home', 'enemy'] as const;

/** What the pointer is over: a cell to fire at, a radar's 3×3, or a cell while placing. */
export interface Aim {
  side: Side;
  p: Point;
  kind: 'fire' | 'radar' | 'cell';
}

/** A rect of the window in CSS pixels. */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** What one sea shows. */
export interface SeaPicture {
  ships: readonly (Placement | null)[];
  sunk: readonly boolean[];
  marks: readonly CellMark[];
  scans: readonly Scan[];
}

/** The centre of each sea on the water (x); both lie on z = 0. */
const CENTRE: Record<Side, number> = { home: -17, enemy: 17 };
const PAN_MS = 1150;
const FOV = 24;
const IDLE_MS = 1000 / 30;
/** How often the minimap is copied while nothing happens in it. */
const MAP_MS = 150;
/** The most pixels drawn, and how much larger than on the page the minimap is drawn: it grows. */
const MOST_PIXELS = 3.4e6;
export const MAP_GROWS = 1.5;
const FOG_MS = 480;
const REVEAL_MS = 700;

const BRASS = '#ffd166';
const RADAR = '#62f0a8';
const DANGER = '#ff5a3c';

/** The flames of a burning cell, back to front: where from its middle, and how large. */
const FLAMES = [
  [-0.17, -0.1, 0.72],
  [0.18, -0.03, 0.8],
  [0, 0.14, 1],
] as const;

/** A cell's centre in the world. */
const world = (side: Side, p: Point) => ({
  x: CENTRE[side] - SIZE / 2 + p.x + 0.5,
  z: -SIZE / 2 + p.y + 0.5,
});

/** The middle of a ship lying at `at`, and its heading (radians about y). */
function lies(side: Side, id: number, at: Placement) {
  const half = ((FLEET[id]?.size ?? 1) - 1) / 2;
  const mid = world(side, at.v ? { x: at.x, y: at.y + half } : { x: at.x + half, y: at.y });
  return { ...mid, turn: at.v ? -Math.PI / 2 : 0 };
}

interface Ship {
  id: number;
  at: Placement | null;
  x: Glide;
  z: Glide;
  turn: Glide;
  lift: Glide;
  /** When it began to go down (-Infinity: down already), `null` afloat. */
  sunkAt: number | null;
  shownAt: number;
  held: boolean;
  bad: boolean;
  /** Sailing in, not carried. */
  sails: boolean;
}

interface Sea {
  side: Side;
  ships: Ship[];
  marks: readonly CellMark[];
  scans: readonly { x: number; y: number; count: number; at: number }[];
  hits: { cell: number; x: number; z: number; sunk: boolean; aboard: boolean }[];
  misses: { x: number; z: number; at: number; cell: number }[];
  fog: Float32Array;
  /** When each cell's fog starts to change to what `marks` ask. */
  fogAt: Float64Array;
}

interface Ring {
  x: number;
  z: number;
  at: number;
  ms: number;
  reach: number;
  color: string;
  power: number;
}

export const wait = (ms: number) => new Promise<void>((done) => window.setTimeout(done, ms));

export class BattleView {
  /** Told when the player's ship touches the water again after a hand held it. */
  onDock: (() => void) | null = null;
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 2, 400);
  private readonly mapCamera = new OrthographicCamera(-1, 1, 1, -1, 1, 80);
  private readonly charts = new Charts([CENTRE.home, CENTRE.enemy]);
  private readonly water = new Water();
  private readonly solids = new Solids();
  private readonly under: Marks;
  private readonly over: Marks;
  private readonly dust = new Particles();
  private readonly effects = new Effects(this.dust);
  private readonly seas: Record<Side, Sea>;

  private map: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; size: number } | null =
    null;
  private mapAt = -Infinity;
  private look = { from: CENTRE.home, to: CENTRE.home as number, at: -Infinity };
  private distance = 30;
  private pitch = 1.1;
  private width = 1;
  private sized = '';
  private height = 1;
  private rect: Rect = { x: 0, y: 0, w: 1, h: 1 };
  private ratio = 1;
  private low = false;

  private aim: Aim | null = null;
  private mine = true;
  private readonly dim: Glide = { at: 0, speed: 0 };
  private readonly dusk: Glide = { at: 0, speed: 0 };
  private readonly push: Glide = { at: 0, speed: 0 };
  private lost = false;
  private pushUntil = -Infinity;
  private blow = { at: -Infinity, power: 0 };
  private flash = { at: -Infinity, power: 0 };
  private flight: { path: Flight; at: number; side: Side; p: Point } | null = null;
  private sweep: { x: number; z: number; at: number } | null = null;
  private squadAt = -Infinity;
  private rings: Ring[] = [];
  private due: { at: number; run: () => void }[] = [];
  private busyUntil = 0;
  private mapBusyUntil = 0;

  private raf = 0;
  private paused = false;
  private last = performance.now();
  private drawnAt = -Infinity;
  private clock = 40;
  private slow = 0;
  /** `?splash`: the camera stands still where the Hub's art wants it. */
  private staged = false;
  private rock = { x: 0, z: -0.6 };

  private readonly ray = new Raycaster();
  private readonly ground = new Plane(new Vector3(0, 1, 0), 0);
  private readonly v = new Vector3();
  private readonly q = new Quaternion();
  private readonly euler = new Euler(0, 0, 0, 'YZX');
  private readonly one = new Vector3(1, 1, 1);

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({
      canvas,
      antialias: true,
      stencil: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor('#0d3a5c');
    shared.uNoise.value = noiseTexture();
    const glyphs = glyphTexture();
    this.under = new Marks(glyphs, 2);
    this.over = new Marks(glyphs, 6);
    this.scene.add(
      this.water.mesh,
      this.charts.mesh,
      this.under.mesh,
      this.solids.shadow,
      this.solids.mesh,
      this.over.mesh,
      this.dust.points,
    );
    this.solids.at(SOLID.rock).makeTranslation(this.rock.x, 0, this.rock.z);

    const sea = (side: Side): Sea => ({
      side,
      ships: FLEET.map((_, id) => ({
        id,
        at: null,
        x: { at: 0, speed: 0 },
        z: { at: 0, speed: 0 },
        turn: { at: 0, speed: 0 },
        lift: { at: 0, speed: 0 },
        sunkAt: null,
        shownAt: -Infinity,
        held: false,
        bad: false,
        sails: false,
      })),
      marks: [],
      scans: [],
      hits: [],
      misses: [],
      fog: new Float32Array(SIZE * SIZE),
      fogAt: new Float64Array(SIZE * SIZE),
    });
    this.seas = { home: sea('home'), enemy: sea('enemy') };

    this.mapCamera.up.set(0, 0, -1);
    this.mapCamera.position.set(CENTRE.home, 40, 0);
    this.mapCamera.lookAt(CENTRE.home, 0, 0);
    const half = SPAN / 2;
    this.mapCamera.left = this.mapCamera.bottom = -half;
    this.mapCamera.right = this.mapCamera.top = half;
    this.mapCamera.updateProjectionMatrix();
  }

  /** Low graphics: fewer pixels and particles, and a sea that lies still when nothing happens. */
  setGraphics(low: boolean) {
    this.low = low;
    this.effects.much = low ? 0.45 : 1;
    this.slow = 0;
    if (this.sharpen()) this.repaint();
    this.wake();
  }

  /** Sizes the canvas, which empties it: whether it did, so that a frame must follow at once. */
  private sharpen() {
    const most = Math.sqrt(MOST_PIXELS / Math.max(1, this.width * this.height));
    const wanted = this.low ? 1 : Math.min(devicePixelRatio || 1, 2, most);
    this.ratio = Math.max(Math.min(1, wanted), wanted * 0.8 ** this.slow);
    const size = `${this.width} ${this.height} ${this.ratio}`;
    if (size === this.sized) return false;
    this.sized = size;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
    return true;
  }

  private repaint() {
    if (!this.paused) this.draw(performance.now());
  }

  /** Sizes the canvas (CSS pixels) and the part of it the seas should fill. */
  resize(width: number, height: number, rect: Rect = this.rect) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.rect = rect;
    const emptied = this.sharpen();
    this.camera.aspect = this.width / this.height;
    this.camera.setViewOffset(
      this.width,
      this.height,
      this.width / 2 - (rect.x + rect.w / 2),
      this.height / 2 - (rect.y + rect.h / 2),
      this.width,
      this.height,
    );
    this.fit();
    if (emptied) this.repaint();
    this.wake();
  }

  /** Where the player's own sea is drawn from above, `size` CSS pixels wide, or nowhere. */
  setMap(canvas: HTMLCanvasElement | null, size = 0) {
    const ctx = canvas && size > 0 ? canvas.getContext('2d', { alpha: false }) : null;
    this.map = canvas && ctx ? { canvas, ctx, size } : null;
    this.mapAt = -Infinity;
    this.wake();
  }

  /** The nearest distance at which a whole sea, with its letters, fills the rect. */
  private fit() {
    this.pitch = pitchFor(this.rect.w, this.rect.h);
    const half = SPAN / 2;
    const corners = [-half, half].flatMap((x) => [-half, half].map((z) => new Vector3(x, 0, z)));
    let near = 8;
    let far = 160;
    for (let i = 0; i < 26; i++) {
      const middle = (near + far) / 2;
      this.stand(0, middle);
      const fits = corners.every((c) => {
        const p = this.v.copy(c).project(this.camera);
        const x = ((p.x + 1) / 2) * this.width;
        const y = ((1 - p.y) / 2) * this.height;
        return (
          x >= this.rect.x &&
          x <= this.rect.x + this.rect.w &&
          y >= this.rect.y &&
          y <= this.rect.y + this.rect.h
        );
      });
      if (fits) far = middle;
      else near = middle;
    }
    this.distance = far;
  }

  private stand(x: number, distance: number, shift: readonly [number, number] = [0, 0]) {
    const back = Math.cos(this.pitch) * distance;
    // Things further off look smaller, so the middle of the sea lies a little above the picture's.
    const z = Math.cos(this.pitch) * 0.42;
    this.camera.position.set(x + shift[0], Math.sin(this.pitch) * distance, back + z + shift[1]);
    this.camera.lookAt(x + shift[0], 0, z + shift[1]);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  /** Which sea the camera is over (or heading to). */
  get focused(): Side {
    return this.look.to === CENTRE.home ? 'home' : 'enemy';
  }

  /** Glides the camera over `side`; resolves once it is there. */
  focus(side: Side, animate = true): Promise<void> {
    const to = CENTRE[side];
    const now = performance.now();
    if (this.look.to === to && (!animate || now - this.look.at >= PAN_MS)) return Promise.resolve();
    this.look = { from: animate ? this.lookX(now) : to, to, at: animate ? now : -Infinity };
    this.wake(animate ? PAN_MS : 0);
    return animate ? wait(PAN_MS) : Promise.resolve();
  }

  private lookX(now: number) {
    return mix(this.look.from, this.look.to, easeInOut((now - this.look.at) / PAN_MS));
  }

  /** Whose turn it is: the light is drawn down while the player waits. */
  setTurn(mine: boolean) {
    if (this.mine === mine) return;
    this.mine = mine;
    this.wake(600);
  }

  /**
   * Shows a sea. With `animate`, new sinkings go down slowly, ships sail to their places and the fog
   * rolls back, starting `from` a cell; without, everything is drawn as it is.
   */
  show(side: Side, picture: SeaPicture, animate: boolean, from?: Point) {
    const sea = this.seas[side];
    const now = performance.now();
    for (const ship of sea.ships) {
      const at = picture.ships[ship.id] ?? null;
      const fresh = !!at && !ship.at;
      ship.at = at;
      if (fresh) ship.shownAt = animate ? now : -Infinity;
      if (!animate) ship.shownAt = -Infinity;
      if (at && (fresh || !animate)) this.settle(sea, ship);
      if (!picture.sunk[ship.id]) ship.sunkAt = null;
      else if (!animate) ship.sunkAt = -Infinity;
      else ship.sunkAt ??= now;
    }
    const known = new Map(sea.misses.map((m) => [m.cell, m.at]));
    const seen = sea.scans;
    sea.marks = picture.marks;
    sea.scans = picture.scans.map((s) => ({
      ...s,
      at: seen.find((o) => o.x === s.x && o.y === s.y)?.at ?? (animate ? now : -Infinity),
    }));
    const cells = sea.ships.map(({ at, id }) => (at ? cellsOf(id, at).map(index) : []));
    sea.hits = [];
    sea.misses = [];
    const hidden = picture.ships.length < FLEET.length || picture.ships.some((s) => !s);
    for (let cell = 0; cell < SIZE * SIZE; cell++) {
      const mark = picture.marks[cell] ?? Unknown;
      const p = pointOf(cell);
      const { x, z } = world(side, p);
      if (mark === Miss) {
        sea.misses.push({ x, z, cell, at: known.get(cell) ?? (animate ? now : -Infinity) });
      }
      if (mark === Hit) {
        const id = cells.findIndex((c) => c.includes(cell));
        sea.hits.push({ cell, x, z, aboard: id >= 0, sunk: id >= 0 && !!picture.sunk[id] });
      }
      const goal = hidden && mark === Unknown ? 1 : 0;
      if (this.fogGoal(sea, cell) === goal && sea.fogAt[cell]) continue;
      const far = from ? Math.hypot(p.x - from.x, p.y - from.y) : 0;
      sea.fogAt[cell] = (goal ? -1 : 1) * (animate ? now + far * 75 : 1);
      if (!animate) sea.fog[cell] = goal;
    }
    this.wake(animate ? 1800 : 50, side);
  }

  /** What the fog of a cell is going to; the sign of `fogAt` says it. */
  private fogGoal(sea: Sea, cell: number) {
    return (sea.fogAt[cell] as number) < 0 ? 1 : 0;
  }

  /** Puts a ship where it lies at once. */
  private settle(sea: Sea, ship: Ship) {
    if (!ship.at) return;
    const { x, z, turn } = lies(sea.side, ship.id, ship.at);
    ship.x = { at: x, speed: 0 };
    ship.z = { at: z, speed: 0 };
    ship.turn = { at: turn, speed: 0 };
    ship.lift = { at: 0, speed: 0 };
    ship.sails = false;
  }

  /** The player's fleet sails in from open water to where it lies. */
  arrive() {
    for (const ship of this.seas.home.ships) {
      if (!ship.at) continue;
      this.settle(this.seas.home, ship);
      const far = 10 + ship.id * 1.6;
      ship.x.at -= Math.cos(ship.turn.at) * far;
      ship.z.at += Math.sin(ship.turn.at) * far;
      ship.sails = true;
    }
    this.wake(2500, 'home');
  }

  /**
   * While placing: lights the cells of ships, good or bad (`shades`), and reddens the ships that may
   * not stay where they lie (`bad`, by ship id).
   */
  placing(shades: readonly { cells: readonly number[]; ok: boolean }[], bad: readonly boolean[]) {
    const good = new Set(shades.filter((s) => s.ok).flatMap((s) => s.cells));
    const wrong = new Set(shades.filter((s) => !s.ok).flatMap((s) => s.cells));
    for (let cell = 0; cell < SIZE * SIZE; cell++) {
      this.charts.set(0, cell, 'good', good.has(cell) ? 1 : 0);
      this.charts.set(0, cell, 'bad', wrong.has(cell) ? 1 : 0);
    }
    for (const ship of this.seas.home.ships) ship.bad = !!bad[ship.id];
    this.wake(400, 'home');
  }

  /** Lifts a ship a hand holds, or lets it down on the water. */
  lift(id: number, held: boolean) {
    const ship = this.seas.home.ships[id];
    if (!ship) return;
    ship.held = held;
    ship.sails = false;
    this.wake(900, 'home');
  }

  setAim(aim: Aim | null) {
    const same =
      aim?.side === this.aim?.side &&
      aim?.kind === this.aim?.kind &&
      aim?.p.x === this.aim?.p.x &&
      aim?.p.y === this.aim?.p.y;
    this.aim = aim;
    if (!same) this.wake(60);
  }

  /** The point on the water under a point of the window, in cells of `side` (fractional). */
  pointAt(side: Side, px: number, py: number): { x: number; y: number } | null {
    this.ray.setFromCamera(
      new Vector2((px / this.width) * 2 - 1, -(py / this.height) * 2 + 1),
      this.camera,
    );
    const hit = this.ray.ray.intersectPlane(this.ground, this.v);
    return hit && { x: hit.x - (CENTRE[side] - SIZE / 2), y: hit.z + SIZE / 2 };
  }

  /** The cell of `side`'s sea under a point of the window. */
  cellAt(side: Side, px: number, py: number): Point | null {
    const at = this.pointAt(side, px, py);
    if (!at) return null;
    const p = { x: Math.floor(at.x), y: Math.floor(at.y) };
    return p.x >= 0 && p.y >= 0 && p.x < SIZE && p.y < SIZE ? p : null;
  }

  /** Where the middle of a cell is in the window (CSS pixels). */
  screen(side: Side, p: Point) {
    const at = world(side, p);
    this.v.set(at.x, 0, at.z).project(this.camera);
    return { x: ((this.v.x + 1) / 2) * this.width, y: ((1 - this.v.y) / 2) * this.height };
  }

  /** A shell onto cell `p` of `side`, from the other side's guns; resolves when it lands. */
  fire(side: Side, p: Point): Promise<void> {
    const { x, z } = world(side, p);
    const dir = side === 'enemy' ? -1 : 1;
    this.flight = {
      path: { from: [x + dir * 15, 1, z + 4.5], to: [x, 0, z], high: 5 },
      at: performance.now(),
      side,
      p,
    };
    this.wake(PACE.flight + 200, side);
    return wait(PACE.flight);
  }

  /** The shell the server refused is gone. */
  recall() {
    this.flight = null;
    this.wake();
  }

  /** The water spouts at a miss. */
  splash(side: Side, p: Point) {
    const { x, z } = world(side, p);
    this.flight = null;
    this.effects.splash(x, z);
    this.ring(x, z, 900, 1.5, '#ffffff', 0.9);
    this.ring(x, z, 1300, 2.3, '#dff4f8', 0.5, 160);
    this.knock(0.05);
    this.wake(1400, side);
  }

  /** Fire at a hit; when it sinks the ship, more blasts run along it. */
  explode(side: Side, p: Point, sunk: readonly Point[] | null) {
    const { x, z } = world(side, p);
    this.flight = null;
    this.blast(x, z, sunk ? 1.25 : 1, sunk ? 0.3 : 0.2);
    this.wake(sunk ? 3200 : 1500, side);
    if (!sunk) return;
    this.pushUntil = performance.now() + 1500;
    for (const [i, cell] of sunk.entries()) {
      const at = world(side, cell);
      this.later(230 + i * 150, () => this.blast(at.x, at.z, 0.85, 0.16));
    }
    const middle = world(side, sunk[Math.floor(sunk.length / 2)] as Point);
    this.later(900, () => {
      this.effects.splash(middle.x, middle.z, 0.8);
      this.ring(middle.x, middle.z, 1700, 3.6, '#e8f8fa', 0.7);
    });
  }

  private blast(x: number, z: number, scale: number, power: number) {
    this.effects.blast(x, 0.15, z, scale);
    this.ring(x, z, 480, 1.7 * scale, '#ffe2ae', 1);
    this.ring(x, z, 1100, 2.3 * scale, '#ffffff', 0.45, 90);
    this.flash = { at: performance.now(), power: 1.5 * scale };
    shared.uFlash.value.set(x, 0.6, z, 0);
    this.knock(power);
  }

  /** The radar sweeps the 3×3 round `p`; resolves when it is done. */
  scan(side: Side, p: Point): Promise<void> {
    this.sweep = { ...world(side, p), at: performance.now() };
    this.wake(1300, side);
    return wait(1150);
  }

  /** How the Match ends: a squad flies over a win under signal stars, dusk falls on a loss. */
  end(how: 'win' | 'lose' | 'watch', animate: boolean) {
    this.lost = how === 'lose';
    if (!animate) {
      this.dusk.at = this.lost ? 1 : 0;
      this.wake();
      return;
    }
    this.wake(5000);
    if (this.lost) return;
    this.squadAt = performance.now() + 250;
    const x = this.look.to;
    for (const [i, color] of ['#ffd166', '#ff7b5c', '#9ff0ff', '#ffd166', '#b8ffb0'].entries()) {
      const at = [-3.4, 2.8, 0.2, 4.2, -2][i] as number;
      const z = [-2.6, -1.2, 1.6, 2.4, 3][i] as number;
      this.later(500 + i * 430, () => {
        this.effects.star(x + at, 2.6, z, color);
        this.ring(x + at, z, 700, 1.6, color, 0.6);
      });
    }
  }

  /** Drops everything on its way: a new `init` or Match draws what is, not what was going on. */
  clear() {
    this.flight = null;
    this.sweep = null;
    this.squadAt = -Infinity;
    this.rings = [];
    this.due = [];
    this.dust.clear();
    this.lost = false;
    this.dusk.at = this.dusk.speed = 0;
    this.pushUntil = this.blow.at = this.flash.at = -Infinity;
    this.wake();
  }

  private ring(
    x: number,
    z: number,
    ms: number,
    reach: number,
    color: string,
    power: number,
    delay = 0,
  ) {
    this.rings.push({ x, z, at: performance.now() + delay, ms, reach, color, power });
  }

  private knock(power: number) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    this.blow = { at: performance.now(), power };
  }

  private later(ms: number, run: () => void) {
    this.due.push({ at: performance.now() + ms, run });
  }

  /** Stops drawing while the Hub's tab is hidden. */
  pause(paused: boolean) {
    this.paused = paused;
    if (paused) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      return;
    }
    this.last = performance.now();
    this.wake();
  }

  /** Draws every frame for the next `ms`, and the minimap too when it happens at `home`. */
  private wake(ms = 0, side: Side = 'enemy') {
    const now = performance.now();
    this.busyUntil = Math.max(this.busyUntil, now + ms);
    if (side === 'home') this.mapBusyUntil = Math.max(this.mapBusyUntil, now + ms);
    if (!this.raf && !this.paused) this.raf = requestAnimationFrame((t) => this.frame(t));
  }

  private frame(now: number) {
    this.raf = 0;
    if (this.paused) return;
    const busy = now < this.busyUntil || this.due.length > 0;
    if (busy || now - this.drawnAt >= IDLE_MS - 4) {
      const gap = now - this.drawnAt;
      this.drawnAt = now;
      if (busy) this.pace(gap);
      const moving = this.draw(now);
      if (moving) this.busyUntil = Math.max(this.busyUntil, now + 50);
    }
    const goes = now < this.busyUntil || this.due.length > 0;
    if (goes || this.dust.busy || !this.low)
      this.raf ||= requestAnimationFrame((t) => this.frame(t));
  }

  private crawl = 0;
  /** Draws fewer pixels when frames keep coming late. */
  private pace(gap: number) {
    if (gap > 400) return;
    this.crawl = this.crawl * 0.95 + (gap > 30 ? 0.05 : 0);
    if (this.crawl < 0.8 || this.slow >= 3 || this.ratio <= 1) return;
    this.crawl = 0;
    this.slow++;
    this.sharpen();
  }

  /** Draws one frame; whether something is still on its way. */
  private draw(now: number) {
    const dt = clamp((now - this.last) / 1000, 0, 0.05);
    this.last = now;
    this.clock += dt;
    shared.uTime.value = this.clock;
    const ready = this.due.filter((d) => d.at <= now);
    if (ready.length) {
      this.due = this.due.filter((d) => d.at > now);
      for (const { run } of ready) run();
    }

    let moving = false;
    const go = (g: Glide, goal: number, pace: number) => {
      if (rests(g, goal)) {
        g.at = goal;
        g.speed = 0;
        return;
      }
      glide(g, goal, pace, dt);
      moving = true;
    };
    go(this.dim, this.mine || this.lost ? 0 : 1, 7);
    go(this.dusk, this.lost ? 1 : 0, 2.2);
    go(this.push, now < this.pushUntil ? 1 : 0, 4);
    shared.uDim.value = this.dim.at;
    shared.uDusk.value = this.dusk.at;
    const glare = clamp(1 - (now - this.flash.at) / 420);
    shared.uFlash.value.w = this.flash.power * glare * glare;

    this.under.start();
    this.over.start();
    for (const side of SIDES) if (this.drawSea(this.seas[side], now, dt, go)) moving = true;
    this.drawRings(now);
    this.drawAim(now);
    this.drawSweep(now);
    this.drawShell(now);
    this.drawSquad(now);
    this.drawGulls();
    this.under.add({
      kind: 'ring',
      x: this.rock.x,
      z: this.rock.z,
      w: 2.75,
      extra: 0.2,
      color: '#ffffff',
      power: 0.5,
    });
    this.under.finish();
    this.over.finish();
    this.dust.update(dt);

    if (!this.staged) {
      const [sx, sz] = shake(now - this.blow.at, this.blow.power);
      this.stand(this.lookX(now), this.distance * (1 - this.push.at * 0.055), [sx, sz]);
    }
    if (this.map && (now < this.mapBusyUntil || now - this.mapAt >= MAP_MS)) {
      this.mapAt = now;
      this.drawMap(this.map);
    }
    this.dust.setScale(
      (this.height * this.ratio) / (2 * Math.tan(MathUtils.degToRad(this.camera.fov / 2))),
    );
    const fine = this.ratio * (this.ratio < 1.5 ? 0.6 : 0.45);
    this.water.paint(this.renderer, this.camera, 'main', this.width * fine, this.height * fine);
    this.renderer.render(this.scene, this.camera);
    return moving;
  }

  /** The player's own sea from above, drawn in a corner of the canvas and copied from there. */
  private drawMap({
    canvas,
    ctx,
    size,
  }: {
    canvas: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    size: number;
  }) {
    const side = Math.floor(Math.min(size * MAP_GROWS, this.width, this.height));
    const px = Math.floor(side * this.ratio);
    if (canvas.width !== px) canvas.width = canvas.height = px;
    const r = this.renderer;
    shared.uDim.value = 0;
    this.dust.setScale(px / SPAN);
    this.water.paint(r, this.mapCamera, 'map', px * 0.4, px * 0.4);
    r.setScissorTest(true);
    r.setScissor(0, 0, side, side);
    r.setViewport(0, 0, side, side);
    r.render(this.scene, this.mapCamera);
    r.setScissorTest(false);
    r.setViewport(0, 0, this.width, this.height);
    shared.uDim.value = this.dim.at;
    const from = r.domElement;
    ctx.drawImage(from, 0, from.height - px, px, px, 0, 0, px, px);
  }

  private drawSea(
    sea: Sea,
    now: number,
    dt: number,
    go: (g: Glide, goal: number, pace: number) => void,
  ) {
    const home = sea.side === 'home';
    let moving = false;
    let foggy = 0;
    for (let cell = 0; cell < sea.fog.length; cell++) {
      const goal = this.fogGoal(sea, cell);
      const fog = sea.fog[cell] as number;
      if (fog !== goal) {
        moving = true;
        if (now >= Math.abs(sea.fogAt[cell] as number)) {
          const step = (dt * 1000) / FOG_MS;
          const next = clamp(fog + (goal ? step : -step));
          if (!goal && fog > 0.6 && next <= 0.6) {
            const at = world(sea.side, pointOf(cell));
            this.effects.part(at.x, at.z);
          }
          sea.fog[cell] = next;
        }
      }
      const left = sea.fog[cell] as number;
      if (left > 0) foggy = 1;
      this.charts.set(home ? 0 : 1, cell, 'fog', left);
      this.charts.set(home ? 0 : 1, cell, 'clear', sea.marks[cell] === Clear ? 1 - left : 0);
    }

    this.charts.foggy[home ? 0 : 1] = foggy;

    for (const ship of sea.ships) this.drawShip(sea, ship, now, go);

    const aim = this.aim?.side === sea.side ? this.aim : null;
    const rim = home ? '#a9e8f6' : this.mine ? BRASS : '#ff9a80';
    this.charts.rims[home ? 0 : 1].set(...linear(rim));
    const edge = SIZE / 2 + MARGIN * 0.6;
    for (let i = 0; i < SIZE; i++) {
      const at = CENTRE[sea.side] - SIZE / 2 + i + 0.5;
      const letter = { kind: 'glyph', w: 0.29, cover: 1 } as const;
      const [col, row] = [aim?.p.x === i, aim?.p.y === i];
      this.under.add({
        ...letter,
        x: at,
        z: -edge,
        extra: glyph(String.fromCharCode(65 + i)),
        color: col ? BRASS : '#e6f3f7',
        power: col ? 1 : 0.8,
      });
      this.under.add({
        ...letter,
        x: CENTRE[sea.side] - edge,
        z: -SIZE / 2 + i + 0.5,
        extra: glyph(i === 9 ? '10' : String(i + 1)),
        color: row ? BRASS : '#e6f3f7',
        power: row ? 1 : 0.8,
      });
    }

    for (const m of sea.misses) {
      const age = now - m.at;
      const t = easeOut((age - 260) / 420);
      if (t <= 0) continue;
      const rock_ = this.low ? 0 : Math.sin(this.clock * 1.1 + m.cell) * 0.05;
      this.under.add({
        kind: 'buoy',
        x: m.x + rock_,
        z: m.z + rock_ * 0.6,
        w: 0.31 * (t + 0.35 * bump(t)),
        turn: m.cell * 1.3 + rock_,
        color: '#ffffff',
        power: t,
      });
    }
    for (const h of sea.hits) {
      if (!h.aboard)
        this.under.add({ kind: 'oil', x: h.x, z: h.z, w: 0.5, color: '#0d0b0c', power: 0.85 });
      this.under.add({
        kind: 'glow',
        x: h.x,
        z: h.z,
        w: h.sunk ? 0.6 : 0.95,
        color: '#ff6a22',
        power: h.sunk ? 0.2 : 0.6,
        cover: 0,
      });
      const y = h.aboard ? 0.12 : 0;
      if (!h.sunk) {
        for (const [dx, dz, size] of FLAMES) {
          this.over.add({
            kind: 'flame',
            x: h.x + dx,
            y,
            z: h.z + dz,
            w: 0.3 * size,
            h: 0.42 * size,
            extra: ((h.cell * 7) % 13) + dx * 9,
            color: '#ffffff',
            power: 1,
          });
        }
      }
      this.effects.smoke(h.x, y, h.z, dt, h.sunk ? 0.35 : 1);
    }
    for (const s of sea.scans) {
      const t = easeOut((now - s.at) / 500);
      const c = world(sea.side, s);
      const x0 = Math.max(0, s.x - 1);
      const x1 = Math.min(SIZE - 1, s.x + 1);
      const y0 = Math.max(0, s.y - 1);
      const y1 = Math.min(SIZE - 1, s.y + 1);
      const mid = world(sea.side, { x: (x0 + x1) / 2, y: (y0 + y1) / 2 });
      this.over.add({
        kind: 'dash',
        x: mid.x,
        z: mid.z,
        w: (x1 - x0 + 1) / 2,
        h: (y1 - y0 + 1) / 2,
        color: RADAR,
        power: t,
      });
      const pop = t + 0.4 * bump((now - s.at) / 420);
      this.over.add({ kind: 'disc', x: c.x, z: c.z, w: 0.33 * pop, color: '#062b20', power: 0.86 });
      this.over.add({
        kind: 'glyph',
        x: c.x,
        z: c.z,
        w: 0.27 * pop,
        extra: glyph(String(s.count)),
        color: '#a6ffd2',
        power: t,
      });
    }
    return moving;
  }

  private drawShip(
    sea: Sea,
    ship: Ship,
    now: number,
    go: (g: Glide, goal: number, pace: number) => void,
  ) {
    const id = ship.id + (sea.side === 'home' ? 0 : SOLID.enemy);
    if (!ship.at) {
      this.solids.hide(id);
      return;
    }
    const goal = lies(sea.side, ship.id, ship.at);
    const far = Math.hypot(ship.x.at - goal.x, ship.z.at - goal.z);
    if (ship.sails && far < 0.05) ship.sails = false;
    const turn = nearestTurn(ship.turn.at, goal.turn);
    const pace = ship.held ? 26 : ship.sails ? 3.4 : 11;
    go(ship.x, goal.x, pace);
    go(ship.z, goal.z, pace);
    go(ship.turn, turn, 15);
    const carried = !ship.sails && (far > 0.6 || Math.abs(ship.turn.at - turn) > 0.35);
    const high = ship.lift.at;
    go(ship.lift, ship.held ? 0.55 : carried ? 0.42 : 0, ship.held || carried ? 16 : 13);
    const length = FLEET[ship.id]?.size ?? 1;
    if (high > 0.09 && ship.lift.at <= 0.09) {
      this.ring(ship.x.at, ship.z.at, 700, length * 0.5 + 0.5, '#ffffff', 0.55);
      this.onDock?.();
    }
    const speed = Math.hypot(ship.x.speed, ship.z.speed);
    if (ship.sails && speed > 0.8) {
      const bow = length * 0.42;
      const bx = ship.x.at + Math.cos(ship.turn.at) * bow;
      const bz = ship.z.at - Math.sin(ship.turn.at) * bow;
      this.effects.wake(bx, bz, clamp(speed / 6));
      const stern = length * 0.5;
      this.effects.wake(
        ship.x.at - Math.cos(ship.turn.at) * stern,
        ship.z.at + Math.sin(ship.turn.at) * stern,
        clamp(speed / 5),
      );
    }

    const down =
      ship.sunkAt === null ? null : sinking(Math.min(now - ship.sunkAt, SINK_MS * 2), length);
    const t = this.low ? 0 : this.clock;
    const phase = ship.id * 1.7 + (sea.side === 'home' ? 0 : 0.9);
    const bob = down ? 0 : Math.sin(t * 1.1 + phase) * 0.014;
    this.euler.set(
      Math.sin(t * 0.9 + phase) * 0.03 * (down ? 0.3 : 1) +
        (down?.roll ?? 0) * (ship.id % 2 ? 1 : -1),
      ship.turn.at,
      Math.sin(t * 0.7 + phase) * 0.008 + clamp(ship.lift.at, 0, 0.6) * 0.06,
    );
    this.solids
      .at(id)
      .compose(
        this.v.set(ship.x.at, bob + ship.lift.at - (down?.drop ?? 0), ship.z.at),
        this.q.setFromEuler(this.euler),
        this.one,
      );
    const fogged = 1 - clamp((now - ship.shownAt) / REVEAL_MS);
    this.solids.paint(
      id,
      down?.char ?? 0,
      ship.bad ? 1 : 0,
      fogged > 0 ? -fogged : clamp(ship.lift.at * 2),
      down?.bend ?? 0,
    );
    const float = clamp(1 - ship.lift.at * 5) * (down ? 0.45 : 0.75) * (1 - fogged);
    this.under.add({
      kind: 'hull',
      x: ship.x.at,
      z: ship.z.at,
      w: length / 2 - 0.02,
      h: 0.36,
      turn: ship.turn.at,
      color: '#f2fcff',
      power: float,
    });
  }

  private drawRings(now: number) {
    this.rings = this.rings.filter((r) => now - r.at < r.ms);
    for (const r of this.rings) {
      const t = (now - r.at) / r.ms;
      if (t < 0) continue;
      this.under.add({
        kind: 'ring',
        x: r.x,
        z: r.z,
        w: 0.15 + r.reach * easeOut(t),
        extra: 0.05 + 0.1 * (1 - t),
        color: r.color,
        power: r.power * (1 - t) ** 1.3,
      });
    }
  }

  private drawAim(now: number) {
    const aim = this.aim;
    const { x, y } = aim?.p ?? { x: -9, y: -9 };
    const lit = aim && aim.kind !== 'cell' ? 1 : 0;
    this.charts.aim.set(x, y, aim?.side === 'home' ? 0 : 1, lit);
    if (!aim) return;
    const c = world(aim.side, aim.p);
    const beat = this.low ? 0.1 : 0.1 + Math.sin(now * 0.007) * 0.06;
    if (aim.kind === 'radar') {
      this.over.add({ kind: 'dash', x: c.x, z: c.z, w: 1.5, color: RADAR, power: 0.95 });
      this.over.add({
        kind: 'sweep',
        x: c.x,
        z: c.z,
        w: 1.45,
        extra: this.clock * 2.4,
        color: '#17a56b',
        power: 0.6,
      });
      return;
    }
    if (aim.kind === 'fire') {
      this.over.add({
        kind: 'aim',
        x: c.x,
        z: c.z,
        w: 0.5,
        extra: beat,
        color: BRASS,
        power: 1,
      });
    }
  }

  private drawSweep(now: number) {
    if (!this.sweep) return;
    const t = (now - this.sweep.at) / 1250;
    if (t >= 1) {
      this.sweep = null;
      return;
    }
    const { x, z } = this.sweep;
    this.over.add({
      kind: 'sweep',
      x,
      z,
      w: 2.12 * easeOut(t * 3),
      extra: t * 15,
      color: '#17a56b',
      power: Math.min(1, (1 - t) * 3),
    });
  }

  private drawShell(now: number) {
    const f = this.flight;
    const t = f ? (now - f.at) / PACE.flight : 1;
    if (!f || t >= 1) {
      this.solids.hide(SOLID.shell);
      if (!f) return;
    }
    // Until the answer is in, the shell is down in the fog and its aim stays closed on the cell.
    const c = world(f.side, f.p);
    this.over.add({
      kind: 'aim',
      x: c.x,
      z: c.z,
      w: 0.5,
      extra: 1.7 * (1 - easeOut(t)),
      color: f.side === 'home' ? DANGER : BRASS,
      power: Math.min(1, 0.3 + t),
    });
    if (t >= 1) return;
    const { at, speed } = flightAt(f.path, t);
    const size = Math.hypot(...speed);
    this.euler.set(0, Math.atan2(-speed[2], speed[0]), Math.asin(speed[1] / size));
    this.solids
      .at(SOLID.shell)
      .compose(
        this.v.set(at[0], at[1], at[2]),
        this.q.setFromEuler(this.euler),
        this.one.set(1.7, 1.7, 1.7),
      );
    this.one.set(1, 1, 1);
    this.effects.tracer(at[0], at[1], at[2]);
  }

  /** Three planes cross the sea after a win, each drawing its colour behind it. */
  private drawSquad(now: number) {
    const t = (now - this.squadAt) / 2600;
    if (t < 0 || t >= 1) {
      this.solids.hide(SOLID.squad);
      return;
    }
    const x = this.look.to + mix(-15, 15, t);
    const z = 1.6 - 3.2 * t;
    const y = 2.4 + Math.sin(t * Math.PI) * 0.5;
    const turn = Math.atan2(3.2, 30);
    this.euler.set(Math.sin(t * 9) * 0.12, turn, 0);
    this.solids
      .at(SOLID.squad)
      .compose(this.v.set(x, y, z), this.q.setFromEuler(this.euler), this.one);
    for (const [i, color] of ['#ffd166', '#f4f7f5', '#ff7b5c'].entries()) {
      const [ax, az] = [
        [0.4, 0],
        [-0.5, 0.85],
        [-0.5, -0.85],
      ][i] as [number, number];
      this.effects.trail(
        x + Math.cos(turn) * ax + Math.sin(turn) * az,
        y,
        z + Math.cos(turn) * az - Math.sin(turn) * ax,
        color,
        0.14,
      );
    }
  }

  /** Now and then three gulls cross the water being looked at. */
  private drawGulls() {
    const t = (this.clock % 34) / 15;
    if (this.low || t >= 1) {
      this.solids.hide(SOLID.gulls);
      return;
    }
    const x = this.look.to + mix(15, -15, t);
    const z = 4 - 7 * t + Math.sin(t * 7) * 1.2;
    this.euler.set(Math.cos(t * 7) * 0.2, Math.PI - 0.24 + Math.cos(t * 7) * 0.25, 0);
    this.solids
      .at(SOLID.gulls)
      .compose(this.v.set(x, 2.6, z), this.q.setFromEuler(this.euler), this.one);
  }

  /** One still picture for the Hub's art (`?splash`): the player's fleet at sea, under fire. */
  stage() {
    this.staged = true;
    this.camera.clearViewOffset();
    this.camera.fov = 27;
    this.camera.position.set(-29.4, 6.8, 11.4);
    this.camera.lookAt(-19.7, 1.1, -0.8);
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
    this.rock = { x: -10.5, z: -9.5 };
    this.solids.at(SOLID.rock).makeTranslation(this.rock.x, 0, this.rock.z);
    this.explode('home', { x: 4, y: 7 }, null);
    this.splash('home', { x: 5, y: 5 });
    this.splash('home', { x: 9, y: 2 });
    const now = performance.now();
    for (let ms = 0; ms <= 300; ms += 20) this.draw(now + ms);
    this.pause(true);
  }

  /** What the last frame cost, for measuring. */
  get cost() {
    const { calls, triangles } = this.renderer.info.render;
    return { calls, triangles, ratio: this.ratio };
  }
}
