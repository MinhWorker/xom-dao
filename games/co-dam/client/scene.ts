/**
 * The board in Three.js: a walnut-framed draughts board with green and maple squares under a
 * warm lamp, and turned discs for pieces (a king carries a second disc and a brass crown). The
 * board turns so the viewer's men start at the near side. Moves hop along their path and taken
 * pieces lift away; every animation returns a promise that settles once it has played.
 */
import {
  ACESFilmicToneMapping,
  AmbientLight,
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  LatheGeometry,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
  RingGeometry,
  Scene,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { SIZE } from '../server/game/model.js';

const HALF = SIZE / 2;
const DISC_R = 0.39;
const DISC_H = 0.16;
const HOP_MS = 300;
const SLIDE_MS = 260;
const FLY_MS = 420;

const ease = (k: number) => 1 - (1 - k) ** 3;
const easeInOut = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

/** A square's centre in board space. */
const spot = (sq: number, y = 0, out = new Vector3()) =>
  out.set((sq % SIZE) - HALF + 0.5, y, Math.floor(sq / SIZE) - HALF + 0.5);

interface Tween {
  start: number;
  ms: number;
  step: (k: number) => void;
  done: () => void;
}

interface Piece {
  group: Group;
  letter: string;
  crown: Group;
  square: number;
}

/** What the board shows besides the pieces. */
export interface Marks {
  /** The picked piece. */
  picked: number | null;
  /** Squares a tap ends the move on. */
  targets: number[];
  /** Squares a tap goes on through (a capture with more than one way). */
  hops: number[];
  /** Pieces that can move now (shown faintly). */
  movable: number[];
  /** The last move's squares. */
  last: number[];
}

/** Wood grain and squares, drawn once into a texture. */
function boardTexture() {
  const px = 1024;
  const c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const cell = px / SIZE;
  let seed = 7;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  for (let r = 0; r < SIZE; r++) {
    for (let col = 0; col < SIZE; col++) {
      const dark = (r + col) % 2 === 1;
      const x = col * cell;
      const y = r * cell;
      const grad = g.createLinearGradient(x, y, x + cell, y + cell);
      if (dark) {
        grad.addColorStop(0, '#2f5a46');
        grad.addColorStop(1, '#244a39');
      } else {
        grad.addColorStop(0, '#ead5aa');
        grad.addColorStop(1, '#dcc292');
      }
      g.fillStyle = grad;
      g.fillRect(x, y, cell, cell);
      g.save();
      g.beginPath();
      g.rect(x, y, cell, cell);
      g.clip();
      const across = (r + col) % 2 === 0;
      for (let i = 0; i < 26; i++) {
        const o = rand() * cell;
        g.strokeStyle = dark
          ? `rgba(10, 30, 20, ${0.08 + rand() * 0.12})`
          : `rgba(120, 80, 30, ${0.05 + rand() * 0.1})`;
        g.lineWidth = 0.6 + rand() * 1.6;
        g.beginPath();
        if (across) {
          g.moveTo(x, y + o);
          g.bezierCurveTo(
            x + cell * 0.3,
            y + o + (rand() - 0.5) * 8,
            x + cell * 0.7,
            y + o + (rand() - 0.5) * 8,
            x + cell,
            y + o + (rand() - 0.5) * 4,
          );
        } else {
          g.moveTo(x + o, y);
          g.bezierCurveTo(
            x + o + (rand() - 0.5) * 8,
            y + cell * 0.3,
            x + o + (rand() - 0.5) * 8,
            y + cell * 0.7,
            x + o + (rand() - 0.5) * 4,
            y + cell,
          );
        }
        g.stroke();
      }
      g.restore();
      g.strokeStyle = 'rgba(0,0,0,0.18)';
      g.lineWidth = 2;
      g.strokeRect(x + 1, y + 1, cell - 2, cell - 2);
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** A disc's profile, turned: a rounded edge and a shallow dish on top. */
function discGeometry() {
  const pts: Vector2[] = [];
  const r = DISC_R;
  const h = DISC_H;
  pts.push(new Vector2(0, 0));
  pts.push(new Vector2(r - 0.03, 0));
  for (let i = 0; i <= 6; i++) {
    const a = -Math.PI / 2 + (i / 6) * Math.PI;
    pts.push(new Vector2(r - 0.03 + Math.cos(a) * 0.03, h / 2 + Math.sin(a) * (h / 2)));
  }
  pts.push(new Vector2(r - 0.06, h));
  pts.push(new Vector2(r - 0.08, h - 0.025));
  pts.push(new Vector2(r * 0.45, h - 0.035));
  pts.push(new Vector2(0, h - 0.03));
  return new LatheGeometry(pts, 48);
}

export class BoardView {
  readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(30, 1, 0.5, 120);
  private readonly board = new Group();
  private readonly raycaster = new Raycaster();
  private readonly plane = new Plane(new Vector3(0, 1, 0), 0);
  private readonly tweens = new Set<Tween>();
  private readonly pieces = new Map<number, Piece>();
  private readonly disc = discGeometry();
  private readonly crownGeo = new TorusGeometry(DISC_R * 0.56, 0.035, 10, 40);
  private readonly mats: Record<'b' | 'w', MeshStandardMaterial>;
  private readonly brass = new MeshStandardMaterial({
    color: '#d9a441',
    metalness: 0.85,
    roughness: 0.3,
  });
  private readonly key: DirectionalLight;
  private readonly marks = new Group();
  private readonly lastTint = new MeshBasicMaterial({
    color: '#f2c14e',
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  private readonly targetMat = new MeshBasicMaterial({
    color: '#fff3c4',
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  private readonly hopMat = new MeshBasicMaterial({
    color: '#fff3c4',
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
  });
  private readonly pickMat = new MeshBasicMaterial({
    color: '#ffd76a',
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    side: DoubleSide,
  });
  private readonly movableMat = new MeshBasicMaterial({
    color: '#ffe8a8',
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    side: DoubleSide,
  });
  private flipped = false;
  private hidden = false;
  private raf = 0;
  private width = 1;
  private height = 1;
  private hasPick = false;
  /** Splash art: a lower, wider view. */
  splash = false;

  constructor(canvas: HTMLCanvasElement) {
    const r = new WebGLRenderer({ canvas, antialias: true, alpha: true });
    r.outputColorSpace = SRGBColorSpace;
    r.toneMapping = ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.setClearColor(0x000000, 0);
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer = r;

    this.scene.environment = this.environment();
    this.scene.add(new HemisphereLight('#fff1d6', '#20302a', 0.7));
    this.scene.add(new AmbientLight('#ffffff', 0.15));
    const key = new DirectionalLight('#fff0d8', 2.2);
    key.position.set(-4, 12, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    const sc = key.shadow.camera;
    sc.left = sc.bottom = -6;
    sc.right = sc.top = 6;
    sc.near = 2;
    sc.far = 30;
    key.shadow.bias = -0.0005;
    key.shadow.radius = 3;
    this.scene.add(key, key.target);
    this.key = key;

    this.mats = {
      b: new MeshStandardMaterial({ color: '#232224', roughness: 0.32, metalness: 0.05 }),
      w: new MeshStandardMaterial({ color: '#efe4cc', roughness: 0.38, metalness: 0.02 }),
    };

    this.buildBoard();
    this.board.add(this.marks);
    this.scene.add(this.board);
  }

  private environment() {
    const room = new Scene();
    room.background = new Color('#161310');
    const panel = (color: string, intensity: number, w: number, h: number, p: Vector3) => {
      const m = new Mesh(
        new PlaneGeometry(w, h),
        new MeshBasicMaterial({
          color: new Color(color).multiplyScalar(intensity),
          side: DoubleSide,
        }),
      );
      m.position.copy(p);
      m.lookAt(0, 0, 0);
      room.add(m);
    };
    panel('#ffe2b0', 3.5, 8, 4, new Vector3(-5, 9, 6));
    panel('#9fd0b8', 1.2, 6, 3, new Vector3(7, 4, -6));
    panel('#ffffff', 0.8, 5, 2, new Vector3(3, 3, 9));
    const pm = new PMREMGenerator(this.renderer);
    const env = pm.fromScene(room, 0.04).texture;
    pm.dispose();
    return env;
  }

  private buildBoard() {
    const wood = new MeshStandardMaterial({ color: '#4a2c1a', roughness: 0.55, metalness: 0.05 });
    const frame = new Mesh(new BoxGeometry(SIZE + 0.9, 0.5, SIZE + 0.9), wood);
    frame.position.y = -0.27;
    frame.receiveShadow = true;
    frame.castShadow = true;
    this.board.add(frame);
    const inlay = new Mesh(
      new BoxGeometry(SIZE + 0.24, 0.04, SIZE + 0.24),
      new MeshStandardMaterial({ color: '#c99a4b', metalness: 0.6, roughness: 0.35 }),
    );
    inlay.position.y = -0.03;
    this.board.add(inlay);
    const top = new Mesh(
      new PlaneGeometry(SIZE, SIZE),
      new MeshStandardMaterial({ map: boardTexture(), roughness: 0.6, metalness: 0 }),
    );
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0;
    top.receiveShadow = true;
    this.board.add(top);
  }

  /** Sizes the drawing buffer and fits the board into it. */
  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    this.fit();
    this.invalidate();
  }

  /** Puts the camera behind the viewer's side, as close as lets the whole board show. */
  private fit() {
    const elevation = MathUtils.degToRad(this.splash ? 44 : 60);
    const yaw = this.splash ? MathUtils.degToRad(-24) : 0;
    const dir = new Vector3(
      Math.sin(yaw) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(yaw) * Math.cos(elevation),
    );
    const look = new Vector3(0, -0.1, this.splash ? 0 : 0.15);
    const edge = HALF + 0.45;
    const corners = [-1, 1].flatMap((x) =>
      [-1, 1].flatMap((z) => [-0.5, 0.2].map((y) => new Vector3(x * edge, y, z * edge))),
    );
    let distance = 20;
    for (let i = 0; i < 6; i++) {
      this.camera.position.copy(look).addScaledVector(dir, distance);
      this.camera.lookAt(look);
      this.camera.updateMatrixWorld();
      let worst = 0;
      for (const c of corners) {
        const p = c.clone().project(this.camera);
        worst = Math.max(worst, Math.abs(p.x), Math.abs(p.y));
      }
      distance *= worst / (this.splash ? 0.98 : 0.97);
    }
    this.camera.position.copy(look).addScaledVector(dir, distance);
    this.camera.lookAt(look);
    this.camera.updateProjectionMatrix();
  }

  setGraphics(low: boolean) {
    this.renderer.shadowMap.enabled = !low;
    this.key.castShadow = !low;
    this.renderer.setPixelRatio(low ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(this.width, this.height, false);
    this.scene.traverse((o) => {
      const m = (o as Mesh).material as MeshStandardMaterial | undefined;
      if (m && 'needsUpdate' in m) m.needsUpdate = true;
    });
    this.invalidate();
  }

  /** Turns the board so `flipped` (White) has its men near. */
  setFlipped(flipped: boolean) {
    if (flipped === this.flipped) return;
    this.flipped = flipped;
    this.board.rotation.y = flipped ? Math.PI : 0;
    this.invalidate();
  }

  /** Puts every piece where `board` has it, at once. */
  setBoard(board: string) {
    for (const t of [...this.tweens]) {
      this.tweens.delete(t);
      t.step(1);
      t.done();
    }
    for (const [sq, p] of [...this.pieces]) {
      const letter = board[sq] ?? '.';
      if (letter === p.letter) {
        spot(sq, 0, p.group.position);
        p.group.scale.setScalar(1);
        continue;
      }
      this.board.remove(p.group);
      this.pieces.delete(sq);
    }
    for (let sq = 0; sq < board.length; sq++) {
      const letter = board[sq] ?? '.';
      if (letter === '.' || this.pieces.has(sq)) continue;
      this.pieces.set(sq, this.makePiece(letter, sq));
    }
    this.invalidate();
  }

  private makePiece(letter: string, sq: number): Piece {
    const side = letter.toLowerCase() === 'b' ? 'b' : 'w';
    const group = new Group();
    const base = new Mesh(this.disc, this.mats[side]);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);
    const crown = new Group();
    const second = new Mesh(this.disc, this.mats[side]);
    second.position.y = DISC_H;
    second.castShadow = true;
    crown.add(second);
    const ring = new Mesh(this.crownGeo, this.brass);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = DISC_H * 2 - 0.025;
    crown.add(ring);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const tip = new Mesh(new CylinderGeometry(0, 0.05, 0.12, 6), this.brass);
      tip.position.set(Math.cos(a) * DISC_R * 0.56, DISC_H * 2 + 0.03, Math.sin(a) * DISC_R * 0.56);
      crown.add(tip);
    }
    crown.visible = letter === letter.toUpperCase();
    group.add(crown);
    spot(sq, 0, group.position);
    this.board.add(group);
    return { group, letter, crown, square: sq };
  }

  /** Shows the picked piece, the squares to tap and the last move. */
  setMarks(marks: Marks) {
    this.marks.clear();
    this.hasPick = marks.picked !== null;
    const flat = (
      geo: PlaneGeometry | CircleGeometry | RingGeometry,
      mat: MeshBasicMaterial,
      sq: number,
      y: number,
    ) => {
      const m = new Mesh(geo, mat);
      m.rotation.x = -Math.PI / 2;
      spot(sq, y, m.position);
      m.renderOrder = 2;
      this.marks.add(m);
      return m;
    };
    for (const sq of marks.last) flat(new PlaneGeometry(1, 1), this.lastTint, sq, 0.003);
    for (const sq of marks.movable)
      if (sq !== marks.picked)
        flat(new RingGeometry(DISC_R + 0.02, DISC_R + 0.07, 40), this.movableMat, sq, 0.006);
    if (marks.picked !== null) {
      const ring = flat(
        new RingGeometry(DISC_R + 0.02, DISC_R + 0.1, 48),
        this.pickMat,
        marks.picked,
        0.007,
      );
      ring.name = 'pick';
    }
    for (const sq of marks.targets) {
      const occupied = this.pieces.has(sq) && sq !== marks.picked;
      if (occupied) continue;
      flat(new CircleGeometry(0.16, 32), this.targetMat, sq, 0.008);
      flat(new RingGeometry(0.36, 0.42, 40), this.hopMat, sq, 0.008);
    }
    for (const sq of marks.hops) flat(new CircleGeometry(0.11, 24), this.hopMat, sq, 0.008);
    const lift = this.pieces.get(marks.picked ?? -1);
    for (const p of this.pieces.values()) {
      if (this.busy(p)) continue;
      p.group.position.y = p === lift ? 0.12 : 0;
    }
    this.invalidate();
  }

  private busy(p: Piece) {
    return p.group.userData.moving === true;
  }

  /**
   * Plays a move: the piece hops over each taken piece (or slides for a plain step), the taken
   * pieces lift away as it passes, and a crowned man gets its crown at the end.
   */
  async move(
    path: number[],
    captures: number[],
    crowned: boolean,
    cue: (name: 'land' | 'take' | 'crown') => void,
  ) {
    const from = path[0] as number;
    const piece = this.pieces.get(from);
    if (!piece) return;
    piece.group.userData.moving = true;
    this.pieces.delete(from);
    const taken = captures.map((sq) => ({ sq, p: this.pieces.get(sq) }));
    for (const t of taken) this.pieces.delete(t.sq);
    const a = new Vector3();
    const b = new Vector3();
    if (!captures.length) {
      spot(from, 0, a);
      spot(path[1] as number, 0, b);
      const lifted = piece.group.position.y;
      await this.tween(SLIDE_MS + Math.min(300, a.distanceTo(b) * 40), (k) => {
        const e = easeInOut(k);
        piece.group.position.lerpVectors(a, b, e);
        piece.group.position.y = lifted * (1 - e) + Math.sin(e * Math.PI) * 0.08;
      });
      cue('land');
    } else {
      for (let i = 1; i < path.length; i++) {
        spot(path[i - 1] as number, 0, a);
        spot(path[i] as number, 0, b);
        const over = taken.find((t) =>
          this.between(path[i - 1] as number, path[i] as number, t.sq),
        );
        let struck = false;
        const height = 0.55 + a.distanceTo(b) * 0.08;
        await this.tween(HOP_MS + a.distanceTo(b) * 30, (k) => {
          piece.group.position.lerpVectors(a, b, easeInOut(k));
          piece.group.position.y = Math.sin(k * Math.PI) * height;
          if (!struck && k > 0.5 && over?.p) {
            struck = true;
            cue('take');
            void this.fly(over.p);
          }
        });
        cue('land');
      }
      for (const t of taken) if (t.p?.group.parent) void this.fly(t.p);
    }
    const to = path[path.length - 1] as number;
    piece.square = to;
    piece.group.userData.moving = false;
    piece.group.position.y = 0;
    this.pieces.set(to, piece);
    if (crowned) {
      piece.letter = piece.letter.toUpperCase();
      piece.crown.visible = true;
      piece.crown.position.y = 1.4;
      cue('crown');
      await this.tween(FLY_MS, (k) => {
        piece.crown.position.y = 1.4 * (1 - ease(k));
      });
    }
  }

  /** Whether `sq` lies on the diagonal strictly between `a` and `b`. */
  private between(a: number, b: number, sq: number) {
    const [ar, ac, br, bc, r, c] = [a, a, b, b, sq, sq].map((v, i) =>
      i % 2 ? v % SIZE : Math.floor(v / SIZE),
    ) as number[];
    const dr = Math.sign((br as number) - (ar as number));
    const dc = Math.sign((bc as number) - (ac as number));
    const n = Math.abs((br as number) - (ar as number));
    for (let i = 1; i < n; i++)
      if ((ar as number) + dr * i === r && (ac as number) + dc * i === c) return true;
    return false;
  }

  /** A taken piece lifts, tips and fades off the board. */
  private async fly(p: Piece) {
    if (p.group.userData.flying) return;
    p.group.userData.flying = true;
    const start = p.group.position.clone();
    const side = this.flipped ? -1 : 1;
    const away = new Vector3(start.x > 0 ? 5.6 : -5.6, 0, start.z + side * 0.5);
    await this.tween(FLY_MS + 160, (k) => {
      const e = ease(k);
      p.group.position.lerpVectors(start, away, e);
      p.group.position.y = Math.sin(k * Math.PI) * 1.2;
      p.group.rotation.z = e * 1.4 * Math.sign(away.x);
      p.group.scale.setScalar(1 - e * 0.85);
    });
    this.board.remove(p.group);
  }

  /** The square under a point of the canvas, in client pixels, or null. */
  squareAt(clientX: number, clientY: number): number | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = new Vector3();
    if (!this.raycaster.ray.intersectPlane(this.plane, hit)) return null;
    this.board.worldToLocal(hit);
    const col = Math.floor(hit.x + HALF);
    const row = Math.floor(hit.z + HALF);
    if (col < 0 || col >= SIZE || row < 0 || row >= SIZE) return null;
    return row * SIZE + col;
  }

  /** A square's centre on screen, in client pixels. */
  screenOf(sq: number) {
    const p = spot(sq, 0.2);
    this.board.localToWorld(p);
    p.project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + ((p.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - p.y) / 2) * rect.height,
    };
  }

  pause(hidden: boolean) {
    this.hidden = hidden;
    if (hidden) {
      for (const t of [...this.tweens]) {
        this.tweens.delete(t);
        t.step(1);
        t.done();
      }
    } else this.invalidate();
  }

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

  invalidate() {
    if (!this.raf && !this.hidden) this.raf = requestAnimationFrame((now) => this.frame(now));
  }

  /** Draws one frame now (splash art). */
  draw() {
    this.renderer.render(this.scene, this.camera);
  }

  private frame(now: number) {
    this.raf = 0;
    for (const t of [...this.tweens]) {
      const k = Math.min(1, (now - t.start) / t.ms);
      t.step(k);
      if (k >= 1) {
        this.tweens.delete(t);
        t.done();
      }
    }
    if (this.hasPick) {
      const ring = this.marks.getObjectByName('pick') as Mesh | undefined;
      if (ring) (ring.material as MeshBasicMaterial).opacity = 0.7 + Math.sin(now / 220) * 0.25;
    }
    this.renderer.render(this.scene, this.camera);
    if (this.tweens.size || this.hasPick) this.invalidate();
  }
}
