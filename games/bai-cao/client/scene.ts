/**
 * The table in Three.js: a round felt table under a lamp, three cards in front of each seat, a
 * stack of chips for each bet and the dealer's brass token. The viewer sits at the near side;
 * the others are spread round the table. Animations return promises that settle once played
 * (at once while the tab is hidden).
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
  type Material,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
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
import { type Card, isRed, RANKS, rankOf } from '../server/game/cards.js';

const CARD_W = 1;
const CARD_H = 1.4;
const CARD_T = 0.018;
const TABLE_R = 6.2;
const DEAL_MS = 260;
const FLIP_MS = 320;
const CHIP_R = 0.32;
const CHIP_H = 0.07;
const SUIT_GLYPH = ['♣', '♠', '♥', '♦'];

const ease = (k: number) => 1 - (1 - k) ** 3;
const easeInOut = (k: number) => (k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2);

interface Tween {
  start: number;
  ms: number;
  step: (k: number) => void;
  done: () => void;
}

interface CardView {
  mesh: Mesh;
  card: Card | null;
  up: boolean;
}

interface SeatView {
  /** Where the seat is, as an angle round the table (0 = near the viewer). */
  angle: number;
  cards: CardView[];
  chips: Group;
  bet: number;
}

const roundRect = (
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) => {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
};

const textures = new Map<string, CanvasTexture>();

/** A card's face (or the back for `null`), drawn once. */
function faceTexture(card: Card | null) {
  const key = String(card);
  const hit = textures.get(key);
  if (hit) return hit;
  const w = 256;
  const h = 358;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  roundRect(g, 2, 2, w - 4, h - 4, 22);
  g.fillStyle = card === null ? '#7a1f22' : '#fbf7ee';
  g.fill();
  if (card === null) {
    g.save();
    roundRect(g, 16, 16, w - 32, h - 32, 14);
    g.clip();
    g.fillStyle = '#5c1418';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(232, 190, 110, 0.55)';
    g.lineWidth = 2;
    for (let i = -h; i < w + h; i += 18) {
      g.beginPath();
      g.moveTo(i, 0);
      g.lineTo(i + h, h);
      g.moveTo(i + h, 0);
      g.lineTo(i, h);
      g.stroke();
    }
    g.restore();
    g.strokeStyle = '#e8be6e';
    g.lineWidth = 4;
    roundRect(g, 16, 16, w - 32, h - 32, 14);
    g.stroke();
    g.beginPath();
    g.arc(w / 2, h / 2, 44, 0, Math.PI * 2);
    g.fillStyle = '#7a1f22';
    g.fill();
    g.stroke();
    g.fillStyle = '#e8be6e';
    g.font = '900 44px system-ui, sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('X', w / 2, h / 2 + 2);
  } else {
    const rank = RANKS[rankOf(card)] as string;
    const suit = SUIT_GLYPH[card % 4] as string;
    const ink = isRed(card) ? '#c3262b' : '#1d1b1f';
    g.fillStyle = ink;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `800 ${rank === '10' ? 64 : 72}px system-ui, sans-serif`;
    g.fillText(rank, 50, 56);
    g.font = '60px system-ui, sans-serif';
    g.fillText(suit, 50, 120);
    g.save();
    g.translate(w - 50, h - 56);
    g.rotate(Math.PI);
    g.font = `800 ${rank === '10' ? 64 : 72}px system-ui, sans-serif`;
    g.fillText(rank, 0, 0);
    g.restore();
    const face = rankOf(card) >= 10;
    if (face) {
      g.strokeStyle = ink;
      g.lineWidth = 3;
      roundRect(g, 86, 96, w - 172, h - 192, 12);
      g.stroke();
      g.font = '900 96px Georgia, serif';
      g.fillText(rank, w / 2, h / 2 - 10);
      g.font = '54px system-ui, sans-serif';
      g.fillText(suit, w / 2, h / 2 + 70);
    } else {
      g.font = '150px system-ui, sans-serif';
      g.fillText(suit, w / 2 + 14, h / 2 + 20);
    }
  }
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  textures.set(key, t);
  return t;
}

function feltTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d') as CanvasRenderingContext2D;
  const grad = g.createRadialGradient(256, 256, 40, 256, 256, 256);
  grad.addColorStop(0, '#1f6b4c');
  grad.addColorStop(1, '#114431');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  const img = g.getImageData(0, 0, 512, 512);
  let seed = 3;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const n = (seed / 2147483647 - 0.5) * 14;
    img.data[i] = (img.data[i] as number) + n;
    img.data[i + 1] = (img.data[i + 1] as number) + n;
    img.data[i + 2] = (img.data[i + 2] as number) + n;
  }
  g.putImageData(img, 0, 0);
  g.strokeStyle = 'rgba(232, 200, 120, 0.35)';
  g.lineWidth = 3;
  g.beginPath();
  g.arc(256, 256, 120, 0, Math.PI * 2);
  g.stroke();
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Chip colours by value. */
const CHIP_COLOR: Record<number, string> = { 5: '#d8d2c4', 10: '#c0392b', 20: '#2c5aa0' };

export class TableView {
  readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new PerspectiveCamera(32, 1, 0.5, 200);
  private readonly raycaster = new Raycaster();
  private readonly tweens = new Set<Tween>();
  private readonly key: DirectionalLight;
  private readonly cardGeo = new BoxGeometry(CARD_W, CARD_T, CARD_H);
  private readonly edge = new MeshStandardMaterial({ color: '#efe9dc', roughness: 0.6 });
  private readonly back: MeshStandardMaterial;
  private readonly chipGeo = new CylinderGeometry(CHIP_R, CHIP_R, CHIP_H, 28);
  private readonly chipEdge = new TorusGeometry(CHIP_R - 0.01, 0.012, 6, 28);
  private readonly token: Group;
  private seats: SeatView[] = [];
  private hidden = false;
  private raf = 0;
  private width = 1;
  private height = 1;
  private viewer = 0;
  private glowAt: number[] = [];
  private readonly glows: Mesh[] = [];
  private readonly glowMat = new MeshBasicMaterial({
    color: '#ffd76a',
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    side: DoubleSide,
  });
  private readonly felt = new Group();
  /** How much wider than deep the table is drawn, to fill a wide screen. */
  private stretch = 1;
  private dealer = -1;
  /** Splash art: a lower, closer view. */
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
    this.scene.add(new HemisphereLight('#fff1d6', '#1a2a22', 0.65));
    this.scene.add(new AmbientLight('#ffffff', 0.12));
    const key = new DirectionalLight('#fff0d8', 2.1);
    key.position.set(-3, 14, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    const sc = key.shadow.camera;
    sc.left = sc.bottom = -8;
    sc.right = sc.top = 8;
    sc.near = 2;
    sc.far = 40;
    key.shadow.bias = -0.0006;
    key.shadow.radius = 3;
    this.scene.add(key, key.target);
    this.key = key;
    this.back = new MeshStandardMaterial({ map: faceTexture(null), roughness: 0.5 });
    this.buildTable();
    this.scene.add(this.felt);
    this.token = this.buildToken();
    this.scene.add(this.token);
  }

  private environment() {
    const room = new Scene();
    room.background = new Color('#141210');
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
    panel('#ffd0a0', 1.4, 6, 3, new Vector3(7, 4, -6));
    const pm = new PMREMGenerator(this.renderer);
    const env = pm.fromScene(room, 0.04).texture;
    pm.dispose();
    return env;
  }

  private buildTable() {
    const felt = new Mesh(
      new CircleGeometry(TABLE_R, 96),
      new MeshStandardMaterial({ map: feltTexture(), roughness: 0.95 }),
    );
    felt.rotation.x = -Math.PI / 2;
    felt.receiveShadow = true;
    this.felt.add(felt);
    const rail = new Mesh(
      new TorusGeometry(TABLE_R + 0.25, 0.32, 18, 120),
      new MeshStandardMaterial({ color: '#4a2716', roughness: 0.45, metalness: 0.05 }),
    );
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 0.05;
    rail.castShadow = true;
    rail.receiveShadow = true;
    this.felt.add(rail);
    const trim = new Mesh(
      new TorusGeometry(TABLE_R - 0.08, 0.03, 8, 120),
      new MeshStandardMaterial({ color: '#c99a4b', metalness: 0.7, roughness: 0.35 }),
    );
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.01;
    this.felt.add(trim);
  }

  private buildToken() {
    const g = new Group();
    const brass = new MeshStandardMaterial({ color: '#d9a441', metalness: 0.85, roughness: 0.3 });
    const disc = new Mesh(new CylinderGeometry(0.42, 0.42, 0.09, 40), brass);
    disc.castShadow = true;
    g.add(disc);
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d') as CanvasRenderingContext2D;
    x.fillStyle = '#7a4a12';
    x.font = '900 46px system-ui, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('CÁI', 64, 68);
    const label = new CanvasTexture(c);
    label.colorSpace = SRGBColorSpace;
    const top = new Mesh(
      new CircleGeometry(0.36, 32),
      new MeshBasicMaterial({ map: label, transparent: true }),
    );
    top.rotation.x = -Math.PI / 2;
    top.position.y = 0.047;
    g.add(top);
    g.visible = false;
    return g;
  }

  /** Where a seat's things go: `r` from the centre, along its angle. */
  private at(angle: number, r: number, y = 0, out = new Vector3()) {
    return out.set(Math.sin(angle) * r * this.stretch, y, Math.cos(angle) * r);
  }

  /** The angle of each seat round the table, the viewer's seat nearest. */
  private angleOf(seat: number, count: number) {
    const rel = (seat - this.viewer + count) % count;
    if (count === 2) return rel === 0 ? 0 : Math.PI;
    if (count === 3) return [0, -2.25, 2.25][rel] as number;
    return (rel * Math.PI * 2) / count;
  }

  /** The point a seat's cards are dealt round. */
  private cardsAt(seat: number, out = new Vector3()) {
    const s = this.seats[seat] as SeatView;
    return this.at(s.angle, s.angle === 0 ? 3.3 : 3.5, 0, out);
  }

  /** A card's place in its hand of three. */
  private cardSpot(seat: number, i: number, out = new Vector3()) {
    const s = this.seats[seat] as SeatView;
    const near = s.angle === 0;
    const centre = this.cardsAt(seat);
    const gap = near ? 1.32 : 0.78;
    const side = new Vector3(Math.cos(s.angle), 0, -Math.sin(s.angle));
    out.copy(centre).addScaledVector(side, (i - 1) * gap);
    out.y = CARD_T / 2 + i * 0.004;
    return out;
  }

  /** Lays out `count` seats round the table for `viewer`, empty. */
  setSeats(count: number, viewer: number) {
    for (const s of this.seats) {
      for (const c of s.cards) this.scene.remove(c.mesh);
      this.scene.remove(s.chips);
    }
    this.viewer = Math.max(0, viewer);
    this.seats = Array.from({ length: count }, (_, seat) => {
      const chips = new Group();
      this.scene.add(chips);
      return { angle: this.angleOf(seat, count), cards: [], chips, bet: 0 };
    });
    this.fit();
    this.invalidate();
  }

  private cardMesh(card: Card | null, up: boolean, big: boolean): CardView {
    const front = new MeshStandardMaterial({
      map: faceTexture(card),
      roughness: 0.5,
    });
    const mats: Material[] = [this.edge, this.edge, front, this.back, this.edge, this.edge];
    const mesh = new Mesh(this.cardGeo, mats);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.scale.setScalar(big ? 1.3 : 0.75);
    mesh.scale.y = 1;
    return { mesh, card, up };
  }

  private setFace(view: CardView, card: Card | null) {
    if (view.card === card) return;
    view.card = card;
    const mats = view.mesh.material as Material[];
    mats[2] = new MeshStandardMaterial({ map: faceTexture(card), roughness: 0.5 });
  }

  private pose(seat: number, i: number, view: CardView) {
    const s = this.seats[seat] as SeatView;
    this.cardSpot(seat, i, view.mesh.position);
    view.mesh.rotation.set(
      0,
      s.angle + (i - 1) * (s.angle === 0 ? 0.04 : 0.08),
      view.up ? 0 : Math.PI,
    );
  }

  /**
   * Shows each seat's hand at once: `hands[s]` is three cards (null for face down to this
   * viewer), or empty before the deal. `up[s][i]` turns a card face up.
   */
  setHands(hands: (Card | null)[][], up: boolean[][]) {
    for (const [seat, s] of this.seats.entries()) {
      const hand = hands[seat] ?? [];
      while (s.cards.length > hand.length) this.scene.remove((s.cards.pop() as CardView).mesh);
      for (let i = 0; i < hand.length; i++) {
        let view = s.cards[i];
        if (!view) {
          view = this.cardMesh(hand[i] ?? null, false, s.angle === 0);
          s.cards.push(view);
          this.scene.add(view.mesh);
        }
        if (hand[i] !== null && hand[i] !== undefined) this.setFace(view, hand[i] as Card);
        view.up = !!up[seat]?.[i] && view.card !== null;
        this.pose(seat, i, view);
      }
    }
    this.invalidate();
  }

  /** Deals three cards to each seat from the middle, one after another round the table. */
  async deal(order: number[], onCard: () => void) {
    for (const seat of order) {
      const s = this.seats[seat] as SeatView;
      for (const c of s.cards) this.scene.remove(c.mesh);
      s.cards = [];
    }
    const from = new Vector3(0, 0.6, 0);
    const flights: Promise<void>[] = [];
    let n = 0;
    for (let i = 0; i < 3; i++) {
      for (const seat of order) {
        const s = this.seats[seat] as SeatView;
        const view = this.cardMesh(null, false, s.angle === 0);
        s.cards.push(view);
        const to = this.cardSpot(seat, i);
        const yaw = s.angle + (i - 1) * (s.angle === 0 ? 0.04 : 0.08);
        view.mesh.visible = false;
        this.scene.add(view.mesh);
        const delay = n++ * 90;
        flights.push(
          this.wait(delay).then(() => {
            view.mesh.visible = true;
            onCard();
            return this.tween(DEAL_MS, (k) => {
              const e = ease(k);
              view.mesh.position.lerpVectors(from, to, e);
              view.mesh.position.y += Math.sin(k * Math.PI) * 0.5;
              view.mesh.rotation.set(0, yaw + (1 - e) * 2.4, Math.PI);
            });
          }),
        );
      }
    }
    await Promise.all(flights);
  }

  /** Turns cards face up (or down), with their faces if newly known. */
  async flip(seat: number, cards: (Card | null)[], which: number[], up = true) {
    const s = this.seats[seat];
    if (!s) return;
    const jobs: Promise<void>[] = [];
    for (const [j, i] of which.entries()) {
      const view = s.cards[i];
      if (!view) continue;
      const card = cards[i];
      if (card !== null && card !== undefined) this.setFace(view, card);
      if (view.up === up || (up && view.card === null)) continue;
      view.up = up;
      const base = this.cardSpot(seat, i);
      const yaw = s.angle + (i - 1) * (s.angle === 0 ? 0.04 : 0.08);
      jobs.push(
        this.wait(j * 110).then(() =>
          this.tween(FLIP_MS, (k) => {
            const e = easeInOut(k);
            view.mesh.position.copy(base);
            view.mesh.position.y += Math.sin(k * Math.PI) * 0.45;
            view.mesh.rotation.set(0, yaw, up ? Math.PI * (1 - e) : Math.PI * e);
          }),
        ),
      );
    }
    await Promise.all(jobs);
  }

  /** The seat and card index under a point of the canvas, or null. */
  cardAt(clientX: number, clientY: number): { seat: number; index: number } | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const meshes: Object3D[] = [];
    const owner = new Map<Object3D, { seat: number; index: number }>();
    for (const [seat, s] of this.seats.entries())
      for (const [index, c] of s.cards.entries()) {
        meshes.push(c.mesh);
        owner.set(c.mesh, { seat, index });
      }
    const hit = this.raycaster.intersectObjects(meshes, false)[0];
    return hit ? (owner.get(hit.object) ?? null) : null;
  }

  /** Lights up cards a tap turns over. */
  setGlow(cards: number[]) {
    this.glowAt = cards;
    for (const g of this.glows) this.scene.remove(g);
    this.glows.length = 0;
    const s = this.seats[this.viewer];
    if (!s) return;
    for (const i of cards) {
      const view = s.cards[i];
      if (!view) continue;
      const ring = new Mesh(
        new PlaneGeometry(CARD_W * 1.3 + 0.16, CARD_H * 1.3 + 0.16),
        this.glowMat,
      );
      ring.rotation.set(-Math.PI / 2, 0, view.mesh.rotation.y);
      ring.position.copy(view.mesh.position);
      ring.position.y = 0.002;
      ring.renderOrder = -1;
      this.scene.add(ring);
      this.glows.push(ring);
    }
    this.invalidate();
  }

  /** Stacks the chips of `amount` before a seat (0 clears them). */
  setBet(seat: number, amount: number, drop = false) {
    const s = this.seats[seat];
    if (!s || s.bet === amount) return;
    s.bet = amount;
    s.chips.clear();
    s.chips.position.copy(this.at(s.angle, s.angle === 0 ? 1.7 : 1.9));
    s.chips.position.y = 0;
    const values = amount >= 20 ? [20] : amount >= 10 ? [10] : amount > 0 ? [5] : [];
    const count = amount === 20 ? 4 : amount === 10 ? 3 : amount === 5 ? 2 : 0;
    for (let i = 0; i < count; i++) {
      const color = CHIP_COLOR[values[0] as number] as string;
      const chip = new Group();
      const body = new Mesh(
        this.chipGeo,
        new MeshStandardMaterial({ color, roughness: 0.4, metalness: 0.05 }),
      );
      body.castShadow = true;
      chip.add(body);
      const stripe = new Mesh(
        this.chipEdge,
        new MeshStandardMaterial({ color: '#f6efe0', roughness: 0.5 }),
      );
      stripe.rotation.x = Math.PI / 2;
      chip.add(stripe);
      chip.position.set((i % 2) * 0.02, CHIP_H / 2 + i * CHIP_H, 0);
      chip.rotation.y = i * 0.7;
      s.chips.add(chip);
      if (drop) {
        const y = chip.position.y;
        void this.wait(i * 60).then(() =>
          this.tween(240, (k) => {
            chip.position.y = y + (1 - ease(k)) * 1.2;
          }),
        );
      }
    }
    this.invalidate();
  }

  /** Slides each bet's chips to whoever won it, then clears them. */
  async pay(moves: { from: number; to: number }[]) {
    const jobs = moves.map(({ from, to }, n) => {
      const s = this.seats[from];
      const t = this.seats[to];
      if (!s || !t || !s.chips.children.length) return Promise.resolve();
      const start = s.chips.position.clone();
      const end = this.at(t.angle, 2.6);
      return this.wait(n * 120).then(() =>
        this.tween(520, (k) => {
          const e = easeInOut(k);
          s.chips.position.lerpVectors(start, end, e);
          s.chips.position.y = Math.sin(k * Math.PI) * 0.6;
        }),
      );
    });
    await Promise.all(jobs);
    for (const [seat] of this.seats.entries()) this.setBet(seat, 0);
  }

  /** Puts the dealer's token before `seat`. */
  setDealer(seat: number) {
    this.dealer = seat;
    const s = this.seats[seat];
    this.token.visible = !!s;
    if (!s) return;
    const side = new Vector3(Math.cos(s.angle), 0, -Math.sin(s.angle));
    this.at(s.angle, s.angle === 0 ? 2.1 : 2.35, 0.045, this.token.position).addScaledVector(
      side,
      s.angle === 0 ? 2.3 : 1.6,
    );
    this.token.rotation.y = 0;
    this.invalidate();
  }

  /** A seat's plate anchor on screen, in client pixels: just past its cards. */
  seatScreen(seat: number) {
    const s = this.seats[seat];
    if (!s) return { x: 0, y: 0 };
    const p = this.at(s.angle, TABLE_R - 0.6, 0);
    p.project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + ((p.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - p.y) / 2) * rect.height,
    };
  }

  /** The screen box round where a seat's three cards lie, in client pixels. */
  handBox(seat: number) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    const s = this.seats[seat];
    if (!s) return { left: 0, top: 0, right: 0, bottom: 0 };
    const big = s.angle === 0 ? 1.3 : 0.75;
    for (let i = 0; i < 3; i++) {
      const c = this.cardSpot(seat, i);
      for (const dx of [-1, 1])
        for (const dz of [-1, 1]) {
          const p = new Vector3((dx * CARD_W * big) / 2, 0, (dz * CARD_H * big) / 2)
            .applyAxisAngle(new Vector3(0, 1, 0), s.angle)
            .add(c)
            .project(this.camera);
          const x = rect.left + ((p.x + 1) / 2) * rect.width;
          const y = rect.top + ((1 - p.y) / 2) * rect.height;
          box.left = Math.min(box.left, x);
          box.right = Math.max(box.right, x);
          box.top = Math.min(box.top, y);
          box.bottom = Math.max(box.bottom, y);
        }
    }
    return box;
  }

  /** A seat's hand on screen (the middle card's centre), in client pixels. */
  handScreen(seat: number) {
    const p = this.cardsAt(seat);
    p.project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + ((p.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - p.y) / 2) * rect.height,
    };
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    const stretch = this.splash ? 1 : Math.min(1.4, Math.max(1, this.camera.aspect / 1.55));
    if (stretch !== this.stretch) {
      this.stretch = stretch;
      this.felt.scale.x = stretch;
      this.relayout();
    }
    this.fit();
    this.invalidate();
  }

  /** Puts every card, stack of chips and the token back in place, after the table changed shape. */
  private relayout() {
    for (const [seat, s] of this.seats.entries()) {
      for (const [i, view] of s.cards.entries()) this.pose(seat, i, view);
      s.chips.position.copy(this.at(s.angle, s.angle === 0 ? 1.7 : 1.9));
    }
    if (this.dealer >= 0) this.setDealer(this.dealer);
  }

  /** Puts the camera behind the viewer, as close as lets the table and the hands show. */
  private fit() {
    const elevation = MathUtils.degToRad(this.splash ? 40 : 58);
    const dir = new Vector3(0, Math.sin(elevation), Math.cos(elevation));
    const look = new Vector3(0, 0, this.splash ? 0.5 : 0.7);
    const pts: Vector3[] = [];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      pts.push(
        new Vector3(
          Math.sin(a) * (TABLE_R + 0.5) * this.stretch,
          0.2,
          Math.cos(a) * (TABLE_R + 0.5),
        ),
      );
    }
    let distance = 20;
    for (let i = 0; i < 6; i++) {
      this.camera.position.copy(look).addScaledVector(dir, distance);
      this.camera.lookAt(look);
      this.camera.updateMatrixWorld();
      let worst = 0;
      for (const c of pts) {
        const p = c.clone().project(this.camera);
        worst = Math.max(worst, Math.abs(p.x), Math.abs(p.y));
      }
      distance *= worst / (this.splash ? 0.82 : 0.98);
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

  private wait(ms: number) {
    if (this.hidden || ms <= 0) return Promise.resolve();
    return new Promise<void>((done) => window.setTimeout(done, ms));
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
    if (this.glowAt.length) this.glowMat.opacity = 0.55 + Math.sin(now / 240) * 0.3;
    this.renderer.render(this.scene, this.camera);
    if (this.tweens.size || this.glowAt.length) this.invalidate();
  }
}
