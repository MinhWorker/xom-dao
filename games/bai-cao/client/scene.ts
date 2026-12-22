/**
 * The table in Three.js: a lacquered oval laid with felt, seen from the viewer's seat. The view
 * never moves by itself, so everything that stands still is drawn once into a picture (`bake`)
 * and only laid behind what moves: every card is an instance of one mesh, so is every chip, and
 * their shadows and glows are one more draw call. Nothing is drawn while nothing moves.
 * Every animation returns a promise that settles once it has played (at once in a hidden tab).
 */
import {
  type BufferGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  FramebufferTexture,
  HemisphereLight,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  NoColorSpace,
  NoToneMapping,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Scene,
  type ShaderMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import type { Card } from '../server/game/cards.js';
import {
  ATLAS,
  CHIPS,
  cardAtlas,
  chipAtlas,
  feltTexture,
  floorTexture,
  railTexture,
  TOKEN,
} from './art.js';
import {
  CARD_H,
  CARD_T,
  CARD_W,
  cardSpot,
  edgeAt,
  layoutTable,
  RAIL,
  type SeatSpot,
  type TableLayout,
} from './layout.js';
import {
  BREATHE_MS,
  breathe,
  chipsFor,
  DEAL_GAP,
  DEAL_MS,
  dealAt,
  ease,
  FLIP_GAP,
  FLIP_MS,
  flipAt,
  foldAt,
  lerp,
  PEEL_DIR,
  PEEL_REACH,
  PUSH_MS,
  pushAt,
  SHUFFLE_MS,
  shuffleAt,
  smooth,
  turnTo,
} from './motion.js';
import { Particles } from './particles.js';
import {
  CHIP_H,
  CHIP_R,
  cardGeometry,
  chipGeometry,
  feltGeometry,
  railGeometry,
  seedsGeometry,
  teaGeometry,
  trimGeometry,
} from './pieces.js';
import {
  cardMaterial,
  chipMaterial,
  LAMP,
  softMaterial,
  stillMaterial,
  vignetteMaterial,
} from './shaders.js';

const MOST_CARDS = 32;
const MOST_CHIPS = 72;
const MOST_SOFT = 64;
const DECK = 9;
const DECK_GAP = 0.03;
const DECK_SCALE = 1.02;
const FLAT = PEEL_REACH + 1;
const PETALS = ['#ffd45e', '#ffc02e', '#f6a5b4', '#e8536b', '#fff0c4'];

interface Tween {
  start: number;
  ms: number;
  step: (k: number) => void;
  done: () => void;
}

interface CardView {
  card: Card | null;
  up: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** 0 face up, π face down. */
  roll: number;
  scale: number;
  /** Where it is folded while peeled (`FLAT`: it isn't). */
  fold: number;
  shade: number;
  /** How gilded its edge is, 0 to 1. */
  gild: number;
  /** How high what it lies on is. */
  bed: number;
  /** How far the pointer has raised it, and how far it should. */
  hover: number;
  raise: number;
  hidden: boolean;
}

interface Pile {
  kind: number;
  x: number;
  y: number;
  z: number;
  scale: number;
  shade: number;
  /** Each chip off its place in the pile while it lands. */
  chips: { x: number; y: number; z: number; yaw: number; shown: boolean }[];
}

interface SeatView {
  spot: SeatSpot;
  cards: CardView[];
  bet: number;
  pile: Pile | null;
}

/** What the player hears of what happens on the table, and at which seat. */
export type Cue = (
  name: 'deal' | 'flip' | 'chip' | 'slide' | 'paid' | 'shuffle',
  seat: number,
) => void;

const follow = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export class TableView {
  readonly renderer: WebGLRenderer;
  /** What moves, and what is drawn once. */
  private readonly scene = new Scene();
  private readonly still = new Scene();
  private readonly camera = new PerspectiveCamera(26, 1, 1, 120);
  private readonly tweens = new Set<Tween>();
  private readonly particles = new Particles();
  private readonly cards: InstancedMesh<BufferGeometry, ShaderMaterial>;
  private readonly cardLook: InstancedBufferAttribute;
  private readonly chips: InstancedMesh<BufferGeometry, ShaderMaterial>;
  private readonly chipLook: InstancedBufferAttribute;
  private readonly soft: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly picture = stillMaterial();
  private readonly corners = new Mesh(new PlaneGeometry(2, 2), vignetteMaterial());
  private readonly felt = new Mesh(
    undefined,
    new MeshStandardMaterial({ roughness: 0.95, envMapIntensity: 0.25 }),
  );
  private readonly rail: Mesh;
  private readonly trim: Mesh;
  private readonly tea: Mesh;
  private readonly seeds: Mesh;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private seats: SeatView[] = [];
  private readonly piles = new Set<Pile>();
  private readonly loose = new Set<CardView>();
  private token: Pile;
  private dealer = -1;
  private riffle = 1;
  private layout: TableLayout = layoutTable(1.8, 2, 0);
  private count = 2;
  private viewer = 0;
  private painted = '';
  private gathering: Promise<void> = Promise.resolve();
  private glow: { cards: number[]; from: number } = { cards: [], from: 0 };
  private peeling = -1;

  private hidden = false;
  private low = false;
  private stale = true;
  private raf = 0;
  private ticked = 0;
  private width = 1;
  private height = 1;
  private readonly base = new Matrix4();
  private readonly lens = new Matrix4();
  private shake = 0;
  private shakeFrom = 0;
  /** Splash art: a lower, closer view, off to the right. */
  splash = false;
  cue: Cue = () => {};

  private readonly m = new Matrix4();
  private readonly q = new Quaternion();
  private readonly e = new Euler();
  private readonly v = new Vector3();
  private readonly s = new Vector3();

  constructor(canvas: HTMLCanvasElement) {
    const r = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = SRGBColorSpace;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.setClearColor('#120d0a');
    r.setPixelRatio(this.ratio());
    this.renderer = r;
    canvas.addEventListener('webglcontextrestored', () => {
      this.stale = true;
      this.invalidate();
    });

    const small = Math.min(screen.width, screen.height) < 700;
    this.cards = this.instances(
      cardGeometry(),
      cardMaterial(cardAtlas(small ? 192 : 256, r.capabilities.getMaxAnisotropy() > 4 ? 4 : 1)),
      MOST_CARDS,
    );
    this.cardLook = this.attribute(this.cards.geometry, 'look', MOST_CARDS, 4);
    this.chips = this.instances(chipGeometry(), chipMaterial(chipAtlas()), MOST_CHIPS);
    this.chipLook = this.attribute(this.chips.geometry, 'look', MOST_CHIPS, 2);
    this.soft = this.softSheet();
    const behind = new Mesh(new PlaneGeometry(2, 2), this.picture);
    behind.frustumCulled = false;
    behind.renderOrder = 2;
    this.scene.add(behind, this.particles.points);
    this.token = { kind: TOKEN, x: 0, y: 0, z: 0, scale: 0, shade: 1, chips: [] };

    const painted = new MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.32,
      side: DoubleSide,
    });
    this.rail = new Mesh(
      undefined,
      new MeshStandardMaterial({ map: railTexture(), roughness: 0.22, envMapIntensity: 1.1 }),
    );
    this.trim = new Mesh(
      undefined,
      new MeshStandardMaterial({ color: '#d9a748', metalness: 0.9, roughness: 0.28 }),
    );
    this.tea = new Mesh(teaGeometry(), painted);
    this.seeds = new Mesh(seedsGeometry(), painted);
    this.furnish();
  }

  private instances(geometry: BufferGeometry, material: ShaderMaterial, most: number) {
    const mesh = new InstancedMesh(geometry, material, most);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    this.scene.add(mesh);
    return mesh;
  }

  private attribute(geometry: BufferGeometry, name: string, most: number, size: number) {
    const a = new InstancedBufferAttribute(new Float32Array(most * size), size);
    a.setUsage(DynamicDrawUsage);
    geometry.setAttribute(name, a);
    return a;
  }

  private softSheet() {
    const geometry = new InstancedBufferGeometry();
    const plane = new PlaneGeometry(2, 2);
    // Its front must face up once laid flat.
    geometry.setIndex([0, 1, 2, 2, 1, 3]);
    geometry.setAttribute('position', plane.getAttribute('position'));
    for (const name of ['place', 'size', 'ink']) this.attribute(geometry, name, MOST_SOFT, 4);
    geometry.instanceCount = 0;
    const material = softMaterial();
    material.side = DoubleSide;
    const mesh = new Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    this.scene.add(mesh);
    return mesh;
  }

  // ------------------------------------------------------------------------------ What stands still

  /** The lamp, the room it lights and all that stands on the table or under it. */
  private furnish() {
    const room = new Scene();
    room.background = new Color('#1c1613');
    const panel = (color: string, power: number, w: number, h: number, at: Vector3) => {
      const mesh = new Mesh(
        new PlaneGeometry(w, h),
        new MeshBasicMaterial({
          color: new Color(color).multiplyScalar(power),
          side: DoubleSide,
        }),
      );
      mesh.position.copy(at);
      mesh.lookAt(0, 0, 0);
      room.add(mesh);
    };
    panel('#ffdfae', 9, 5, 2.4, new Vector3(-2, 7, -7));
    panel('#ffcf9a', 3, 9, 1.4, new Vector3(6, 6, 3));
    panel('#7fb7c9', 1.4, 4, 5, new Vector3(-9, 3, 2));
    const maker = new PMREMGenerator(this.renderer);
    this.still.environment = maker.fromScene(room, 0.02).texture;
    maker.dispose();

    const sun = new DirectionalLight('#ffe6c0', 3.1);
    sun.position.copy(LAMP).multiplyScalar(26);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -13,
      right: 13,
      bottom: -12,
      top: 12,
      near: 4,
      far: 60,
    });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 4;
    this.still.add(sun, sun.target, new HemisphereLight('#ffeeda', '#3c2a20', 0.75));

    const tiles = floorTexture();
    tiles.repeat.set(17, 17);
    const floor = new Mesh(
      new PlaneGeometry(64, 64),
      new MeshStandardMaterial({ map: tiles, color: '#5d5148', roughness: 0.85 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -5;
    for (const mesh of [this.felt, this.rail, this.trim, this.tea, this.seeds, floor]) {
      mesh.receiveShadow = true;
      mesh.castShadow = mesh !== floor && mesh !== this.felt;
      this.still.add(mesh);
    }
    this.corners.frustumCulled = false;
  }

  /** Builds the table anew for its shape and seats, and draws all that stands still into one
   * picture the size of the window. */
  private bake() {
    this.stale = false;
    const { a, b, tall, seats } = this.layout;
    const key = `${a.toFixed(2)} ${b.toFixed(2)} ${this.count} ${this.viewer}`;
    if (key !== this.painted) {
      this.painted = key;
      for (const [mesh, make] of [
        [this.felt, feltGeometry],
        [this.rail, railGeometry],
        [this.trim, trimGeometry],
      ] as const) {
        mesh.geometry.dispose();
        mesh.geometry = make(a, b);
      }
      const felt = this.felt.material;
      felt.map?.dispose();
      felt.map = feltTexture(
        this.layout,
        Math.min(screen.width, screen.height) < 700 ? 1536 : 2048,
      );
      felt.needsUpdate = true;
      // Two sides are free with no one opposite; otherwise the far corners.
      const across = seats.some((s) => s.side === 'far');
      this.tea.visible = this.seeds.visible = !tall || !across;
      const [x, z] = tall ? [1.5, -b * 0.76] : across ? [a * 0.725, -b * 0.55] : [2.2, -b * 0.68];
      this.tea.position.set(-x, 0, z);
      this.seeds.position.set(x + 0.2, 0, z);
      const size = tall ? 0.72 : 0.92;
      this.tea.scale.setScalar(size);
      this.seeds.scale.setScalar(size);
    }
    const r = this.renderer;
    this.camera.projectionMatrix.copy(this.lens);
    this.camera.projectionMatrixInverse.copy(this.lens).invert();
    r.toneMapping = NeutralToneMapping;
    r.render(this.still, this.camera);
    r.autoClear = false;
    r.render(this.corners, this.camera);
    r.autoClear = true;
    r.toneMapping = NoToneMapping;
    const { width, height } = r.domElement;
    let map = this.picture.uniforms.map?.value as FramebufferTexture | null;
    if (!map || map.image.width !== width || map.image.height !== height) {
      map?.dispose();
      map = new FramebufferTexture(width, height);
      map.colorSpace = NoColorSpace;
      (this.picture.uniforms.map as { value: unknown }).value = map;
    }
    r.copyFramebufferToTexture(map);
  }

  // ------------------------------------------------------------------------------- Seats and hands

  /** Lays out `count` seats round the table for `viewer`, empty. */
  setSeats(count: number, viewer: number) {
    this.piles.clear();
    this.loose.clear();
    this.token.chips = [];
    this.dealer = -1;
    this.riffle = 1;
    this.peeling = -1;
    this.gathering = Promise.resolve();
    this.count = count;
    this.viewer = Math.max(0, viewer);
    this.seats = Array.from({ length: count }, () => ({
      spot: this.layout.seats[0] as SeatSpot,
      cards: [],
      bet: 0,
      pile: null,
    }));
    this.place();
    this.invalidate();
  }

  private seat(seat: number) {
    return this.seats[seat] as SeatView;
  }

  /** Puts a card down flat in its place. */
  private lay(seat: number, i: number, view: CardView) {
    const { spot } = this.seat(seat);
    const at = cardSpot(spot, i, view.up);
    Object.assign(view, at, {
      scale: spot.scale,
      roll: view.up ? 0 : Math.PI,
      bed: CARD_T * (i + 1),
      y: CARD_T * (i + 1),
      fold: FLAT,
    });
  }

  private card(card: Card | null = null): CardView {
    return {
      card,
      up: false,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      roll: Math.PI,
      scale: 1,
      fold: FLAT,
      shade: 1,
      gild: 0,
      bed: 0,
      hover: 0,
      raise: 0,
      hidden: false,
    };
  }

  /**
   * Shows each seat's hand at once: `hands[s]` is three cards (null for face down to this
   * viewer), or empty before the deal. `up[s][i]` turns a card face up.
   */
  setHands(hands: (Card | null)[][], up: boolean[][]) {
    for (const [seat, s] of this.seats.entries()) {
      s.cards = (hands[seat] ?? []).map((card, i) => {
        const view = this.card(card);
        view.up = !!up[seat]?.[i] && card !== null;
        this.lay(seat, i, view);
        return view;
      });
    }
    this.invalidate();
  }

  /** Tells the table a seat's cards without turning them. */
  know(seat: number, cards: (Card | null)[]) {
    for (const [i, view] of this.seat(seat).cards.entries()) view.card = cards[i] ?? view.card;
  }

  /** Deals three cards to each seat off the deck, one after another round the table. */
  async deal(order: number[]) {
    await this.gathering;
    const { deck } = this.layout;
    for (const seat of order) this.seat(seat).cards = [];
    const flights: Promise<void>[] = [];
    let n = 0;
    for (let i = 0; i < 3; i++)
      for (const seat of order) {
        const view = this.card();
        view.hidden = true;
        const s = this.seat(seat);
        s.cards.push(view);
        flights.push(
          this.wait(n++ * DEAL_GAP).then(() => {
            view.hidden = false;
            this.cue('deal', seat);
            const spin = seat % 2 ? 1 : -1;
            return this.tween(DEAL_MS, (k) => {
              const to = cardSpot(s.spot, i, false);
              const { along, lift, spin: left } = dealAt(k);
              const top = DECK * DECK_GAP;
              view.x = lerp(deck.x, to.x, along);
              view.z = lerp(deck.z, to.z, along);
              view.bed = CARD_T * (i + 1);
              view.y = lerp(top, view.bed, ease(k)) + lift;
              view.yaw = to.yaw + left * spin * 3.4;
              view.scale = lerp(DECK_SCALE, s.spot.scale, along);
              view.roll = Math.PI;
            });
          }),
        );
      }
    await Promise.all(flights);
  }

  /** Turns cards face up, with their faces if newly known; what was peeled turns on from there. */
  async flip(seat: number, cards: (Card | null)[], which: number[]) {
    const s = this.seats[seat];
    if (!s) return;
    this.know(seat, cards);
    const turning = which
      .map((i) => ({ i, view: s.cards[i] }))
      .filter(
        (t): t is { i: number; view: CardView } => !!t.view && !t.view.up && t.view.card !== null,
      );
    for (const { view } of turning) view.up = true;
    await Promise.all(
      turning.map(async ({ i, view }, n) => {
        await this.wait(n * FLIP_GAP);
        this.cue('flip', seat);
        const from = { ...view };
        await this.tween(FLIP_MS, (k) => {
          const to = cardSpot(s.spot, i, true);
          const { roll, lift, along } = flipAt(k);
          view.x = lerp(from.x, to.x, along);
          view.z = lerp(from.z, to.z, along);
          view.yaw = lerp(from.yaw, turnTo(from.yaw, to.yaw), along);
          view.y = view.bed + lift * view.scale + (from.y - from.bed) * (1 - along);
          view.roll = Math.PI * (1 - roll);
          view.fold = from.fold >= FLAT ? FLAT : lerp(from.fold, PEEL_REACH, ease(k * 1.5));
          if (k >= 1) view.fold = FLAT;
        });
      }),
    );
  }

  /** Sweeps every card back to the deck and riffles it. Betting goes on meanwhile. */
  gather() {
    const { deck } = this.layout;
    const all = this.seats.flatMap((s) => s.cards);
    for (const s of this.seats) s.cards = [];
    for (const view of all) this.loose.add(view);
    if (!all.length) return;
    this.cue('slide', -1);
    this.gathering = Promise.all(
      all.map(async (view, n) => {
        await this.wait(n * 26);
        const from = { ...view };
        await this.tween(400, (k) => {
          const along = smooth(k);
          view.x = lerp(from.x, deck.x, along);
          view.z = lerp(from.z, deck.z, along);
          view.y = lerp(from.y, DECK * DECK_GAP, along) + Math.sin(Math.PI * k) * (0.5 + n * 0.02);
          view.yaw = lerp(from.yaw, turnTo(from.yaw, 0), along);
          view.roll = lerp(from.roll, Math.PI, smooth(k * 1.3));
          view.scale = lerp(from.scale, DECK_SCALE, along);
          view.shade = lerp(from.shade, 1, along);
          view.gild = from.gild * (1 - along);
        });
        this.loose.delete(view);
      }),
    ).then(async () => {
      this.cue('shuffle', -1);
      await this.tween(SHUFFLE_MS, (k) => {
        this.riffle = k;
      });
    });
  }

  // --------------------------------------------------------------------------------- Peeling a card

  private toTable(clientX: number, clientY: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 2 - 1;
    const y = 1 - ((clientY - rect.top) / rect.height) * 2;
    const eye = this.camera.position;
    const ray = this.v.set(x, y, 0.5).applyMatrix4(this.m.copy(this.base).invert()).sub(eye);
    const k = -eye.y / ray.y;
    return { x: eye.x + ray.x * k, z: eye.z + ray.z * k };
  }

  /** Which of the viewer's own cards lies under a point of the window (-1: none). */
  cardAt(clientX: number, clientY: number) {
    const s = this.seats[this.viewer];
    if (!s) return -1;
    const p = this.toTable(clientX, clientY);
    for (let i = s.cards.length - 1; i >= 0; i--) {
      const c = s.cards[i] as CardView;
      const [dx, dz] = [p.x - c.x, p.z - c.z];
      const [cos, sin] = [Math.cos(c.yaw), Math.sin(c.yaw)];
      const inside =
        Math.abs(dx * cos - dz * sin) < (CARD_W * c.scale) / 2 + 0.06 &&
        Math.abs(dx * sin + dz * cos) < (CARD_H * c.scale) / 2 + 0.06;
      if (inside) return i;
    }
    return -1;
  }

  /** How far a drag across the window pulls a card's corner back, in card widths. */
  pullOf(from: { x: number; y: number }, to: { x: number; y: number }) {
    const a = this.toTable(from.x, from.y);
    const b = this.toTable(to.x, to.y);
    const scale = this.seats[this.viewer]?.spot.scale ?? 1;
    // Straight up or straight left pulls as well as the slant the corner takes.
    const [up, left] = [(a.z - b.z) / scale, (a.x - b.x) / scale];
    return Math.max(up * PEEL_DIR.z + left * PEEL_DIR.x, up * 0.95, left * 0.95);
  }

  /** Raises the card under the pointer a little (-1: none). */
  hover(index: number) {
    for (const [i, c] of (this.seats[this.viewer]?.cards ?? []).entries()) {
      const raise = i === index && !c.up ? 1 : 0;
      if (raise === c.raise) continue;
      c.raise = raise;
      this.invalidate();
    }
  }

  /** Holds one of the viewer's cards with its corner pulled back by `pull`. */
  peel(index: number, pull: number) {
    const c = this.seats[this.viewer]?.cards[index];
    if (!c || c.up) return;
    this.peeling = index;
    c.fold = pull > 0 ? foldAt(pull) : FLAT;
    this.invalidate();
  }

  /** Lets go of a peeled card, which springs flat again. */
  release(index: number) {
    this.peeling = -1;
    const c = this.seats[this.viewer]?.cards[index];
    if (!c || c.up || c.fold >= FLAT) return;
    const from = c.fold;
    void this.tween(260, (k) => {
      if (c.up || this.peeling === index) return;
      c.fold = k >= 1 ? FLAT : lerp(from, PEEL_REACH, ease(k));
    });
  }

  /** The corners of the viewer's cards lift and fall once: they can be peeled. */
  tempt() {
    for (const [i, c] of (this.seats[this.viewer]?.cards ?? []).entries())
      void this.wait(120 + i * 110).then(() => {
        if (c.up || this.peeling === i) return;
        return this.tween(620, (k) => {
          if (c.up || this.peeling === i) return;
          const pull = Math.sin(Math.PI * k) ** 1.5 * 0.42;
          c.fold = k >= 1 ? FLAT : foldAt(pull);
        });
      });
  }

  /** Lights up the viewer's cards still to be looked at. */
  setGlow(cards: number[]) {
    if (cards.join() === this.glow.cards.join()) return;
    this.glow = { cards, from: this.glow.cards.length ? this.glow.from : performance.now() };
    this.invalidate();
  }

  // ------------------------------------------------------------------------------------------ Chips

  private pile(kind: number, count: number, at: { x: number; z: number }): Pile {
    const pile: Pile = {
      kind,
      x: at.x,
      y: 0,
      z: at.z,
      scale: 1,
      shade: 1,
      chips: Array.from({ length: count }, (_, i) => ({
        x: Math.sin(i * 2.4) * 0.022,
        y: i * CHIP_H,
        z: Math.cos(i * 3.1) * 0.022,
        // The top one's number stands straight.
        yaw: i === count - 1 ? 0 : i * 0.9,
        shown: true,
      })),
    };
    this.piles.add(pile);
    this.invalidate();
    return pile;
  }

  private static kindOf(amount: number) {
    return Math.max(
      0,
      CHIPS.findIndex((c) => c.value === amount),
    );
  }

  /** Tosses a pile's chips from `from` onto its place, one after another. */
  private async toss(pile: Pile, seat: number, from: { x: number; z: number }) {
    await Promise.all(
      pile.chips.map(async (chip, i) => {
        const to = { ...chip };
        chip.shown = false;
        await this.wait(i * 62);
        chip.shown = true;
        await this.tween(360, (k) => {
          const along = ease(k);
          chip.x = lerp(from.x - pile.x, to.x, along);
          chip.z = lerp(from.z - pile.z, to.z, along);
          chip.y = to.y + Math.sin(Math.PI * k ** 0.8) * 0.7;
          chip.yaw = to.yaw + (1 - along) * 5;
        });
        this.cue('chip', seat);
      }),
    );
  }

  /** Puts `amount` in chips before a seat (0 takes them away). */
  setBet(seat: number, amount: number, toss = false) {
    const s = this.seats[seat];
    if (!s || s.bet === amount) return;
    s.bet = amount;
    if (s.pile) this.piles.delete(s.pile);
    s.pile = amount ? this.pile(TableView.kindOf(amount), chipsFor(amount), s.spot.bet) : null;
    if (s.pile && toss) void this.toss(s.pile, seat, s.spot.home);
    this.invalidate();
  }

  /**
   * Settles one bet: the loser's side pays as many piles as the bet is worth (`times`: two with
   * Ba Tây) beside it, and all of them go to whoever won.
   */
  async pay(seat: number, dealer: number, won: boolean, times: number) {
    const s = this.seats[seat];
    const d = this.seats[dealer];
    if (!s?.pile || !d) return;
    const bet = s.pile;
    const amount = s.bet;
    s.pile = null;
    s.bet = 0;
    const piles = [bet];
    const more = won ? times : times - 1;
    const from = won ? d.spot : s.spot;
    if (more) {
      this.cue('slide', won ? dealer : seat);
      await Promise.all(
        Array.from({ length: more }, async (_, i) => {
          const start = won ? from.bet : from.home;
          const pile = this.pile(TableView.kindOf(amount), chipsFor(amount), start);
          piles.push(pile);
          const side = i % 2 ? -1 : 1;
          await this.push(pile, { x: bet.x + side * 1.02, z: bet.z }, 0.5, 1, i * 70);
          this.cue('chip', seat);
        }),
      );
      await this.wait(120);
    }
    this.cue('slide', won ? seat : dealer);
    const { home } = (won ? s : d).spot;
    await Promise.all(piles.map((p, i) => this.push(p, home, 1, 0.55, i * 60)));
    for (const p of piles) this.piles.delete(p);
    this.cue('paid', won ? seat : dealer);
    this.invalidate();
  }

  private async push(
    pile: Pile,
    to: { x: number; z: number },
    from: number,
    end: number,
    delay: number,
  ) {
    pile.scale = from;
    await this.wait(delay);
    const start = { x: pile.x, z: pile.z };
    await this.tween(PUSH_MS, (k) => {
      const { along, lift } = pushAt(k);
      pile.x = lerp(start.x, to.x, along);
      pile.z = lerp(start.z, to.z, along);
      pile.y = lift;
      pile.scale = end < 1 ? lerp(1, end, smooth((k - 0.6) / 0.4)) : lerp(from, 1, ease(k * 2));
    });
  }

  /** Puts the dealer's token before `seat`; it hops over from where it was. */
  setDealer(seat: number, hop = false) {
    const s = this.seats[seat];
    const was = this.dealer;
    this.dealer = seat;
    const t = this.token;
    if (!s) {
      t.chips = [];
      return;
    }
    const from = { x: t.x, z: t.z };
    t.chips = [{ x: 0, y: 0, z: 0, yaw: 0, shown: true }];
    const rest = () =>
      Object.assign(t, { ...(this.seats[this.dealer]?.spot.bet ?? {}), y: 0, scale: 1.3 });
    rest();
    this.invalidate();
    if (!hop || was < 0 || was === seat) return;
    void this.tween(620, (k) => {
      if (this.dealer !== seat) return;
      const along = smooth(k);
      t.x = lerp(from.x, s.spot.bet.x, along);
      t.z = lerp(from.z, s.spot.bet.z, along);
      t.y = Math.sin(Math.PI * k) * 1.1;
      const chip = t.chips[0];
      if (chip) chip.yaw = (1 - along) * -Math.PI * 2;
      if (k >= 1) this.cue('chip', seat);
    });
  }

  // ---------------------------------------------------------------------------------------- Effects

  /** Weighs hands against each other: the winners' are gilded, the losers' dimmed, the rest are
   * left as they are (`null`: everything back to plain). */
  weigh(winners: number[] | null, losers: number[] = []) {
    const goals = this.seats.map((s, seat) => ({
      s,
      gild: winners?.includes(seat) ? 1 : 0,
      shade: losers.includes(seat) ? 0.5 : 1,
      touched: !winners || winners.includes(seat) || losers.includes(seat),
    }));
    const from = this.seats.map((s) => s.cards.map((c) => ({ gild: c.gild, shade: c.shade })));
    return this.tween(220, (k) => {
      for (const [seat, goal] of goals.entries()) {
        if (!goal.touched) continue;
        for (const [i, c] of goal.s.cards.entries()) {
          const was = from[seat]?.[i];
          if (!was) continue;
          c.gild = lerp(was.gild, goal.gild, ease(k));
          c.shade = lerp(was.shade, goal.shade, ease(k));
          if (goal.gild) c.y = c.bed + Math.sin(Math.PI * k) * 0.25;
        }
      }
    });
  }

  /** Sparks off a seat's hand, more of them for a better one. */
  sparkle(seat: number, power: number) {
    if (this.low || this.hidden) return;
    const s = this.seats[seat];
    if (!s) return;
    const at = cardSpot(s.spot, 1, true);
    const half = s.spot.gap + s.spot.scale / 2;
    const n = Math.round((this.calm ? 8 : 26) * power);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = (1.6 + Math.random() * 2.6) * (0.7 + power * 0.4);
      this.particles.add(
        at.x + Math.cos(a) * half * 0.9,
        0.15,
        at.z + Math.sin(a) * s.spot.scale * 0.65,
        {
          shape: i % 3 ? 'spark' : 'dust',
          color: i % 2 ? '#ffd76a' : '#fff1bf',
          size: 0.14 + Math.random() * 0.2,
          ms: 520 + Math.random() * 560,
          out: [Math.cos(a) * speed, 1.6 + Math.random() * 3 * power, Math.sin(a) * speed],
          gravity: 5,
          drag: 1.4,
        },
      );
    }
    this.invalidate();
  }

  /** Apricot petals fall over the whole table for a Match won. */
  async petals() {
    const { a, b } = this.layout;
    for (let wave = 0; wave < 14 && !this.hidden && !this.low; wave++) {
      for (let i = 0; i < (this.calm ? 3 : 13); i++)
        this.particles.add(
          (Math.random() * 2 - 1) * a,
          6 + Math.random() * 2,
          (Math.random() * 2 - 1) * b - 1.5,
          {
            shape: 'scrap',
            color: PETALS[Math.floor(Math.random() * PETALS.length)] as string,
            size: 0.26 + Math.random() * 0.18,
            ms: 3200,
            out: [(Math.random() - 0.3) * 1.4, -1.6, Math.random() * 0.8],
            gravity: 1.1,
            drag: 0.5,
          },
        );
      this.invalidate();
      await this.wait(130);
    }
  }

  /** Knocks the view, for a Ba Tây. */
  knock(power = 1) {
    if (this.calm || this.low || this.hidden) return;
    this.shake = power;
    this.shakeFrom = performance.now();
    this.invalidate();
  }

  // --------------------------------------------------------------------------------- Size and camera

  /** A point of the table on screen, in client pixels. */
  private project(x: number, y: number, z: number) {
    const p = this.v.set(x, y, z).applyMatrix4(this.base);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + ((p.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - p.y) / 2) * rect.height,
    };
  }

  spotOf(seat: number) {
    return { side: this.seat(seat).spot.side, tall: this.layout.tall };
  }

  /** The screen box round where a seat's three cards lie once turned, in client pixels. */
  handBox(seat: number) {
    const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    const s = this.seats[seat];
    if (!s) return { left: 0, top: 0, right: 0, bottom: 0 };
    const w = s.spot.gap + s.spot.scale / 2;
    const h = (CARD_H * s.spot.scale) / 2;
    for (const [dx, dz] of [
      [-w, -h],
      [w, -h],
      [-w, h],
      [w, h],
    ] as const) {
      const p = this.project(s.spot.x + dx, 0, s.spot.z + dz);
      box.left = Math.min(box.left, p.x);
      box.right = Math.max(box.right, p.x);
      box.top = Math.min(box.top, p.y);
      box.bottom = Math.max(box.bottom, p.y);
    }
    return box;
  }

  /** A seat's hand on screen (the middle card's centre), in client pixels. */
  handScreen(seat: number) {
    const s = this.seats[seat];
    return s ? this.project(s.spot.x, 0, s.spot.z) : { x: 0, y: 0 };
  }

  private ratio() {
    return this.low ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setPixelRatio(this.ratio());
    this.renderer.setSize(this.width, this.height, false);
    this.place();
    this.invalidate();
  }

  /** Lays the table out for the window and puts everything on it back in place. */
  private place() {
    this.stale = true;
    this.camera.aspect = this.width / this.height;
    this.layout = layoutTable(this.splash ? 1.5 : this.camera.aspect, this.count, this.viewer);
    for (const [seat, s] of this.seats.entries()) {
      s.spot = this.layout.seats[seat] as SeatSpot;
      for (const [i, view] of s.cards.entries()) this.lay(seat, i, view);
      if (s.pile) Object.assign(s.pile, s.spot.bet);
    }
    const t = this.seats[this.dealer];
    if (t) Object.assign(this.token, t.spot.bet);
    this.fit();
  }

  /** Puts the camera behind the viewer, as close as lets the whole table show; its near edge may
   * slip under the window's on a wide screen. */
  private fit() {
    const { a, b, tall } = this.layout;
    const { camera } = this;
    const pitch = MathUtils.degToRad(this.splash ? 42 : tall ? 66 : 61);
    const back = new Vector3(0, Math.sin(pitch), Math.cos(pitch));
    const look = new Vector3();
    const [top, bottom, side] = this.splash
      ? [1.3, -1.22, 9]
      : tall
        ? [0.9, -0.76, 1.0]
        : [0.975, -1.04, 0.995];
    let distance = 26;
    camera.clearViewOffset();
    camera.updateProjectionMatrix();
    for (let i = 0; i < 14; i++) {
      camera.position.copy(look).addScaledVector(back, distance);
      camera.lookAt(look);
      camera.updateMatrixWorld();
      let [high, low, wide] = [-9, 9, 0];
      for (let n = 0; n < 24; n++) {
        const e = edgeAt(a, b, (n / 24) * Math.PI * 2, RAIL);
        const p = this.v.set(e.x, 0.1, e.z).project(camera);
        high = Math.max(high, p.y);
        low = Math.min(low, p.y);
        wide = Math.max(wide, Math.abs(p.x));
      }
      distance *= Math.max((high - low) / (top - bottom), wide / side);
      look.z -= ((high + low - top - bottom) / 2) * distance * 0.24;
    }
    camera.near = Math.max(1, distance - 12);
    camera.far = distance + 26;
    if (this.splash)
      camera.setViewOffset(this.width, this.height, -this.width * 0.19, 0, this.width, this.height);
    camera.updateProjectionMatrix();
    this.lens.copy(camera.projectionMatrix);
    this.base.multiplyMatrices(this.lens, camera.matrixWorldInverse);
    this.particles.setScale(
      (this.height * this.ratio()) / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2))),
    );
  }

  setGraphics(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    if (low) this.particles.clear();
    this.resize(this.width, this.height);
  }

  // --------------------------------------------------------------------------------------- Each frame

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
    if (!this.raf && !this.hidden) this.raf = requestAnimationFrame((now) => this.frame(now));
  }

  /** Draws one frame now (splash art). */
  draw() {
    this.render(performance.now());
  }

  private frame(now: number) {
    this.raf = 0;
    const dt = Math.min(0.05, Math.max(0, (now - this.ticked) / 1000));
    this.ticked = now;
    for (const t of [...this.tweens]) {
      const k = MathUtils.clamp((now - t.start) / t.ms, 0, 1);
      t.step(k);
      if (k >= 1) {
        this.tweens.delete(t);
        t.done();
      }
    }
    let moving = this.tweens.size > 0;
    for (const c of this.seats[this.viewer]?.cards ?? []) {
      const goal = c.up ? 0 : c.raise;
      if (Math.abs(goal - c.hover) < 0.01) c.hover = goal;
      else {
        c.hover += (goal - c.hover) * follow(16, dt);
        moving = true;
      }
    }
    if (this.particles.busy) {
      this.particles.update(dt);
      moving = true;
    }
    if (this.glow.cards.length && now - this.glow.from < BREATHE_MS) moving = true;
    if (this.shake && now - this.shakeFrom > 420) this.shake = 0;
    if (this.shake) moving = true;
    this.render(now);
    if (moving) this.invalidate();
  }

  private render(now: number) {
    if (this.stale) this.bake();
    this.aim(now);
    this.write(now);
    this.renderer.render(this.scene, this.camera);
  }

  /** Knocks the finished picture about, the still part and the moving part alike. */
  private aim(now: number) {
    let [zoom, x, y] = [1, 0, 0];
    if (this.shake) {
      const u = (now - this.shakeFrom) / 420;
      const swing = this.shake * 0.008 * (1 - u) ** 2;
      zoom += this.shake * 0.02 * (1 - u) ** 2;
      x += Math.sin(u * 34) * swing;
      y += Math.cos(u * 27) * swing;
    }
    const { uniforms } = this.picture;
    (uniforms.zoom as { value: number }).value = zoom;
    uniforms.shift?.value.set(x, y);
    this.m.makeScale(zoom, zoom, 1).setPosition(x, y, 0);
    this.camera.projectionMatrix.multiplyMatrices(this.m, this.lens);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
  }

  /** Fills the instances with where everything is now. */
  private write(now: number) {
    const soft = this.soft.geometry;
    const place = soft.getAttribute('place') as InstancedBufferAttribute;
    const size = soft.getAttribute('size') as InstancedBufferAttribute;
    const ink = soft.getAttribute('ink') as InstancedBufferAttribute;
    let softs = 0;
    let n = 0;
    const lay = (
      at: [number, number, number, number],
      box: [number, number, number, number],
      light: [number, number, number, number],
    ) => {
      if (softs >= MOST_SOFT) return;
      place.setXYZW(softs, ...at);
      size.setXYZW(softs, ...box);
      ink.setXYZW(softs++, ...light);
    };
    const put = (c: CardView, shadow = true) => {
      if (c.hidden || n >= MOST_CARDS) return;
      const y = c.y + c.hover * 0.13;
      this.m.compose(
        this.v.set(c.x, y, c.z),
        this.q.setFromEuler(this.e.set(-c.hover * 0.05, c.yaw, c.roll, 'YXZ')),
        this.s.setScalar(c.scale),
      );
      this.cards.setMatrixAt(n, this.m);
      this.cardLook.setXYZW(n++, c.card ?? ATLAS.back, c.fold, c.shade, c.gild);
      if (!shadow) return;
      const high = Math.max(0, y - c.bed);
      const half = 0.5 * c.scale;
      const soften = 0.07 + high * 0.24;
      const w = Math.max(0.06, half * CARD_W * Math.abs(Math.cos(c.roll)));
      const h = half * CARD_H;
      const at: [number, number, number, number] = [
        c.x + high * 0.36 + 0.02,
        c.bed - 0.004,
        c.z + high * 0.4 + 0.035,
        c.yaw,
      ];
      if (c.gild > 0.01) {
        const g = c.gild;
        lay(
          [c.x, c.bed - 0.003, c.z, c.yaw],
          [w + 0.1, h + 0.1, 0.2, 0.3],
          [g, 0.74 * g, 0.26 * g, 0.1 * g],
        );
      }
      lay(at, [w, h, Math.min(w, 0.1), soften], [0, 0.01, 0.01, 0.62 / (1 + high * 1.3)]);
    };

    const { deck } = this.layout;
    lay([deck.x + 0.09, 0.002, deck.z + 0.1, 0], [0.54, 0.76, 0.12, 0.14], [0, 0.01, 0.01, 0.62]);
    for (let i = 0; i < DECK; i++) {
      const c = this.card();
      const r = i && this.riffle < 1 ? shuffleAt(this.riffle, i) : { x: 0, lift: 0, tilt: 0 };
      Object.assign(c, {
        x: deck.x + r.x + Math.sin(i * 5) * 0.008,
        y: 0.01 + i * DECK_GAP + r.lift,
        z: deck.z + Math.cos(i * 3) * 0.008,
        yaw: r.tilt,
        scale: DECK_SCALE,
        bed: 0.01,
      });
      put(c, Math.abs(r.x) > 0.1);
    }
    const mine = this.seats[this.viewer];
    const light = breathe(now - this.glow.from);
    for (const i of this.glow.cards) {
      const c = mine?.cards[i];
      if (!c || c.up || c.hidden) continue;
      const g = 0.85 * light * (this.peeling === i ? 0.4 : 1);
      const half = c.scale / 2;
      lay(
        [c.x, 0.006, c.z, c.yaw],
        [half * CARD_W + 0.07, half * CARD_H + 0.07, 0.18, 0.2],
        [g, 0.76 * g, 0.3 * g, 0.1],
      );
    }
    for (const s of this.seats) for (const c of s.cards) put(c);
    for (const c of this.loose) put(c);

    let chips = 0;
    for (const pile of [this.token, ...this.piles]) {
      let low = Infinity;
      let [sx, sz] = [0, 0];
      for (const chip of pile.chips) {
        if (!chip.shown || chips >= MOST_CHIPS) continue;
        const [x, y, z] = [
          pile.x + chip.x * pile.scale,
          pile.y + chip.y * pile.scale + 0.004,
          pile.z + chip.z * pile.scale,
        ];
        this.m.compose(
          this.v.set(x, y, z),
          this.q.setFromEuler(this.e.set(0, chip.yaw, 0)),
          this.s.setScalar(pile.scale),
        );
        this.chips.setMatrixAt(chips, this.m);
        this.chipLook.setXY(chips++, pile.kind, pile.shade);
        if (y < low) [low, sx, sz] = [y, x, z];
      }
      if (low === Infinity) continue;
      const r = CHIP_R * pile.scale;
      const tall = pile.chips.length * CHIP_H * 0.3;
      lay(
        [sx + 0.05 + (low + tall) * 0.36, 0.003, sz + 0.06 + (low + tall) * 0.4, 0],
        [r + tall * 0.2, r + tall * 0.2, r + tall * 0.2, 0.1 + low * 0.2],
        [0, 0.01, 0.01, 0.6 / (1 + low)],
      );
    }

    this.cards.count = n;
    this.chips.count = chips;
    soft.instanceCount = softs;
    for (const [a, count] of [
      [this.cards.instanceMatrix, n],
      [this.cardLook, n],
      [this.chips.instanceMatrix, chips],
      [this.chipLook, chips],
      [place, softs],
      [size, softs],
      [ink, softs],
    ] as const) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, count * a.itemSize);
      a.needsUpdate = true;
    }
  }
}
