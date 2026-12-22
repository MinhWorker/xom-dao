/**
 * The table in Three.js: an inlaid board on a park's stone table, sun coming through the leaves.
 * Pieces are kept as poses and drawn as instances; marks and particles are one draw call each.
 * The board never turns: when the viewer has White, squares are laid out from the other side
 * (`spot`). Every animation returns a promise that settles once it has played.
 */
import {
  CircleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  HemisphereLight,
  InstancedMesh,
  type Material,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Raycaster,
  Scene,
  SRGBColorSpace,
  type Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { SIZE, type Side } from '../server/game/model.js';
import { BOARD, boardTexture, discTexture, leafTexture, STONE_SPAN, stoneTexture } from './art.js';
import { type Mark, MarkSheet } from './marks.js';
import {
  BUMP_MS,
  backOut,
  bumpAt,
  cheerAt,
  DROP_LANDS,
  DROP_MS,
  dealDelay,
  dropAt,
  ease,
  FLING_MS,
  flingAt,
  follow,
  HOP_OVER,
  hopAt,
  hopMs,
  lerp,
  PICK_LIFT,
  type Pose,
  slideAt,
  slideMs,
  smooth,
  TRAY_OUT,
  type Trays,
  traySpot,
} from './motion.js';
import { Particles } from './particles.js';
import {
  crownGeometry,
  DISC_H,
  DISC_R,
  discGeometry,
  stillGeometry,
  TABLE_R,
  TABLE_Y,
  TRAY_FLOOR,
  tableSide,
  trayGeometry,
} from './pieces.js';

const HALF = SIZE / 2;
/** Where the sun is: behind the far left corner, so shadows fall towards the viewer. */
const SUN = new Vector3(-5.2, 9.5, -4.4);
const FOV = 28;
/** With nothing moving but the leaves, a frame is drawn this often. */
const IDLE_MS = 1000 / 24;
const PAPER = ['#e8b04a', '#d5482f', '#2f8f6b', '#f4ecd8', '#3a78a8'];

const UP = new Vector3(0, 1, 0);

interface Piece {
  side: Side;
  king: boolean;
  x: number;
  y: number;
  z: number;
  /** A turn round the upright, so no two pieces lie quite alike. */
  yaw: number;
  /** The way it goes, and how far it is turned over that way. */
  dx: number;
  dz: number;
  turn: number;
  /** A new king's second disc, how far above it still is, and its crown's size. */
  above: number;
  crown: number;
  /** How far it floats, picked. */
  hover: number;
  /** Goes by its own animation, not by what the board says. */
  moving: boolean;
  bumpFrom: number;
  bump: number;
}

interface Tween {
  start: number;
  ms: number;
  step: (k: number) => void;
  done: () => void;
}

/** What the board shows besides the pieces. */
export interface Marks {
  /** The picked piece. */
  picked: number | null;
  /** Squares a tap ends the move on. */
  targets: number[];
  /** Squares a tap goes on through (a capture with more than one way). */
  hops: number[];
  /** Pieces that can capture now. */
  movable: number[];
  /** Pieces the picked one could take. */
  prey: number[];
  /** The last move's squares. */
  last: number[];
}

const NOTHING: Marks = { picked: null, targets: [], hops: [], movable: [], prey: [], last: [] };

/** What the player hears and reads of a move; `n` counts the pieces it has taken so far. */
export type Cue = (
  name: 'lift' | 'land' | 'take' | 'tray' | 'crown' | 'deal',
  n: number,
  square: number,
) => void;

/** A part of the window, in CSS pixels. */
export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Uniforms every sunlit material shares. */
const shade = {
  leaves: { value: null as Texture | null },
  sway: { value: new Vector2() },
  depth: { value: 1 },
};

/** Lets the leaves' shade fall over a material: strong round the table, faint on the board. */
function underLeaves<T extends Material>(material: T): T {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      leaves: shade.leaves,
      sway: shade.sway,
      leafDepth: shade.depth,
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vGround;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 lies = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          lies = instanceMatrix * lies;
        #endif
        lies = modelMatrix * lies;
        vGround = lies.xz - lies.y * vec2(${(SUN.x / SUN.y).toFixed(3)}, ${(SUN.z / SUN.y).toFixed(3)});`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec2 vGround;
        uniform sampler2D leaves;
        uniform vec2 sway;
        uniform float leafDepth;`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        float sun = texture2D(leaves, vGround * 0.071 + sway).r
          * mix(1.0, texture2D(leaves, vGround.yx * 0.103 - sway.yx * 1.7 + 0.37).r, 0.55);
        float away = max(abs(vGround.x) * 0.92, abs(vGround.y));
        float dim = mix(0.3, 0.8, smoothstep(3.6, 6.8, away)) * leafDepth;
        float lit = 1.0 - dim * (1.0 - sun);
        reflectedLight.directDiffuse *= lit;
        reflectedLight.directSpecular *= lit;`,
      );
  };
  return material;
}

export class BoardView {
  readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(FOV, 1, 1, 160);
  private readonly raycaster = new Raycaster();
  private readonly tweens = new Set<Tween>();
  private readonly pieces = new Map<number, Piece>();
  /** The pieces taken from each side, in the order they went. */
  private readonly taken: Record<Side, Piece[]> = { b: [], w: [] };
  private readonly discs: Record<Side, InstancedMesh>;
  private readonly crowns: InstancedMesh;
  private readonly sheet = new MarkSheet();
  private readonly particles = new Particles();
  private readonly sun = new DirectionalLight('#ffe7bd', 4.3);
  private readonly trayMeshes: Group[] = [];
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** The piece on its way over the board, which stands on no square. */
  private mover: Piece | null = null;
  private marks: Marks = NOTHING;
  /** When each mark appeared, by what it is and its square. */
  private markedAt = new Map<string, number>();
  private flashes: { x: number; z: number; from: number; color: string }[] = [];
  private flipped = false;
  private trays: Trays = 'beside';
  private hidden = false;
  private low = false;
  private raf = 0;
  private width = 1;
  private height = 1;
  private ratio = Math.min(window.devicePixelRatio || 1, 2);
  private slow = 0;
  private still = false;
  private ticked = 0;
  private drawn = 0;
  private restless = true;
  private piecesMoved = true;
  /** The camera at rest, and how far it is swung from there. */
  private readonly look = new Vector3();
  private distance = 20;
  private elevation = 1;
  private swing = { yaw: 0, tip: 0, zoom: 1 };
  private punch = 0;
  private held: { square: number; x: number; z: number } | null = null;
  private cheering: { side: Side; from: number } | null = null;
  private confettiAt = 0;
  private staged = false;

  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly q2 = new Quaternion();
  private readonly v = new Vector3();
  private readonly one = new Vector3();

  constructor(canvas: HTMLCanvasElement) {
    const r = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = SRGBColorSpace;
    r.toneMapping = NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.shadowMap.autoUpdate = false;
    r.setPixelRatio(this.ratio);
    this.renderer = r;
    this.scene.background = new Color('#23241a');
    this.scene.environment = this.environment();
    this.scene.environmentIntensity = 0.55;
    this.scene.add(new HemisphereLight('#dbe9ff', '#7a6a4c', 0.95));
    const { sun } = this;
    sun.position.copy(SUN).multiplyScalar(2);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -10,
      right: 10,
      bottom: -8,
      top: 8,
      near: 4,
      far: 44,
    });
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 2.5;
    this.scene.add(sun, sun.target);

    shade.leaves.value = leafTexture();
    this.addTable();

    const disc = discGeometry();
    const discOf = (side: Side) => {
      const mesh = new InstancedMesh(
        disc,
        underLeaves(
          new MeshStandardMaterial({
            map: discTexture(side),
            roughness: side === 'b' ? 0.3 : 0.42,
            metalness: 0,
          }),
        ),
        36,
      );
      return this.addInstances(mesh);
    };
    this.discs = { b: discOf('b'), w: discOf('w') };
    this.crowns = this.addInstances(
      new InstancedMesh(
        crownGeometry(),
        underLeaves(
          new MeshStandardMaterial({ vertexColors: true, roughness: 0.28, metalness: 0.55 }),
        ),
        24,
      ),
    );
    this.scene.add(this.sheet.mesh, this.particles.points);
  }

  private addInstances(mesh: InstancedMesh) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    // Near things first, so what they hide is never shaded.
    mesh.renderOrder = -3;
    mesh.count = 0;
    this.scene.add(mesh);
    return mesh;
  }

  /** An open sky with a bright sun side, for the sheen on lacquer and brass. */
  private environment() {
    const room = new Scene();
    room.background = new Color('#5b6455');
    const panel = (color: string, power: number, w: number, h: number, at: Vector3) => {
      const panelMesh = new Mesh(
        new PlaneGeometry(w, h),
        new MeshBasicMaterial({
          color: new Color(color).multiplyScalar(power),
          side: DoubleSide,
        }),
      );
      panelMesh.position.copy(at);
      panelMesh.lookAt(0, 0, 0);
      room.add(panelMesh);
    };
    panel('#fff0cf', 7, 5, 5, new Vector3(-6, 8, -7));
    panel('#cfe6ff', 2, 12, 5, new Vector3(3, 9, -4));
    panel('#4c6b3c', 1, 14, 6, new Vector3(8, 3, 4));
    const maker = new PMREMGenerator(this.renderer);
    const map = maker.fromScene(room, 0.03).texture;
    maker.dispose();
    return map;
  }

  private addTable() {
    const small = Math.min(screen.width, screen.height) < 700;
    const stone = stoneTexture(small ? 1024 : 1536);
    const top = new CircleGeometry(TABLE_R - 0.05, 96);
    const place = top.getAttribute('position');
    const uv = top.getAttribute('uv');
    for (let i = 0; i < place.count; i++)
      uv.setXY(i, place.getX(i) / STONE_SPAN, place.getY(i) / STONE_SPAN);
    const add = (mesh: Mesh, casts = false) => {
      mesh.receiveShadow = true;
      mesh.castShadow = casts;
      this.scene.add(mesh);
      return mesh;
    };
    const table = add(new Mesh(top, underLeaves(new MeshLambertMaterial({ map: stone }))));
    table.rotation.x = -Math.PI / 2;
    table.position.y = TABLE_Y;
    add(new Mesh(tableSide(), underLeaves(new MeshLambertMaterial({ color: '#8f8875' }))));

    const board = add(
      new Mesh(
        new PlaneGeometry(BOARD, BOARD),
        underLeaves(
          new MeshPhongMaterial({
            map: boardTexture(small ? 1536 : 2048),
            specular: '#3a3428',
            shininess: 26,
          }),
        ),
      ),
    );
    board.rotation.x = -Math.PI / 2;
    board.renderOrder = -2;
    const painted = underLeaves(
      new MeshPhongMaterial({
        vertexColors: true,
        specular: '#4a463e',
        shininess: 34,
        side: DoubleSide,
      }),
    );
    add(new Mesh(stillGeometry(), painted), true).renderOrder = -1;
    const tray = trayGeometry();
    for (let i = 0; i < 2; i++) {
      const group = new Group();
      const mesh = new Mesh(tray, painted);
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
      this.scene.add(group);
      this.trayMeshes.push(group);
    }
  }

  // ----------------------------------------------------------------------------- Size and camera

  /**
   * Sizes the drawing buffer to the window and fits the board into `region`. The trays lie
   * `beside` the board or `across` in front and behind; with `spill` they may lie outside the
   * region, where the window has room.
   */
  resize(width: number, height: number, region: Region, trays: Trays, spill: boolean) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    if (trays !== this.trays) {
      this.trays = trays;
      this.layTrays();
    }
    for (const [i, group] of this.trayMeshes.entries()) {
      const sign = i ? -1 : 1;
      const run = sign * 2.09;
      group.position.set(
        trays === 'beside' ? sign * TRAY_OUT : run,
        0,
        trays === 'beside' ? run : sign * TRAY_OUT,
      );
      group.rotation.y = trays === 'beside' ? 0 : Math.PI / 2;
    }
    if (this.staged) this.frameStage();
    else this.fit(region, spill);
    this.particles.setScale(
      (this.height * this.ratio) / (2 * Math.tan(MathUtils.degToRad(this.camera.fov / 2))),
    );
    this.invalidate(true);
  }

  private fit(region: Region, spill: boolean) {
    const { camera } = this;
    camera.clearViewOffset();
    this.elevation = MathUtils.degToRad(this.trays === 'beside' ? 59 : 64);
    this.look.set(0, 0, 0);
    const out = BOARD / 2 + 0.06;
    const far = TRAY_OUT + 0.6;
    const points = (x: number, z: number) =>
      [-x, x].flatMap((px) => [-z, z].map((pz) => new Vector3(px, pz < 0 ? 0.25 : TABLE_Y, pz)));
    const board = points(out, out);
    const trays = this.trays === 'beside' ? points(far, HALF) : points(HALF, far);
    const inside = spill ? board : [...board, ...trays];
    let middle = { x: 0, y: 0 };
    const box = (all: Vector3[]) => {
      const seen = all.map((p) => p.clone().project(camera));
      const xs = seen.map((p) => ((p.x + 1) / 2) * this.width);
      const ys = seen.map((p) => ((1 - p.y) / 2) * this.height);
      const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
      return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, width: x1 - x0, height: y1 - y0 };
    };
    this.distance = 30;
    for (let i = 0; i < 10; i++) {
      this.placeCamera(0, 0, 1);
      const seen = box(inside);
      const wide = box(trays);
      middle = seen;
      this.distance *= Math.max(
        seen.width / region.width,
        seen.height / region.height,
        wide.width / (this.width - 8),
      );
    }
    this.placeCamera(0, 0, 1);
    middle = box(inside);
    camera.setViewOffset(
      this.width,
      this.height,
      middle.x - (region.x + region.width / 2),
      middle.y - (region.y + region.height / 2),
      this.width,
      this.height,
    );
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
    this.ratio = low ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.slow = 0;
    this.still = false;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(this.width, this.height, false);
    this.sun.shadow.mapSize.setScalar(low ? 1024 : 2048);
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
    this.invalidate(true);
  }

  /** Lays the board out from White's side, or Black's. */
  setFlipped(flipped: boolean) {
    if (flipped === this.flipped) return;
    this.flipped = flipped;
    for (const [sq, p] of this.pieces) Object.assign(p, this.spot(sq));
    this.layTrays();
    this.invalidate(true);
  }

  // -------------------------------------------------------------------------------------- Pieces

  /** A square's centre on the table, from the viewer's side. */
  private spot(sq: number) {
    const sign = this.flipped ? -1 : 1;
    return {
      x: sign * ((sq % SIZE) - HALF + 0.5),
      z: sign * (Math.floor(sq / SIZE) - HALF + 0.5),
    };
  }

  private makePiece(letter: string, sq: number): Piece {
    const king = letter === letter.toUpperCase();
    return {
      side: letter.toLowerCase() === 'b' ? 'b' : 'w',
      king,
      ...this.spot(sq),
      y: 0,
      yaw: Math.random() * Math.PI * 2,
      dx: 0,
      dz: 1,
      turn: 0,
      above: 0,
      crown: king ? 1 : 0,
      hover: 0,
      moving: false,
      bumpFrom: -1e9,
      bump: 0,
    };
  }

  /** Puts every piece where `board` has it, at once; pieces already there stay as they are. */
  setBoard(board: string) {
    for (const [sq, p] of [...this.pieces]) {
      const letter = board[sq] ?? '.';
      const fits =
        letter !== '.' &&
        letter.toLowerCase() === p.side &&
        (letter === letter.toUpperCase()) === p.king;
      if (!fits) this.pieces.delete(sq);
    }
    for (let sq = 0; sq < board.length; sq++) {
      const letter = board[sq] ?? '.';
      if (letter !== '.' && !this.pieces.has(sq)) this.pieces.set(sq, this.makePiece(letter, sq));
    }
    for (const side of ['b', 'w'] as const) {
      const left = [...board].filter((c) => c.toLowerCase() === side).length;
      const gone = this.taken[side];
      if (gone.length === 12 - left) continue;
      gone.length = 0;
      for (let i = left; i < 12; i++) gone.push(this.makePiece(side, 0));
      this.layTrays();
    }
    this.invalidate(true);
  }

  /** Whether the pieces taken from `side` lie in the near player's tray. */
  private nearTray = (side: Side) => (side === 'b') === this.flipped;

  private traySpot(side: Side, n: number) {
    const at = traySpot(n, this.nearTray(side), this.trays);
    return { x: at.x, y: TRAY_FLOOR + at.y * DISC_H, z: at.z };
  }

  private layTrays() {
    for (const side of ['b', 'w'] as const)
      for (const [n, p] of this.taken[side].entries())
        if (!p.moving) Object.assign(p, this.traySpot(side, n), { turn: 0 });
    this.piecesMoved = true;
  }

  /** Opens a Match: the camera swings in while the pieces drop onto their squares. */
  async deal(board: string, cue: Cue) {
    this.reset();
    this.setBoard(board);
    if (this.calm || this.hidden) return;
    void this.tween(1500, (k) => {
      const left = 1 - ease(k);
      this.swing = { yaw: left * 0.35, tip: -left * 0.3, zoom: 1 + left * 0.25 };
    });
    await Promise.all(
      [...this.pieces].map(async ([sq, p]) => {
        const row = Math.round(p.z + HALF - 0.5);
        const col = Math.round(p.x + HALF - 0.5);
        p.moving = true;
        p.y = 60;
        await this.wait(dealDelay(row, col));
        let landed = false;
        await this.tween(DROP_MS, (k) => {
          p.y = dropAt(k * DROP_MS, 5);
          if (landed || k < DROP_LANDS) return;
          landed = true;
          this.dust(p.x, p.z, 2, 0.5);
          cue('deal', 0, sq);
        });
        p.moving = false;
        p.y = 0;
      }),
    );
  }

  /** Forgets the Match on the table. */
  reset() {
    for (const t of [...this.tweens]) this.finish(t);
    this.pieces.clear();
    this.mover = null;
    this.taken.b.length = this.taken.w.length = 0;
    this.particles.clear();
    this.flashes = [];
    this.cheering = null;
    this.held = null;
    this.punch = 0;
    this.swing = { yaw: 0, tip: 0, zoom: 1 };
    this.setMarks(NOTHING);
  }

  /** Shows the picked piece, the squares to tap and the last move. */
  setMarks(marks: Marks) {
    this.marks = marks;
    if (this.held && this.held.square !== marks.picked) this.held = null;
    this.invalidate();
  }

  /** The picked piece follows a finger dragging it; `null` lets it go back. */
  hold(square: number, client: { x: number; y: number } | null) {
    this.held = null;
    if (client) {
      const at = this.pointAt(client.x, client.y, PICK_LIFT);
      if (at) this.held = { square, x: at.x, z: at.z };
    }
    this.invalidate();
  }

  private pose(p: Piece, from: Vector3, to: Vector3, pose: Pose) {
    p.x = lerp(from.x, to.x, pose.along);
    p.z = lerp(from.z, to.z, pose.along);
    p.y = lerp(from.y, to.y, pose.along) + pose.lift;
    p.turn = pose.flip - pose.lean;
  }

  private head(p: Piece, from: Vector3, to: Vector3) {
    const far = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    p.dx = (to.x - from.x) / far;
    p.dz = (to.z - from.z) / far;
    return Math.max(1, Math.round(far / Math.SQRT2));
  }

  /**
   * Plays a move: a step is carried over; a capture jumps, turning over in the air, and knocks
   * each piece it passes into the tray; a man that gets to the far row is crowned.
   */
  async move(path: number[], captures: number[], crowned: boolean, cue: Cue) {
    const from = path[0] as number;
    const to = path[path.length - 1] as number;
    const p = this.pieces.get(from);
    if (!p) return;
    this.pieces.delete(from);
    this.mover = p;
    p.moving = true;
    this.held = null;
    let lifted = p.hover;
    p.hover = 0;
    const flights: Promise<void>[] = [];
    const a = new Vector3();
    const b = new Vector3();
    cue('lift', 0, from);
    for (let i = 1; i < path.length; i++) {
      // The first leg starts where a finger may have dragged the piece.
      const [s, e] = [this.spot(path[i - 1] as number), this.spot(path[i] as number)];
      a.set(i === 1 ? p.x : s.x, 0, i === 1 ? p.z : s.z);
      b.set(e.x, 0, e.z);
      const far = this.head(p, a, b);
      const start = lifted;
      lifted = 0;
      if (!captures.length) {
        const near = a.distanceTo(b) < 0.7;
        await this.tween(near ? 170 : slideMs(far), (k) =>
          this.pose(
            p,
            a,
            b,
            near
              ? { along: ease(k), lift: start * (1 - k * k), lean: 0, flip: 0 }
              : slideAt(k, far, start),
          ),
        );
      } else {
        const over = captures[i - 1] as number;
        const { yaw } = p;
        let struck = false;
        await this.tween(hopMs(far), (k) => {
          this.pose(p, a, b, hopAt(k, far, start));
          // A king keeps its crown on: it spins upright instead.
          if (p.king) {
            p.yaw = yaw + p.turn;
            p.turn = 0;
          }
          if (struck || k < HOP_OVER) return;
          struck = true;
          cue('take', i, over);
          flights.push(this.knock(over, p, () => cue('tray', i, over)));
        });
      }
      this.pose(p, a, b, { along: 1, lift: 0, lean: 0, flip: 0 });
      this.thump(b, captures.length ? 0.07 + i * 0.02 : 0.025, p);
      this.dust(b.x, b.z, captures.length ? 9 : 4, captures.length ? 1 : 0.6);
      cue('land', i, path[i] as number);
    }
    this.pieces.set(to, p);
    this.mover = null;
    if (crowned) await this.crownPiece(p, () => cue('crown', 0, to));
    p.moving = false;
    if (flights.length) await Promise.race([Promise.all(flights), this.wait(260)]);
  }

  /** A taken piece is knocked up and tumbles into the taker's tray. */
  private async knock(sq: number, by: Piece, landed: () => void) {
    const p = this.pieces.get(sq);
    if (!p) return;
    this.pieces.delete(sq);
    const gone = this.taken[p.side];
    const n = gone.push(p) - 1;
    p.moving = true;
    p.king = false;
    p.hover = 0;
    const from = new Vector3(p.x, 0, p.z);
    const spot = this.traySpot(p.side, n);
    const to = new Vector3(spot.x, spot.y, spot.z);
    this.head(p, from, to);
    this.punch = this.calm || this.low ? 0 : Math.min(1, this.punch + 0.55);
    const chips = p.side === 'b' ? ['#3a2c28', '#e0b050'] : ['#f3e6c8', '#c4432e'];
    for (let i = 0; i < (this.low ? 5 : 14); i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 2.6;
      this.particles.add(from.x, 0.2, from.z, {
        shape: i % 3 ? 'scrap' : 'spark',
        color: i % 3 ? (chips[i % 2] as string) : '#ffd98a',
        size: i % 3 ? 0.13 : 0.34,
        ms: 420 + Math.random() * 320,
        out: [Math.cos(a) * speed + by.dx, 2 + Math.random() * 2.6, Math.sin(a) * speed + by.dz],
        gravity: 9,
        drag: 1.2,
      });
    }
    await this.tween(FLING_MS, (k) => this.pose(p, from, to, flingAt(k)));
    // The trays may have moved with the window meanwhile.
    Object.assign(p, this.traySpot(p.side, n), { turn: 0, moving: false });
    this.piecesMoved = true;
    landed();
  }

  /** A second disc drops onto the man, and the crown springs up in a ring of light. */
  private async crownPiece(p: Piece, landed: () => void) {
    p.king = true;
    p.crown = 0;
    let down = false;
    await this.tween(DROP_MS * 0.8, (k) => {
      p.above = dropAt(k * DROP_MS, 3.4);
      if (down || k < DROP_LANDS) return;
      down = true;
      landed();
      this.thump(p, 0.1, p);
      this.flashes.push({ x: p.x, z: p.z, from: performance.now(), color: '#ffd46a' });
      for (let i = 0; i < (this.low ? 8 : 26); i++) {
        const a = (i / 26) * Math.PI * 2;
        this.particles.add(p.x + Math.cos(a) * 0.4, 0.3, p.z + Math.sin(a) * 0.4, {
          shape: 'spark',
          color: i % 3 ? '#ffce5c' : '#fff3cf',
          size: 0.16 + Math.random() * 0.22,
          ms: 700 + Math.random() * 500,
          out: [Math.cos(a) * 0.7, 1.4 + Math.random() * 1.8, Math.sin(a) * 0.7],
          drag: 1.6,
        });
      }
    });
    p.above = 0;
    await this.tween(300, (k) => {
      p.crown = Math.max(0.01, backOut(k));
    });
  }

  /** Pieces lying round a landing jump a little. */
  private thump(at: { x: number; z: number }, power: number, by: Piece) {
    if (this.calm) return;
    const now = performance.now();
    for (const p of this.pieces.values()) {
      const far = Math.hypot(p.x - at.x, p.z - at.z);
      if (p === by || p.moving || far > 3) continue;
      p.bumpFrom = now + far * 22;
      p.bump = power * (1 - far / 3.2);
    }
  }

  private dust(x: number, z: number, many: number, power: number) {
    if (this.low) return;
    for (let i = 0; i < many; i++) {
      const a = ((i + Math.random()) / many) * Math.PI * 2;
      this.particles.add(x + Math.cos(a) * DISC_R, 0.05, z + Math.sin(a) * DISC_R, {
        shape: 'dust',
        color: '#e9dcbd',
        size: 0.2,
        grow: 2.4,
        ms: 380,
        opacity: 0.32 * power,
        out: [Math.cos(a) * 1.4 * power, 0.3, Math.sin(a) * 1.4 * power],
        drag: 4,
      });
    }
  }

  /** The winner's pieces jump for joy, with paper falling when it is the viewer's own win. */
  cheer(side: Side, party: boolean) {
    if (this.calm) return;
    const now = performance.now();
    this.cheering = { side, from: now };
    this.confettiAt = party && !this.low ? now : Infinity;
    void this.tween(1600, (k) => {
      const s = smooth(k);
      this.swing = { yaw: s * 0.12, tip: -s * 0.12, zoom: 1 - s * 0.05 };
    });
  }

  // --------------------------------------------------------------------------------------- Touch

  private pointAt(clientX: number, clientY: number, y: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.raycaster.setFromCamera(
      new Vector2(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        1 - ((clientY - rect.top) / rect.height) * 2,
      ),
      this.camera,
    );
    return this.raycaster.ray.intersectPlane(new Plane(UP, -y), new Vector3());
  }

  /** The square under a point of the canvas, in client pixels, or null. */
  squareAt(clientX: number, clientY: number): number | null {
    const hit = this.pointAt(clientX, clientY, DISC_H / 2);
    if (!hit) return null;
    const sign = this.flipped ? -1 : 1;
    const col = Math.floor(sign * hit.x + HALF);
    const row = Math.floor(sign * hit.z + HALF);
    if (col < 0 || col >= SIZE || row < 0 || row >= SIZE) return null;
    return row * SIZE + col;
  }

  /** A square's centre on screen, in client pixels. */
  screenOf(sq: number) {
    const { x, z } = this.spot(sq);
    const p = new Vector3(x, DISC_H / 2, z).project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + ((p.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - p.y) / 2) * rect.height,
    };
  }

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

  /** Asks for a frame; `pieces` when what casts a shadow has changed. */
  invalidate(pieces = false) {
    this.restless = true;
    if (pieces) this.piecesMoved = true;
    if (!this.raf && !this.hidden && !this.staged)
      this.raf = requestAnimationFrame((now) => this.frame(now));
  }

  private frame(now: number) {
    this.raf = 0;
    const gap = now - this.ticked;
    this.ticked = now;
    if (this.restless) this.govern(gap);
    const swaying = !this.low && !this.calm && !this.still;
    if (this.restless || now - this.drawn >= IDLE_MS - 4) {
      const dt = Math.min(0.05, (now - this.drawn) / 1000);
      this.drawn = now;
      this.restless = this.advance(now, dt);
      if (swaying) {
        const s = now / 1000;
        shade.sway.value.set(
          Math.sin(s * 0.5) * 0.011 + Math.sin(s * 1.27) * 0.0035,
          Math.cos(s * 0.41) * 0.009 + Math.sin(s * 1.63) * 0.003,
        );
      }
      this.draw(now);
    }
    if ((this.restless || swaying) && !this.raf && !this.hidden)
      this.raf = requestAnimationFrame((next) => this.frame(next));
  }

  /** Moves everything on; whether something still moves. */
  private advance(now: number, dt: number) {
    let busy = this.tweens.size > 0;
    if (busy) this.piecesMoved = true;
    for (const t of [...this.tweens]) {
      const k = Math.min(1, (now - t.start) / t.ms);
      if (k < 0) continue;
      t.step(k);
      if (k < 1) continue;
      this.tweens.delete(t);
      t.done();
    }
    for (const [sq, p] of this.pieces) {
      if (p.moving) continue;
      const held = this.held?.square === sq ? this.held : null;
      const want = sq === this.marks.picked ? PICK_LIFT : 0;
      if (p.hover !== want) {
        p.hover = Math.abs(p.hover - want) < 0.004 ? want : lerp(p.hover, want, follow(18, dt));
        busy = this.piecesMoved = true;
      }
      const at = held ?? this.spot(sq);
      const off = Math.hypot(at.x - p.x, at.z - p.z);
      if (off > 0) {
        const k = off < 0.004 ? 1 : follow(held ? 30 : 16, dt);
        p.x = lerp(p.x, at.x, k);
        p.z = lerp(p.z, at.z, k);
        busy = this.piecesMoved = true;
      }
      if (now < p.bumpFrom + BUMP_MS) busy = this.piecesMoved = true;
    }
    if (this.cheering) {
      const age = now - this.cheering.from;
      busy = this.piecesMoved = true;
      if (age > 3200) this.cheering = null;
      else if (age < 2400 && now > this.confettiAt) {
        this.confettiAt = now + 40;
        for (let i = 0; i < 3; i++)
          this.particles.add((Math.random() - 0.5) * 11, 5.5, (Math.random() - 0.6) * 9, {
            shape: 'scrap',
            color: PAPER[Math.floor(Math.random() * PAPER.length)] as string,
            size: 0.26,
            ms: 2600,
            out: [(Math.random() - 0.5) * 2, -0.4, (Math.random() - 0.5) * 2],
            gravity: 2.4,
            drag: 0.9,
          });
      }
    }
    if (this.punch > 0) {
      this.punch = Math.max(0, this.punch - dt * 3.2);
      busy = true;
    }
    this.flashes = this.flashes.filter((f) => now - f.from < 800);
    if (this.particles.busy) busy = true;
    this.particles.update(dt);
    return busy || this.flashes.length > 0;
  }

  /** The marks as they are now: each springs up after the one before it. */
  private markList(now: number): Mark[] {
    const { picked, targets, hops, movable, prey, last } = this.marks;
    const list: Mark[] = [];
    const since = new Map<string, number>();
    const put = (
      kind: Mark['kind'],
      squares: number[],
      color: string,
      { size = 1, opacity = 1, step = 0 } = {},
    ) => {
      for (const [i, sq] of squares.entries()) {
        const key = `${kind}${sq}`;
        const from = this.markedAt.get(key) ?? now;
        since.set(key, from);
        const age = this.staged ? 1000 : now - from - i * step;
        if (age < 240) this.restless = true;
        const shown = kind === 'goal' || kind === 'dot' ? backOut(age / 240) : ease(age / 180);
        if (age > 0 || !step) list.push({ kind, ...this.spot(sq), color, shown, size, opacity });
      }
    };
    put('tint', last, '#f2b33a', { opacity: 0.42 });
    put('ring', movable, '#ffcf5a', { size: 1.02 });
    if (picked !== null) {
      put('tint', [picked], '#ffe9a8', { opacity: 0.4 });
      if (this.held) put('dot', [picked], '#fff3c4', { opacity: 0.35 });
    }
    put('prey', prey, '#ff5a3c', { size: 1.06 });
    put('goal', targets, '#fff1b8', { size: 0.86, step: 28 });
    put('dot', hops, '#fff1b8', { opacity: 0.8 });
    this.markedAt = since;
    for (const f of this.flashes)
      list.push({
        kind: 'beam',
        x: f.x,
        z: f.z,
        color: f.color,
        shown: ease((now - f.from) / 800),
        size: 3.4,
      });
    return list;
  }

  private draw(now: number) {
    this.sheet.draw(this.markList(now), (now / 1000) % 1000);
    if (this.piecesMoved) {
      this.piecesMoved = false;
      this.poseAll(now);
      this.renderer.shadowMap.needsUpdate = true;
    }
    if (!this.staged) {
      const { yaw, tip, zoom } = this.swing;
      this.placeCamera(yaw, tip, zoom * (1 - 0.035 * smooth(this.punch)));
    }
    this.renderer.render(this.scene, this.camera);
  }

  /** Writes every piece's place into the instances. */
  private poseAll(now: number) {
    const count = { b: 0, w: 0 };
    let crowned = 0;
    const put = (p: Piece, y: number) => {
      const middle = p.king ? DISC_H : DISC_H / 2;
      this.q.setFromAxisAngle(this.v.set(p.dz, 0, -p.dx), p.turn);
      this.q.multiply(this.q2.setFromAxisAngle(UP, p.yaw));
      const lay = (up: number, size: number) => {
        this.v.set(0, up - middle, 0).applyQuaternion(this.q);
        this.v.set(p.x + this.v.x, y + middle + this.v.y, p.z + this.v.z);
        return this.m.compose(this.v, this.q, this.one.setScalar(size));
      };
      const discs = this.discs[p.side];
      discs.setMatrixAt(count[p.side]++, lay(0, 1));
      if (!p.king) return;
      discs.setMatrixAt(count[p.side]++, lay(DISC_H - 0.01 + p.above, 1));
      if (p.crown > 0) this.crowns.setMatrixAt(crowned++, lay(DISC_H * 2 - 0.03, p.crown * 1.25));
    };
    for (const p of this.pieces.values()) {
      const cheer =
        this.cheering?.side === p.side ? cheerAt(now - this.cheering.from, p.x, p.z) : 0;
      put(p, p.y + p.hover + bumpAt(now - p.bumpFrom, p.bump) + cheer);
    }
    if (this.mover) put(this.mover, this.mover.y);
    for (const side of ['b', 'w'] as const) for (const p of this.taken[side]) put(p, p.y);
    for (const side of ['b', 'w'] as const) this.discs[side].count = count[side];
    this.crowns.count = crowned;
    for (const mesh of [this.discs.b, this.discs.w, this.crowns])
      mesh.instanceMatrix.needsUpdate = true;
  }

  /** Lowers the resolution, then stops the leaves, when frames keep taking too long. */
  private govern(gap: number) {
    if (gap > 200) return;
    this.slow = Math.max(0, this.slow + (gap > 26 ? gap : -gap));
    if (this.slow < 900) return;
    this.slow = 0;
    if (this.ratio > 1) {
      this.ratio = Math.max(1, this.ratio - 0.5);
      this.renderer.setPixelRatio(this.ratio);
      this.renderer.setSize(this.width, this.height, false);
    } else this.still = true;
  }

  // ------------------------------------------------------------------------------- The Hub's art

  /** `?splash`: a staged moment, low over the board, right of the middle. */
  stage(board: string, marks: Marks) {
    this.staged = true;
    this.setBoard(board);
    this.marks = marks;
    const picked = this.pieces.get(marks.picked ?? -1);
    if (picked) picked.hover = PICK_LIFT * 1.6;
  }

  private frameStage() {
    const { camera, width, height } = this;
    camera.fov = 26;
    this.elevation = MathUtils.degToRad(37);
    this.distance = 22;
    this.look.set(0.4, 0, 0.6);
    this.placeCamera(-0.42, 0, 1);
    camera.setViewOffset(width, height, -width * 0.185, 0, width, height);
  }

  /** Draws one frame now (splash art). */
  drawStage() {
    this.particles.setScale(this.height);
    this.draw(1000);
  }
}
