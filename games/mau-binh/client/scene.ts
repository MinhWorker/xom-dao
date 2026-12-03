/**
 * The table in Three.js: an oval felt table, the player's 13 cards laid out large in three rows
 * at the near side (chi 3 at the back, chi 1 nearest) and each opponent's three rows, small, at
 * their place round the table. The camera leans in on the player's rows while they arrange and
 * pulls back to the whole table for the reveal. Animations return promises that settle once
 * played (at once while the tab is hidden).
 */
import {
  ACESFilmicToneMapping,
  AmbientLight,
  BoxGeometry,
  CanvasTexture,
  CircleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  Group,
  HemisphereLight,
  type Material,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Raycaster,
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
const CARD_T = 0.016;
const TABLE_R = 7;
const GAP = 1.08;
/** The player's rows, nearest first (chi 1, chi 2, chi 3), as depth on the table. */
const MY_ROWS = [4.35, 2.75, 1.15];
const OTHER_SCALE = 0.7;
const SUIT_GLYPH = ['♠', '♣', '♦', '♥'];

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

/** A card's face (or the back for `null`), drawn once; the index is large to read when small. */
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
  g.fillStyle = card === null ? '#f4ead8' : '#fbf7ee';
  g.fill();
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  if (card === null) {
    g.save();
    roundRect(g, 16, 16, w - 32, h - 32, 14);
    g.clip();
    g.fillStyle = '#9b2a33';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(244, 214, 150, 0.45)';
    g.lineWidth = 2;
    for (let r = 20; r < 260; r += 22) {
      g.beginPath();
      g.arc(w / 2, h / 2, r, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
    g.strokeStyle = '#d6b268';
    g.lineWidth = 4;
    roundRect(g, 16, 16, w - 32, h - 32, 14);
    g.stroke();
  } else {
    const rank = RANKS[rankOf(card)] as string;
    const suit = SUIT_GLYPH[card % 4] as string;
    g.fillStyle = isRed(card) ? '#c3262b' : '#1d1b1f';
    g.font = `900 ${rank === '10' ? 92 : 104}px system-ui, sans-serif`;
    g.fillText(rank, rank === '10' ? 72 : 62, 70);
    g.font = '84px system-ui, sans-serif';
    g.fillText(suit, 62, 160);
    g.font = '170px system-ui, sans-serif';
    g.fillText(suit, w / 2 + 34, h / 2 + 70);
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
  grad.addColorStop(0, '#2d5f86');
  grad.addColorStop(1, '#17344f');
  g.fillStyle = grad;
  g.fillRect(0, 0, 512, 512);
  const img = g.getImageData(0, 0, 512, 512);
  let seed = 5;
  for (let i = 0; i < img.data.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const n = (seed / 2147483647 - 0.5) * 12;
    img.data[i] = (img.data[i] as number) + n;
    img.data[i + 1] = (img.data[i + 1] as number) + n;
    img.data[i + 2] = (img.data[i + 2] as number) + n;
  }
  g.putImageData(img, 0, 0);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

/** Index of a card in the player's layout: chi 1 is 0–4, chi 2 5–9, chi 3 10–12. */
export const slotOf = (row: number, i: number) => (row === 0 ? i : row === 1 ? 5 + i : 10 + i);
export const rowOfSlot = (slot: number) => (slot < 5 ? 0 : slot < 10 ? 1 : 2);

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
  private readonly felt = new Group();
  private readonly glowMat = new MeshBasicMaterial({
    color: '#ffd76a',
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    side: DoubleSide,
  });
  private readonly glows = new Group();
  /** A gold rim under the selected card. */
  private readonly pick = new Mesh(
    new PlaneGeometry(CARD_W + 0.22, CARD_H + 0.22),
    new MeshBasicMaterial({ color: '#ffd76a', side: DoubleSide }),
  );
  private stretch = 1;
  private angles: number[] = [];
  private viewer = 0;
  /** The player's 13 cards, by slot. */
  private mine: CardView[] = [];
  /** Every other seat's 13 cards, by slot (the same order as the player's). */
  private others = new Map<number, CardView[]>();
  private selected: number | null = null;
  private mode: 'mine' | 'table' = 'mine';
  /** Called as the camera moves, so labels on screen can follow. */
  onView: (() => void) | null = null;
  private camFrom = new Vector3();
  private lookFrom = new Vector3();
  private readonly look = new Vector3();
  private hidden = false;
  private raf = 0;
  private width = 1;
  private height = 1;
  /** Splash art: the whole table, lower. */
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
    this.scene.add(new HemisphereLight('#fff1d6', '#1a2433', 0.7));
    this.scene.add(new AmbientLight('#ffffff', 0.12));
    const key = new DirectionalLight('#fff0d8', 2);
    key.position.set(-3, 16, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    const sc = key.shadow.camera;
    sc.left = sc.bottom = -10;
    sc.right = sc.top = 10;
    sc.near = 2;
    sc.far = 40;
    key.shadow.bias = -0.0006;
    key.shadow.radius = 3;
    this.scene.add(key, key.target);
    this.key = key;
    this.back = new MeshStandardMaterial({ map: faceTexture(null), roughness: 0.5 });
    this.buildTable();
    this.scene.add(this.felt, this.glows);
  }

  private environment() {
    const room = new Scene();
    room.background = new Color('#12141a');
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
    panel('#b0c8ff', 1.2, 6, 3, new Vector3(7, 4, -6));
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
      new TorusGeometry(TABLE_R + 0.28, 0.34, 18, 120),
      new MeshStandardMaterial({ color: '#2b1a12', roughness: 0.45, metalness: 0.05 }),
    );
    rail.rotation.x = Math.PI / 2;
    rail.position.y = 0.05;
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

  /** The angle of each seat round the table, the viewer's seat nearest. */
  private angleOf(seat: number, count: number) {
    const rel = (seat - this.viewer + count) % count;
    if (count === 2) return rel === 0 ? 0 : Math.PI;
    if (count === 3) return [0, -2.1, 2.1][rel] as number;
    return (rel * Math.PI * 2) / count;
  }

  /** Where an opponent's rows are centred. */
  private otherCentre(seat: number, out = new Vector3()) {
    const a = this.angles[seat] ?? 0;
    const r = Math.abs(Math.sin(a)) > 0.5 ? 4.6 : 4.4;
    return out.set(Math.sin(a) * r * this.stretch, 0, Math.cos(a) * r);
  }

  /** A card's place in the table: the player's large layout, or an opponent's small one. */
  private slotSpot(seat: number, slot: number, out = new Vector3()) {
    const row = rowOfSlot(slot);
    const i = slot - slotOf(row, 0);
    const count = row === 2 ? 3 : 5;
    const x = (i - (count - 1) / 2) * GAP;
    if (seat === this.viewer) {
      out.set(x, CARD_T / 2 + i * 0.002, MY_ROWS[row] as number);
      return out;
    }
    const local = new Vector3(x, 0, ((MY_ROWS[row] as number) - (MY_ROWS[1] as number)) * 1.05);
    local.multiplyScalar(OTHER_SCALE);
    out.copy(this.otherCentre(seat)).add(local);
    out.y = CARD_T / 2 + i * 0.002;
    return out;
  }

  private cardMesh(card: Card | null, scale: number): CardView {
    const front = new MeshStandardMaterial({ map: faceTexture(card), roughness: 0.5 });
    const mats: Material[] = [this.edge, this.edge, front, this.back, this.edge, this.edge];
    const mesh = new Mesh(this.cardGeo, mats);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.scale.set(scale, 1, scale);
    return { mesh, card, up: false };
  }

  private setFace(view: CardView, card: Card | null) {
    if (view.card === card) return;
    view.card = card;
    (view.mesh.material as Material[])[2] = new MeshStandardMaterial({
      map: faceTexture(card),
      roughness: 0.5,
    });
  }

  private pose(seat: number, slot: number, view: CardView) {
    this.slotSpot(seat, slot, view.mesh.position);
    if (seat === this.viewer && slot === this.selected) {
      view.mesh.position.y += 0.35;
      view.mesh.position.z -= 0.22;
    }
    view.mesh.rotation.set(0, 0, view.up ? 0 : Math.PI);
  }

  /** Lays out `count` seats round the table for `viewer`, with no cards. */
  setSeats(count: number, viewer: number) {
    for (const v of this.mine) this.scene.remove(v.mesh);
    for (const list of this.others.values()) for (const v of list) this.scene.remove(v.mesh);
    this.mine = [];
    this.others.clear();
    this.viewer = Math.max(0, viewer);
    this.angles = Array.from({ length: count }, (_, s) => this.angleOf(s, count));
    this.fit(true);
    this.invalidate();
  }

  /** The player's cards in `rows` (chi 1, 2, 3), face up, at once. */
  setMine(rows: Card[][]) {
    const cards = [...(rows[0] ?? []), ...(rows[1] ?? []), ...(rows[2] ?? [])];
    while (this.mine.length > cards.length) this.scene.remove((this.mine.pop() as CardView).mesh);
    for (const [slot, card] of cards.entries()) {
      let view = this.mine[slot];
      if (!view) {
        view = this.cardMesh(card, 1);
        this.mine.push(view);
        this.scene.add(view.mesh);
      }
      this.setFace(view, card);
      view.up = true;
      this.pose(this.viewer, slot, view);
    }
    this.invalidate();
  }

  /** An opponent's 13 cards: face down (`rows` null) or face up in their rows. */
  setOther(seat: number, rows: Card[][] | null, upRows = [true, true, true]) {
    if (seat === this.viewer) return;
    let list = this.others.get(seat);
    if (!list) {
      list = Array.from({ length: 13 }, () => this.cardMesh(null, OTHER_SCALE));
      for (const v of list) this.scene.add(v.mesh);
      this.others.set(seat, list);
    }
    const cards = rows ? [...(rows[0] ?? []), ...(rows[1] ?? []), ...(rows[2] ?? [])] : [];
    for (const [slot, view] of list.entries()) {
      const card = cards[slot];
      if (card !== undefined) this.setFace(view, card);
      view.up = card !== undefined && !!upRows[rowOfSlot(slot)];
      this.pose(seat, slot, view);
    }
    this.invalidate();
  }

  /** Takes every card off the table. */
  clear() {
    for (const v of this.mine) this.scene.remove(v.mesh);
    for (const list of this.others.values()) for (const v of list) this.scene.remove(v.mesh);
    this.mine = [];
    this.others.clear();
    this.glows.clear();
    this.invalidate();
  }

  /** Deals 13 cards to every seat from the middle; the player's land face up in `rows`. */
  async deal(count: number, rows: Card[][], onCard: () => void) {
    this.clear();
    const from = new Vector3(0, 0.8, 0);
    const jobs: Promise<void>[] = [];
    const mineCards = [...(rows[0] ?? []), ...(rows[1] ?? []), ...(rows[2] ?? [])];
    let n = 0;
    for (let slot = 0; slot < 13; slot++) {
      for (let seat = 0; seat < count; seat++) {
        const mine = seat === this.viewer;
        if (mine && !mineCards.length) continue;
        const view = this.cardMesh(mine ? (mineCards[slot] ?? null) : null, mine ? 1 : OTHER_SCALE);
        if (mine) this.mine[slot] = view;
        else {
          const list = this.others.get(seat) ?? [];
          list[slot] = view;
          this.others.set(seat, list);
        }
        view.mesh.visible = false;
        this.scene.add(view.mesh);
        const to = this.slotSpot(seat, slot);
        const delay = n++ * 22;
        jobs.push(
          this.wait(delay).then(() => {
            view.mesh.visible = true;
            if (mine) onCard();
            return this.tween(260, (k) => {
              const e = ease(k);
              view.mesh.position.lerpVectors(from, to, e);
              view.mesh.position.y += Math.sin(k * Math.PI) * 0.6;
              view.mesh.rotation.set(0, (1 - e) * 2, Math.PI);
            });
          }),
        );
      }
    }
    await Promise.all(jobs);
    await this.wait(150);
    const flips = this.mine.map((view, slot) =>
      this.wait(slot * 25).then(() => this.turn(this.viewer, slot, view, true)),
    );
    await Promise.all(flips);
  }

  private turn(seat: number, slot: number, view: CardView, up: boolean) {
    if (view.up === up) return Promise.resolve();
    view.up = up;
    const base = this.slotSpot(seat, slot);
    return this.tween(300, (k) => {
      const e = easeInOut(k);
      view.mesh.position.copy(base);
      view.mesh.position.y += Math.sin(k * Math.PI) * 0.5;
      view.mesh.rotation.set(0, 0, up ? Math.PI * (1 - e) : Math.PI * e);
    });
  }

  /** Turns chi `row` of an opponent face up, with its cards. */
  async flipRow(seat: number, row: number, cards: Card[]) {
    const list = this.others.get(seat);
    if (!list) return;
    const start = slotOf(row, 0);
    await Promise.all(
      cards.map((card, i) => {
        const view = list[start + i];
        if (!view) return Promise.resolve();
        this.setFace(view, card);
        return this.wait(i * 50).then(() => this.turn(seat, start + i, view, true));
      }),
    );
  }

  /** Shows or hides the other seats' cards (hidden while the player arranges, close up). */
  setOthersVisible(visible: boolean) {
    for (const list of this.others.values()) for (const v of list) v.mesh.visible = visible;
    this.invalidate();
  }

  /** Glows under chi `row` of every seat (or none for -1). */
  setRowGlow(row: number) {
    this.glows.clear();
    if (row >= 0) {
      const seats = [this.viewer, ...this.others.keys()];
      for (const seat of seats) {
        const count = row === 2 ? 3 : 5;
        const mid = this.slotSpot(seat, slotOf(row, (count - 1) / 2));
        const big = seat === this.viewer ? 1 : OTHER_SCALE;
        const plate = new Mesh(
          new PlaneGeometry((count * GAP + 0.2) * big, (CARD_H + 0.25) * big),
          this.glowMat,
        );
        plate.rotation.set(-Math.PI / 2, 0, 0);
        plate.position.set(mid.x, 0.003, mid.z);
        this.glows.add(plate);
      }
    }
    this.invalidate();
  }

  /** Lifts the selected card of the player's (or none). */
  setSelected(slot: number | null) {
    this.selected = slot;
    this.pick.removeFromParent();
    const view = slot === null ? undefined : this.mine[slot];
    if (view) {
      this.pick.rotation.set(-Math.PI / 2, 0, 0);
      this.pick.position.set(0, -CARD_T / 2 - 0.003, 0);
      view.mesh.add(this.pick);
    }
    for (const [s, v] of this.mine.entries()) this.pose(this.viewer, s, v);
    this.invalidate();
  }

  /** Swaps two of the player's cards, which slide past each other. */
  async swap(a: number, b: number) {
    const va = this.mine[a];
    const vb = this.mine[b];
    if (!va || !vb) return;
    this.selected = null;
    this.pick.removeFromParent();
    this.mine[a] = vb;
    this.mine[b] = va;
    const pa = va.mesh.position.clone();
    const pb = vb.mesh.position.clone();
    const ta = this.slotSpot(this.viewer, b);
    const tb = this.slotSpot(this.viewer, a);
    await this.tween(220, (k) => {
      const e = easeInOut(k);
      va.mesh.position.lerpVectors(pa, ta, e);
      vb.mesh.position.lerpVectors(pb, tb, e);
      va.mesh.position.y += Math.sin(k * Math.PI) * 0.5;
      vb.mesh.position.y += Math.sin(k * Math.PI) * 0.25;
    });
    for (const [s, view] of this.mine.entries()) this.pose(this.viewer, s, view);
  }

  /** The player's card slot under a point of the canvas, or null. */
  slotAt(clientX: number, clientY: number): number | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    this.raycaster.setFromCamera(ndc, this.camera);
    const hit = this.raycaster.intersectObjects(
      this.mine.map((v) => v.mesh),
      false,
    )[0];
    if (!hit) return null;
    const slot = this.mine.findIndex((v) => v.mesh === hit.object);
    return slot >= 0 ? slot : null;
  }

  private screen(p: Vector3) {
    p.project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return {
      x: rect.left + ((p.x + 1) / 2) * rect.width,
      y: rect.top + ((1 - p.y) / 2) * rect.height,
    };
  }

  /** The left and right ends of one of the player's rows on screen. */
  rowScreen(row: number) {
    const count = row === 2 ? 3 : 5;
    const z = MY_ROWS[row] as number;
    const half = ((count - 1) / 2) * GAP + CARD_W / 2;
    return {
      left: this.screen(new Vector3(-half, 0, z)),
      right: this.screen(new Vector3(half, 0, z)),
    };
  }

  /** The screen box round where a seat's cards lie, in client pixels. */
  seatBox(seat: number) {
    const box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
    for (const slot of [0, 4, 10, 12]) {
      const c = this.slotSpot(seat, slot);
      const big = seat === this.viewer ? 1 : OTHER_SCALE;
      for (const dx of [-1, 1])
        for (const dz of [-1, 1]) {
          const p = this.screen(
            new Vector3((dx * CARD_W * big) / 2, 0, (dz * CARD_H * big) / 2).add(c),
          );
          box.left = Math.min(box.left, p.x);
          box.right = Math.max(box.right, p.x);
          box.top = Math.min(box.top, p.y);
          box.bottom = Math.max(box.bottom, p.y);
        }
    }
    return box;
  }

  /** Where one chi of a seat is on screen (its middle), for labels. */
  chiScreen(seat: number, row: number, side: 'left' | 'right') {
    const count = row === 2 ? 3 : 5;
    const end = this.slotSpot(seat, slotOf(row, side === 'left' ? 0 : count - 1));
    const scale = seat === this.viewer ? 1 : OTHER_SCALE;
    end.x += ((side === 'left' ? -1 : 1) * CARD_W * scale) / 2;
    return this.screen(end);
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.renderer.setSize(this.width, this.height, false);
    this.camera.aspect = this.width / this.height;
    const stretch = this.splash ? 1.1 : Math.min(1.45, Math.max(1, this.camera.aspect / 1.5));
    if (stretch !== this.stretch) {
      this.stretch = stretch;
      this.felt.scale.x = stretch;
      for (const [s, view] of this.mine.entries()) this.pose(this.viewer, s, view);
      for (const [seat, list] of this.others)
        for (const [s, v] of list.entries()) this.pose(seat, s, v);
    }
    this.fit(true);
    this.invalidate();
  }

  /** Leans in on the player's rows (`mine`) or shows the whole table. */
  setMode(mode: 'mine' | 'table') {
    if (mode === this.mode) return Promise.resolve();
    this.mode = mode;
    this.camFrom.copy(this.camera.position);
    this.lookFrom.copy(this.look);
    const camTo = new Vector3();
    const lookTo = new Vector3();
    this.target(camTo, lookTo);
    return this.tween(700, (k) => {
      const e = easeInOut(k);
      this.camera.position.lerpVectors(this.camFrom, camTo, e);
      this.look.lerpVectors(this.lookFrom, lookTo, e);
      this.camera.lookAt(this.look);
      this.camera.updateMatrixWorld();
      this.onView?.();
    });
  }

  /** Where the camera goes for the current mode: as close as lets what matters show. */
  private target(cam: Vector3, look: Vector3) {
    const table = this.mode === 'table' || this.splash;
    const elevation = MathUtils.degToRad(this.splash ? 42 : table ? 60 : 74);
    const dir = new Vector3(0, Math.sin(elevation), Math.cos(elevation));
    const pts: Vector3[] = [];
    if (this.splash) {
      look.set(0, 0, 0.6);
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
    } else if (table) {
      look.set(0, 0, 0.3);
      for (const seat of [this.viewer, ...this.others.keys()]) {
        const big = seat === this.viewer ? 1 : OTHER_SCALE;
        for (const slot of [0, 4, 10, 12]) {
          const c = this.slotSpot(seat, slot);
          for (const dx of [-1, 1])
            for (const dz of [-1, 1])
              pts.push(
                c.clone().add(new Vector3((dx * CARD_W * big) / 2, 0, (dz * CARD_H * big) / 2)),
              );
        }
      }
    } else {
      look.set(0, 0, ((MY_ROWS[0] as number) + (MY_ROWS[2] as number)) / 2 + 0.05);
      for (const z of [
        (MY_ROWS[2] as number) - CARD_H / 2 - 0.3,
        (MY_ROWS[0] as number) + CARD_H / 2 + 0.1,
      ])
        for (const x of [-3, 3]) pts.push(new Vector3(x, 0, z));
    }
    const plate = this.height <= 430 ? 172 : 190;
    const fit = table && !this.splash;
    const margin = table ? (this.splash ? 0.84 : 0.98) : 0.8;
    const xm = fit ? Math.max(0.45, 1 - (2 * plate) / this.width) : margin;
    const ym = fit ? 1 - 96 / this.height : margin;
    let distance = 20;
    for (let i = 0; i < 6; i++) {
      this.camera.position.copy(look).addScaledVector(dir, distance);
      this.camera.lookAt(look);
      this.camera.updateMatrixWorld();
      let worst = 0;
      for (const c of pts) {
        const p = c.clone().project(this.camera);
        worst = Math.max(worst, Math.abs(p.x) / xm, (Math.abs(p.y) * (table ? 1 : 1.08)) / ym);
      }
      distance *= worst;
    }
    cam.copy(look).addScaledVector(dir, distance);
    // Leave room for the status line above the player's rows.
    if (!table) cam.z += 0.25;
  }

  private fit(now: boolean) {
    if (!now) return;
    const cam = new Vector3();
    this.target(cam, this.look);
    this.camera.position.copy(cam);
    this.camera.lookAt(this.look);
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

  wait(ms: number) {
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
    if (this.glows.children.length) this.glowMat.opacity = 0.4 + Math.sin(now / 260) * 0.18;
    this.renderer.render(this.scene, this.camera);
    if (this.tweens.size || this.glows.children.length) this.invalidate();
  }
}
