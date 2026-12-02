/**
 * The table in Three.js: a lacquered board under paper lanterns at night, a bronze drum to throw
 * the die on, and the horses. The board turns so the viewer's yard is at the near left. Every
 * animation returns a promise that settles when it has played (at once while the tab is hidden).
 */
import {
  ACESFilmicToneMapping,
  AdditiveBlending,
  AmbientLight,
  BoxGeometry,
  CanvasTexture,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DirectionalLight,
  DoubleSide,
  Fog,
  Group,
  HemisphereLight,
  type Material,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  MeshPhongMaterial,
  MeshStandardMaterial,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Raycaster,
  RingGeometry,
  Scene,
  SphereGeometry,
  SpotLight,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  TorusGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GATE, type Move, STABLE } from '../server/game/model.js';
import { boardTexture, drumTexture, skyTexture, woodTexture } from './art.js';
import { Effects, glowTexture } from './fx.js';
import { type Cell, cellOf, GRID, homeCells, LOOP, yardCentre } from './layout.js';
import {
  buildDie,
  buildHorse,
  DIE,
  faceUp,
  GOLD,
  glowOf,
  type HorseLook,
  lacquerOf,
} from './pieces.js';

/** The board's top face, above the table. */
const TOP = 0.42;
const HALF = GRID / 2;
/** The drum the die is thrown on, beside the board (world space, not turned with the board). */
const DRUM = new Vector3(11.2, 0, 1.2);
const DRUM_R = 2.1;
const DRUM_TOP = 0.62;
const DIE_CORNERS = [-1, 1].flatMap((x) =>
  [-1, 1].flatMap((y) => [-1, 1].map((z) => new Vector3(x, y, z).multiplyScalar(DIE * 0.42))),
);
export const STEP_MS = 230;
const LEAP_MS = 640;

/** A cell's centre on the board (board space). */
export function cellPoint(c: Cell, out = new Vector3()) {
  return out.set(c.x + 0.5 - HALF, TOP, c.y + 0.5 - HALF);
}

const ease = (k: number) => 1 - (1 - k) ** 3;
const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - (-2 * k + 2) ** 3 / 2);

interface Tween {
  start: number;
  ms: number;
  step: (k: number) => void;
  done: () => void;
}

interface HorseView {
  seat: number;
  index: number;
  color: number;
  look: HorseLook;
  hit: Mesh;
  position: number;
  /** Moving or flying: no idle bob. */
  busy: boolean;
  halo: Sprite;
  ring: Mesh;
  movable: boolean;
  /** About to be kicked: it trembles. */
  dread: boolean;
}

export class BoardView {
  readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(34, 1, 0.5, 200);
  private readonly board = new Group();
  private readonly fx: Effects;
  private readonly raycaster = new Raycaster();
  private readonly pointer = new Vector2();
  private readonly tweens = new Set<Tween>();
  private horses: HorseView[][] = [];
  private colors: number[] = [];
  private readonly die: Mesh;
  private readonly dieMaterials: MeshStandardMaterial[];
  private readonly dieGlow: Sprite;
  private readonly dieShadow: Mesh;
  private readonly key: DirectionalLight;
  private readonly spot: SpotLight;
  private readonly lanterns: { group: Group; glow: Sprite; phase: number }[] = [];
  private readonly yardGlows: Mesh[] = [];
  private readonly tileGlow = new Map<string, { mesh: Mesh; heat: number; tint: Color }>();
  private readonly preview: Sprite[] = [];
  private readonly target: Mesh;
  private readonly glowMap = glowTexture();
  private readonly shadowMap: CanvasTexture;
  private boardMaterial: MeshPhongMaterial | null = null;
  private active = -1;
  private canRoll = false;
  private dieValue = 3;
  private dieYaw = 0.4;
  private rolling = false;
  private viewer = 0;
  private dieUp = false;
  private readonly dieHome = new Vector3(DRUM.x, DRUM_TOP + DIE / 2, DRUM.z);
  private readonly arrow: Group;
  private pointed: HorseView | null = null;
  private readonly corner = new Vector3();
  private shakeUntil = 0;
  private shakePower = 0;
  private hidden = false;
  private low = false;
  private raf = 0;
  private last = performance.now();
  private emberClock = 0;
  private readonly look = new Vector3();
  private fitDistance = 30;
  private orbit = 0;
  private orbitTarget = 0;

  constructor(canvas: HTMLCanvasElement) {
    const r = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = SRGBColorSpace;
    r.toneMapping = ACESFilmicToneMapping;
    r.toneMappingExposure = 1.1;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer = r;
    this.fx = new Effects(this.scene);

    this.scene.background = skyTexture();
    this.scene.fog = new Fog('#1a0b0e', 34, 80);
    this.scene.environment = this.environment();

    this.scene.add(new HemisphereLight('#ffd9b0', '#2a1020', 0.55));
    this.scene.add(new AmbientLight('#3a2030', 0.35));
    const key = new DirectionalLight('#ffe2b8', 2.1);
    key.position.set(-9, 22, 12);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const sc = key.shadow.camera;
    sc.left = -16;
    sc.right = 16;
    sc.top = 16;
    sc.bottom = -16;
    sc.near = 5;
    sc.far = 60;
    key.shadow.bias = -0.0004;
    key.shadow.radius = 4;
    this.scene.add(key, key.target);
    this.key = key;

    this.spot = new SpotLight('#ffffff', 0, 40, MathUtils.degToRad(22), 0.6, 1.2);
    this.spot.position.set(0, 18, 0);
    this.scene.add(this.spot, this.spot.target);

    this.buildTable();
    this.buildBoard();
    this.scene.add(this.board);

    const die = buildDie();
    this.die = die.mesh;
    this.dieMaterials = die.materials;
    this.scene.add(this.die);
    this.dieGlow = new Sprite(
      new SpriteMaterial({
        map: this.glowMap,
        color: GOLD,
        blending: AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0,
      }),
    );
    this.dieGlow.scale.setScalar(3.2);
    this.scene.add(this.dieGlow);
    this.shadowMap = glowTexture([
      [0, 'rgba(0,0,0,0.75)'],
      [0.6, 'rgba(0,0,0,0.3)'],
      [1, 'rgba(0,0,0,0)'],
    ]);
    this.dieShadow = new Mesh(
      new PlaneGeometry(1.5, 1.5),
      new MeshBasicMaterial({ map: this.shadowMap, transparent: true, depthWrite: false }),
    );
    this.dieShadow.rotation.x = -Math.PI / 2;
    this.scene.add(this.dieShadow);
    this.restDie();

    for (let i = 0; i < 8; i++) {
      const s = new Sprite(
        new SpriteMaterial({
          map: this.glowMap,
          blending: AdditiveBlending,
          depthWrite: false,
          transparent: true,
          opacity: 0,
        }),
      );
      s.scale.setScalar(0.55);
      s.visible = false;
      this.board.add(s);
      this.preview.push(s);
    }
    this.target = new Mesh(
      new RingGeometry(0.34, 0.46, 40),
      new MeshBasicMaterial({
        color: GOLD,
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
        toneMapped: false,
      }),
    );
    this.target.rotation.x = -Math.PI / 2;
    this.target.visible = false;
    this.board.add(this.target);
    this.arrow = this.buildArrow();
    this.board.add(this.arrow);

    this.buildLanterns();
    void document.fonts?.load('900 40px "Be Vietnam Pro"').then(() => this.repaintBoard());
    this.frame = this.frame.bind(this);
  }

  /** A small warm room for the lacquer and gold to reflect. */
  private environment() {
    const room = new Scene();
    room.background = new Color('#1b0e0c');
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
    panel('#ffcf96', 4, 8, 3, new Vector3(-6, 9, 6));
    panel('#ff7a4a', 2, 3, 3, new Vector3(8, 5, -6));
    panel('#ff9f5a', 2, 3, 3, new Vector3(-8, 5, -7));
    panel('#7fa8ff', 0.8, 6, 2, new Vector3(4, 3, 10));
    panel('#3a1a12', 1, 40, 40, new Vector3(0, -10, 0));
    const pm = new PMREMGenerator(this.renderer);
    const env = pm.fromScene(room, 0.04).texture;
    pm.dispose();
    return env;
  }

  private buildTable() {
    const wood = woodTexture();
    const table = new Mesh(
      new PlaneGeometry(120, 120),
      new MeshLambertMaterial({ map: wood, color: '#9a7a66' }),
    );
    table.rotation.x = -Math.PI / 2;
    table.receiveShadow = true;
    this.scene.add(table);

    const drum = new Group();
    const bronze = new MeshStandardMaterial({ color: '#a26a32', metalness: 0.85, roughness: 0.38 });
    const face = new MeshStandardMaterial({
      map: drumTexture(),
      metalness: 0.75,
      roughness: 0.42,
      color: '#ffffff',
    });
    const body = new Mesh(new CylinderGeometry(DRUM_R, DRUM_R * 1.04, DRUM_TOP, 64, 1, false), [
      bronze,
      face,
      bronze,
    ]);
    body.position.y = DRUM_TOP / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    const lip = new Mesh(new TorusGeometry(DRUM_R, 0.07, 10, 64), bronze);
    lip.rotation.x = Math.PI / 2;
    lip.position.y = DRUM_TOP;
    drum.add(body, lip);
    drum.position.copy(DRUM);
    this.scene.add(drum);
  }

  private buildBoard() {
    const lacquer = new MeshStandardMaterial({ color: '#2a0b08', roughness: 0.25, metalness: 0.1 });
    const gold = new MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.3 });
    const slab = new Mesh(new BoxGeometry(GRID + 1.2, TOP - 0.02, GRID + 1.2), lacquer);
    slab.position.y = (TOP - 0.02) / 2;
    slab.castShadow = true;
    slab.receiveShadow = true;
    this.board.add(slab);
    for (const [w, d, x, z] of [
      [GRID + 1.3, 0.14, 0, HALF + 0.6],
      [GRID + 1.3, 0.14, 0, -HALF - 0.6],
      [0.14, GRID + 1.3, HALF + 0.6, 0],
      [0.14, GRID + 1.3, -HALF - 0.6, 0],
    ] as const) {
      const rail = new Mesh(new BoxGeometry(w, 0.1, d), gold);
      rail.position.set(x, TOP + 0.02, z);
      rail.castShadow = true;
      this.board.add(rail);
    }
    this.boardMaterial = new MeshPhongMaterial({
      map: boardTexture(),
      shininess: 60,
      specular: '#5a3a2a',
    });
    const face = new Mesh(new PlaneGeometry(GRID, GRID), this.boardMaterial);
    face.rotation.x = -Math.PI / 2;
    face.position.y = TOP;
    face.receiveShadow = true;
    this.board.add(face);

    const slotRing = new TorusGeometry(0.42, 0.045, 5, 28);
    for (let color = 0; color < 4; color++) {
      for (let h = 0; h < 4; h++) {
        const ring = new Mesh(slotRing, gold);
        cellPoint(cellOf(color, STABLE, h), ring.position).add(new Vector3(-0.5, 0.01, -0.5));
        ring.position.x += 0.5;
        ring.position.z += 0.5;
        ring.rotation.x = Math.PI / 2;
        this.board.add(ring);
      }
      const glow = new Mesh(
        new PlaneGeometry(6.2, 6.2),
        new MeshBasicMaterial({
          map: this.glowMap,
          color: glowOf(color),
          transparent: true,
          opacity: 0,
          blending: AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      glow.rotation.x = -Math.PI / 2;
      const yard = yardCentre(color);
      cellPoint(yard, glow.position);
      glow.position.y = TOP + 0.03;
      glow.renderOrder = 3;
      this.board.add(glow);
      this.yardGlows.push(glow);
    }

    const tileGeometry = new PlaneGeometry(0.92, 0.92);
    const cells = [...LOOP, ...[0, 1, 2, 3].flatMap((c) => homeCells(c))];
    for (const cell of cells) {
      const mesh = new Mesh(
        tileGeometry,
        new MeshBasicMaterial({
          color: '#000',
          transparent: true,
          blending: AdditiveBlending,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      mesh.rotation.x = -Math.PI / 2;
      cellPoint(cell, mesh.position);
      mesh.position.y = TOP + 0.015;
      mesh.renderOrder = 2;
      mesh.visible = false;
      this.board.add(mesh);
      this.tileGlow.set(`${cell.x},${cell.y}`, { mesh, heat: 0, tint: new Color() });
    }
  }

  /** Redraws the board's face once its lettering's font has loaded. */
  private repaintBoard() {
    if (!this.boardMaterial) return;
    this.boardMaterial.map?.dispose();
    this.boardMaterial.map = boardTexture();
    this.boardMaterial.needsUpdate = true;
  }

  /** Red paper lanterns hanging beside the table. */
  private buildLanterns() {
    const paper = new MeshStandardMaterial({
      color: '#b8180f',
      emissive: '#e8300f',
      emissiveIntensity: 0.75,
      roughness: 0.7,
      transparent: true,
      opacity: 0.95,
    });
    const gold = new MeshStandardMaterial({ color: GOLD, metalness: 1, roughness: 0.3 });
    const tassel = new MeshStandardMaterial({ color: '#b3171a', roughness: 0.8 });
    const spots = [
      [-12.4, 3.3, 0.6, 0.8],
      [15.4, 3.6, -4.6, 0.85],
    ] as const;
    for (const [i, [x, y, z, s]] of spots.entries()) {
      const group = new Group();
      const body = new Mesh(new SphereGeometry(0.9, 16, 10), paper);
      body.scale.set(1, 0.82, 1);
      const cap = new Mesh(new CylinderGeometry(0.42, 0.5, 0.18, 20), gold);
      cap.position.y = 0.78;
      const foot = cap.clone();
      foot.position.y = -0.78;
      const cord = new Mesh(new CylinderGeometry(0.02, 0.02, 12, 4), tassel);
      cord.position.y = 6.8;
      const tail = new Mesh(new CylinderGeometry(0.08, 0.14, 0.9, 8), tassel);
      tail.position.y = -1.3;
      for (let k = 0; k < 6; k++) {
        const rib = new Mesh(new TorusGeometry(0.9, 0.015, 3, 24), gold);
        rib.rotation.y = (k / 6) * Math.PI;
        rib.scale.set(1, 0.82, 1);
        group.add(rib);
      }
      group.add(body, cap, foot, cord, tail);
      group.scale.setScalar(s);
      group.position.set(x, y, z);
      const glow = new Sprite(
        new SpriteMaterial({
          map: this.glowMap,
          color: '#ff7a3a',
          blending: AdditiveBlending,
          depthWrite: false,
          transparent: true,
          opacity: 0.55,
        }),
      );
      glow.scale.setScalar(7 * s);
      glow.position.copy(group.position);
      this.scene.add(group, glow);
      this.lanterns.push({ group, glow, phase: i * 1.7 });
    }
  }

  private worldOf(local: Vector3, out = new Vector3()) {
    return this.board.localToWorld(out.copy(local));
  }

  /** Turns the board so `color`'s yard is at the near left. */
  setViewer(color: number) {
    this.viewer = color;
    this.board.rotation.y = ((color + 1) * Math.PI) / 2;
    this.board.updateMatrixWorld(true);
  }

  /** Places every horse where `horses` says, at once. */
  setHorses(colors: number[], horses: number[][]) {
    const fresh =
      this.colors.length !== colors.length || colors.some((c, i) => this.colors[i] !== c);
    if (fresh) {
      for (const team of this.horses) for (const h of team) this.board.remove(h.look.group);
      this.colors = [...colors];
      this.horses = colors.map((color, seat) =>
        Array.from({ length: 4 }, (_, index) => this.makeHorse(seat, index, color)),
      );
    }
    for (const [seat, team] of this.horses.entries()) {
      for (const h of team) {
        h.busy = false;
        h.look.body.position.set(0, 0, 0);
        h.look.body.rotation.set(0, 0, 0);
        h.look.body.scale.set(1, 1, 1);
        this.place(h, horses[seat]?.[h.index] ?? STABLE);
      }
    }
    this.markFinished(horses);
  }

  private makeHorse(seat: number, index: number, color: number): HorseView {
    const look = buildHorse(color);
    const hit = new Mesh(new CylinderGeometry(0.48, 0.48, 1.4, 12), new MeshBasicMaterial());
    (hit.material as Material).visible = false;
    hit.position.y = 0.6;
    hit.userData = { seat, index };
    look.group.add(hit);
    const halo = new Sprite(
      new SpriteMaterial({
        map: this.glowMap,
        color: GOLD,
        blending: AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.85,
      }),
    );
    halo.scale.setScalar(0.5);
    halo.position.y = 1.25;
    halo.visible = false;
    look.group.add(halo);
    const ring = new Mesh(
      new RingGeometry(0.4, 0.52, 40),
      new MeshBasicMaterial({
        color: glowOf(color),
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
        depthWrite: false,
        side: DoubleSide,
        toneMapped: false,
      }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.02;
    look.group.add(ring);
    this.board.add(look.group);
    return {
      seat,
      index,
      color,
      look,
      hit,
      position: STABLE,
      busy: false,
      halo,
      ring,
      movable: false,
      dread: false,
    };
  }

  /** Puts a horse on its square, facing the way it will go. */
  private place(h: HorseView, position: number) {
    h.position = position;
    const cell = cellOf(h.color, position, h.index);
    cellPoint(cell, h.look.group.position);
    h.look.group.rotation.y = this.facing(h.color, position, h.index);
  }

  /** The heading of a horse at `position`: along the track, or toward the middle. */
  private facing(color: number, position: number, horse: number) {
    const here = cellOf(color, position, horse);
    let next: Cell;
    if (position === STABLE || position > GATE) next = { x: 7, y: 7 };
    else if (position === GATE) next = homeCells(color)[0] as Cell;
    else next = cellOf(color, position + 1, horse);
    return Math.atan2(-(next.y - here.y), next.x - here.x);
  }

  private markFinished(horses: number[][]) {
    for (const [seat, team] of this.horses.entries()) {
      const positions = horses[seat] ?? [];
      let done = 0;
      while (done < 4 && positions.includes(GATE + 6 - done)) done++;
      for (const h of team) h.halo.visible = h.position > GATE && h.position >= GATE + 7 - done;
    }
  }

  /** Whose turn it is: their yard glows and the spotlight finds it. */
  setActive(color: number) {
    this.active = color;
  }

  /** The die bobs and glows, waiting for the viewer's tap. */
  setCanRoll(on: boolean) {
    this.canRoll = on;
  }

  /** Lights the horses the viewer can move. */
  setMovable(list: { seat: number; horse: number }[]) {
    for (const team of this.horses) for (const h of team) h.movable = false;
    for (const { seat, horse } of list) {
      const h = this.horses[seat]?.[horse];
      if (h) h.movable = true;
    }
  }

  /** A glowing arrow over the viewer's horse under the pointer; null hides it. */
  setPointed(seat: number, index: number | null) {
    this.pointed = index === null ? null : (this.horses[seat]?.[index] ?? null);
  }

  private buildArrow() {
    const material = new MeshBasicMaterial({ color: GOLD, toneMapped: false });
    const head = new Mesh(new ConeGeometry(0.26, 0.4, 24), material);
    head.rotation.x = Math.PI;
    const shaft = new Mesh(new CylinderGeometry(0.09, 0.09, 0.34, 16), material);
    shaft.position.y = 0.36;
    const glow = new Sprite(
      new SpriteMaterial({
        map: this.glowMap,
        color: GOLD,
        blending: AdditiveBlending,
        depthWrite: false,
        transparent: true,
        opacity: 0.9,
      }),
    );
    glow.scale.setScalar(1.6);
    glow.position.y = 0.2;
    const arrow = new Group();
    arrow.add(glow, head, shaft);
    arrow.scale.setScalar(1.8);
    arrow.visible = false;
    arrow.userData.glow = glow;
    return arrow;
  }

  /** Shows where a move would go: dots along its path and a ring where it lands. */
  showPreview(seat: number, move: Move | null) {
    for (const s of this.preview) s.visible = false;
    this.target.visible = false;
    for (const team of this.horses) for (const h of team) h.dread = false;
    if (!move) return;
    const color = this.colors[seat] ?? 0;
    const tint = move.kick ? '#ff4030' : glowOf(color);
    for (const [i, p] of move.path.entries()) {
      const s = this.preview[i];
      if (!s) break;
      cellPoint(cellOf(color, p, move.horse), s.position);
      s.position.y += 0.12;
      (s.material as SpriteMaterial).color.set(tint);
      s.userData.order = i;
      s.visible = true;
    }
    cellPoint(cellOf(color, move.to, move.horse), this.target.position);
    this.target.position.y += 0.03;
    (this.target.material as MeshBasicMaterial).color.set(move.kick ? '#ff4030' : GOLD);
    this.target.visible = true;
    if (move.kick) {
      const victim = this.horses[move.kick.seat]?.[move.kick.horse];
      if (victim) victim.dread = true;
    }
  }

  /** The horse under a screen point, or null. */
  horseAt(x: number, y: number) {
    this.setPointer(x, y);
    const hits = this.horses.flat().map((h) => h.hit);
    const found = this.raycaster.intersectObjects(hits, false)[0];
    if (!found) return null;
    return found.object.userData as { seat: number; index: number };
  }

  /** Whether a screen point is on the die or the drum. */
  dieAt(x: number, y: number) {
    this.setPointer(x, y);
    const p = this.raycaster.ray.intersectPlane(
      new (class {
        normal = new Vector3(0, 1, 0);
        constant = -DRUM_TOP;
        distanceToPoint(v: Vector3) {
          return v.y - DRUM_TOP;
        }
      })() as never,
      new Vector3(),
    );
    const onDrum = !!p && p.distanceTo(new Vector3(DRUM.x, DRUM_TOP, DRUM.z)) < DRUM_R + 0.3;
    return onDrum || this.raycaster.intersectObject(this.die, false).length > 0;
  }

  /** The die's spot on screen, in CSS pixels. */
  dieScreen() {
    const p = new Vector3(DRUM.x, DRUM_TOP, DRUM.z + DRUM_R * 0.9).project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: ((p.x + 1) / 2) * rect.width, y: ((1 - p.y) / 2) * rect.height };
  }

  private setPointer(x: number, y: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(
      ((x - rect.left) / rect.width) * 2 - 1,
      -((y - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(this.pointer, this.camera);
  }

  private tween(ms: number, step: (k: number) => void) {
    return new Promise<void>((done) => {
      if (this.hidden || ms <= 0) {
        step(1);
        done();
        return;
      }
      this.tweens.add({ start: performance.now(), ms, step, done });
    });
  }

  /** Lifts the die to where the viewer's throw starts, or lets it back down. */
  setDieUp(on: boolean) {
    this.dieUp = on;
  }

  /** Where `color`'s throw starts: high over the drum's edge on their side. */
  private launchPoint(color: number) {
    const yard = this.worldOf(cellPoint(yardCentre(color)));
    const toward = new Vector3(yard.x - DRUM.x, 0, yard.z - DRUM.z).normalize();
    const from = new Vector3(DRUM.x, 0, DRUM.z).addScaledVector(toward, DRUM_R * 1.1);
    from.y = 3.4;
    return { from, toward };
  }

  private restDie() {
    this.dieHome.set(DRUM.x, DRUM_TOP + DIE / 2, DRUM.z);
    this.die.position.set(DRUM.x, DRUM_TOP + DIE / 2, DRUM.z);
    this.die.quaternion.copy(faceUp(this.dieValue, this.dieYaw));
  }

  /** Shows `value` on the die at once. */
  setDie(value: number) {
    this.dieValue = value;
    if (!this.rolling) this.restDie();
  }

  /**
   * Throws the die from `color`'s side of the table: it flies up, tumbles, bounces twice on the
   * drum and settles on `value`. A six flares gold.
   */
  async roll(color: number, value: number) {
    this.rolling = true;
    this.canRoll = false;
    const { from, toward } = this.launchPoint(color);
    const rest = new Vector3(
      DRUM.x + (Math.random() - 0.5) * 1.2,
      DRUM_TOP + DIE / 2,
      DRUM.z + (Math.random() - 0.5) * 1.2,
    );
    const yaw = Math.random() * Math.PI * 2;
    const final = faceUp(value, yaw);
    const axis = new Vector3(toward.z, (Math.random() - 0.5) * 0.6, -toward.x).normalize();
    const turns = Math.PI * (5 + Math.random() * 2);
    const tumble = (k: number) =>
      new Quaternion().setFromAxisAngle(axis, turns * (1 - ease(k))).multiply(final);
    const startPos = this.die.position.clone();
    const startTurn = this.die.quaternion.clone();
    const launch = tumble(0);
    const lifted = startPos.distanceTo(from) < 1;
    await this.tween(lifted ? 140 : 200, (k) => {
      this.die.position.lerpVectors(startPos, from, ease(k));
      this.die.quaternion.slerpQuaternions(startTurn, launch, ease(k));
    });
    let bounced = 0;
    await this.tween(950, (k) => {
      const flat = ease(Math.min(1, k * 1.25));
      this.die.position.x = MathUtils.lerp(from.x, rest.x, flat);
      this.die.position.z = MathUtils.lerp(from.z, rest.z, flat);
      this.die.quaternion.copy(tumble(k));
      this.die.position.y = Math.max(rest.y + this.bounce(k, from.y - rest.y), this.floorOf());
      const landings = k < 0.42 ? 0 : k < 0.72 ? 1 : k < 0.9 ? 2 : 3;
      if (landings > bounced) {
        bounced = landings;
        this.fx.dust(this.die.position.clone().setY(DRUM_TOP), 6, 0.7);
        if (bounced === 1) this.shake(0.08, 120);
      }
    });
    this.dieValue = value;
    this.dieYaw = yaw;
    this.die.position.copy(rest);
    this.die.quaternion.copy(final);
    this.dieHome.copy(rest);
    this.rolling = false;
    if (value === 6) {
      const at = rest.clone();
      this.fx.sparks(at, GOLD, 60, 5, { up: 1.2, size: 0.2 });
      this.fx.ring(at.clone().setY(DRUM_TOP), GOLD, 3, 700);
      void this.tween(1100, (k) => {
        const glow = Math.sin(k * Math.PI);
        for (const m of this.dieMaterials) m.emissiveIntensity = glow * 0.9;
      });
    }
  }

  /** The lowest the die's centre can sit on the drum in its current turn, so no corner sinks in. */
  private floorOf() {
    let low = 0;
    for (const c of DIE_CORNERS)
      low = Math.min(low, this.corner.copy(c).applyQuaternion(this.die.quaternion).y);
    return DRUM_TOP - low;
  }

  /** Height of something dropped from `top` at time k: a fall and two smaller bounces. */
  private bounce(k: number, top: number) {
    if (k < 0.42) {
      const t = k / 0.42;
      return top * (1 - t * t);
    }
    if (k < 0.72) {
      const t = (k - 0.42) / 0.3;
      return 0.9 * 4 * t * (1 - t);
    }
    if (k < 0.9) {
      const t = (k - 0.72) / 0.18;
      return 0.3 * 4 * t * (1 - t);
    }
    return 0;
  }

  /** The die rolled but nothing can move: every horse of the seat gives a little shrug. */
  async stuck(seat: number) {
    const team = this.horses[seat] ?? [];
    await this.tween(420, (k) => {
      for (const h of team) {
        if (h.busy) continue;
        h.look.body.rotation.z = Math.sin(k * Math.PI * 4) * 0.12 * (1 - k);
      }
    });
  }

  /**
   * Plays a move: the horse leaps out of its yard or hops square by square, lighting each tile.
   * Landing on an opponent sends it flying home; reaching its last square raises a pillar of
   * light.
   */
  async move(seat: number, move: Move) {
    const h = this.horses[seat]?.[move.horse];
    if (!h) return;
    const color = h.color;
    const tint = glowOf(color);
    h.busy = true;
    const kicked = move.kick ? this.horses[move.kick.seat]?.[move.kick.horse] : undefined;
    if (move.from === STABLE) {
      await this.leap(h, cellPoint(cellOf(color, 0, h.index)));
      h.position = 0;
    } else {
      for (const [i, p] of move.path.entries()) {
        const lastStep = i === move.path.length - 1;
        const to = cellPoint(cellOf(color, p, h.index));
        const big = lastStep && !!kicked;
        await this.hop(h, to, big ? 1.4 : 0.42, big ? 380 : STEP_MS, tint);
        h.position = p;
        this.flashTile(cellOf(color, p, h.index), tint);
        if (!big) this.fx.dust(this.worldOf(to), 4, 0.55);
      }
    }
    h.look.group.rotation.y = this.facing(color, move.to, h.index);
    if (kicked) await this.kick(h, kicked);
    if (move.to > GATE) {
      const at = this.worldOf(cellPoint(cellOf(color, move.to, h.index)));
      if (move.finish) {
        this.fx.pillar(at, tint, 1800);
        this.fx.sparks(at.clone().setY(at.y + 0.6), GOLD, 70, 4.5, { up: 1.4, size: 0.2 });
        this.fx.confettiBurst(at, [lacquerOf(color), GOLD, '#fff3d6'], 50, 0.8);
        this.fx.ring(at, GOLD, 2.6, 800);
        h.halo.visible = true;
        await this.glowHorse(h, 900);
      } else {
        for (const [i, cell] of homeCells(color).entries()) {
          if (i < move.to - GATE) this.flashTile(cell, tint, 0.7);
        }
      }
    }
    h.busy = false;
  }

  /** Out of the yard: a high leap with a twirl, a burst where it lands. */
  private async leap(h: HorseView, to: Vector3) {
    const from = h.look.group.position.clone();
    const tint = glowOf(h.color);
    this.fx.ring(this.worldOf(from), tint, 1.4, 500);
    const yaw0 = h.look.group.rotation.y;
    const yaw1 = this.facing(h.color, 0, h.index);
    let trail = 0;
    await this.tween(LEAP_MS, (k) => {
      const e = easeInOut(k);
      h.look.group.position.lerpVectors(from, to, e);
      h.look.group.position.y = TOP + 2.2 * 4 * e * (1 - e);
      h.look.group.rotation.y = MathUtils.lerp(yaw0, yaw1 + Math.PI * 2, e);
      if (k > trail) {
        trail = k + 0.05;
        this.fx.trail(
          this.worldOf(h.look.group.position.clone().setY(h.look.group.position.y + 0.4)),
          tint,
        );
      }
    });
    h.look.group.position.copy(to);
    h.look.group.rotation.y = yaw1;
    const at = this.worldOf(to);
    this.fx.ring(at, tint, 2.2, 600);
    this.fx.sparks(at, tint, 36, 3.5, { up: 1 });
    this.fx.dust(at, 10, 1);
    this.flashTile(cellOf(h.color, 0, h.index), tint);
    await this.squash(h);
  }

  /** One hop to `to`, turning to face it, with a squash on landing. */
  private async hop(h: HorseView, to: Vector3, height: number, ms: number, tint: string) {
    const from = h.look.group.position.clone();
    const yaw = Math.atan2(-(to.z - from.z), to.x - from.x);
    const g = h.look.group;
    let turn = yaw - g.rotation.y;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    const yaw0 = g.rotation.y;
    await this.tween(ms, (k) => {
      g.position.lerpVectors(from, to, k);
      g.position.y = TOP + height * 4 * k * (1 - k);
      g.rotation.y = yaw0 + turn * Math.min(1, k * 3);
      const stretch = 1 + 0.12 * Math.sin(k * Math.PI);
      h.look.body.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));
      if (height > 1 && Math.random() < 0.5) {
        this.fx.trail(this.worldOf(g.position.clone().setY(g.position.y + 0.4)), tint, 0.18);
      }
    });
    g.position.copy(to);
    await this.squash(h, height > 1 ? 0.62 : 0.82, height > 1 ? 160 : 70);
  }

  private async squash(h: HorseView, depth = 0.75, ms = 110) {
    await this.tween(ms, (k) => {
      const s = 1 - (1 - depth) * Math.sin(k * Math.PI);
      h.look.body.scale.set(1 / Math.sqrt(s), s, 1 / Math.sqrt(s));
    });
    h.look.body.scale.set(1, 1, 1);
  }

  /** The mover slams down; the victim is flung spinning across the board back to its yard. */
  private async kick(mover: HorseView, victim: HorseView) {
    const at = this.worldOf(mover.look.group.position);
    const hurt = glowOf(victim.color);
    this.shake(0.45, 420);
    this.fx.ring(at, '#fff0d0', 3.2, 520);
    this.fx.ring(at, hurt, 2.2, 700);
    this.fx.sparks(at.clone().setY(at.y + 0.3), hurt, 70, 6, { up: 0.9, size: 0.2 });
    this.fx.sparks(at.clone().setY(at.y + 0.3), '#fff6d8', 24, 7, { up: 0.6, size: 0.12 });
    this.fx.dust(at, 16, 1.6);
    victim.busy = true;
    victim.dread = false;
    const from = victim.look.group.position.clone();
    const home = cellPoint(cellOf(victim.color, STABLE, victim.index));
    const g = victim.look.group;
    const spinX = (Math.random() < 0.5 ? -1 : 1) * Math.PI * 4;
    const spinZ = (Math.random() < 0.5 ? -1 : 1) * Math.PI * 2;
    let trail = 0;
    await this.tween(1050, (k) => {
      const e = easeInOut(k);
      g.position.lerpVectors(from, home, e);
      g.position.y = TOP + 4.2 * 4 * e * (1 - e);
      victim.look.body.rotation.set(spinX * e, 0, spinZ * e);
      if (k > trail) {
        trail = k + 0.03;
        this.fx.trail(this.worldOf(g.position.clone().setY(g.position.y + 0.4)), hurt, 0.26);
      }
    });
    victim.look.body.rotation.set(0, 0, 0);
    this.place(victim, STABLE);
    const land = this.worldOf(home);
    this.fx.dust(land, 12, 1.1);
    this.fx.ring(land, hurt, 1.4, 450);
    this.shake(0.15, 160);
    await this.squash(victim, 0.6, 180);
    victim.busy = false;
  }

  private async glowHorse(h: HorseView, ms: number) {
    await this.tween(ms, (k) => {
      h.look.lacquer.emissiveIntensity = Math.sin(k * Math.PI) * 0.8;
      h.look.body.position.y = Math.sin(k * Math.PI) * 0.5;
      h.look.body.rotation.y = ease(k) * Math.PI * 2;
    });
    h.look.lacquer.emissiveIntensity = 0;
    h.look.body.position.y = 0;
    h.look.body.rotation.y = 0;
  }

  /** A team has finished: fireworks over the board, confetti and the horses dancing. */
  async celebrate(seat: number, big: boolean) {
    const team = this.horses[seat] ?? [];
    const color = team[0]?.color ?? 0;
    const tints = [lacquerOf(color), glowOf(color), GOLD, '#fff3d6'];
    const shells = big ? 9 : 4;
    for (let i = 0; i < shells; i++) {
      window.setTimeout(() => {
        const at = new Vector3(
          (Math.random() - 0.5) * 14,
          7 + Math.random() * 4,
          -4 + (Math.random() - 0.5) * 8,
        );
        this.fx.firework(at, tints[i % tints.length] as string);
      }, i * 260);
    }
    this.fx.confettiBurst(new Vector3(0, TOP, 0), tints, big ? 220 : 90, big ? 1.4 : 1);
    if (big) this.orbitTarget = 0.35;
    for (const h of team) h.busy = true;
    await this.tween(big ? 2600 : 1600, (k) => {
      for (const [i, h] of team.entries()) {
        const t = k * Math.PI * 6 + i * 0.8;
        h.look.body.position.y = Math.abs(Math.sin(t)) * 0.6;
        h.look.body.rotation.y = k * Math.PI * 4;
        h.look.lacquer.emissiveIntensity = 0.3 + 0.3 * Math.sin(t);
      }
    });
    for (const h of team) {
      h.look.body.position.y = 0;
      h.look.body.rotation.y = 0;
      h.look.lacquer.emissiveIntensity = 0;
      h.busy = false;
    }
  }

  private flashTile(cell: Cell, tint: string, heat = 1) {
    const t = this.tileGlow.get(`${cell.x},${cell.y}`);
    if (!t) return;
    t.heat = Math.max(t.heat, heat);
    t.tint.set(tint);
  }

  private shake(power: number, ms: number) {
    this.shakePower = Math.max(this.shakePower, power);
    this.shakeUntil = Math.max(this.shakeUntil, performance.now() + ms);
  }

  /** Fewer particles, no shadows and no lantern lights on the Hub's low graphics. */
  setGraphics(low: boolean) {
    this.low = low;
    this.fx.low = low;
    this.renderer.shadowMap.enabled = !low;
    this.renderer.setPixelRatio(low ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.scene.traverse((o: Object3D) => {
      if (o instanceof Mesh && o.material instanceof MeshStandardMaterial)
        o.material.needsUpdate = true;
    });
    this.resizeRenderer();
  }

  /** Stops drawing while the tab is hidden; animations then finish at once. */
  pause(hidden: boolean) {
    this.hidden = hidden;
    if (hidden) {
      cancelAnimationFrame(this.raf);
      this.raf = 0;
      for (const t of [...this.tweens]) {
        t.step(1);
        t.done();
      }
      this.tweens.clear();
    } else if (!this.raf) {
      this.last = performance.now();
      this.raf = requestAnimationFrame(this.frame);
    }
  }

  private size = { w: 1, h: 1, rect: { x: 0, y: 0, w: 1, h: 1 } };

  /** Fits the board and the drum into `rect`, a part of the w × h canvas. */
  resize(w: number, h: number, rect: { x: number; y: number; w: number; h: number }) {
    this.size = { w, h, rect };
    this.resizeRenderer();
  }

  private resizeRenderer() {
    const { w, h, rect } = this.size;
    this.renderer.setSize(w, h, false);
    const cam = this.camera;
    cam.aspect = rect.w / rect.h;
    cam.setViewOffset(rect.w, rect.h, -rect.x, -rect.y, w, h);
    this.fit();
    const scale =
      (h * this.renderer.getPixelRatio()) / (2 * Math.tan(MathUtils.degToRad(cam.fov / 2)));
    this.fx.setScale(scale * (rect.h / h));
  }

  /** The camera's distance that keeps the board and the drum inside the frame. */
  private fit() {
    const xs = [-HALF - 0.7, HALF + 0.7, DRUM.x + DRUM_R];
    const zs = [-HALF - 0.7, HALF + 0.7];
    const points: Vector3[] = [];
    for (const x of xs) for (const z of zs) points.push(new Vector3(x, TOP, z));
    points.push(new Vector3(0, 1.4, -HALF), new Vector3(DRUM.x, 1.5, DRUM.z - DRUM_R));
    const minX = Math.min(...points.map((p) => p.x));
    const maxX = Math.max(...points.map((p) => p.x));
    this.look.set((minX + maxX) / 2, 0, 0.6);
    let lo = 8;
    let hi = 120;
    for (let i = 0; i < 30; i++) {
      const d = (lo + hi) / 2;
      this.placeCamera(d, 0);
      this.camera.updateMatrixWorld(true);
      const inside = points.every((p) => {
        const q = p.clone().project(this.camera);
        return Math.abs(q.x) < 0.97 && Math.abs(q.y) < 0.95;
      });
      if (inside) hi = d;
      else lo = d;
    }
    this.fitDistance = hi;
    this.placeCamera(hi, 0);
  }

  private placeCamera(distance: number, orbit: number) {
    const pitch = MathUtils.degToRad(46);
    const yaw = orbit;
    const cam = this.camera;
    cam.position.set(
      this.look.x + Math.sin(yaw) * Math.cos(pitch) * distance,
      this.look.y + Math.sin(pitch) * distance,
      this.look.z + Math.cos(yaw) * Math.cos(pitch) * distance,
    );
    cam.lookAt(this.look);
    cam.updateProjectionMatrix();
  }

  frame() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    for (const t of [...this.tweens]) {
      const k = Math.min(1, (now - t.start) / t.ms);
      t.step(k);
      if (k >= 1) {
        this.tweens.delete(t);
        t.done();
      }
    }
    this.animate(now, dt);
    this.fx.update(dt, now);
    this.renderer.render(this.scene, this.camera);
    if (!this.hidden) this.raf = requestAnimationFrame(this.frame);
  }

  private animate(now: number, dt: number) {
    const t = now / 1000;
    this.orbit += (this.orbitTarget - this.orbit) * Math.min(1, dt * 0.8);
    this.orbitTarget *= 0.995;
    this.placeCamera(this.fitDistance, this.orbit + Math.sin(t * 0.13) * 0.012);
    if (now < this.shakeUntil) {
      const p = this.shakePower * ((this.shakeUntil - now) / 400);
      this.camera.position.x += (Math.random() - 0.5) * p;
      this.camera.position.y += (Math.random() - 0.5) * p;
    } else this.shakePower = 0;

    for (const [color, glow] of this.yardGlows.entries()) {
      const m = glow.material as MeshBasicMaterial;
      const want = color === this.active ? 0.3 + 0.1 * Math.sin(t * 3) : 0;
      m.opacity += (want - m.opacity) * Math.min(1, dt * 5);
      glow.visible = m.opacity > 0.01;
    }
    if (this.active >= 0) {
      const yard = this.worldOf(cellPoint(yardCentre(this.active)));
      this.spot.target.position.lerp(yard, Math.min(1, dt * 4));
      this.spot.position.set(
        this.spot.target.position.x * 0.6,
        16,
        this.spot.target.position.z * 0.6 + 4,
      );
      this.spot.color.set(glowOf(this.active));
      this.spot.intensity += ((this.low ? 0 : 150) - this.spot.intensity) * Math.min(1, dt * 3);
    }

    for (const team of this.horses) {
      for (const h of team) {
        const ring = h.ring.material as MeshBasicMaterial;
        const want = h.movable ? 0.75 + 0.25 * Math.sin(t * 6 + h.index) : 0;
        ring.opacity += (want - ring.opacity) * Math.min(1, dt * 8);
        h.ring.visible = ring.opacity > 0.01;
        h.ring.scale.setScalar(h.movable ? 1 + 0.12 * Math.sin(t * 6 + h.index) : 1);
        if (h.halo.visible) {
          h.halo.position.y = 1.25 + Math.sin(t * 2 + h.index) * 0.05;
          (h.halo.material as SpriteMaterial).opacity = 0.6 + 0.3 * Math.sin(t * 3 + h.index);
        }
        if (h.busy) continue;
        const body = h.look.body;
        if (h.movable) {
          body.position.y = 0.12 + Math.sin(t * 6 + h.index) * 0.08;
          h.look.lacquer.emissiveIntensity = 0.18 + 0.12 * Math.sin(t * 6 + h.index);
        } else {
          body.position.y *= 0.8;
          h.look.lacquer.emissiveIntensity *= 0.9;
        }
        body.rotation.z = h.dread ? Math.sin(t * 40) * 0.06 : body.rotation.z * 0.85;
      }
    }

    for (const [i, s] of this.preview.entries()) {
      if (!s.visible) continue;
      const wave = 0.5 + 0.5 * Math.sin(t * 8 - i * 0.7);
      (s.material as SpriteMaterial).opacity = 0.35 + 0.5 * wave;
      s.scale.setScalar(0.4 + 0.2 * wave);
    }
    const pointed = this.pointed;
    this.arrow.visible = !!pointed;
    if (pointed) {
      const tint = pointed.movable ? GOLD : glowOf(pointed.color);
      for (const part of this.arrow.children) {
        (part as Mesh<never, MeshBasicMaterial | SpriteMaterial>).material.color.set(tint);
      }
      this.arrow.position.copy(pointed.look.group.position);
      this.arrow.position.y += 2.4 + Math.sin(t * 6) * 0.18;
      this.arrow.rotation.y = t * 2.5;
      const glow = this.arrow.userData.glow as Sprite;
      (glow.material as SpriteMaterial).opacity = 0.8 + 0.2 * Math.sin(t * 6);
    }
    if (this.target.visible) {
      this.target.scale.setScalar(1 + 0.15 * Math.sin(t * 7));
      this.target.rotation.z = t;
    }

    for (const tile of this.tileGlow.values()) {
      if (tile.heat <= 0.01) {
        tile.mesh.visible = false;
        continue;
      }
      tile.mesh.visible = true;
      (tile.mesh.material as MeshBasicMaterial).color
        .copy(tile.tint)
        .multiplyScalar(tile.heat * 0.9);
      tile.heat *= Math.exp(-dt * 2.2);
    }

    const glow = this.dieGlow.material as SpriteMaterial;
    if (!this.rolling) {
      const rest = DRUM_TOP + DIE / 2;
      const die = this.die.position;
      if (this.canRoll && this.dieUp) {
        const { from, toward } = this.launchPoint(this.viewer);
        from.y += Math.sin(t * 3) * 0.1;
        die.lerp(from, Math.min(1, dt * 7));
        this.die.rotateOnWorldAxis(this.corner.set(toward.z, 0.5, -toward.x).normalize(), dt * 2.4);
        glow.opacity += (0.95 - glow.opacity) * Math.min(1, dt * 6);
      } else {
        die.x += (this.dieHome.x - die.x) * Math.min(1, dt * 7);
        die.z += (this.dieHome.z - die.z) * Math.min(1, dt * 7);
        if (this.canRoll) {
          const bob = rest + 0.35 + Math.sin(t * 4) * 0.12;
          die.y += (bob - die.y) * Math.min(1, dt * 8);
          this.die.rotateOnWorldAxis(new Vector3(0, 1, 0), dt * 0.8);
          glow.opacity += (0.6 + 0.25 * Math.sin(t * 4) - glow.opacity) * Math.min(1, dt * 6);
        } else {
          die.y += (rest - die.y) * Math.min(1, dt * 10);
          glow.opacity += (0 - glow.opacity) * Math.min(1, dt * 6);
        }
      }
    }
    this.dieGlow.visible = glow.opacity > 0.01;
    this.dieGlow.position.copy(this.die.position).setY(DRUM_TOP + 0.3);
    this.dieShadow.position.set(this.die.position.x, DRUM_TOP + 0.01, this.die.position.z);
    const lift = Math.max(0, this.die.position.y - DRUM_TOP - DIE / 2);
    this.dieShadow.scale.setScalar(1 + lift * 0.25);
    (this.dieShadow.material as MeshBasicMaterial).opacity = Math.max(0.15, 0.9 - lift * 0.18);

    for (const l of this.lanterns) {
      l.group.rotation.z = Math.sin(t * 0.7 + l.phase) * 0.04;
      l.group.rotation.x = Math.sin(t * 0.5 + l.phase * 2) * 0.03;
      const flicker =
        0.85 + 0.1 * Math.sin(t * 9 + l.phase) + 0.05 * Math.sin(t * 23 + l.phase * 3);
      (l.glow.material as SpriteMaterial).opacity = 0.45 * flicker;
    }

    if (!this.low) {
      this.emberClock -= dt;
      if (this.emberClock <= 0) {
        this.emberClock = 0.12;
        const a = Math.random() * Math.PI * 2;
        const r = 9 + Math.random() * 6;
        const at = new Vector3(
          Math.cos(a) * r + 2,
          0.4 + Math.random() * 2,
          Math.sin(a) * r * 0.7 - 2,
        );
        this.fx.ember(
          at,
          Math.random() < 0.7 ? '#ffb45a' : '#ffe08a',
          0.08 + Math.random() * 0.06,
          4 + Math.random() * 3,
        );
      }
    }
    this.key.position.x = -9 + Math.sin(t * 0.05) * 0.5;
  }
}
