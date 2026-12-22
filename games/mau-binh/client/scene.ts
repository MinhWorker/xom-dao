/**
 * The mat in Three.js, seen from the viewer's seat. The view never moves, so everything that
 * stands still is drawn once into a picture (`bake`) and only laid behind what moves: every card
 * is an instance of one mesh, and their shadows and glows are one more draw call. Nothing is
 * drawn while nothing moves. A player's 13 cards are in their hand (off the mat), spread large to
 * be arranged (the viewer's), or down on the mat in three rows; they glide from one to another.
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
import { ATLAS, cardAtlas, frameTexture, matTexture } from './art.js';
import {
  type Block,
  CARD_H,
  CARD_W,
  cardSpot,
  Eye,
  layoutTable,
  ROWS,
  rowBox,
  rowOf,
  type SeatSpot,
  slotOf,
  type TableLayout,
} from './layout.js';
import {
  DEAL_GAP,
  DEAL_MS,
  dealAt,
  ease,
  FLIP_GAP,
  FLIP_MS,
  flipAt,
  glideAt,
  hop,
  knockedAt,
  lerp,
  SHUFFLE_MS,
  shuffleAt,
  smooth,
  turnTo,
} from './motion.js';
import { Particles } from './particles.js';
import { cardGeometry, frameGeometry, matGeometry, trimGeometry } from './pieces.js';
import { cardMaterial, LAMP, softMaterial, stillMaterial, vignetteMaterial } from './shaders.js';

const DECK = 10;
const DECK_GAP = 0.026;
const DECK_SCALE = 1.1;
const MOST_CARDS = 52 + DECK;
const MOST_SOFT = 150;
const HALF = Math.PI;
const PAPERS = ['#ffd45e', '#f0503c', '#ff9db0', '#5fc7b2', '#fff0c4', '#6fa8f0'];

interface Tween {
  start: number;
  ms: number;
  step: (k: number) => void;
  done: () => void;
}

interface CardView {
  card: Card | null;
  slot: number;
  up: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** 0 face up, π face down. */
  roll: number;
  bend: number;
  scale: number;
  shade: number;
  /** How gilded its edge is, and how much it stands out as part of what its row makes. */
  gild: number;
  made: number;
  /** How high what it lies on is. */
  bed: number;
  /** How far it is raised off its place by the pointer, and how far it should be. */
  lift: number;
  raise: number;
  hidden: boolean;
  /** Counts its journeys: a new one ends the last. */
  trip: number;
}

type Place = 'hand' | 'spread' | 'mat';

interface SeatView {
  spot: SeatSpot;
  place: Place;
  cards: CardView[];
  /** Which of its rows stand forward. */
  forward: number[];
  /** Knocked askew after losing all three chi. */
  askew: boolean;
}

/** What the player hears of what happens on the table, and at which seat. */
export type Cue = (
  name: 'deal' | 'flip' | 'lay' | 'sweep' | 'shuffle' | 'land',
  seat: number,
) => void;

const follow = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export class TableView {
  readonly renderer: WebGLRenderer;
  /** What moves, and what is drawn once. */
  private readonly scene = new Scene();
  private readonly still = new Scene();
  private readonly camera = new PerspectiveCamera(24, 1, 1, 120);
  private readonly tweens = new Set<Tween>();
  private readonly particles = new Particles();
  private readonly cards: InstancedMesh<BufferGeometry, ShaderMaterial>;
  private readonly cardLook: InstancedBufferAttribute;
  private readonly cardMade: InstancedBufferAttribute;
  private readonly soft: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly picture = stillMaterial();
  private readonly corners = new Mesh(new PlaneGeometry(2, 2), vignetteMaterial());
  private readonly mat = new Mesh(
    undefined,
    new MeshStandardMaterial({ roughness: 0.78, envMapIntensity: 0.3 }),
  );
  private readonly frame: Mesh;
  private readonly trim: Mesh;
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private seats: SeatView[] = [];
  layout: TableLayout = layoutTable(16, 9, 2, 0);
  private count = 2;
  /** The viewer's seat (-1: a spectator, who sits by the first). */
  private viewer = 0;
  private painted = '';
  /** The deck: how far onto the table it is (0: away), and how far its riffle has got. */
  private deck = { shown: 0, riffle: 1 };
  private readonly loose = new Set<CardView>();
  private selected = -1;
  /** The card under the pointer while it is dragged, and where to. */
  private held: { slot: number; dx: number; dz: number; x: number; z: number } | null = null;
  private target = -1;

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
    r.setClearColor('#0d0b10');
    r.setPixelRatio(this.ratio());
    this.renderer = r;
    canvas.addEventListener('webglcontextrestored', () => {
      this.stale = true;
      this.invalidate();
    });

    const small = Math.min(screen.width, screen.height) < 700;
    this.cards = new InstancedMesh(
      cardGeometry(),
      cardMaterial(cardAtlas(small ? 192 : 256, r.capabilities.getMaxAnisotropy() > 4 ? 4 : 1)),
      MOST_CARDS,
    );
    this.cards.instanceMatrix.setUsage(DynamicDrawUsage);
    this.cards.frustumCulled = false;
    this.cards.count = 0;
    this.cardLook = this.attribute(this.cards.geometry, 'look', MOST_CARDS, 4);
    this.cardMade = this.attribute(this.cards.geometry, 'made', MOST_CARDS, 1);
    this.soft = this.softSheet();
    const behind = new Mesh(new PlaneGeometry(2, 2), this.picture);
    behind.frustumCulled = false;
    behind.renderOrder = 2;
    this.scene.add(this.cards, behind, this.particles.points);

    this.frame = new Mesh(
      undefined,
      new MeshStandardMaterial({ map: frameTexture(), roughness: 0.26, envMapIntensity: 1.1 }),
    );
    this.trim = new Mesh(
      undefined,
      new MeshStandardMaterial({ color: '#d9a748', metalness: 0.9, roughness: 0.28 }),
    );
    this.furnish();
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

  /** The lamp, the room it lights and all that stands still. */
  private furnish() {
    const room = new Scene();
    room.background = new Color('#17161c');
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
    panel('#7fa6d9', 1.6, 4, 5, new Vector3(-9, 3, 2));
    const maker = new PMREMGenerator(this.renderer);
    this.still.environment = maker.fromScene(room, 0.02).texture;
    maker.dispose();

    const sun = new DirectionalLight('#ffe9c8', 3.3);
    sun.position.copy(LAMP).multiplyScalar(26);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {
      left: -14,
      right: 14,
      bottom: -14,
      top: 14,
      near: 4,
      far: 60,
    });
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
    sun.shadow.radius = 4;
    this.still.add(sun, sun.target, new HemisphereLight('#fff0dc', '#26303f', 0.85));

    const floor = new Mesh(
      new PlaneGeometry(64, 64),
      new MeshStandardMaterial({ color: '#241a17', roughness: 0.7 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -4;
    for (const mesh of [this.mat, this.frame, this.trim, floor]) {
      mesh.receiveShadow = true;
      mesh.castShadow = mesh === this.frame;
      this.still.add(mesh);
    }
    this.corners.frustumCulled = false;
  }

  /** Builds the table anew for its shape, and draws all that stands still into one picture the
   * size of the window. */
  private bake() {
    this.stale = false;
    const { a, b } = this.layout;
    const key = `${a.toFixed(2)} ${b.toFixed(2)}`;
    if (key !== this.painted) {
      this.painted = key;
      for (const [mesh, make] of [
        [this.mat, matGeometry],
        [this.frame, frameGeometry],
        [this.trim, trimGeometry],
      ] as const) {
        mesh.geometry.dispose();
        mesh.geometry = make(a, b);
      }
      const { material } = this.mat;
      material.map?.dispose();
      const sharp = Math.max(this.width, this.height) * this.ratio();
      material.map = matTexture(a, b, MathUtils.clamp(sharp, 1280, 2560));
      material.needsUpdate = true;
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

  // ------------------------------------------------------------------------------- Seats and cards

  /** Lays out `count` seats round the table for `viewer`, empty. */
  setSeats(count: number, viewer: number) {
    this.loose.clear();
    this.deck = { shown: 0, riffle: 1 };
    this.selected = this.target = -1;
    this.held = null;
    this.count = count;
    this.viewer = viewer;
    this.seats = Array.from({ length: count }, () => ({
      spot: this.layout.seats[0] as SeatSpot,
      place: 'hand' as Place,
      cards: [],
      forward: [],
      askew: false,
    }));
    this.arrangeRoom();
    this.invalidate();
  }

  private seat(seat: number) {
    return this.seats[seat] as SeatView;
  }

  private card(slot: number, card: Card | null = null): CardView {
    return {
      card,
      slot,
      up: false,
      x: 0,
      y: 0,
      z: 0,
      yaw: 0,
      roll: HALF,
      bend: 0,
      scale: 1,
      shade: 1,
      gild: 0,
      made: 0,
      bed: 0,
      lift: 0,
      raise: 0,
      hidden: false,
      trip: 0,
    };
  }

  /** Where a seat's card belongs now. */
  private spot(seat: number, slot: number) {
    const s = this.seat(seat);
    if (s.place === 'hand')
      return { ...s.spot.home, bed: 0, scale: s.spot.block.scale * 0.8, yaw: 0, y: 0.6 };
    if (s.place === 'spread') return { ...cardSpot(this.layout.hand, slot), yaw: 0, y: 0 };
    const at = { ...cardSpot(s.spot.block, slot), yaw: 0, y: 0 };
    const row = rowOf(slot);
    if (s.forward.includes(row)) {
      const { block } = s.spot;
      at.x += (at.x - block.x) * 0.09;
      at.z += block.scale * 0.08;
      at.scale *= 1.09;
      at.bed += 0.3;
    }
    if (s.askew) {
      const k = knockedAt(1, seat * 13 + slot);
      at.x += k.x * at.scale;
      at.z += k.z * at.scale;
      at.yaw = k.yaw;
    }
    return at;
  }

  /** Puts a card down flat where it belongs. */
  private rest(seat: number, view: CardView) {
    const at = this.spot(seat, view.slot);
    view.trip++;
    Object.assign(view, at, {
      y: at.bed + at.y,
      roll: view.up ? 0 : HALF,
      bend: 0,
      hidden: this.seat(seat).place === 'hand',
    });
  }

  /** Shows a seat's cards at once: `rows` chi 1, 2, 3 (null: face down, unknown). */
  put(seat: number, place: Place, rows: readonly Card[][] | null, up: boolean) {
    const s = this.seats[seat];
    if (!s) return;
    const flat = rows?.flat() ?? [];
    s.place = place;
    s.forward = [];
    s.askew = false;
    s.cards = Array.from({ length: 13 }, (_, slot) => {
      const view = this.card(slot, flat[slot] ?? null);
      view.up = up && flat[slot] !== undefined;
      this.rest(seat, view);
      return view;
    });
    this.invalidate();
  }

  /** Tells the table how a seat arranged its cards, without turning or moving them. */
  know(seat: number, rows: readonly Card[][]) {
    const flat = rows.flat();
    for (const view of this.seats[seat]?.cards ?? []) {
      if (view.card === null) view.card = flat[view.slot] ?? null;
      else view.slot = Math.max(0, flat.indexOf(view.card));
    }
  }

  /** Sends a card from where it is to where it belongs, turning it over if it lies the other way. */
  private go(
    seat: number,
    view: CardView,
    { ms = 420, delay = 0, lift = 0.5, up = view.up, spin = 0 } = {},
  ) {
    const trip = ++view.trip;
    view.up = up;
    return this.wait(delay).then(() => {
      if (view.trip !== trip) return;
      view.hidden = false;
      const from = { ...view };
      const turn = Math.abs(from.roll - (up ? 0 : HALF)) > 0.01;
      const high = from.y - from.bed;
      return this.tween(ms, (k) => {
        if (view.trip !== trip) return;
        const to = this.spot(seat, view.slot);
        const { along, lift: over } = glideAt(k);
        view.x = lerp(from.x, to.x, along);
        view.z = lerp(from.z, to.z, along);
        // What it lies on changes under it at once, so a shadow falls on the mat it crosses.
        view.bed = k < 0.5 ? Math.min(from.bed, to.bed) : to.bed;
        view.y = lerp(from.bed, to.bed, along) + lerp(high, to.y, along) + over * lift * to.scale;
        view.yaw = lerp(from.yaw, turnTo(from.yaw, to.yaw), along) + spin * (1 - along);
        view.scale = lerp(from.scale, to.scale, along);
        if (turn) {
          const f = flipAt(k);
          view.roll = lerp(from.roll, up ? 0 : HALF, f.roll);
          view.bend = f.bend;
          view.y += f.lift * 0.5 * to.scale;
        }
        if (k >= 1 && this.seat(seat).place === 'hand') view.hidden = true;
      });
    });
  }

  /** The deck drops onto the mat, or comes back off it. */
  private showDeck(shown: number) {
    const from = this.deck.shown;
    if (from === shown) return Promise.resolve();
    return this.tween(240, (k) => {
      this.deck.shown = lerp(from, shown, ease(k));
    });
  }

  /** Sweeps every card back into the deck and riffles it. */
  async gather() {
    const { deck } = this.layout;
    const all = this.seats.flatMap((s) => s.cards.filter((c) => !c.hidden));
    for (const s of this.seats) {
      s.cards = [];
      s.forward = [];
      s.askew = false;
    }
    if (!all.length) return;
    for (const view of all) this.loose.add(view);
    this.cue('sweep', -1);
    this.deck.shown = 0;
    await Promise.all(
      all.map(async (view, n) => {
        view.trip++;
        await this.wait((n % 13) * 9);
        const from = { ...view };
        await this.tween(330, (k) => {
          const along = smooth(k);
          view.x = lerp(from.x, deck.x, along);
          view.z = lerp(from.z, deck.z, along);
          view.bed = lerp(from.bed, 0, along);
          view.y = lerp(from.y, DECK * DECK_GAP, along) + hop(k) * (0.4 + n * 0.012);
          view.yaw = from.yaw * (1 - along) + (1 - along) * along * (n % 2 ? 2 : -2);
          view.roll = lerp(from.roll, HALF, smooth(k * 1.3));
          view.scale = lerp(from.scale, DECK_SCALE, along);
          view.shade = lerp(from.shade, 1, along);
          view.gild = from.gild * (1 - along);
          view.made = from.made * (1 - along);
        });
        this.loose.delete(view);
        this.deck.shown = 1;
      }),
    );
    this.cue('shuffle', -1);
    await this.tween(SHUFFLE_MS, (k) => {
      this.deck.riffle = k;
    });
  }

  /**
   * Deals 13 cards to every seat off the deck. The player's land face down where they will be
   * arranged and turn over in a wave as `rows`; the others pick theirs up.
   */
  async deal(rows: readonly Card[][] | null) {
    await this.showDeck(1);
    const { deck } = this.layout;
    const flights: Promise<void>[] = [];
    let n = 0;
    for (const [seat, s] of this.seats.entries()) {
      s.place = seat === this.viewer && rows ? 'spread' : 'hand';
      s.cards = Array.from({ length: 13 }, (_, slot) => this.card(slot, rows?.flat()[slot]));
      if (seat !== this.viewer) for (const c of s.cards) c.card = null;
      for (const view of s.cards) Object.assign(view, { hidden: true, trip: 1 });
    }
    for (let slot = 0; slot < 13; slot++)
      for (const [seat, s] of this.seats.entries()) {
        const view = s.cards[slot] as CardView;
        const first = n % 4 === 0;
        flights.push(
          this.wait(n++ * DEAL_GAP).then(() => {
            if (view.trip !== 1) return;
            view.hidden = false;
            if (first || s.place === 'spread') this.cue('deal', seat);
            const spin = seat % 2 ? 1 : -1;
            return this.tween(DEAL_MS, (k) => {
              if (view.trip !== 1) return;
              const to = this.spot(seat, slot);
              const { along, lift, spin: left } = dealAt(k);
              view.x = lerp(deck.x, to.x, along);
              view.z = lerp(deck.z, to.z, along);
              view.bed = to.bed;
              view.y = lerp(DECK * DECK_GAP, to.bed + to.y, ease(k)) + lift;
              view.yaw = to.yaw + left * spin * 3.4;
              view.scale = lerp(DECK_SCALE, to.scale, along);
              if (k >= 1 && s.place === 'hand') view.hidden = true;
            });
          }),
        );
      }
    await this.wait(n * DEAL_GAP);
    void this.showDeck(0);
    await Promise.all(flights);
    const mine = this.seats[this.viewer];
    if (mine?.place === 'spread') await this.turn(this.viewer, [0, 1, 2]);
  }

  /** Turns rows of a seat face up in their place, one card after another. */
  async turn(seat: number, rows: number[]) {
    const s = this.seats[seat];
    if (!s) return;
    const cards = s.cards.filter((c) => rows.includes(rowOf(c.slot)) && !c.up && c.card !== null);
    if (!cards.length) return;
    await Promise.all(
      cards.map(async (view, n) => {
        const trip = ++view.trip;
        view.up = true;
        await this.wait(n * FLIP_GAP);
        if (view.trip !== trip) return;
        if (n % 2 === 0) this.cue('flip', seat);
        const from = { ...view };
        await this.tween(FLIP_MS, (k) => {
          if (view.trip !== trip) return;
          const to = this.spot(seat, view.slot);
          const { roll, lift, bend } = flipAt(k);
          const along = ease(k);
          view.x = lerp(from.x, to.x, along);
          view.z = lerp(from.z, to.z, along);
          view.scale = lerp(from.scale, to.scale, along);
          view.bed = lerp(from.bed, to.bed, along);
          view.y = view.bed + (from.y - from.bed) * (1 - along) + lift * view.scale;
          view.roll = lerp(from.roll, 0, roll);
          view.bend = bend;
        });
      }),
    );
  }

  /** The player's cards go to where `rows` has them, each on its own way. */
  arrange(rows: readonly Card[][]) {
    const s = this.seats[this.viewer];
    if (!s) return Promise.resolve();
    const flat = rows.flat();
    this.release();
    this.select(-1);
    const moved: CardView[] = [];
    for (const view of s.cards) {
      const slot = flat.indexOf(view.card as Card);
      if (slot < 0 || slot === view.slot) continue;
      view.slot = slot;
      moved.push(view);
    }
    moved.sort((a, b) => a.slot - b.slot);
    return Promise.all(
      moved.map((view, i) =>
        this.go(this.viewer, view, { ms: 380, delay: i * 16, lift: 0.5 + i * 0.05 }),
      ),
    ).then(() => {});
  }

  /** Two of the player's cards change places, one passing over the other. */
  async swap(a: number, b: number) {
    const cards = this.seats[this.viewer]?.cards ?? [];
    const va = cards.find((c) => c.slot === a);
    const vb = cards.find((c) => c.slot === b);
    if (!va || !vb) return;
    va.slot = b;
    vb.slot = a;
    va.raise = vb.raise = 0;
    await Promise.all([
      this.go(this.viewer, va, { ms: 260, lift: 0.55 }),
      this.go(this.viewer, vb, { ms: 300, lift: 0.24 }),
    ]);
  }

  /** A seat lays its cards face down on the mat in three rows, or takes them up again. */
  async lay(seat: number, down: boolean, delay = 0) {
    const s = this.seats[seat];
    const place: Place = down ? 'mat' : seat === this.viewer ? 'spread' : 'hand';
    if (!s || s.place === place) return;
    s.place = place;
    s.forward = [];
    s.askew = false;
    const up = place === 'spread';
    this.select(-1);
    this.release();
    window.setTimeout(() => this.cue('lay', seat), delay + 160);
    await Promise.all(
      s.cards.map((view) => {
        view.made = 0;
        return this.go(seat, view, {
          up,
          ms: 440,
          delay: delay + (2 - rowOf(view.slot)) * 70 + (view.slot % 5) * 12,
          lift: 0.35,
        });
      }),
    );
  }

  /** Brings rows of a seat forward, over the rest (none: back they go). */
  forward(seat: number, rows: number[]) {
    const s = this.seats[seat];
    if (!s) return Promise.resolve();
    const was = s.forward;
    s.forward = rows;
    return Promise.all(
      s.cards
        .filter((c) => rows.includes(rowOf(c.slot)) !== was.includes(rowOf(c.slot)))
        .map((view) => this.go(seat, view, { ms: 240, lift: 0.1 })),
    ).then(() => {});
  }

  /** Fades how rows of a seat look: brighter or dimmer, and gilded. */
  weigh(seat: number, rows: number[], shade: number, gild: number) {
    const cards = (this.seats[seat]?.cards ?? []).filter((c) => rows.includes(rowOf(c.slot)));
    const from = cards.map((c) => ({ shade: c.shade, gild: c.gild }));
    return this.tween(240, (k) => {
      for (const [i, c] of cards.entries()) {
        const was = from[i] as { shade: number; gild: number };
        c.shade = lerp(was.shade, shade, ease(k));
        c.gild = lerp(was.gild, gild, ease(k));
      }
    });
  }

  /** Marks the cards that make up what their row is. */
  mark(seat: number, cards: ReadonlySet<Card>) {
    for (const c of this.seats[seat]?.cards ?? [])
      c.made = c.card !== null && cards.has(c.card) ? 1 : 0;
    this.invalidate();
  }

  /** A seat that lost all three chi: its cards jump and lie askew. */
  async topple(seat: number) {
    const s = this.seats[seat];
    if (!s || s.askew) return;
    s.askew = true;
    await Promise.all(
      s.cards.map((view) => {
        const trip = ++view.trip;
        const from = { ...view };
        const i = seat * 13 + view.slot;
        return this.tween(520, (k) => {
          if (view.trip !== trip) return;
          const at = cardSpot(s.spot.block, view.slot);
          const { x, z, yaw, lift } = knockedAt(k, i);
          view.x = lerp(from.x, at.x, ease(k)) + x * at.scale;
          view.z = lerp(from.z, at.z, ease(k)) + z * at.scale;
          view.yaw = yaw;
          view.scale = lerp(from.scale, at.scale, ease(k));
          view.bed = at.bed;
          view.y = at.bed + lift * at.scale;
        });
      }),
    );
  }

  // ------------------------------------------------------------------------ Picking and dragging

  /** Which of the player's spread cards lies under a point of the window (-1: none). A card's
   * neighbourhood counts too, so that a finger between two finds the nearer. */
  slotAt(clientX: number, clientY: number) {
    const s = this.seats[this.viewer];
    if (s?.place !== 'spread') return -1;
    const p = this.layout.eye.ground(clientX, clientY);
    const { hand } = this.layout;
    let best = -1;
    let least = 1;
    for (let slot = 0; slot < 13; slot++) {
      const at = cardSpot(hand, slot);
      const dx = Math.abs(p.x - at.x) / (hand.scale * 0.56);
      const dz = Math.abs(p.z - at.z) / (hand.scale * 0.76);
      const d = Math.max(dx, dz);
      if (d < least) {
        least = d;
        best = slot;
      }
    }
    return best;
  }

  private mine(slot: number) {
    return this.seats[this.viewer]?.cards.find((c) => c.slot === slot);
  }

  /** Lifts the player's card `slot`, with a glow (-1: none). */
  select(slot: number) {
    if (this.selected === slot) return;
    const was = this.mine(this.selected);
    if (was) was.raise = 0;
    this.selected = slot;
    const now = this.mine(slot);
    if (now) now.raise = 1;
    this.invalidate();
  }

  /** The pointer passes over a card, which stirs. */
  hover(slot: number) {
    for (const c of this.seats[this.viewer]?.cards ?? []) {
      const raise = c.slot === this.selected || c.slot === this.target ? 1 : 0;
      const goal = raise || (c.slot === slot ? 0.32 : 0);
      if (goal === c.raise) continue;
      c.raise = goal;
      this.invalidate();
    }
  }

  /** Takes hold of a card at a point of the window. */
  hold(slot: number, clientX: number, clientY: number) {
    const view = this.mine(slot);
    if (!view) return;
    const p = this.layout.eye.ground(clientX, clientY);
    view.trip++;
    this.held = { slot, dx: view.x - p.x, dz: view.z - p.z, x: view.x, z: view.z };
    view.raise = 0;
    this.invalidate();
  }

  /** The held card follows the pointer; `over` is the card it would change places with. */
  drag(clientX: number, clientY: number, over: number) {
    const { held } = this;
    if (!held) return;
    const p = this.layout.eye.ground(clientX, clientY);
    held.x = p.x + held.dx;
    held.z = p.z + held.dz;
    if (over !== this.target) {
      const was = this.mine(this.target);
      if (was) was.raise = 0;
      this.target = over;
      const now = this.mine(over);
      if (now) now.raise = 0.8;
    }
    this.invalidate();
  }

  /** Lets the held card go, back to its place or in exchange for the card `over`. */
  release(over = -1) {
    const { held } = this;
    if (!held) return;
    this.held = null;
    const under = this.mine(this.target);
    if (under) under.raise = 0;
    this.target = -1;
    const view = this.mine(held.slot);
    if (over >= 0 && over !== held.slot) void this.swap(held.slot, over);
    else if (view) void this.go(this.viewer, view, { ms: 260, lift: 0 });
  }

  // ---------------------------------------------------------------------------------------- Effects

  /** The middle of a seat's row on the mat. */
  private rowMiddle(seat: number, row: number) {
    const s = this.seat(seat);
    const block: Block = s.place === 'spread' ? this.layout.hand : s.spot.block;
    const at = cardSpot(block, slotOf(row, ((ROWS[row] as number) - 1) / 2));
    return { ...at, half: (((ROWS[row] as number) - 1) * block.gap + 1) * block.scale * 0.5 };
  }

  /** Sparks off one row of a seat, more of them for a better one. */
  sparkle(seat: number, row: number, power = 1) {
    if (this.low || this.hidden || !this.seats[seat]) return;
    const at = this.rowMiddle(seat, row);
    const n = Math.round((this.calm ? 7 : 20) * power);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = (1.2 + Math.random() * 2.2) * (0.7 + power * 0.4);
      this.particles.add(at.x + Math.cos(a) * at.half, 0.5, at.z + Math.sin(a) * at.scale * 0.6, {
        shape: i % 3 ? 'spark' : 'dust',
        color: i % 2 ? '#ffd76a' : '#fff1bf',
        size: 0.16 + Math.random() * 0.2,
        ms: 480 + Math.random() * 520,
        out: [Math.cos(a) * speed, 1.4 + Math.random() * 2.6 * power, Math.sin(a) * speed],
        gravity: 5,
        drag: 1.4,
      });
    }
    this.invalidate();
  }

  /** Points of light fly from the row that lost to the row that beat it, one for each point. */
  async flow(from: number, to: number, row: number, points: number) {
    if (this.low || this.hidden || !this.seats[from] || !this.seats[to]) return;
    const a = this.rowMiddle(from, row);
    const b = this.rowMiddle(to, row);
    await Promise.all(
      Array.from({ length: Math.min(6, points) }, async (_, i) => {
        await this.wait(i * 70);
        const side = (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.35;
        await this.tween(430, (k) => {
          const along = smooth(k) * 0.35 + clamp(k) ** 1.6 * 0.65;
          const bow = hop(k);
          this.particles.add(
            lerp(a.x, b.x, along) + bow * side,
            0.5 + bow * 1.4,
            lerp(a.z, b.z, along) + bow * side * 0.6,
            {
              shape: 'spark',
              color: '#ffe08a',
              size: 0.62,
              grow: 0.2,
              ms: 260,
              out: [0, 0.2, 0],
            },
          );
        });
        this.cue('land', to);
      }),
    );
  }

  /** Scraps of coloured paper fall over the whole table. */
  async confetti() {
    const { a, b } = this.layout;
    for (let wave = 0; wave < 14 && !this.hidden && !this.low; wave++) {
      for (let i = 0; i < (this.calm ? 3 : 14); i++)
        this.particles.add(
          (Math.random() * 2 - 1) * a,
          5 + Math.random() * 2,
          (Math.random() * 2 - 1) * b - 1.2,
          {
            shape: 'scrap',
            color: PAPERS[Math.floor(Math.random() * PAPERS.length)] as string,
            size: 0.24 + Math.random() * 0.18,
            ms: 3000,
            out: [(Math.random() - 0.4) * 1.6, -1.4, Math.random() * 0.8],
            gravity: 1.1,
            drag: 0.5,
          },
        );
      this.invalidate();
      await this.wait(120);
    }
  }

  /** Knocks the view. */
  knock(power = 1) {
    if (this.calm || this.low || this.hidden) return;
    this.shake = power;
    this.shakeFrom = performance.now();
    this.invalidate();
  }

  // --------------------------------------------------------------------------------- Size and camera

  /** The part of the window a seat's row covers (or all its cards), where they are now. */
  box(seat: number, row?: number) {
    const s = this.seat(seat);
    return rowBox(this.layout.eye, s.place === 'spread' ? this.layout.hand : s.spot.block, row);
  }

  private ratio() {
    return this.low ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setPixelRatio(this.ratio());
    this.renderer.setSize(this.width, this.height, false);
    this.arrangeRoom();
    this.invalidate();
  }

  /** Lays the table out for the window and puts everything on it back in place. */
  private arrangeRoom() {
    this.stale = true;
    const [w, h] = this.splash ? [1600, 860] : [this.width, this.height];
    this.layout = layoutTable(w, h, this.count, Math.max(0, this.viewer));
    for (const [seat, s] of this.seats.entries()) {
      s.spot = this.layout.seats[seat] as SeatSpot;
      for (const view of s.cards) this.rest(seat, view);
    }
    const { camera } = this;
    const eye = this.splash ? new Eye(this.width, this.height, 50, 9.4) : this.layout.eye;
    camera.fov = eye.fov;
    camera.aspect = this.width / this.height;
    camera.position.set(0, eye.y, eye.z);
    camera.lookAt(0, 0, 0);
    camera.updateMatrixWorld();
    camera.near = 8;
    camera.far = 60;
    camera.clearViewOffset();
    if (this.splash)
      camera.setViewOffset(this.width, this.height, -this.width * 0.18, 0, this.width, this.height);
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
    if (!this.raf && !this.hidden) this.raf = requestAnimationFrame((now) => this.tick(now));
  }

  /** Draws one frame now (splash art). */
  draw() {
    this.render(performance.now());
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
    for (const c of this.seats[this.viewer]?.cards ?? []) {
      if (Math.abs(c.raise - c.lift) < 0.01) c.lift = c.raise;
      else {
        c.lift += (c.raise - c.lift) * follow(20, dt);
        moving = true;
      }
    }
    if (this.held) moving = this.carry(this.held, dt) || moving;
    if (this.particles.busy) {
      this.particles.update(dt);
      moving = true;
    }
    if (this.shake && now - this.shakeFrom > 420) this.shake = 0;
    if (this.shake) moving = true;
    this.render(now);
    if (moving) this.invalidate();
  }

  /** The held card trails the pointer and leans the way it goes. True while it still moves. */
  private carry(held: { slot: number; x: number; z: number }, dt: number) {
    const view = this.mine(held.slot);
    if (!view) return false;
    const k = follow(26, dt);
    const [dx, dz] = [held.x - view.x, held.z - view.z];
    const high = view.bed + 0.75;
    view.x += dx * k;
    view.z += dz * k;
    view.y += (high - view.y) * follow(18, dt);
    view.yaw += (MathUtils.clamp(-dx * 0.5, -0.22, 0.22) - view.yaw) * follow(14, dt);
    return Math.abs(dx) + Math.abs(dz) + Math.abs(high - view.y) + Math.abs(view.yaw) > 0.01;
  }

  private render(now: number) {
    if (this.stale) this.bake();
    this.aim(now);
    this.write();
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
  private write() {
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
      const y = c.y + c.lift * 0.34 * c.scale;
      const z = c.z - c.lift * 0.1 * c.scale;
      this.m.compose(
        this.v.set(c.x, y, z),
        this.q.setFromEuler(this.e.set(-c.lift * 0.05, c.yaw, c.roll, 'YXZ')),
        this.s.setScalar(c.scale),
      );
      this.cards.setMatrixAt(n, this.m);
      this.cardLook.setXYZW(n, c.card ?? ATLAS.back, c.bend, c.shade, c.gild);
      this.cardMade.setX(n++, c.made);
      if (!shadow) return;
      const high = Math.max(0, y - c.bed);
      const half = 0.5 * c.scale;
      const soften = (0.06 + high * 0.2) * Math.min(1.2, c.scale);
      const w = Math.max(0.06, half * CARD_W * Math.abs(Math.cos(c.roll)));
      const h = half * CARD_H;
      const glow = Math.max(c.gild, c.slot === this.selected ? c.lift : 0);
      if (glow > 0.01)
        lay(
          [c.x, c.bed - 0.003, z, c.yaw],
          [w + 0.07 * c.scale, h + 0.07 * c.scale, 0.16, 0.2 * c.scale],
          [0.72 * glow, 0.53 * glow, 0.18 * glow, 0.1 * glow],
        );
      lay(
        [c.x + high * 0.34 + 0.02, c.bed - 0.004, c.z + high * 0.36 + 0.03, c.yaw],
        [w, h, Math.min(w, 0.1), soften],
        [0, 0.005, 0.015, 0.6 / (1 + high * 1.1)],
      );
    };

    const { deck } = this.layout;
    if (this.deck.shown > 0.01) {
      const away = 1 - this.deck.shown;
      const dark = 0.62 * this.deck.shown;
      lay(
        [deck.x + 0.09 + away, 0.002, deck.z + 0.1 + away, 0],
        [0.58, 0.8, 0.12, 0.14 + away * 0.4],
        [0, 0.01, 0.01, dark],
      );
      for (let i = 0; i < DECK; i++) {
        const c = this.card(-1);
        const { riffle } = this.deck;
        const r = i && riffle < 1 ? shuffleAt(riffle, i) : { x: 0, lift: 0, tilt: 0 };
        Object.assign(c, {
          x: deck.x + r.x + Math.sin(i * 5) * 0.008,
          y: 0.01 + i * DECK_GAP + r.lift + away * 3,
          z: deck.z + Math.cos(i * 3) * 0.008,
          yaw: r.tilt,
          scale: DECK_SCALE * (1 - away * 0.4),
          bed: 0.01,
        });
        put(c, Math.abs(r.x) > 0.1);
      }
    }
    for (const s of this.seats) for (const c of s.cards) put(c);
    for (const c of this.loose) put(c);

    this.cards.count = n;
    soft.instanceCount = softs;
    for (const [a, count] of [
      [this.cards.instanceMatrix, n],
      [this.cardLook, n],
      [this.cardMade, n],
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

const clamp = (k: number) => Math.min(1, Math.max(0, k));
