/**
 * The board in Three.js, after the approved prototype (#351): the printed board floating in
 * space, the Lots in their owners' colours, the tokens, the dice and the decks. `show` puts
 * everything where a view says; `roll`, `walk`, `jump`, `release` and `build` play the moves
 * between views, with the camera following what moves, and `fullSet`, `fall` and `victory` the
 * moments the whole table shouts at (#355).
 */

import type { BridgeGraphics } from '@xomdao/bridge';
import {
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  type BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Euler,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  QuadraticBezierCurve3,
  Quaternion,
  Raycaster,
  RingGeometry,
  Scene,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { AIRPORT_TILE, BOARD } from '../server/game/board.js';
import { cityRent, isFullSet, isMonopoly, stationRent } from '../server/game/economy.js';
import { HOTEL, type Lot, type View } from '../server/game/model.js';
import { TUNING } from '../server/game/tuning.js';
import { ambience } from './ambience.js';
import { Marquee } from './lights.js';
import {
  BUILD_LANDS,
  backOut,
  bounceOut,
  clamp01,
  DIE_LANDS,
  dieAt,
  dropAt,
  ease,
  hopAt,
  PICK_UP,
  Spring,
  smooth,
} from './motion.js';
import { Particles } from './particles.js';
import {
  cage,
  car,
  DIE,
  die,
  dieReach,
  godOfWealth,
  hotel,
  house,
  merged,
  once,
  plane,
  token,
  WINGTIPS,
} from './pieces.js';
import type { Change } from './present.js';
import {
  BAND,
  bandRect,
  CORNER,
  cardBack,
  LETTERS,
  type Mark,
  paintTile,
  placement,
  printBoard,
  SET_COLORS,
  SIDE,
} from './print.js';
import { isSpecial } from './special.js';

export const SEAT_COLORS = ['#e0553d', '#4a8fe0', '#e8c04a', '#58b368'] as const;

const PITCH = MathUtils.degToRad(56);
const FOV = 30;
/** How much of the screen the board may fill, per axis (NDC): the sides keep the player cards. */
const FIT = [0.62, 0.98] as const;
const PIECE_TOP = 0.8;
const BOARD_H = 0.22;
const GOLD = '#e6b422';
/** How much nearer the camera comes to a token it follows (0 stays, 1 is on it). */
const CLOSE = 0.32;

type JumpHow = Extract<Change, { kind: 'jump' }>['how'];

/** The colour of a line printed in the middle of the board. */
export type Tone = 'plain' | 'gold' | 'good' | 'bad';
const TONES: Record<Tone, string> = {
  plain: '#f4ecd8',
  gold: '#f6d77a',
  good: '#8fe39e',
  bad: '#ff6a4f',
};
/** The printed middle: between the decks and the dice, in board units and canvas pixels. */
const NOTICE = { w: 7.2, h: 2.9, z: -0.45, px: 200 } as const;

/** Deep space with stars, drawn in code. */
function spaceTexture() {
  const c = document.createElement('canvas');
  c.width = 1688;
  c.height = 780;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  const sky = ctx.createRadialGradient(844, 420, 60, 844, 420, 1000);
  sky.addColorStop(0, '#1b1838');
  sky.addColorStop(0.55, '#0c0b1e');
  sky.addColorStop(1, '#04040b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, c.width, c.height);
  for (const [x, y, r, color] of [
    [380, 180, 420, 'rgba(90, 60, 160, 0.16)'],
    [1350, 600, 380, 'rgba(40, 90, 150, 0.14)'],
  ] as const) {
    const haze = ctx.createRadialGradient(x, y, 0, x, y, r);
    haze.addColorStop(0, color);
    haze.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = haze;
    ctx.fillRect(0, 0, c.width, c.height);
  }
  for (let i = 0; i < 700; i++) {
    const x = Math.random() * c.width;
    const y = Math.random() * c.height;
    const big = Math.random() < 0.06;
    const r = big ? 1.4 + Math.random() * 1.4 : 0.4 + Math.random() * 0.9;
    const hue = [210, 45, 0, 260][Math.floor(Math.random() * 4)];
    ctx.fillStyle = `hsla(${hue} 80% 92% / ${0.35 + Math.random() * 0.65})`;
    if (big) {
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 8;
    }
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** A flat badge for a mark on a Lot: a disc with an icon drawn by `paint`. */
function badge(paint: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d') as CanvasRenderingContext2D;
  paint(ctx);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  return new MeshBasicMaterial({ map, transparent: true, depthWrite: false });
}

const FESTIVAL = badge((ctx) => {
  ctx.fillStyle = '#e6b422';
  ctx.beginPath();
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2;
    const r = k % 2 ? 44 : 62;
    ctx.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r);
  }
  ctx.fill();
  ctx.fillStyle = '#b0271e';
  ctx.beginPath();
  ctx.arc(64, 64, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff2c2';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('×2', 64, 67);
});

const BLACKOUT = badge((ctx) => {
  ctx.fillStyle = 'rgba(16, 16, 24, 0.92)';
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6b6f7a';
  ctx.beginPath();
  ctx.moveTo(72, 18);
  ctx.lineTo(36, 70);
  ctx.lineTo(60, 70);
  ctx.lineTo(52, 110);
  ctx.lineTo(90, 54);
  ctx.lineTo(66, 54);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#e0553d';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(26, 26);
  ctx.lineTo(102, 102);
  ctx.stroke();
});

/** The rotation that puts face `n` of a die up (BoxGeometry faces: 3, 4, 1, 6, 2, 5). */
const FACE_UP: Record<number, [number, number]> = {
  1: [0, 0],
  6: [Math.PI, 0],
  3: [0, Math.PI / 2],
  4: [0, -Math.PI / 2],
  2: [-Math.PI / 2, 0],
  5: [Math.PI / 2, 0],
};
const DIE_REST = [new Vector3(-0.75, 0, 1.9), new Vector3(0.8, 0, 2.25)] as const;

/** The buildings a Lot stands with: houses 1 to its Level, or the Hotel alone. */
const buildings = (lot: Lot | null) =>
  !lot ? [] : lot.level >= HOTEL ? [HOTEL] : Array.from({ length: lot.level }, (_, k) => k + 1);

/** A line printed in the middle of the board: `big` for the moments the table shouts at. */
export interface Line {
  title: string;
  sub?: string;
  tone?: Tone;
  big?: boolean;
  blink?: boolean;
}

/** How long a `say` shows, besides the line. */
type Say = Omit<Line, 'title' | 'blink'> & { ms?: number };

const RING = new RingGeometry(0.32, 0.42, 40);
/** A light running along a flight's aim. */
const DOT = new SphereGeometry(0.05, 10, 8);
const BEAM = new CylinderGeometry(0.34, 0.5, 4, 24, 1, true);
BEAM.translate(0, 2, 0);
const CONFETTI = ['#e0553d', '#4a8fe0', '#e8c04a', '#58b368', '#fff2c2', '#e6b422'];

interface Tween {
  start: number;
  ms: number;
  step: (k: number) => void;
  done: () => void;
  /** It moves something that casts a shadow. */
  casts: boolean;
}

/** How large a token stands: the turn player's a little larger. */
const TOKEN = { turn: 0.96, rest: 0.8 } as const;
/** Frames a second while only the icons and bulbs move. */
const IDLE_FPS = 30;
/** Busy frames slower than this on average (ms) make the board draw fewer pixels (`relieve`). */
const SLOW_MS = 26;
/** How many busy frames `relieve` averages. */
const SAMPLE = 45;

export class BoardView {
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 844 / 390, 4, 120);
  private readonly world = new Group();
  private readonly lots = new Group();
  private readonly marks = new Group();
  /** What only lives while a move plays: dust, trails, a sinking house, the Card drawn. */
  private readonly fx = new Group();
  private readonly sun: DirectionalLight;
  private readonly tokens: Group[] = [];
  private readonly cages: ReturnType<typeof cage>[] = [];
  private readonly dice: Mesh[];
  /** The dice cast no shadow: a soft dark patch under each, darkest on the board, fading as it rises. */
  private readonly contacts: Mesh[];
  private readonly glow: Mesh[] = [];
  private readonly tick: (t?: number, neon?: number, marks?: ReadonlyMap<number, Mark>) => void;
  /** Per Tile whose price reads differently now (`prices`): its face printed again, laid over the board. */
  private readonly strikes = new Map<number, Mesh>();
  /** The Tiles whose price the player sees crossed out for a 0 under Miễn thuê. */
  private struck: ReadonlySet<number> = new Set();
  /** Per owned Lot, how its price reads from the Lots shown (`showLots`): what it charges. */
  private owned = new Map<number, Mark>();
  /** How each Tile's price reads now, from `struck` and `owned`. */
  private prices: ReadonlyMap<number, Mark> = new Map();
  private readonly tweens: Tween[] = [];
  /** Shader programs held for the whole session (`keepPrograms`). */
  private readonly kept = new Set<object>();
  /** Resolves once the shaders are built (`warmUp`): the Game says it is ready after that. */
  readonly warm: Promise<void>;
  /** The shaders are built: until then nothing is drawn, so the first frame cannot stall. */
  private warmed = false;
  private readonly ray = new Raycaster();
  private readonly ground = new Plane(new Vector3(0, 1, 0), -BOARD_H);
  /** Where each seat's token stands, `null` when it is off the board. */
  private spots: (number | null)[] = [];
  private picking: number[] = [];
  /** Tiles picked for a sale: a steady gold glow and their tags. */
  private chosen: number[] = [];
  /** The Tile a flight is aimed at under the mouse (`aim`): lit, with an arc to it from Sân bay. */
  private aimed: number | null = null;
  private readonly route = new Group();
  private routePath: QuadraticBezierCurve3 | null = null;
  private readonly routeDots: Mesh[] = [];
  /** The arrows bobbing over the Tiles to pick for a sale, and the tags over those picked. */
  private readonly pointers = new Group();
  private arrows: Sprite[] = [];
  private paused = false;
  /** Bumped by `stop`: a walk under way gives up. */
  private generation = 0;
  private low = false;
  /** Each seat's Thần tài, sitting in a corner of the board while they hold the Effect. */
  private readonly gods = new Map<number, Group>();
  /** The turn of the view on the board, whose player a Kẹt xe taxi parks for. */
  private turnShown = 0;
  /** A Kẹt xe roll's taxi, parked on the board until `seat`'s turn is over. */
  private parked: { taxi: Group; seat: number } | null = null;
  /** Until when (ms) Xuất phát's arrow blinks neon, while it pays (`payday`). */
  private neonUntil = 0;
  private wasLit = false;
  /** Whether the camera follows what moves (the player's preference). */
  private following = true;
  /** How fast moves play (1 is normal, lower is faster): the camera and dust keep up with it. */
  private pace = 1;
  private size: [number, number] = [844, 390];
  /** The camera's place over the whole board, and what it looks at from there. */
  private readonly home = { pos: new Vector3(), target: new Vector3() };
  /** The token the camera follows, and how far it has come towards it (0 to 1). */
  private focus: Object3D | null = null;
  private readonly zoom = new Spring();
  private readonly look = [new Spring(), new Spring()] as const;
  private lastFrame = 0;
  /** Dust, confetti and sparks, all in one draw call (`particles.ts`). */
  private readonly particles = new Particles(BOARD_H + 0.02);
  /** Something that casts a shadow moved: the shadow map is drawn again with the next frame. */
  private shaded = true;
  /** Per seat, bumped by every move of its token: an older glide lets go of it. */
  private readonly moving: number[] = [];
  /** A ring pulsing under the turn player's token. */
  private readonly halo: Mesh<RingGeometry, MeshBasicMaterial>;
  /** The dice rattle in the hand, a roll asked for but not here yet. */
  private rattling = false;
  /** What the dice show at rest. */
  private values: number[] = [3, 4];
  /** The share of the full pixel ratio drawn, lowered on a slow GPU (`relieve`). */
  private sharpness = 1;
  private readonly load = { frames: 0, ms: 0, before: 0, settled: false };
  /** How far the camera still is from home as a Match opens (`intro`). */
  private arriving = 0;
  /** The marquee bulbs round the board's rim (`lights.ts`), which the big moments take over. */
  private readonly marquee = new Marquee(halo());
  /** The middle of the board, where events are printed (`say`). */
  private readonly notice: Mesh<PlaneGeometry, MeshBasicMaterial>;
  private readonly noticeInk: CanvasRenderingContext2D;
  /** Bumped by every `say`: an older line stops fading itself. */
  private saying = 0;
  /** A `say` is showing. */
  private speaking = false;
  /** What `status` keeps printed between `say`s. */
  private standing: Line | null = null;
  /** The dice hop, waiting for a tap. */
  private inviting = false;
  /** The plane that flies from Sân bay, hidden between flights. */
  private readonly aircraft = plane();
  /** The camera shakes until `until` (performance.now ms), fading over its last `ms`. */
  private shaking = { until: 0, strength: 0, ms: 320 };
  /** The last frame shook, so this one puts the camera back. */
  private shook = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true });
    const r = this.renderer;
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    const anisotropy = r.capabilities.getMaxAnisotropy();

    this.scene.background = spaceTexture();
    this.scene.add(new HemisphereLight('#f2f0ff', '#2a2450', 1.0));
    this.scene.add(new AmbientLight('#ffffff', 0.15));
    const sun = new DirectionalLight('#ffe8c8', 2.4);
    this.sun = sun;
    sun.position.set(-6, 14, 8);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = sun.shadow.camera.bottom = -10;
    sun.shadow.camera.right = sun.shadow.camera.top = 10;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    this.scene.add(sun);
    this.scene.add(this.world);
    this.marquee.setHeight(BOARD_H);

    const base = new Mesh(
      new BoxGeometry(SIDE + 0.4, BOARD_H, SIDE + 0.4),
      new MeshStandardMaterial({
        color: '#232036',
        roughness: 0.4,
        metalness: 0.3,
        polygonOffset: true,
        polygonOffsetFactor: 1,
        polygonOffsetUnits: 2,
      }),
    );
    base.position.y = BOARD_H / 2;
    base.castShadow = base.receiveShadow = true;
    const printed = new CanvasTexture(printBoard(printScale(), false));
    printed.colorSpace = SRGBColorSpace;
    printed.anisotropy = anisotropy;
    const top = new Mesh(
      new PlaneGeometry(SIDE, SIDE),
      new MeshStandardMaterial({ roughness: 0.85, map: printed }),
    );
    top.rotation.x = -Math.PI / 2;
    top.position.y = BOARD_H + 0.001;
    top.receiveShadow = true;
    this.aircraft.scale.setScalar(1.6);
    this.aircraft.visible = false;
    const ink = document.createElement('canvas');
    ink.width = NOTICE.w * NOTICE.px;
    ink.height = NOTICE.h * NOTICE.px;
    this.noticeInk = ink.getContext('2d') as CanvasRenderingContext2D;
    const inkMap = new CanvasTexture(ink);
    inkMap.colorSpace = SRGBColorSpace;
    inkMap.anisotropy = anisotropy;
    this.notice = new Mesh(
      new PlaneGeometry(NOTICE.w, NOTICE.h),
      new MeshBasicMaterial({ map: inkMap, transparent: true, depthWrite: false, opacity: 0 }),
    );
    this.notice.rotation.x = -Math.PI / 2;
    this.notice.position.set(0, BOARD_H + 0.006, NOTICE.z);
    this.notice.renderOrder = 3;
    this.world.add(
      base,
      top,
      this.route,
      this.marquee.group,
      this.pointers,
      this.notice,
      this.lots,
      this.marks,
      this.fx,
      this.aircraft,
      this.particles.points,
    );
    this.halo = new Mesh(
      new RingGeometry(0.25, 0.3, 40),
      new MeshBasicMaterial({ transparent: true, depthWrite: false }),
    );
    this.halo.rotation.x = -Math.PI / 2;
    this.halo.renderOrder = 4;
    this.halo.visible = false;
    this.world.add(this.halo);

    for (const [x, kind, turn] of [
      [-1.6, 'chance', 0.12],
      [1.6, 'chest', -0.1],
    ] as const) {
      const back = new CanvasTexture(cardBack(kind));
      back.colorSpace = SRGBColorSpace;
      back.anisotropy = anisotropy;
      const deck = new Mesh(
        new BoxGeometry(1.5, 0.12, 1.0),
        new MeshStandardMaterial({ color: '#f5efe0' }),
      );
      const cover = new Mesh(
        new PlaneGeometry(1.5, 1.0),
        new MeshStandardMaterial({ map: back, roughness: 0.5 }),
      );
      cover.rotation.x = -Math.PI / 2;
      cover.position.y = 0.061;
      deck.add(cover);
      deck.position.set(x, BOARD_H + 0.06, -2.4);
      deck.rotation.y = turn;
      deck.castShadow = true;
      this.world.add(deck);
    }

    BOARD.forEach((_, i) => {
      const p = placement(i);
      const g = flat(p.w - 0.04, p.h - 0.04, '#ffffff', 0);
      g.position.copy(at(p.x + p.w / 2, p.y + p.h / 2, 0.02));
      g.renderOrder = 2;
      this.glow.push(g);
      this.world.add(g);
    });

    this.dice = DIE_REST.map((rest) => {
      const d = die();
      d.castShadow = false;
      d.position.set(rest.x, BOARD_H + DIE / 2, rest.z);
      this.world.add(d);
      return d;
    });
    this.setDice([3, 4]);
    const soft = new CanvasTexture(contactShadow());
    this.contacts = this.dice.map(() => {
      const c = new Mesh(
        new PlaneGeometry(DIE * 1.45, DIE * 1.45),
        new MeshBasicMaterial({
          map: soft,
          color: '#000000',
          transparent: true,
          depthWrite: false,
        }),
      );
      c.rotation.x = -Math.PI / 2;
      c.renderOrder = 1;
      this.world.add(c);
      return c;
    });

    this.tick = ambience(this.world, at, anisotropy);
    this.warm = this.warmUp();
    r.setAnimationLoop((ms) => this.frame(ms));
  }

  /**
   * Builds the board's shaders and those the moments use (sparks, rings, beams, sprites) off the
   * main thread where the GPU allows, so neither the first frame nor the first moment of each kind
   * freezes the screen; `keepPrograms` then holds them. Resolves when they are built.
   */
  private warmUp() {
    const map = new CanvasTexture(document.createElement('canvas'));
    const plane = new PlaneGeometry(0.01, 0.01);
    const soft = { transparent: true, depthWrite: false };
    const materials = [
      new MeshBasicMaterial({ ...soft }),
      new MeshBasicMaterial({ ...soft, side: DoubleSide }),
      new MeshBasicMaterial({ ...soft, blending: AdditiveBlending, side: DoubleSide }),
      new MeshBasicMaterial({ ...soft, map }),
      new SpriteMaterial({ map, transparent: true, depthTest: false }),
      new SpriteMaterial({ map, depthTest: false }),
    ];
    const warm = new Group();
    for (const m of materials)
      warm.add(m instanceof SpriteMaterial ? new Sprite(m) : new Mesh(plane, m));
    this.scene.add(warm);
    return this.renderer
      .compileAsync(this.scene, this.camera)
      .then(
        () => undefined,
        () => undefined,
      )
      .finally(() => {
        this.warmed = true;
        this.keepPrograms();
        this.scene.remove(warm);
        for (const m of materials) m.dispose();
        plane.dispose();
        map.dispose();
      });
  }

  /**
   * Holds every shader program built so far. three.js frees a program with the last material that
   * uses it, and a moment's materials go when it ends, so the next moment had to compile it again:
   * up to 1.5 s frozen on some GPUs.
   */
  private keepPrograms() {
    for (const program of this.renderer.info.programs ?? []) {
      if (this.kept.has(program)) continue;
      this.kept.add(program);
      program.usedTimes++;
    }
  }

  resize(w: number, h: number) {
    this.size = [w, h];
    this.sizeUp();
    this.camera.aspect = w / h;
    this.frameCamera();
  }

  /** The canvas' pixels: full, fewer on a slow GPU, and one per CSS pixel on low graphics. */
  private sizeUp() {
    const [w, h] = this.size;
    const full = Math.min(window.devicePixelRatio, 2);
    const ratio = this.low ? 1 : Math.max(Math.min(1, full), full * this.sharpness);
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(w, h, false);
    this.particles.setScale((h * ratio) / (2 * Math.tan(MathUtils.degToRad(FOV) / 2)));
  }

  /**
   * Counts a busy frame of `ms`: when they run slow, draws fewer pixels, a step at a time. A step
   * that did not help (the screen itself is slow) is taken back, and it stops trying.
   */
  private relieve(ms: number) {
    const { load } = this;
    if (load.settled || this.low || ms > 250) return;
    load.ms += ms;
    if (++load.frames < SAMPLE) return;
    const average = load.ms / load.frames;
    load.frames = load.ms = 0;
    if (load.before > 0 && average > load.before * 0.9) {
      this.sharpness = Math.min(1, this.sharpness / 0.8);
      load.settled = true;
    } else if (average > SLOW_MS && this.sharpness * Math.min(window.devicePixelRatio, 2) > 1) {
      this.sharpness *= 0.8;
      load.before = average;
    } else {
      load.before = 0;
      return;
    }
    this.sizeUp();
  }

  /** Stops drawing while the Hub's tab is hidden; what was moving ends where it was going. */
  pause(paused: boolean) {
    this.paused = paused;
    if (paused) this.finish(true);
  }

  /** Drops every move under way, where it stands; the next `show` puts things right. */
  stop() {
    this.generation++;
    this.finish(false);
    clear(this.fx);
    this.particles.clear();
    this.parked = null;
    this.rattling = false;
    this.arriving = 0;
    this.shaded = true;
    this.marquee.stop();
    this.aircraft.visible = false;
    this.shaking.until = 0;
    this.saying++;
    this.speaking = false;
    this.standing = null;
    this.notice.material.opacity = 0;
    this.focus = null;
    this.zoom.set(0);
    this.camera.position.copy(this.home.pos);
    this.camera.lookAt(this.home.target);
  }

  /**
   * `low`: no shadows, a pixel ratio of 1, the special Tiles' icons at rest, no dust or trails, a
   * still glow on the Tiles to pick and a camera that stays over the whole board.
   */
  setGraphics(level: BridgeGraphics) {
    const low = level === 'low';
    if (low === this.low) return;
    this.low = low;
    this.sun.castShadow = !low;
    this.marquee.group.visible = !low;
    this.shaded = true;
    this.sizeUp();
    if (low) this.tick();
  }

  /** Off: the camera stays over the whole board, as on low graphics. */
  setFollowing(on: boolean) {
    this.following = on;
  }

  setPace(pace: number) {
    this.pace = pace;
  }

  /**
   * Lots that charge nothing now (a jailed owner's, or everyone else's under Miễn thuê): the
   * price on each of `tiles` crossed out in red with a green 0 beside it, like a discount; an
   * empty list prints them as they are.
   */
  rentFree(tiles: readonly number[]) {
    this.struck = new Set(tiles);
    this.remark();
  }

  /** Reprints the faces whose price reads differently from `struck` and `owned`. */
  private remark() {
    const next = new Map<number, Mark>();
    for (const [i, mark] of this.owned) next.set(i, { ...mark });
    for (const i of this.struck) next.set(i, { ...next.get(i), struck: true });
    const key = (m?: Mark) => (m ? [m.struck, m.rent, m.rate, m.times, m.boosted].join('|') : '');
    const changed = [...new Set([...this.prices.keys(), ...next.keys()])].filter(
      (i) => key(this.prices.get(i)) !== key(next.get(i)),
    );
    if (changed.length === 0) return;
    this.prices = next;
    for (const i of changed) {
      const kind = BOARD[i]?.kind;
      if (!kind || isSpecial(kind) || kind === 'utility') continue;
      const old = this.strikes.get(i);
      if (old) {
        drop(this.world, old);
        (old.material as MeshStandardMaterial).map?.dispose();
        this.strikes.delete(i);
      }
      const mark = next.get(i);
      if (mark) this.strikes.set(i, this.strikeFace(i, mark));
    }
    this.tick(undefined, 0, next);
  }

  /**
   * Tile `i` printed again with its price read as `mark`, laid just over the board: a small
   * texture, where repainting the whole printed board stalled the screen.
   */
  private strikeFace(i: number, mark: Mark) {
    const p = placement(i);
    const px = 160;
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(p.w * px);
    canvas.height = Math.ceil(p.h * px);
    paintTile(canvas.getContext('2d') as CanvasRenderingContext2D, i, px, undefined, 0, mark);
    const map = new CanvasTexture(canvas);
    map.colorSpace = SRGBColorSpace;
    const face = new Mesh(
      new PlaneGeometry(p.w, p.h),
      new MeshStandardMaterial({
        map,
        roughness: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    );
    face.rotation.x = -Math.PI / 2;
    face.position.copy(at(p.x + p.w / 2, p.y + p.h / 2, 0.002));
    face.receiveShadow = true;
    this.world.add(face);
    return face;
  }

  /** A Quiz answered right: the rim's bulbs celebrate (`Marquee`). */
  cheer(ms = 2400) {
    this.marquee.play({ kind: 'quiz', ms: ms * this.pace });
  }

  /** The camera follows `seat`'s token, or goes back over the whole board. */
  follow(seat: number | null) {
    this.focus = seat === null ? null : (this.tokens[seat] ?? null);
  }

  private finish(land: boolean) {
    for (const tw of this.tweens.splice(0)) {
      if (land) tw.step(1);
      tw.done();
    }
  }

  /** Puts everything where `view` says, at once. */
  show(view: View) {
    this.turnShown = view.turn;
    this.seatGods(view);
    if (this.parked && this.parked.seat !== view.turn) this.leaveParked();
    this.showLots(view);
    this.spots = view.players.map((p) => (p.bankrupt ? null : p.tile));
    while (this.tokens.length < view.players.length) {
      const t = token(SEAT_COLORS[this.tokens.length] as string);
      const bars = cage();
      t.add(bars.group);
      this.tokens.push(t);
      this.cages.push(bars);
      this.world.add(t);
    }
    this.cages.forEach(({ group, iron }, seat) => {
      const p = view.players[seat];
      group.visible = !!p?.jailed && !p.bankrupt;
      group.position.y = 0;
      iron.opacity = 1;
    });
    this.placeTokens();
    if (view.dice) this.setDice(view.dice);
  }

  /** Redraws the Lots, their marks and Levels from `view`. */
  showLots(view: View) {
    this.shaded = true;
    clear(this.lots);
    clear(this.marks);
    const owned = new Map<number, Mark>();
    view.lots.forEach((lot, i) => {
      if (!lot) return;
      const g = lotPieces(i, lot.owner, lot.level, isFullSet(view, i) || isMonopoly(view, i));
      g.userData.tile = i;
      this.lots.add(g);
      owned.set(i, rentMark(view, i));
    });
    this.owned = owned;
    this.remark();
    for (const [tile, material] of [
      [view.festival, FESTIVAL],
      [view.blackout?.tile ?? null, BLACKOUT],
    ] as const) {
      if (tile === null) continue;
      const p = placement(tile);
      const m = new Mesh(new PlaneGeometry(0.62, 0.62), material);
      m.rotation.x = -Math.PI / 2;
      const off = BOARD[tile]?.kind === 'city' ? BAND / 2 : 0;
      m.position.copy(at(p.x + p.w / 2 - p.inward.x * off, p.y + p.h / 2 - p.inward.y * off, 0.03));
      m.renderOrder = 3;
      this.marks.add(m);
    }
  }

  /**
   * Plays a Lot's change once `showLots` drew how it ends: the houses or Hotel it gained rise, the
   * ones it lost sink, a bought Lot pops in, and one given back shrinks away. A Lot Taken over is
   * snatched (`takeOver`); a new Hotel rises slower in a beam of light. The camera comes nearer while
   * a building rises.
   */
  build(tile: number, was: Lot | null, now: Lot | null, ms = 600) {
    const g = this.lots.children.find((c) => c.userData.tile === tile);
    if (g && was && now && was.owner !== now.owner)
      return this.takeOver(g, tile, was, now, ms * 1.6);
    const jobs: Promise<void>[] = [];
    const kept = !!was && !!now && was.owner === now.owner;
    const had = buildings(was);
    const has = buildings(now);
    const topped = has.includes(HOTEL) && !had.includes(HOTEL);
    if (topped) ms *= 1.5;
    if (g && !kept) {
      jobs.push(this.popIn(g, Math.round(ms * 0.6)));
      if (!was && now) this.claim(tile, SEAT_COLORS[now.owner] as string, ms);
    }
    if (g && kept && has.length > 1 && had.length !== has.length)
      jobs.push(this.shuffle(g, tile, had.length, ms * 0.3));
    const grew = !was || (kept && (now?.level ?? 0) > was.level);
    if (g && grew) {
      const rising = g.children.filter(
        (c) => has.includes(c.userData.building) && !(kept && had.includes(c.userData.building)),
      );
      if (rising.length > 0 && topped) this.focus = g;
      rising.forEach((b, k) => {
        jobs.push(this.rise(b, k * Math.round(ms * 0.18), ms, topped));
      });
      if (topped && now) {
        const where = g.getWorldPosition(new Vector3());
        const mine = this.generation;
        this.wait(ms * BUILD_LANDS).then(() => {
          if (mine !== this.generation) return;
          this.celebrate(where, SEAT_COLORS[now.owner] as string, ms * 1.4);
          this.shake(0.1, 360);
        });
        jobs.push(this.wait(ms * 1.2));
      }
    }
    if (was && (!now || kept)) {
      const ghost = lotPieces(tile, was.owner, was.level, false);
      const lost = (c: Object3D) =>
        had.includes(c.userData.building) && !has.includes(c.userData.building);
      if (now) for (const c of [...ghost.children]) if (!lost(c)) ghost.remove(c);
      if (ghost.children.length > 0) {
        this.fx.add(ghost);
        jobs.push(this.sink(ghost, !now, ms));
      }
    }
    return Promise.all(jobs).then(() => {
      if (g && this.focus === g) this.focus = null;
    });
  }

  /**
   * A Takeover: the old owner's houses are yanked up off the Tile and spun round, and come down in
   * the taker's colour with a flash of it over the Tile; the tint and strip spread out under them.
   */
  private async takeOver(g: Object3D, tile: number, was: Lot, now: Lot, ms: number) {
    const mine = this.generation;
    const ghost = lotPieces(tile, was.owner, was.level, false);
    this.fx.add(ghost);
    g.visible = false;
    this.focus = g;
    const lift = 0.95;
    /** How much larger the houses grow while in the air. */
    const grow = 0.6;
    const parts = (o: Object3D) => o.children.filter((c) => c.userData.building);
    const flats = (o: Object3D) => o.children.filter((c) => !c.userData.building);
    await this.tween(ms * 0.42, (u) => {
      const up = Math.sin((u * Math.PI) / 2) * lift;
      parts(ghost).forEach((b, k) => {
        const s = b.userData.scale as number;
        b.scale.setScalar(s * (1 + Math.sin((u * Math.PI) / 2) * grow));
        b.position.y = up;
        b.rotation.y = u * u * Math.PI * 1.5 + k * 0.2;
        b.rotation.z = Math.sin(u * 30 + k) * 0.12 * (1 - u);
      });
      for (const f of flats(ghost)) f.visible = Math.sin(u * 40) > -0.2 || u < 0.3;
    });
    this.fx.remove(ghost);
    if (mine !== this.generation) return;
    g.visible = true;
    const where = g.getWorldPosition(new Vector3());
    this.flash(tile, SEAT_COLORS[now.owner] as string, ms * 0.5);
    const landed = parts(g).map((b) => ({ b, y: b.position.y, turn: b.rotation.y }));
    const spread = flats(g);
    let slammed = false;
    await this.tween(ms * 0.58, (u) => {
      const k = bounceOut(Math.min(1, u * 1.25));
      for (const { b, y, turn } of landed) {
        b.scale.setScalar((b.userData.scale as number) * (1 + (1 - k) * grow));
        b.position.y = y + (1 - k) * lift;
        b.rotation.y = turn + (1 - Math.min(1, u * 1.6)) * Math.PI;
      }
      for (const f of spread) f.scale.setScalar(Math.max(0.01, ease(Math.min(1, u * 1.8))));
      if (!slammed && u * 1.25 >= 0.36) {
        slammed = true;
        this.puff(where, 12, 520);
        this.shake(0.07, 280);
      }
    });
    if (this.focus === g) this.focus = null;
  }

  /** A Lot just bought: its Tile lights in the buyer's `color` with a ring and sparks of it. */
  private claim(tile: number, color: string, ms: number) {
    const p = placement(tile);
    const where = at(p.x + p.w / 2, p.y + p.h / 2);
    this.flash(tile, color, ms * 0.7);
    this.ring(where, color, ms * 0.7, 2.6);
    this.sparks(where, 10, [color, GOLD, '#fff2c2'], ms * 0.8, 1.3);
  }

  /** A ring of `color` running out from `where` along the board, to `size` times its own. */
  private ring(where: Vector3, color: string, ms: number, size: number) {
    if (this.paused) return Promise.resolve();
    const material = new MeshBasicMaterial({ color, transparent: true, depthWrite: false });
    const ring = new Mesh(RING, material);
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(where.x, BOARD_H + 0.03, where.z);
    ring.renderOrder = 4;
    this.fx.add(ring);
    return this.tween(
      ms,
      (u) => {
        ring.scale.setScalar(0.4 + ease(u) * size);
        material.opacity = 0.9 * (1 - u) ** 1.4;
      },
      false,
    ).then(() => {
      this.fx.remove(ring);
      material.dispose();
    });
  }

  /** Slides the `had` houses a City keeps from where they stood to their places beside the new ones. */
  private shuffle(g: Object3D, tile: number, had: number, ms: number) {
    const axis = placement(tile).inward.x === 0 ? 'x' : 'z';
    const kept = g.children.filter((c) => (c.userData.building ?? 9) <= had);
    const now = g.children.filter((c) => c.userData.building).length;
    const off = ((now - had) / 2) * HOUSE_STEP;
    const ends = kept.map((c) => c.position[axis]);
    return this.tween(ms, (u) => {
      for (const [k, c] of kept.entries())
        c.position[axis] = (ends[k] as number) + off * (1 - smooth(u));
    });
  }

  /** A sheet of `color` light over a Tile that fades. */
  private flash(tile: number, color: string, ms: number, strength = 0.9) {
    const p = placement(tile);
    const m = flat(p.w, p.h, color, strength);
    const material = m.material as MeshBasicMaterial;
    material.blending = AdditiveBlending;
    m.position.copy(at(p.x + p.w / 2, p.y + p.h / 2, 0.05));
    m.renderOrder = 4;
    this.fx.add(m);
    return this.tween(
      ms,
      (u) => {
        material.opacity = strength * (1 - u) ** 2;
      },
      false,
    ).then(() => {
      this.fx.remove(m);
      material.dispose();
    });
  }

  /** A beam of light, a ring and gold sparks from `where`; a ring alone on low graphics. */
  private celebrate(where: Vector3, color: string, ms: number) {
    if (this.paused) return;
    this.ring(where, GOLD, ms * 0.6, 3.6);
    if (this.low) return;
    const light = new MeshBasicMaterial({
      color,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    });
    const beam = new Mesh(BEAM, light);
    beam.position.set(where.x, BOARD_H, where.z);
    this.fx.add(beam);
    this.tween(
      ms,
      (u) => {
        beam.scale.set(1 - u * 0.4, Math.min(1, u * 4), 1 - u * 0.4);
        light.opacity = 0.55 * Math.min(1, u * 5) * (1 - u);
      },
      false,
    ).then(() => {
      this.fx.remove(beam);
      light.dispose();
    });
    this.sparks(where, 26, [GOLD, '#fff2c2', color], ms);
  }

  /**
   * Xuất phát pays `amount`: its Tile flashes gold, sparks burst off it and "+amount" floats up from
   * it, whether a token lands there or passes.
   */
  payday(amount: number, ms = 1800) {
    ms *= this.pace;
    this.neonUntil = performance.now() + ms;
    const p = placement(0);
    const where = at(p.x + p.w / 2, p.y + p.h / 2);
    this.flash(0, GOLD, ms * 0.4);
    this.sparks(where, 18, [GOLD, '#fff2c2', '#58b368'], ms * 0.7, 1.8);
    this.floatText(where, `+${amount.toLocaleString('vi-VN')}`, true, ms);
  }

  /**
   * A Card that counts houses and Hotels (Du lịch, Sửa nhà, Thuế Khách sạn) touches each of
   * `tiles` at once: it flashes, throws up sparks (gold and green when `good`, red brick dust
   * when not) and its share of the amount, `text`, floats up from it.
   */
  levy(tiles: { tile: number; text: string }[], good: boolean, ms = 1600) {
    ms *= this.pace;
    for (const { tile, text } of tiles) {
      const p = placement(tile);
      const where = at(p.x + p.w / 2, p.y + p.h / 2);
      this.flash(tile, good ? GOLD : '#e0553d', ms * 0.4);
      this.sparks(
        where,
        12,
        good ? [GOLD, '#fff2c2', '#58b368'] : ['#e0553d', '#8a8f9c', '#c46a3a'],
        ms * 0.6,
        good ? 1.6 : 1.1,
      );
      this.floatText(where, text, good, ms, 0.8);
    }
  }

  /**
   * Phí bảo trì: a hammer swings down on each of `tiles` three times at once, a puff of dust and
   * smoke at every knock, then the Lot's share, `text`, floats up red.
   */
  async knock(tiles: { tile: number; text: string }[], ms = 1300) {
    ms *= this.pace;
    const knocks = 3;
    const jobs = tiles.map(async ({ tile, text }, n) => {
      const p = placement(tile);
      const where = at(p.x + p.w / 2, p.y + p.h / 2);
      const material = new SpriteMaterial({ map: HAMMER, transparent: true, depthTest: false });
      const hammer = new Sprite(material);
      hammer.center.set(0.5, 0.08);
      hammer.scale.set(0.9, 0.9, 1);
      hammer.renderOrder = 9;
      hammer.position.set(where.x + 0.25, BOARD_H + 0.05, where.z);
      this.fx.add(hammer);
      let struck = 0;
      await this.wait(n * 40);
      await this.tween(ms, (u) => {
        const beat = u * knocks;
        const k = beat % 1;
        material.rotation = k < 0.6 ? 0.2 + (k / 0.6) * 0.9 : 1.1 - ((k - 0.6) / 0.4) * 1.3;
        material.opacity = u > 0.9 ? (1 - u) * 10 : Math.min(1, u * 8);
        if (Math.floor(beat + 0.4) > struck && struck < knocks) {
          struck++;
          this.puff(new Vector3(where.x, BOARD_H, where.z), 6, 420);
          this.sparks(where, 5, ['#8a8f9c', '#b9a58a', '#5a5e68'], 500, 0.7);
          if (struck === knocks) this.flash(tile, '#e0553d', 300 * this.pace);
        }
      });
      this.fx.remove(hammer);
      material.dispose();
      this.floatText(where, text, false, ms * 1.1, 0.8);
    });
    await Promise.all(jobs);
  }

  /**
   * Lãi tiết kiệm: a little hoard of gold pops up in the middle of the board; returns where it
   * shows on the screen (CSS pixels) for the money to fly out of, and takes it away after `ms`.
   */
  vault(ms = 2200) {
    ms *= this.pace;
    const g = hoard();
    const where = new Vector3(0, BOARD_H, 0.4);
    g.position.copy(where);
    g.scale.setScalar(0.001);
    this.fx.add(g);
    this.sparks(where, 16, [GOLD, '#fff2c2'], 700 * this.pace, 1.6);
    this.tween(ms, (u) => {
      const grow = u < 0.18 ? backOut(u / 0.18) : u > 0.85 ? 1 - (u - 0.85) / 0.15 : 1;
      g.scale.setScalar(Math.max(0.001, grow));
      g.rotation.y = u * 0.8;
    }).then(() => drop(this.fx, g));
    const p = where
      .clone()
      .setY(BOARD_H + 0.5)
      .project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: rect.left + ((p.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - p.y) / 2) * rect.height,
    };
  }

  /** `text` pops up over `where` and floats away: gold when `good`, red when not; `size` scales it and `rise` is how far it goes. */
  private floatText(
    where: Vector3,
    text: string,
    good: boolean,
    ms: number,
    size = 1,
    rise = 1.3 * size,
  ) {
    const c = document.createElement('canvas');
    c.width = 320;
    c.height = 120;
    const ctx = c.getContext('2d') as CanvasRenderingContext2D;
    ctx.font = '900 92px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 14;
    ctx.strokeStyle = good ? '#3a2606' : '#3a0a06';
    ctx.strokeText(text, 160, 62);
    const fill = ctx.createLinearGradient(0, 20, 0, 104);
    fill.addColorStop(0, good ? '#fff2c2' : '#ffd0c4');
    fill.addColorStop(1, good ? GOLD : '#e0553d');
    ctx.fillStyle = fill;
    ctx.fillText(text, 160, 62);
    const map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace;
    const material = new SpriteMaterial({ map, transparent: true, depthTest: false });
    const label = new Sprite(material);
    label.renderOrder = 10;
    this.fx.add(label);
    this.tween(
      ms,
      (u) => {
        const pop = u < 0.2 ? Math.max(0.01, backOut(u / 0.2)) : 1;
        label.scale.set(1.5 * pop * size, 0.56 * pop * size, 1);
        label.position.set(where.x, BOARD_H + 0.5 + ease(u) * rise, where.z);
        material.opacity = u < 0.7 ? 1 : (1 - u) / 0.3;
      },
      false,
    ).then(() => {
      this.fx.remove(label);
      material.dispose();
      map.dispose();
    });
  }

  /** `n` scraps in `colors` shot up from `where` that tumble, fall and bounce, among glowing sparks. */
  private sparks(where: Vector3, n: number, colors: readonly string[], ms: number, up = 2.2) {
    if (this.low || this.paused) return;
    /** Seconds up and back down, and the pull and push that make it so. */
    const life = ms / 1000;
    const gravity = (up * 7) / life ** 2;
    const from = where.clone().setY(BOARD_H + 0.1);
    for (let k = 0; k < Math.round(n * 1.7); k++) {
      const glows = k >= n;
      const a = Math.random() * Math.PI * 2;
      const out = (0.4 + Math.random() * 1.2) / life;
      this.particles.add(from, {
        shape: glows ? 'glow' : 'scrap',
        color: colors[k % colors.length] as string,
        size: glows ? 0.16 + Math.random() * 0.16 : 0.12 + Math.random() * 0.06,
        grow: glows ? 0.4 : 1,
        ms: ms * (0.7 + Math.random() * 0.5) * (glows ? 0.7 : 1),
        out: {
          x: Math.cos(a) * out,
          y: (gravity * life * (0.6 + Math.random() * 0.45)) / 2,
          z: Math.sin(a) * out,
        },
        gravity,
        drag: 0.8 / life,
      });
    }
  }

  /**
   * A Full set: its Tiles light up one after another in the owner's colour, then all three flash
   * gold together and throw up sparks, while the rim's bulbs play along (`Marquee`). The camera comes over the middle one, or stays back over
   * the whole board when `whole` (Tiles round it, as the four bến xe).
   */
  async fullSet(tiles: number[], seat: number, ms = 1400, whole = false) {
    const color = SEAT_COLORS[seat] as string;
    const first = BOARD[tiles[0] ?? 0];
    if (first?.kind === 'city')
      this.marquee.play({
        kind: 'set',
        tiles,
        color: SET_COLORS[first.set],
        step: ms * 0.18,
        ms: ms * 1.6,
      });
    else if (first?.kind === 'station' || first?.kind === 'utility')
      this.marquee.play({
        kind: first.kind === 'station' ? 'transport' : 'utility',
        ms: Math.max(ms * 1.3, 2600 * this.pace),
      });
    const middle = tiles[Math.floor(tiles.length / 2)] as number;
    const p = placement(middle);
    const marker = new Group();
    marker.position.copy(at(p.x + p.w / 2, p.y + p.h / 2));
    this.fx.add(marker);
    this.focus = whole ? null : marker;
    const mine = this.generation;
    const step = ms * 0.18;
    await Promise.all(
      tiles.map((tile, k) =>
        this.wait(step * k).then(() =>
          mine === this.generation ? this.flash(tile, color, ms * 0.45) : undefined,
        ),
      ),
    );
    if (mine !== this.generation) return;
    await Promise.all(
      tiles.map((tile) => {
        const q = placement(tile);
        this.sparks(at(q.x + q.w / 2, q.y + q.h / 2), 10, [GOLD, '#fff2c2', color], ms * 0.6, 1.4);
        return this.flash(tile, GOLD, ms * 0.4);
      }),
    );
    this.fx.remove(marker);
  }

  /**
   * Bankruptcy, over the whole board: the token's Tile flashes red and the token topples and sinks
   * into it, then the Lots it owned, `lots`, flash and crumble one after another. The camera
   * shakes.
   */
  async fall(seat: number, lots: { tile: number; lot: Lot }[], ms = 1600) {
    const t = this.tokens[seat];
    const bars = this.cages[seat];
    if (bars) bars.group.visible = false;
    this.focus = null;
    const mine = this.generation;
    const stood = this.spots[seat];
    if (stood !== null && stood !== undefined) this.flash(stood, '#e0553d', ms * 0.5);
    const ruins = lots.map(({ tile, lot }, k) => {
      const ghost = lotPieces(tile, lot.owner, lot.level, false);
      this.fx.add(ghost);
      return this.wait(ms * 0.35 + k * ms * 0.15).then(() => {
        if (mine !== this.generation) return;
        this.flash(tile, '#e0553d', ms * 0.4);
        return this.crumble(ghost, ms * 0.55);
      });
    });
    if (t) {
      const from = t.position.clone();
      const base = t.scale.x;
      const side = Math.random() < 0.5 ? -1 : 1;
      let dropped = false;
      await this.tween(ms * 0.5, (u) => {
        t.rotation.z = side * bounceOut(Math.min(1, u * 1.4)) * 1.35;
        t.position.y = from.y - Math.max(0, u - 0.6) * 0.9;
        t.scale.setScalar(base * (1 - Math.max(0, u - 0.6) * 2.2));
        if (!dropped && u * 1.4 >= 0.36) {
          dropped = true;
          this.puff(from, 10, 520);
          this.shake(0.12, 520);
        }
      });
      t.rotation.z = 0;
      t.scale.setScalar(base);
      if (mine !== this.generation) return;
      t.visible = false;
    }
    this.spots[seat] = null;
    await Promise.all(ruins);
  }

  /** A Lot's pieces shake, go grey, tip over and sink, with dust. */
  private crumble(ghost: Group, ms: number) {
    const parts = [...ghost.children];
    const tips = parts.map(() => [(Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 1.2]);
    this.puff(ghost.getWorldPosition(new Vector3()), 8, 600);
    const grey = new MeshStandardMaterial({ color: '#5d5a66', roughness: 0.9 });
    for (const part of parts)
      part.traverse((o) => {
        if (o instanceof Mesh && o.material instanceof MeshStandardMaterial) o.material = grey;
      });
    return this.tween(ms, (u) => {
      parts.forEach((part, k) => {
        if (!part.userData.building) {
          part.scale.setScalar(Math.max(0.01, 1 - u));
          return;
        }
        const [x, z] = tips[k] as number[];
        const e = ease(u);
        part.rotation.x = (x as number) * e;
        part.rotation.z = (z as number) * e;
        part.position.y = -e * 0.25;
        part.position.x += Math.sin(u * 60) * 0.004 * (1 - u);
        const s = part.userData.scale as number;
        part.scale.set(s, s * Math.max(0.01, 1 - e), s);
      });
    }).then(() => {
      this.fx.remove(ghost);
      grey.dispose();
    });
  }

  /** The winner's token in a beam of light with sparks, twice; the camera stays over the board. */
  victory(seat: number, ms = 1800) {
    const t = this.tokens[seat];
    if (!t?.visible) return;
    this.focus = null;
    const where = t.getWorldPosition(new Vector3());
    const color = SEAT_COLORS[seat] as string;
    this.celebrate(where, color, ms);
    this.sparks(where, 40, CONFETTI, ms * 1.4, 3);
    const mine = this.generation;
    this.wait(ms * 0.6).then(() => {
      if (mine === this.generation) this.sparks(where, 30, CONFETTI, ms * 1.4, 2.6);
    });
  }

  private wait(ms: number) {
    return this.tween(ms, () => {}, false);
  }

  private popIn(g: Object3D, ms: number) {
    return this.tween(ms, (k) => g.scale.setScalar(Math.max(0.01, backOut(k))));
  }

  /** A house or Hotel (`grand`) drops onto its Tile after `delay` ms, squashes and settles, with dust. */
  private rise(b: Object3D, delay: number, ms: number, grand = false) {
    const s = b.userData.scale as number;
    const y = b.position.y;
    b.visible = false;
    let landed = false;
    return this.tween(delay + ms, (u) => {
      const k = clamp01((u * (delay + ms) - delay) / ms);
      if (k <= 0) return;
      b.visible = true;
      const { height, stretch } = dropAt(k);
      const grown = s * Math.min(1, 0.3 + k * 4);
      const wide = grown / Math.sqrt(stretch);
      b.scale.set(wide, grown * stretch, wide);
      b.position.y = y + height * (grand ? 1.6 : 0.9);
      if (k >= BUILD_LANDS && !landed) {
        landed = true;
        const where = b.getWorldPosition(new Vector3()).setY(BOARD_H);
        this.puff(where, grand ? 22 : 9, grand ? 620 : 420);
      }
    });
  }

  /** What a Lot lost goes down into the board (all of it shrinks when `whole`), then is gone. */
  private sink(ghost: Group, whole: boolean, ms: number) {
    return this.tween(ms, (u) => {
      const e = ease(u);
      if (whole) ghost.scale.setScalar(Math.max(0.01, 1 - e));
      else
        for (const b of ghost.children) {
          const s = b.userData.scale as number;
          b.scale.set(s * (1 - e * 0.3), s * Math.max(0.001, 1 - e), s * (1 - e * 0.3));
        }
    }).then(() => {
      this.fx.remove(ghost);
    });
  }

  /**
   * The dice picked up and rattling in the hand while a roll asked for is on its way; `false` puts
   * them back. `roll` throws them from there. Never on low graphics.
   */
  rattle(on: boolean) {
    if (on === this.rattling || (on && this.low)) return;
    if (on) this.inviteRoll(false);
    this.rattling = on;
    if (!on) this.setDice(this.values);
  }

  /**
   * Where each die flies from, how it is turned as it starts and rolls over to show its value, and
   * `place(i, k)` that puts die `i` where it is at `k` of the roll.
   */
  private aimDice(values: readonly number[]) {
    /** They leave the same hand, side by side. */
    const aside = (Math.random() - 0.5) * 1.8;
    const throws = DIE_REST.map((rest, i) => {
      const flat = restingDie(values[i] ?? 1, i);
      const from = new Vector3(rest.x + aside, 0, rest.z - 3.1);
      const way = rest.clone().sub(from);
      /** The level axis it rolls about, square to its way. */
      const axis = new Vector3(way.z, 0, -way.x).normalize();
      return { from, rest, flat, axis, twist: (Math.random() - 0.5) * 2.4 };
    });
    const turn = new Quaternion();
    const place = (i: number, k: number) => {
      const d = this.dice[i];
      const th = throws[i];
      if (!d || !th) return;
      const { height, travel, turns } = dieAt(k);
      d.quaternion
        .copy(th.flat)
        .premultiply(turn.setFromAxisAngle(UP, th.twist * (1 - smooth(k))))
        .premultiply(turn.setFromAxisAngle(th.axis, (-turns * Math.PI) / 2));
      d.position.lerpVectors(th.from, th.rest, travel);
      d.position.y = BOARD_H + height + dieReach(d.quaternion);
    };
    return { place };
  }

  /** The dice leap from where they lie (or rattle) to where `place` throws them from. */
  private pickUp(place: (i: number, k: number) => void, ms: number) {
    this.rattling = false;
    const was = this.dice.map((d) => ({ at: d.position.clone(), turn: d.quaternion.clone() }));
    const to = this.dice.map((d, i) => {
      place(i, 0);
      return { at: d.position.clone(), turn: d.quaternion.clone() };
    });
    for (const [i, d] of this.dice.entries()) {
      if (!d.visible) d.scale.setScalar(0.01);
      d.visible = true;
      d.position.copy((was[i] as { at: Vector3 }).at);
    }
    const spin = new Quaternion();
    return this.tween(
      ms,
      (u) => {
        for (const [i, d] of this.dice.entries()) {
          const a = was[i] as (typeof was)[number];
          const b = to[i] as (typeof to)[number];
          d.position.lerpVectors(a.at, b.at, smooth(u));
          d.position.y += Math.sin(u * Math.PI) * 0.5;
          d.quaternion
            .slerpQuaternions(a.turn, b.turn, u)
            .premultiply(spin.setFromAxisAngle(UP, u * Math.PI * 2 * (i ? 1 : -1)));
          d.scale.setScalar(Math.max(d.scale.x, Math.min(1, u * 1.5)));
        }
      },
      false,
    );
  }

  /**
   * Picks the dice up (`PICK_UP` of `ms`), then throws them from the far side over `ms`: they roll
   * over their edges, bounce twice and settle on `values`, whose sum floats up. One die shows under
   * Kẹt xe.
   */
  async roll(values: number[], ms = 900) {
    this.inviteRoll(false);
    const mine = this.generation;
    this.values = values;
    if (values.length === 1) return this.jammed(values[0] ?? 1, ms);
    const { place } = this.aimDice(values);
    await this.pickUp(place, ms * PICK_UP);
    if (mine !== this.generation) return;
    let touched = 0;
    await this.tween(
      ms,
      (k) => {
        for (const i of this.dice.keys()) place(i, k);
        while (touched < DIE_LANDS.length && k >= (DIE_LANDS[touched] as number)) {
          for (const d of this.dice)
            this.puff(d.position.clone().setY(BOARD_H), touched ? 3 : 10, touched ? 280 : 460);
          touched++;
        }
      },
      false,
    );
    if (mine !== this.generation) return;
    this.setDice(values);
    /** In front of the dice, clear of what `say` prints behind them. */
    const front = new Vector3(0, 0, 3.7);
    const sum = values.reduce((a, b) => a + b, 0);
    this.floatText(front, `${sum}`, true, 1200 * this.pace, 1.6, 0.35);
  }

  /**
   * A roll under Kẹt xe: both dice are thrown, but a taxi pops up out of nowhere on the board,
   * drives into the second while it still rolls and knocks it off the screen, where it vanishes;
   * the taxi pulls up and stays parked until the player's turn is over. `value` is the die that counts.
   */
  private async jammed(value: number, ms: number) {
    const mine = this.generation;
    const hitAt = 0.55;
    const struck = this.dice[1];
    const { place } = this.aimDice([value, 1 + Math.floor(Math.random() * 6)]);
    this.leaveParked();
    await this.pickUp(place, ms * PICK_UP);
    if (mine !== this.generation) return;
    const now = struck?.position.clone();
    const turned = struck?.quaternion.clone();
    place(1, hitAt);
    const hit = struck?.position.clone() ?? new Vector3();
    if (struck && now && turned) {
      struck.position.copy(now);
      struck.quaternion.copy(turned);
    }
    const taxi = car();
    taxi.rotation.y = -Math.PI / 2;
    const run = 1.9;
    const park = 1.6;
    /** Where the taxi's middle is as its nose meets the die. */
    const meet = hit.z - 1.4;
    /** The taxi drives towards the viewer, reaching the die halfway along its drive, then pulls up. */
    const along = (u: number) =>
      new Vector3(
        hit.x,
        BOARD_H,
        u < 0.5 ? meet - run + (u / 0.5) * run : meet + ease((u - 0.5) / 0.5) * park,
      );
    taxi.position.copy(along(0));
    taxi.scale.setScalar(0.001);
    this.fx.add(taxi);
    const wheels = taxi.userData.wheels as Mesh[];
    const drive = ms * 0.9;
    const start = ms * hitAt - drive / 2;
    const total = start + drive;
    let landed = false;
    let struckAt: Vector3 | null = null;
    await this.tween(total, (k) => {
      const t = k * total;
      const r = Math.min(1, t / ms);
      place(0, r);
      if (!landed && r >= DIE_LANDS[0]) {
        landed = true;
        const d0 = this.dice[0];
        if (d0) this.puff(d0.position.clone().setY(BOARD_H), 10);
      }
      if (r < hitAt) place(1, r);
      else if (struck?.visible) {
        if (!struckAt) {
          struckAt = struck.position.clone();
          this.shake(0.08, 260);
          this.puff(struckAt.clone().setY(BOARD_H), 14, 420);
          this.sparks(struckAt, 6, [GOLD, '#fff2c2'], 420 * this.pace, 0.9);
        }
        const sec = (t - ms * hitAt) / 1000;
        struck.position.set(
          struckAt.x + sec * 2,
          struckAt.y + sec * 8 - sec * sec * 5,
          struckAt.z + sec * 10,
        );
        struck.rotation.x += 0.5;
        struck.rotation.z += 0.35;
        const fade = Math.max(0, 1 - sec / 0.45);
        struck.scale.setScalar(Math.max(0.001, fade));
        if (fade <= 0) struck.visible = false;
      }
      const u = Math.max(0, Math.min(1, (t - start) / drive));
      taxi.position.copy(along(u));
      taxi.scale.setScalar(Math.max(0.001, backOut(Math.min(1, u / 0.12))));
      const speed = u < 0.5 ? 1 : 1 - (u - 0.5) / 0.5;
      /** It noses down as it brakes, then rocks back level. */
      taxi.rotation.x = u < 0.5 ? 0 : Math.sin((u - 0.5) * Math.PI * 4) * 0.09 * speed;
      for (const w of wheels) w.rotation.z -= 0.45 * speed;
    });
    struck?.scale.setScalar(1);
    taxi.rotation.x = 0;
    this.setDice([value]);
    this.parked = { taxi, seat: this.turnShown };
  }

  /** A Thần tài sits down in their corner for each seat holding the Effect, and leaves when it ends. */
  private seatGods(view: View) {
    view.players.forEach((p, seat) => {
      const lucky = !p.bankrupt && p.effects.some((e) => e.id === 'lucky');
      const sitting = this.gods.get(seat);
      if (lucky && !sitting) {
        const god = godOfWealth(SEAT_COLORS[seat] as string);
        god.position.copy(godSpot(seat));
        god.scale.setScalar(0.001);
        this.world.add(god);
        this.gods.set(seat, god);
        this.sparks(god.position, 14, [GOLD, '#fff2c2'], 700 * this.pace, 1.4);
        this.tween(420 * this.pace, (u) => god.scale.setScalar(Math.max(0.001, backOut(u) * GOD)));
      } else if (!lucky && sitting) {
        this.gods.delete(seat);
        this.puff(sitting.position, 10, 420);
        this.tween(320 * this.pace, (u) =>
          sitting.scale.setScalar(Math.max(0.001, (1 - ease(u)) * GOD)),
        ).then(() => drop(this.world, sitting));
      }
    });
  }

  /** The extra a Thần tài brought `seat`: gold bursts off them and "+amount" floats up there. */
  luck(seat: number, amount: number, ms = 1500) {
    const god = this.gods.get(seat);
    if (!god) return;
    ms *= this.pace;
    this.sparks(god.position, 18, [GOLD, '#fff2c2', SEAT_COLORS[seat] as string], ms * 0.6, 1.6);
    this.floatText(
      god.position.clone().setY(BOARD_H + 0.9),
      `+${amount.toLocaleString('vi-VN')}`,
      true,
      ms,
      0.8,
    );
    this.tween(ms * 0.4, (u) => god.scale.setScalar(GOD * (1 + Math.sin(u * Math.PI) * 0.25)));
  }

  /** The taxi of a Kẹt xe roll pops away, as its player's turn is over. */
  private leaveParked() {
    const parked = this.parked;
    if (!parked) return;
    this.parked = null;
    const { taxi } = parked;
    this.puff(new Vector3(taxi.position.x, BOARD_H, taxi.position.z), 10, 380);
    this.tween(260 * this.pace, (u) => taxi.scale.setScalar(Math.max(0.001, 1 - ease(u)))).then(
      () => drop(this.fx, taxi),
    );
  }

  /**
   * Walks a token `steps` Tiles ahead from `from`, a hop per Tile with the Tiles left to go over its
   * head, each Tile it lands on lighting up, the camera following until it stands; Xuất phát pays
   * `bonus` (`payday`) as the token reaches it.
   */
  async walk(seat: number, from: number, steps: number, perStep = 170, bonus = 0) {
    const t = this.tokens[seat];
    if (!t) return;
    const mine = this.generation;
    const color = SEAT_COLORS[seat] as string;
    this.lift(seat);
    this.focus = t;
    const size = TOKEN.turn;
    const left = this.counter();
    let a = t.position.clone();
    for (let k = 1; k <= steps; k++) {
      if (mine !== this.generation) return;
      const tile = (from + k) % 40;
      const last = k === steps;
      if (last) this.spots[seat] = tile;
      const b = last ? this.place(seat, tile) : spot(tile, 0, 1);
      if (last) this.placeTokens(seat);
      const way = b.clone().sub(a).normalize();
      left.show(steps - k + 1);
      await this.tween(perStep, (u) => {
        const { along, lift, lean, stretch } = hopAt(u);
        t.position.lerpVectors(a, b, along);
        t.position.y = a.y + lift * (last ? 0.5 : 0.38);
        t.rotation.set(way.z * lean * 0.32, 0, -way.x * lean * 0.32);
        const wide = size / Math.sqrt(stretch);
        t.scale.set(wide, size * stretch, wide);
        left.over(t.position);
      });
      if (mine !== this.generation) return;
      this.puff(b, last ? 12 : 5, last ? 480 : 300);
      this.flash(tile, color, last ? 620 * this.pace : 420 * this.pace, last ? 0.6 : 0.35);
      if (bonus > 0 && tile === 0) this.payday(bonus);
      a = b;
    }
    left.gone();
    this.ring(a, color, 520 * this.pace, 2.2);
    t.rotation.set(0, 0, 0);
    this.placeTokens();
    if (this.focus === t) this.focus = null;
  }

  /** The number of Tiles left to walk, floating over a token's head. */
  private counter() {
    const material = new SpriteMaterial({ transparent: true, depthTest: false });
    const label = new Sprite(material);
    label.renderOrder = 10;
    label.visible = false;
    this.fx.add(label);
    let since = 0;
    return {
      show: (n: number) => {
        material.map = numeral(String(n));
        label.visible = true;
        since = performance.now();
      },
      over: (p: Vector3) => {
        const pop = 1 + 0.35 * (1 - ease(clamp01((performance.now() - since) / 130)));
        label.scale.set(0.54 * pop, 0.54 * pop, 1);
        label.position.set(p.x, p.y + 0.92, p.z);
      },
      gone: () => {
        this.fx.remove(label);
        material.dispose();
      },
    };
  }

  /**
   * Takes a token straight to `to`: a hop for a Card's move, a flight from Sân bay that lifts off,
   * crosses the board high with a trail and lands, or into jail, where the bars come down on it.
   */
  async jump(seat: number, to: number, ms = 560, how: JumpHow = 'move', bonus = 0) {
    const t = this.tokens[seat];
    if (!t) return;
    const mine = this.generation;
    this.lift(seat);
    const a = t.position.clone();
    this.spots[seat] = to;
    const b = this.place(seat, to);
    this.placeTokens(seat);
    this.focus = t;
    if (how === 'jail') this.marquee.play({ kind: 'jail', ms: ms * 2.4 + 400 * this.pace });
    if (how === 'flight') {
      this.marquee.play({ kind: 'dark', ms: ms * 4 });
      await this.fly(t, a, b, ms);
      if (mine === this.generation)
        this.marquee.play({ kind: 'wave', tile: to, ms: 1100 * this.pace });
    } else
      await this.tween(ms, (u) => {
        const { along, lift, stretch } = hopAt(u);
        t.position.lerpVectors(a, b, smooth(along));
        t.position.y = a.y + lift * 1.7;
        const wide = TOKEN.turn / Math.sqrt(stretch);
        t.scale.set(wide, TOKEN.turn * stretch, wide);
      });
    if (mine !== this.generation) return;
    if (how !== 'flight') {
      this.puff(b, 12, 480);
      this.ring(b, SEAT_COLORS[seat] as string, 520 * this.pace, 2.2);
      this.flash(to, SEAT_COLORS[seat] as string, 620 * this.pace, 0.75);
    }
    this.placeTokens();
    if (bonus > 0 && to === 0) this.payday(bonus);
    if (how === 'jail') await this.lock(seat, Math.round(ms * 0.9));
    if (this.focus === t) this.focus = null;
  }

  /**
   * A flight: the plane comes in low across Sân bay and picks the token up, makes a quick turn
   * over the board (straight on low graphics), drops it over `b`, and flies off. Wingtip trails
   * follow the plane and the falling token; the token lands with `impact`.
   */
  private async fly(t: Group, a: Vector3, b: Vector3, ms: number) {
    const air = this.aircraft;
    const along = new Vector3(-a.z, 0, a.x).normalize();
    const lift = (p: Vector3, y: number) => new Vector3(p.x, BOARD_H + y, p.z);
    const centre = new Vector3().lerpVectors(a, b, 0.5).multiplyScalar(0.5);
    const loop = this.low
      ? []
      : [0, 1, 2, 3, 4, 5].map((k) => {
          const start = Math.atan2(a.z - centre.z, a.x - centre.x) + 0.6;
          const angle = start + (k / 6) * Math.PI * 2;
          return lift(
            new Vector3(centre.x + Math.cos(angle) * 2.2, 0, centre.z + Math.sin(angle) * 2.2),
            2.4,
          );
        });
    const away = new Vector3(b.x, 0, b.z).normalize().multiplyScalar(6).add(b);
    const drop = lift(b, 1.9);
    const path = new CatmullRomCurve3(
      [
        lift(a.clone().addScaledVector(along, -4), 0.9),
        lift(a, 0.6),
        lift(a.clone().addScaledVector(along, 1.6), 1.6),
        ...loop,
        drop,
        lift(away, 3.2),
      ],
      false,
      'centripetal',
    );
    const points = path.getSpacedPoints(240);
    const nearest = (p: Vector3) =>
      points.reduce(
        (best, q, k) => (q.distanceTo(p) < (points[best] as Vector3).distanceTo(p) ? k : best),
        0,
      ) / 240;
    const pickAt = nearest(lift(a, 0.6));
    const dropAt = nearest(drop);
    const fall = Math.min(0.22, 1 - dropAt);
    const ahead = new Vector3();
    const hang = new Vector3();
    let heading = 0;
    /** Where the wingtips (and the token once it falls) were a frame ago. */
    let trails: Vector3[] = [];
    let falling: Vector3 | null = null;
    air.visible = true;
    this.focus = air;
    await this.tween(ms, (u) => {
      const at = path.getPointAt(Math.min(1, u));
      path.getPointAt(Math.min(1, u + 0.01), ahead);
      air.position.copy(at);
      air.lookAt(ahead);
      const turn = Math.atan2(ahead.x - at.x, ahead.z - at.z);
      const bend = Math.atan2(Math.sin(turn - heading), Math.cos(turn - heading));
      heading = turn;
      air.rotateZ(Math.max(-0.7, Math.min(0.7, -bend * 18)));
      if (u >= pickAt && u < dropAt) {
        hang.set(0, -0.32, 0).applyQuaternion(air.quaternion).add(at);
        t.position.copy(hang);
        this.focus = air;
      } else if (u >= dropAt) {
        falling ??= t.position.clone();
        const k = Math.min(1, (u - dropAt) / fall);
        t.position.lerpVectors(falling, b, k * k);
        t.position.y = falling.y + (b.y - falling.y) * k * k + Math.sin(k * Math.PI) * 0.3;
        this.focus = t;
      }
      const ends = WINGTIPS.map((tip) => air.localToWorld(tip.clone()));
      if (falling && t.position.distanceTo(b) > 0.1) ends.push(t.position.clone());
      for (const [k, end] of ends.entries()) {
        const from = trails[k] ?? end;
        const dots = Math.min(6, Math.ceil(from.distanceTo(end) / 0.12));
        for (let n = 1; n <= dots; n++) this.mote(from.clone().lerp(end, n / dots));
      }
      trails = ends;
    });
    air.visible = false;
    t.position.copy(b);
    this.impact(b);
  }

  /** A token lands hard: a ring and dust run out from it, it squashes, and the camera shakes. */
  private impact(where: Vector3) {
    this.puff(where, 12, 520);
    if (this.low || this.paused) return;
    this.ring(where, '#fff1c4', 520 * this.pace, 3);
    this.sparks(where, 10, [GOLD, '#fff2c2'], 600 * this.pace, 1.2);
    this.shake(0.09, 320);
  }

  /**
   * Prints `title` (and `sub` under it) in the middle of the board for `ms`: it springs up a
   * little, settles and fades, then what `status` holds shows again. A new line replaces the one
   * showing.
   */
  say(title: string, { sub = '', tone = 'plain', big = false, ms = 1700 }: Say = {}) {
    this.ink({ title, sub, tone, big });
    const run = ++this.saying;
    this.speaking = true;
    const material = this.notice.material;
    this.tween(
      ms * this.pace,
      (u) => {
        if (run !== this.saying) return;
        const into = Math.min(1, (u * ms) / (big ? 320 : 220));
        const out = u > 0.85 ? (1 - u) / 0.15 : 1;
        material.opacity = Math.min(1, into * 2) * out;
        const from = big ? 0.55 : 0.86;
        this.notice.scale.setScalar(from + (1 - from) * backOut(into));
      },
      false,
    ).then(() => {
      if (run !== this.saying) return;
      this.speaking = false;
      this.stand();
    });
  }

  /**
   * What stays printed in the middle of the board while nothing happens (who is deciding, or the
   * roll waiting for a tap, blinking); `null` leaves it blank. A `say` shows over it.
   */
  status(line: Line | null) {
    this.standing = line;
    if (!this.speaking) this.stand();
  }

  private stand() {
    const material = this.notice.material;
    this.notice.scale.setScalar(1);
    if (!this.standing) {
      material.opacity = 0;
      return;
    }
    this.ink(this.standing);
    material.opacity = 1;
  }

  /** Draws `line` on the middle of the board. */
  private ink({ title, sub = '', tone = 'plain', big = false }: Line) {
    const ctx = this.noticeInk;
    const { width, height } = ctx.canvas;
    ctx.clearRect(0, 0, width, height);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const sizeTo = (text: string, size: number, weight: number) => {
      let px = size;
      do {
        ctx.font = `${weight} ${px}px ${LETTERS}`;
        px -= 6;
      } while (ctx.measureText(text).width > width * 0.94 && px > 24);
    };
    const y = sub ? height * 0.4 : height / 2;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 8;
    sizeTo(title, big ? 230 : 150, 900);
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(10, 40, 26, 0.55)';
    ctx.strokeText(title, width / 2, y);
    ctx.fillStyle = TONES[tone];
    ctx.fillText(title, width / 2, y);
    if (sub) {
      sizeTo(sub, 86, 800);
      ctx.fillStyle = '#f4ecd8';
      ctx.fillText(sub, width / 2, height * 0.8);
    }
    (this.notice.material.map as CanvasTexture).needsUpdate = true;
  }

  /** The dice hop in place while a roll waits for a tap on them; never on low graphics. */
  inviteRoll(on: boolean) {
    this.inviting = on;
    if (!on && !this.rattling) for (const d of this.dice) d.position.y = BOARD_H + DIE / 2;
  }

  /** Where the dice are on the canvas, in CSS pixels from its top-left, with room round them. */
  diceRect(margin = 18) {
    const [w, h] = [this.canvas.clientWidth, this.canvas.clientHeight];
    const xs: number[] = [];
    const ys: number[] = [];
    const p = new Vector3();
    for (const d of this.dice) {
      if (!d.visible) continue;
      for (const dx of [-0.5, 0.5])
        for (const dz of [-0.5, 0.5])
          for (const y of [BOARD_H, BOARD_H + DIE + 0.2]) {
            p.set(d.position.x + dx, y, d.position.z + dz).project(this.camera);
            xs.push(((p.x + 1) / 2) * w);
            ys.push(((1 - p.y) / 2) * h);
          }
    }
    const left = Math.min(...xs) - margin;
    const top = Math.min(...ys) - margin;
    return {
      left,
      top,
      width: Math.max(...xs) + margin - left,
      height: Math.max(...ys) + margin - top,
    };
  }

  /** Shakes the camera for `ms` at `strength` (board units); never on low graphics. */
  shake(strength: number, ms: number) {
    if (this.low || this.paused) return;
    ms *= this.pace;
    this.shaking = { until: performance.now() + ms, strength, ms };
  }

  /** The bars drop round a token that just went to jail. */
  private lock(seat: number, ms: number) {
    const bars = this.cages[seat];
    if (!bars) return Promise.resolve();
    const { group, iron } = bars;
    group.visible = true;
    iron.opacity = 1;
    return this.tween(ms, (u) => {
      group.position.y = (1 - bounceOut(u)) * 1.4;
    }).then(() => {
      group.position.y = 0;
    });
  }

  /** The bars round a jailed token lift away and fade. */
  release(seat: number, ms = 600) {
    const bars = this.cages[seat];
    if (!bars?.group.visible) return Promise.resolve();
    const { group, iron } = bars;
    return this.tween(ms, (u) => {
      group.position.y = ease(u) * 1.2;
      iron.opacity = 1 - u * u;
    }).then(() => {
      group.visible = false;
      group.position.y = 0;
      iron.opacity = 1;
    });
  }

  /** A few motes of dust kicking out from `where`; none on low graphics. */
  private puff(where: Vector3, n = 6, ms = 420) {
    if (this.low || this.paused) return;
    ms *= this.pace;
    const from = where.clone().setY(where.y + 0.05);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2 + Math.random() * 0.6;
      const speed = (0.9 + Math.random() * 0.8) * (420 / ms) * (n > 10 ? 1.5 : 1);
      this.particles.add(from, {
        shape: 'dust',
        color: '#efe6d2',
        size: 0.14 + Math.random() * 0.08,
        grow: 2.2,
        opacity: 0.6,
        ms: ms * (0.8 + Math.random() * 0.5),
        out: {
          x: Math.cos(a) * speed,
          y: (0.35 + Math.random() * 0.4) * (420 / ms),
          z: Math.sin(a) * speed,
        },
        drag: 5 * (420 / ms),
      });
    }
  }

  /** One puff of a flight's trail, left where the token was; none on low graphics. */
  private mote(where: Vector3) {
    if (this.low || this.paused) return;
    this.particles.add(where, {
      shape: 'dust',
      color: '#ffffff',
      size: 0.1,
      grow: 2,
      opacity: 0.45,
      ms: 600 * this.pace,
    });
  }

  /**
   * A sale being chosen: an arrow bobbing over each Tile in `tiles` not yet picked, and over each
   * one in `picked` a gold tag with what it is and fetches. No `tiles` clears them.
   */
  selling(tiles: number[], picked: { tile: number; label: string; value: string }[] = []) {
    for (const tag of this.pointers.children) {
      const { material } = tag as Sprite;
      if (material.map !== POINTER()) material.map?.dispose();
      material.dispose();
    }
    clear(this.pointers);
    this.arrows = [];
    this.chosen = picked.map((p) => p.tile);
    for (const tile of tiles) {
      const p = placement(tile);
      const where = at(p.x + p.w / 2, p.y + p.h / 2);
      const tag = picked.find((q) => q.tile === tile);
      if (tag) {
        const sprite = saleTag(tag.label, tag.value);
        sprite.position.set(where.x, BOARD_H + 0.6, where.z);
        this.pointers.add(sprite);
      } else {
        const arrow = pointer();
        arrow.position.set(where.x, BOARD_H + 0.55, where.z);
        this.arrows.push(arrow);
        this.pointers.add(arrow);
      }
    }
  }

  /** Lights up the Tiles a tap may pick; none clears them. */
  highlight(tiles: number[]) {
    this.picking = tiles;
    if (this.aimed !== null && !tiles.includes(this.aimed)) this.aim(null);
  }

  /**
   * Aims a flight at `tile` from under the mouse: the Tile lights gold and an arc rises from Sân
   * bay to it, higher the farther it goes, with lights running along it. `null` takes it away.
   */
  aim(tile: number | null) {
    if (tile === this.aimed) return;
    this.aimed = tile;
    for (const c of this.route.children as Mesh[]) {
      if (c.geometry instanceof TubeGeometry) c.geometry.dispose();
      (c.material as MeshBasicMaterial).dispose();
    }
    clear(this.route);
    this.routeDots.length = 0;
    this.routePath = null;
    if (tile === null) return;
    const centre = (i: number) => {
      const p = placement(i);
      return at(p.x + p.w / 2, p.y + p.h / 2, 0.05);
    };
    const from = centre(AIRPORT_TILE);
    const to = centre(tile);
    const lift = 0.8 + from.distanceTo(to) * 0.32;
    const mid = from.clone().lerp(to, 0.5);
    mid.y += lift * 2;
    const path = new QuadraticBezierCurve3(from, mid, to);
    this.routePath = path;
    const tube = new Mesh(
      new TubeGeometry(path, 48, 0.045, 6),
      new MeshBasicMaterial({
        color: GOLD,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    );
    this.route.add(tube);
    const dot = new MeshBasicMaterial({ color: '#fff2c2', blending: AdditiveBlending });
    for (let k = 0; k < 8; k++) {
      const d = new Mesh(DOT, dot);
      this.route.add(d);
      this.routeDots.push(d);
    }
    const ring = new Mesh(
      RING,
      new MeshBasicMaterial({ color: GOLD, transparent: true, opacity: 0.8, depthWrite: false }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.copy(to);
    ring.scale.setScalar(0.7);
    this.route.add(ring);
  }

  /** The Tile under a point of the canvas, in CSS pixels from its top-left. */
  tileAt(x: number, y: number): number | null {
    const ndc = new Vector2(
      (x / this.canvas.clientWidth) * 2 - 1,
      -(y / this.canvas.clientHeight) * 2 + 1,
    );
    this.ray.setFromCamera(ndc, this.camera);
    const hit = this.ray.ray.intersectPlane(this.ground, new Vector3());
    if (!hit) return null;
    const u = hit.x + SIDE / 2;
    const v = hit.z + SIDE / 2;
    const i = BOARD.findIndex((_, k) => {
      const p = placement(k);
      return u >= p.x && u < p.x + p.w && v >= p.y && v < p.y + p.h;
    });
    return i < 0 ? null : i;
  }

  private setDice(values: number[]) {
    this.values = values;
    this.dice.forEach((d, i) => {
      d.visible = i < values.length;
      d.scale.setScalar(1);
      d.quaternion.copy(restingDie(values[i] ?? 1, i));
      const rest = DIE_REST[i] as Vector3;
      d.position.set(rest.x, BOARD_H + DIE / 2, rest.z);
    });
  }

  /** Where `seat`'s token stands on `tile` among those there now (`spots`). */
  private place(seat: number, tile: number) {
    const there = this.spots.flatMap((at, s) => (at === tile ? [s] : []));
    return spot(tile, Math.max(0, there.indexOf(seat)), Math.max(1, there.length));
  }

  /** Takes `seat`'s token off its Tile to move it: the others there close up, and no glide holds it. */
  private lift(seat: number) {
    this.moving[seat] = (this.moving[seat] ?? 0) + 1;
    const t = this.tokens[seat];
    if (t) {
      t.visible = true;
      t.position.y = BOARD_H;
    }
    this.spots[seat] = null;
    this.placeTokens(seat);
  }

  /**
   * Spreads the tokens sharing a Tile, the turn player's a little larger. A token already near its
   * place glides there; `but`, on its way somewhere, is left alone.
   */
  private placeTokens(but = -1) {
    this.tokens.forEach((t, seat) => {
      if (seat === but) return;
      const tile = this.spots[seat] ?? null;
      const shown = t.visible;
      t.visible = tile !== null;
      if (tile === null) return;
      const to = this.place(seat, tile);
      const size = seat === this.turnShown ? TOKEN.turn : TOKEN.rest;
      const run = (this.moving[seat] ?? 0) + 1;
      this.moving[seat] = run;
      t.rotation.set(0, 0, 0);
      const from = t.position.clone();
      const was = t.scale.x;
      if (!shown || from.distanceTo(to) > 1 || (from.equals(to) && was === size)) {
        t.position.copy(to);
        t.scale.setScalar(size);
        return;
      }
      void this.tween(200 * this.pace, (u) => {
        if (this.moving[seat] !== run) return;
        t.position.lerpVectors(from, to, smooth(u));
        t.scale.setScalar(was + (size - was) * smooth(u));
      });
    });
    this.shaded = true;
  }

  /**
   * A Match opens: the camera swings down from afar to its place over the board while the tokens
   * drop onto Xuất phát one after another. Nothing waits for it; none on low graphics.
   */
  intro(ms = 1700) {
    if (this.low || this.paused) return;
    this.arriving = 1;
    void this.tween(
      ms,
      (u) => {
        this.arriving = 1 - smooth(ease(u));
      },
      false,
    );
    this.tokens.forEach((t, seat) => {
      if (!t.visible) return;
      const run = (this.moving[seat] ?? 0) + 1;
      this.moving[seat] = run;
      const to = t.position.clone();
      const wait = 0.4 + seat * 0.1;
      let landed = false;
      t.visible = false;
      void this.tween(ms, (u) => {
        if (this.moving[seat] !== run) return;
        const k = clamp01((u - wait) / 0.3);
        t.visible = k > 0;
        t.position.copy(to);
        t.position.y = to.y + (1 - bounceOut(k)) * 2.4;
        if (!landed && k >= 1 / 2.75) {
          landed = true;
          this.puff(to, 10, 460);
          this.ring(to, SEAT_COLORS[seat] as string, 480, 2);
        }
      });
    });
  }

  /** Plays `step` from 0 to 1 over `ms`; `casts` unless nothing it moves throws a shadow. */
  private tween(ms: number, step: (k: number) => void, casts = true) {
    return new Promise<void>((done) => {
      if (ms <= 0 || this.paused) {
        step(1);
        this.shaded ||= casts;
        done();
        return;
      }
      step(0);
      this.tweens.push({ start: performance.now(), ms, step, done, casts });
    });
  }

  /** Something other than the Tiles' icons and the bulbs moves: it is drawn at the screen's own rate. */
  private busy() {
    return (
      this.tweens.length > 0 ||
      this.particles.busy ||
      this.marquee.busy ||
      this.rattling ||
      this.arrows.length > 0 ||
      this.routePath !== null ||
      this.focus !== null ||
      this.zoom.value !== 0 ||
      this.shook ||
      (this.inviting && !this.low)
    );
  }

  private frame(ms: number) {
    const now = performance.now();
    const since = ms - this.lastFrame;
    const busy = this.busy();
    if (!busy && !this.shaded && since < 1000 / IDLE_FPS - 4) return;
    const dt = Math.min(0.1, Math.max(0, since / 1000));
    this.lastFrame = ms;
    if (busy) this.relieve(since);
    for (const tw of [...this.tweens]) {
      const k = Math.min(1, (now - tw.start) / tw.ms);
      tw.step(k);
      this.shaded ||= tw.casts;
      if (k >= 1) {
        this.tweens.splice(this.tweens.indexOf(tw), 1);
        tw.done();
      }
    }
    if (this.paused || !this.warmed) return;
    if (!this.low) this.marquee.paint(now);
    this.particles.update(dt);
    this.pulse(ms);
    const lit = ms < this.neonUntil ? (Math.floor(ms / 110) % 2 === 0 ? 1 : 0.25) : 0;
    if (!this.low || lit > 0 || this.wasLit)
      this.tick(this.low ? undefined : ms / 1000, lit, this.prices);
    this.wasLit = lit > 0;
    if (!this.speaking && this.standing?.blink)
      this.notice.material.opacity = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(ms / 170));
    if (this.rattling) this.rattleAt(ms, dt);
    else if (this.inviting && !this.low)
      this.dice.forEach((d, i) => {
        d.position.y = BOARD_H + DIE / 2 + Math.abs(Math.sin(ms / 240 + i * 0.9)) * 0.16;
      });
    this.steer(dt);
    this.placeContacts();
    this.renderer.shadowMap.needsUpdate = this.shaded && !this.low;
    this.shaded = false;
    this.renderer.render(this.scene, this.camera);
    this.keepPrograms();
  }

  /** The lights that breathe: the Tiles to pick, the arrows over them, a flight's aim, the turn's ring. */
  private pulse(ms: number) {
    const pulse = this.low ? 0.28 : 0.22 + Math.sin(ms / 220) * 0.12;
    this.glow.forEach((g, i) => {
      const chosen = this.chosen.includes(i);
      const aimed = i === this.aimed;
      g.visible = chosen || aimed || this.picking.includes(i);
      if (!g.visible) return;
      const material = g.material as MeshBasicMaterial;
      material.color.set(chosen || aimed ? GOLD : '#ffffff');
      material.opacity = aimed ? 0.5 + pulse : chosen ? 0.55 : pulse;
    });
    const path = this.routePath;
    if (path)
      this.routeDots.forEach((d, k) => {
        d.position.copy(path.getPoint((ms / 1400 + k / this.routeDots.length) % 1));
      });
    for (const [k, a] of this.arrows.entries())
      a.position.y = BOARD_H + 0.45 + Math.abs(Math.sin(ms / 260 + k * 0.5)) * 0.25;
    const t = this.tokens[this.turnShown];
    const { halo } = this;
    halo.visible = !!t?.visible;
    if (!t) return;
    const breath = this.low ? 0.5 : 0.5 + 0.5 * Math.sin(ms / 300);
    halo.position.set(t.position.x, BOARD_H + 0.035, t.position.z);
    halo.scale.setScalar(1.05 + breath * 0.3);
    halo.material.color.set(SEAT_COLORS[this.turnShown] ?? GOLD);
    /** It goes as its token leaves the board, as in a flight. */
    const near = clamp01(1.3 - (t.position.y - BOARD_H) / 0.8);
    halo.material.opacity = (0.95 - breath * 0.45) * near;
  }

  /** The dice shaken in the hand, tumbling just over the board. */
  private rattleAt(ms: number, dt: number) {
    const turn = new Quaternion();
    this.dice.forEach((d, i) => {
      const rest = DIE_REST[i] as Vector3;
      const beat = ms / 46 + i * 2.1;
      const to = [
        rest.x * 0.8 + Math.sin(beat) * 0.13,
        BOARD_H + 1.15 + Math.sin(beat * 1.3) * 0.12,
        rest.z - 0.2 + Math.cos(beat * 0.9) * 0.13,
      ] as const;
      const near = 1 - Math.exp(-dt * 22);
      d.position.lerp(new Vector3(...to), near);
      d.quaternion.premultiply(turn.setFromAxisAngle(i ? RATTLE[1] : RATTLE[0], dt * 15));
    });
  }

  /** Puts each die's contact shadow under it: dark and tight on the board, faint and wide in the air. */
  private placeContacts() {
    this.dice.forEach((d, i) => {
      const c = this.contacts[i];
      if (!c) return;
      c.visible = d.visible;
      const k = MathUtils.clamp((d.position.y - BOARD_H - DIE / 2) / 1.9, 0, 1);
      c.position.set(d.position.x, BOARD_H + 0.003, d.position.z);
      c.scale.setScalar(1 + k * 0.6);
      (c.material as MeshBasicMaterial).opacity = 0.6 * (1 - k) ** 1.5;
    });
  }

  /** Glides the camera towards the token it follows, nearer and looking at it, or back home. */
  private steer(dt: number) {
    const now = performance.now();
    const want = this.focus && this.following && !this.low ? 1 : 0;
    const shaking = now < this.shaking.until;
    const { zoom, arriving } = this;
    const [lookX, lookZ] = this.look;
    const still = want === 0 && zoom.value === 0 && arriving === 0 && !shaking;
    if (still && !this.shook) return;
    this.shook = !still;
    const there = this.focus?.getWorldPosition(new Vector3());
    if (there) {
      if (zoom.value < 0.01) {
        lookX.set(there.x);
        lookZ.set(there.z);
      } else {
        lookX.to(there.x, 11 / this.pace, dt);
        lookZ.to(there.z, 11 / this.pace, dt);
      }
    }
    zoom.to(want, 6 / this.pace, dt);
    if (want === 0 && zoom.value < 0.001) zoom.set(0);
    const target = this.home.target
      .clone()
      .lerp(new Vector3(lookX.value, BOARD_H, lookZ.value), zoom.value * 0.7);
    const back = this.home.pos
      .clone()
      .sub(this.home.target)
      .multiplyScalar((1 - zoom.value * CLOSE) * (1 + arriving * 0.9))
      .applyAxisAngle(UP, arriving * 0.9);
    this.camera.position.copy(target).add(back);
    this.camera.lookAt(target);
    if (shaking) {
      const left = Math.min(1, (this.shaking.until - now) / this.shaking.ms);
      const s = this.shaking.strength * left * left * 0.8;
      this.camera.position.x += Math.sin(now * 0.083) * s;
      this.camera.position.y += Math.sin(now * 0.107 + 1) * s;
    }
  }

  /**
   * Puts the camera at PITCH as close as it can while the board stays inside FIT, with the board
   * centred on screen from top to bottom.
   */
  private frameCamera() {
    const camera = this.camera;
    camera.fov = FOV;
    camera.updateProjectionMatrix();
    const dir = new Vector3(0, Math.sin(PITCH), Math.cos(PITCH));
    const pts: Vector3[] = [];
    const r = SIDE / 2 + 0.2;
    for (const x of [-r, r])
      for (const z of [-r, r])
        for (const y of [0, BOARD_H + PIECE_TOP]) pts.push(new Vector3(x, y, z));
    const place = (d: number, tz: number) => {
      camera.position.copy(dir).multiplyScalar(d);
      camera.position.z += tz;
      camera.lookAt(0, 0, tz);
      camera.updateMatrixWorld();
    };
    const extent = () => {
      const qs = pts.map((p) => p.clone().project(camera));
      return {
        x: Math.max(...qs.map((q) => Math.abs(q.x))),
        top: Math.max(...qs.map((q) => q.y)),
        bottom: Math.min(...qs.map((q) => q.y)),
      };
    };
    let tz = 0;
    let d = 40;
    for (let pass = 0; pass < 8; pass++) {
      let lo = 5;
      let hi = 120;
      for (let n = 0; n < 30; n++) {
        d = (lo + hi) / 2;
        place(d, tz);
        const e = extent();
        if (e.x <= FIT[0] && e.top <= FIT[1] && e.bottom >= -FIT[1]) hi = d;
        else lo = d;
      }
      d = hi;
      place(d, tz);
      const e = extent();
      tz -= ((e.top + e.bottom) / 2) * d * 0.2;
    }
    place(d, tz);
    this.home.pos.copy(camera.position);
    this.home.target.set(0, 0, tz);
  }
}

/** Board units (origin top-left, v towards the camera) to the board group's space. */
const at = (u: number, v: number, y = 0) => new Vector3(u - SIDE / 2, BOARD_H + y, v - SIDE / 2);

/** Where token `k` of `n` on `tile` stands: off the band, side by side along the Tile. */
function spot(tile: number, k: number, n: number) {
  const p = placement(tile);
  const band = BOARD[tile]?.kind === 'city' ? BAND : 0;
  const out = band / 2 + 0.18;
  const cu = p.x + p.w / 2 - p.inward.x * out;
  const cv = p.y + p.h / 2 - p.inward.y * out;
  const spread = (k - (n - 1) / 2) * 0.24;
  if (p.corner)
    return at(
      cu + ((k % 2) - 0.5) * 0.4 * Math.min(1, n - 1),
      cv + (Math.floor(k / 2) - 0.5) * 0.4 * (n > 2 ? 1 : 0),
    );
  return p.inward.x === 0 ? at(cu + spread, cv) : at(cu, cv + spread);
}

const UP = new Vector3(0, 1, 0);
/** What each die turns about as it rattles. */
const RATTLE = [
  new Vector3(1, 0.4, 0.3).normalize(),
  new Vector3(0.2, 0.5, -1).normalize(),
] as const;

/** How die `i` lies showing `value`. */
const restingDie = (value: number, i: number) => {
  const [x, z] = FACE_UP[value] as [number, number];
  return new Quaternion().setFromEuler(new Euler(x, 0.4 - i * 0.7, z, 'YXZ'));
};

/**
 * Pixels per board unit of the printed board: enough for this screen with the camera close, and
 * within the 4096 px textures every GPU takes. A phone's is a quarter of a large screen's.
 */
const printScale = () => {
  const px = Math.min(screen.width, screen.height) * Math.min(window.devicePixelRatio, 2);
  return Math.floor(MathUtils.clamp((px / SIDE) * 1.9, 168, 4096 / SIDE));
};

/** A sheet `w`×`h`, shared by every flat mark that size. */
const sheets = once((size) => {
  const [w, h] = size.split('×').map(Number);
  return new PlaneGeometry(w, h);
});

/** A flat mark on a Tile, drawn over the moving faces (`ambience`) as well as the print. */
const flat = (w: number, h: number, color: string, opacity = 1) => {
  const m = new Mesh(
    sheets(`${w}×${h}`),
    new MeshBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity === 1,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  return m;
};

/** Takes `obj` off `parent` and frees the geometry and materials it was built with. */
function drop(parent: Object3D, obj: Object3D) {
  parent.remove(obj);
  obj.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.dispose();
  });
}

function clear(group: Object3D) {
  for (const child of [...group.children]) group.remove(child);
}

/** How an owned Lot's price reads: what it charges, and by how much that is raised now. */
function rentMark(view: View, i: number): Mark {
  const lot = view.lots[i];
  const kind = BOARD[i]?.kind;
  if (!lot) return {};
  const count = view.lots.filter(
    (l, k) => l?.owner === lot.owner && BOARD[k]?.kind === kind,
  ).length;
  const lucky = view.players[lot.owner]?.effects.some((e) => e.id === 'lucky');
  const buff = (view.festival === i ? TUNING.festivalRent : 1) * (lucky ? TUNING.luckyRent : 1);
  if (kind === 'utility') {
    const both = count >= 2;
    return {
      rate: TUNING.utilityRent[both ? 1 : 0],
      times: buff,
      boosted: both || buff > 1,
    };
  }
  if (kind === 'station') {
    const times = count * buff;
    return { rent: stationRent(TUNING, 1), times, boosted: times > 1 };
  }
  const times = (isFullSet(view, i) ? TUNING.fullSet : 1) * buff;
  return { rent: cityRent(TUNING, i, lot.level, false), times, boosted: times > 1 };
}

/** A shared sheet lying on the board. */
const laid = (size: string, material: MeshBasicMaterial) => {
  const m = new Mesh(sheets(size), material);
  m.rotation.x = -Math.PI / 2;
  return m;
};

/** The strip and the tint over an owned Lot, one material each per seat colour. */
const STRIP = once((color) => flat(1, 1, color).material as MeshBasicMaterial);
const TINT = once((color) => flat(1, 1, color, 0.2).material as MeshBasicMaterial);
const RIM = new MeshStandardMaterial({
  color: GOLD,
  emissive: '#7a5200',
  roughness: 0.3,
  metalness: 0.6,
});

/** The gold rim of a `w`×`h` Tile in a Full set. */
const rims = once((size) => {
  const [w, h] = size.split('×').map(Number) as [number, number];
  const b = 0.05;
  const parts = new Object3D();
  for (const [bw, bh, x, z] of [
    [w, b, 0, (b - h) / 2],
    [w, b, 0, (h - b) / 2],
    [b, h, (b - w) / 2, 0],
    [b, h, (w - b) / 2, 0],
  ] as const) {
    const edge = new Mesh(new BoxGeometry(bw, 0.025, bh), RIM);
    edge.position.set(x, 0.0125, z);
    parts.add(edge);
  }
  return merged(parts);
});

/** How far apart a City's houses stand. */
const HOUSE_STEP = 0.235;

/** An owned Lot: a tint and an outer strip in the owner's colour, its houses or Hotel, a gold rim in a Full set or a monopoly. */
function lotPieces(i: number, owner: number, level: number, full: boolean) {
  const g = new Group();
  const p = placement(i);
  const color = SEAT_COLORS[owner] as string;
  const horizontal = p.inward.x === 0;
  const centre = at(p.x + p.w / 2, p.y + p.h / 2);
  g.position.copy(centre);
  const local = (u: number, v: number, y = 0) => at(u, v, y).sub(centre);

  const outer = 0.13;
  const strip = laid(
    horizontal ? `${p.w - 0.04}×${outer}` : `${outer}×${p.h - 0.04}`,
    STRIP(color),
  );
  const su = horizontal ? p.x + p.w / 2 : p.inward.x > 0 ? p.x + outer / 2 : p.x + p.w - outer / 2;
  const sv = horizontal
    ? p.inward.y < 0
      ? p.y + p.h - outer / 2
      : p.y + outer / 2
    : p.y + p.h / 2;
  strip.position.copy(local(su, sv, 0.004));
  g.add(strip);

  const bare = BOARD[i]?.kind === 'city' ? BAND : 0;
  const tw = p.w - 0.02 - (horizontal ? 0 : bare);
  const th = p.h - 0.02 - (horizontal ? bare : 0);
  const tint = laid(`${tw}×${th}`, TINT(color));
  tint.position.copy(
    local(p.x + p.w / 2 - (p.inward.x * bare) / 2, p.y + p.h / 2 - (p.inward.y * bare) / 2, 0.003),
  );
  g.add(tint);

  if (full) {
    const rim = new Mesh<BufferGeometry, MeshStandardMaterial>(rims(`${p.w}×${p.h}`), RIM);
    rim.castShadow = true;
    g.add(rim);
  }

  if (BOARD[i]?.kind !== 'city' || level === 0) return g;
  const band = bandRect(p);
  const cu = band.x + band.w / 2;
  const cv = band.y + band.h / 2;
  if (level >= HOTEL) {
    const h = hotel(color);
    h.scale.setScalar(1.25);
    h.userData = { building: HOTEL, scale: 1.25 };
    h.position.copy(local(cu, cv));
    if (!horizontal) h.rotation.y = Math.PI / 2;
    g.add(h);
    return g;
  }
  for (let k = 0; k < level; k++) {
    const offset = (k - (level - 1) / 2) * HOUSE_STEP;
    const h = house(color);
    h.scale.setScalar(1.3);
    h.userData = { building: k + 1, scale: 1.3 };
    h.position.copy(horizontal ? local(cu + offset, cv) : local(cu, cv + offset));
    g.add(h);
  }
  return g;
}

/** A soft round glow, white in the middle. */
function halo() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255, 236, 170, 1)');
  r.addColorStop(0.35, 'rgba(255, 190, 70, 0.45)');
  r.addColorStop(1, 'rgba(255, 160, 40, 0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(c);
}

/** How large a Thần tài sits on the board. */
const GOD = 1.6;

/** Where seat `seat`'s Thần tài sits: an empty corner of the middle of the board. */
const godSpot = (seat: number) => {
  const r = SIDE / 2 - CORNER - 0.75;
  const [x, z] = ([
    [-1, 1],
    [1, -1],
    [-1, -1],
    [1, 1],
  ][seat % 4] ?? [1, 1]) as [number, number];
  return new Vector3(x * r, BOARD_H, z * r);
};

/** A claw hammer, its head up and its handle down, drawn once for Phí bảo trì. */
const HAMMER = (() => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.lineJoin = 'round';
  g.lineWidth = 6;
  g.strokeStyle = '#1b1b22';
  g.fillStyle = '#a8703a';
  g.beginPath();
  g.roundRect(56, 34, 16, 88, 6);
  g.fill();
  g.stroke();
  g.fillStyle = '#9aa0ac';
  g.beginPath();
  g.moveTo(24, 14);
  g.lineTo(96, 14);
  g.lineTo(104, 22);
  g.lineTo(104, 40);
  g.lineTo(24, 40);
  g.quadraticCurveTo(10, 28, 24, 14);
  g.closePath();
  g.fill();
  g.stroke();
  g.fillStyle = '#d9dde4';
  g.fillRect(30, 18, 60, 6);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
})();

/** A little hoard of gold: bars stacked in a pyramid and a few coins round it. */
function hoard() {
  const g = new Group();
  const gold = new MeshStandardMaterial({
    color: '#f2c033',
    emissive: '#5a3c00',
    roughness: 0.25,
    metalness: 0.8,
  });
  const bar = new BoxGeometry(0.42, 0.16, 0.2);
  const rows = [[-0.46, 0, 0.46], [-0.23, 0.23], [0]];
  rows.forEach((xs, y) => {
    for (const x of xs)
      for (const z of y === 2 ? [0] : [-0.13, 0.13]) {
        const m = new Mesh(bar, gold);
        m.position.set(x, 0.08 + y * 0.16, z);
        m.castShadow = true;
        g.add(m);
      }
  });
  const coin = new CylinderGeometry(0.12, 0.12, 0.035, 20);
  for (let k = 0; k < 7; k++) {
    const m = new Mesh(coin, gold);
    const a = (k / 7) * Math.PI * 2;
    m.position.set(Math.cos(a) * 0.85, 0.02 + (k % 3) * 0.035, Math.sin(a) * 0.5);
    m.rotation.z = (k % 2) * 0.4;
    g.add(m);
  }
  return g;
}

/** The picture of a gold arrow pointing down, drawn once. */
const POINTERS = once(() => {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 128;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const shape = () => {
    g.beginPath();
    g.moveTo(30, 8);
    g.lineTo(66, 8);
    g.lineTo(66, 62);
    g.lineTo(90, 62);
    g.lineTo(48, 120);
    g.lineTo(6, 62);
    g.lineTo(30, 62);
    g.closePath();
  };
  shape();
  g.lineJoin = 'round';
  g.lineWidth = 10;
  g.strokeStyle = '#3a2507';
  g.stroke();
  const face = g.createLinearGradient(0, 8, 0, 120);
  face.addColorStop(0, '#fff2b0');
  face.addColorStop(0.5, '#f5c232');
  face.addColorStop(1, '#c98a0c');
  g.fillStyle = face;
  shape();
  g.fill();
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  return map;
});
const POINTER = () => POINTERS('');

/** A gold arrow pointing down at a Tile, always facing the camera. */
function pointer() {
  const sprite = new Sprite(new SpriteMaterial({ map: POINTER(), depthTest: false }));
  sprite.scale.set(0.34, 0.45, 1);
  sprite.renderOrder = 5;
  return sprite;
}

/** A gold tag standing over a Tile picked for a sale: what is Sold and what it fetches. */
function saleTag(label: string, value: string) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 112;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.fillStyle = '#3a2507';
  g.beginPath();
  g.roundRect(4, 4, 248, 104, 22);
  g.fill();
  const face = g.createLinearGradient(0, 8, 0, 100);
  face.addColorStop(0, '#ffe58e');
  face.addColorStop(1, '#dc9c12');
  g.fillStyle = face;
  g.beginPath();
  g.roundRect(10, 10, 236, 88, 18);
  g.fill();
  g.fillStyle = '#3b2300';
  g.textAlign = 'center';
  g.font = '900 34px "Be Vietnam Pro", system-ui, sans-serif';
  g.fillText(label.toUpperCase(), 128, 50);
  g.font = '900 30px "Be Vietnam Pro", system-ui, sans-serif';
  g.fillText(value, 128, 86);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  const sprite = new Sprite(new SpriteMaterial({ map, depthTest: false }));
  sprite.scale.set(1.45, 0.64, 1);
  sprite.renderOrder = 5;
  return sprite;
}

/** A number on a dark coin with a gold edge, drawn once each: the Tiles a token has left to go. */
const numeral = once((text) => {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  g.beginPath();
  g.arc(64, 64, 54, 0, Math.PI * 2);
  g.fillStyle = 'rgba(28, 20, 12, 0.9)';
  g.fill();
  g.lineWidth = 7;
  g.strokeStyle = GOLD;
  g.stroke();
  g.fillStyle = '#fff2c2';
  g.font = `900 68px ${LETTERS}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 64, 69);
  const map = new CanvasTexture(c);
  map.colorSpace = SRGBColorSpace;
  return map;
});

/** A round soft shadow: dark in the middle, gone at the rim. */
function contactShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255, 255, 255, 1)');
  r.addColorStop(0.55, 'rgba(255, 255, 255, 0.75)');
  r.addColorStop(1, 'rgba(255, 255, 255, 0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return c;
}
