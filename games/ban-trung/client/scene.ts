/**
 * Draws the run. The box and its lip are painted once per window size on canvases of their own
 * (`cardboard.ts`); between them this scene draws, in about five calls and a gun, what moves. Lengths are in
 * eggs from the box's top left corner, y down, as in the rules.
 */
import {
  AmbientLight,
  CanvasTexture,
  DirectionalLight,
  LinearFilter,
  LinearMipmapLinearFilter,
  OrthographicCamera,
  Quaternion,
  RepeatWrapping,
  Scene,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import {
  CLOCK,
  COLS,
  type Egg,
  type Event,
  GUN,
  kindOf,
  LINE_Y,
  PLAIN,
  ROW_H,
  SHOT_STEP,
  type State,
  stickerOf,
} from '../server/game/model.js';
import { around, eggsOf, fallOf, foresee, xOf, yOf } from '../server/game/rules.js';
import { paintBoard, paintBox, paintEdge, paintLip } from './cardboard.js';
import { EggMesh } from './eggs.js';
import { Gun, paintDial, paintPrint } from './gun.js';
import { CUP, type Layout, layoutOf } from './layout.js';
import { alongPath, hash, pushFrom, spring } from './motion.js';
import { BURST, paintSkins } from './skins.js';
import { type Picture, paintSprites, type Rgb, rgb, SpriteMesh } from './sprites.js';

const WHITE: Rgb = [1, 1, 1];
const BLACK: Rgb = [0.01, 0.02, 0.02];
const BURSTS = BURST.map(({ shell, flesh }) => ({ shell: rgb(shell), flesh: flesh.map(rgb) }));
const PAPER = ['#d8281f', '#e8453a', '#ffce3a', '#f7e6c8'].map(rgb);
const AIM_GAP = 0.52;
const FRONT = new Vector3(0, 0, 1);
const UP = new Vector3(0, 1, 0);

interface View {
  dx: number;
  dy: number;
  vx: number;
  vy: number;
  turn: Quaternion;
  rest: Quaternion;
}
interface Loose {
  kind: number;
  sticker: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  wait: number;
  turn: Quaternion;
  axis: Vector3;
  spin: number;
  /** Bursts when its wait is over instead of falling. */
  pops: boolean;
  age: number;
}
interface Bit {
  picture: Picture;
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  turn: number;
  spin: number;
  color: Rgb;
  age: number;
  life: number;
  weight: number;
  grow: number;
}

export interface Drawn {
  state: State;
  alpha: number;
  dt: number;
  /** Hundredths of a degree from straight up. */
  aim: number;
  /** How far of the aiming line to show, in eggs; 0 hides it. */
  guide: number;
}

/** How an egg rests at its place: nearly upright, each a little its own way, showing another side. */
function restOf(row: number, col: number): Quaternion {
  const tilt = new Quaternion().setFromAxisAngle(FRONT, (hash(row, col) - 0.5) * 0.7);
  return tilt.multiply(new Quaternion().setFromAxisAngle(UP, hash(col, row + 40) * 6.283));
}

const spun = new Quaternion();

export class EggView {
  layout: Layout = layoutOf(1, 1);
  private readonly renderer: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly camera = new OrthographicCamera(0, 1, 0, -1, -30, 30);
  private readonly board = paintBoard();
  private gun: Gun | null = null;
  private readonly texture: (el: HTMLCanvasElement, repeats?: boolean) => CanvasTexture;
  private eggs: EggMesh;
  private readonly skinMap: CanvasTexture;
  private readonly under: SpriteMesh;
  private readonly over: SpriteMesh;
  private readonly views = new Map<number, View>();
  private loose: Loose[] = [];
  private bits: Bit[] = [];
  private low = false;
  /** The gun's recoil: `dy` is how far it is knocked back (eggs). */
  private readonly recoil = { dx: 0, dy: 0, vx: 0, vy: 0 };
  private aim = 0;
  private time = 0;
  private shotTurn = new Quaternion();
  /** The loaded egg rolls in from the cup: 0 there, 1 in the gun. */
  private load = 1;
  private readonly shakes = { x: 0, y: 0, force: 0 };
  private fallen = false;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly boxEl: HTMLCanvasElement,
    private readonly lipEl: HTMLCanvasElement,
    /** An egg burst or fell past the gun, for the sounds. */
    private readonly onBurst: (kind: number, x: number) => void = () => {},
  ) {
    this.renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true });
    this.renderer.setClearColor(0, 0);
    const texture = (el: HTMLCanvasElement, repeats = false) => {
      const map = new CanvasTexture(el);
      map.colorSpace = SRGBColorSpace;
      map.minFilter = LinearMipmapLinearFilter;
      map.magFilter = LinearFilter;
      map.anisotropy = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
      if (repeats) map.wrapS = map.wrapT = RepeatWrapping;
      return map;
    };
    this.skinMap = texture(paintSkins());
    const sprites = texture(paintSprites());
    this.eggs = new EggMesh(this.skinMap, false);
    this.under = new SpriteMesh(sprites, -1, 520);
    this.over = new SpriteMesh(sprites, 5, 1100);
    this.texture = texture;
    const sun = new DirectionalLight('#fff2dc', 4);
    sun.position.set(-0.5, 0.75, 0.75);
    this.scene.add(
      this.under.mesh,
      this.eggs.mesh,
      this.over.mesh,
      sun,
      new AmbientLight('#fff4e4', 2.3),
    );
  }

  /** Makes the gun; its print needs the page's font, so call this once that has loaded. */
  dressGun() {
    const { board, texture } = this;
    this.gun = new Gun({
      board: texture(board, true),
      edge: texture(paintEdge(), true),
      print: texture(paintPrint(board), true),
      dial: texture(paintDial(board), true),
    });
    this.gun.group.position.set(GUN.x, -GUN.y, 0);
    this.scene.add(this.gun.group);
  }

  setGraphics(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    this.scene.remove(this.eggs.mesh);
    this.eggs = new EggMesh(this.skinMap, low);
    this.scene.add(this.eggs.mesh);
    this.resize(this.layout.width, this.layout.height);
  }

  resize(width: number, height: number, layout = layoutOf(width, height)) {
    if (width < 2 || height < 2) return;
    this.layout = layout;
    const dpr = Math.min(window.devicePixelRatio || 1, this.low ? 1.25 : 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(width, height, false);
    const { left, top, unit } = layout;
    this.camera.left = -left / unit;
    this.camera.right = (width - left) / unit;
    this.camera.top = top / unit;
    this.camera.bottom = -(height - top) / unit;
    this.camera.updateProjectionMatrix();
    paintBox(this.boxEl, layout, dpr, this.board);
    paintLip(this.lipEl, layout, dpr, this.board);
  }

  /** Forgets what was moving; the next `draw` shows the state as it stands. */
  reset() {
    this.views.clear();
    this.loose = [];
    this.bits = [];
    this.recoil.dy = this.recoil.vy = 0;
    this.load = 1;
    this.shakes.force = 0;
    this.fallen = false;
  }

  /** From -1 (left) to 1 (right). */
  panOf = (x: number) => Math.max(-1, Math.min(1, (x / GUN.x - 1) * 0.7));

  /** Shows something that has just happened in `state`. */
  happen(event: Event, state: State) {
    if (event.kind === 'fire') {
      this.recoil.dy = 0.05;
      this.recoil.vy = 5.2;
      this.load = 0;
      this.shotTurn = restOf(7, 7);
      const angle = (event.aim * Math.PI) / 18000;
      const x = GUN.x + Math.sin(angle) * 1.9;
      const y = GUN.y - Math.cos(angle) * 1.9;
      for (let i = 0; i < (this.low ? 4 : 9); i++) {
        const a = angle + (Math.random() - 0.5) * 1.5;
        const v = 2 + Math.random() * 4;
        this.bit('soft', x, y, Math.sin(a) * v, -Math.cos(a) * v, 0.35 + Math.random() * 0.4, {
          color: rgb('#e6cfa4'),
          life: 0.35 + Math.random() * 0.2,
          grow: 1.6,
          alpha: 0.4,
        });
      }
    } else if (event.kind === 'swap') this.load = 0;
    else if (event.kind === 'bounce') this.puff(event.x < GUN.x ? 0.05 : event.x + 0.45, event.y);
    else if (event.kind === 'land') this.land(event, state);
    else if (event.kind === 'pop') this.pop(event.eggs, state);
    else if (event.kind === 'blast') this.blast(event.at, state);
    else if (event.kind === 'fall') this.drop(event.eggs, state, 0.12);
  }

  /** Every egg left comes down: the end of the run. */
  collapse(state: State) {
    this.fallen = true;
    this.shakes.force = 0.25;
    this.drop(eggsOf(state), state, 0, (egg) => 0.15 + hash(egg.row, egg.col) * 0.7);
  }

  private land(event: Extract<Event, { kind: 'land' }>, state: State) {
    const { row, col } = event;
    const view: View = {
      dx: event.x - xOf(row, col),
      dy: event.y - yOf(state, row),
      vx: 0,
      vy: -3,
      turn: this.shotTurn.clone(),
      rest: restOf(row, col),
    };
    this.views.set(row * COLS + col, view);
    const from = { x: event.x, y: event.y };
    const ring = around({ row, col });
    const near = new Set([...ring, ...ring.flatMap(around)].map((s) => s.row * COLS + s.col));
    for (const key of near) {
      const other = this.views.get(key);
      if (!other || other === view) continue;
      const r = Math.floor(key / COLS);
      const c = key - r * COLS;
      const push = pushFrom(from, { x: xOf(r, c), y: yOf(state, r) }, 5);
      other.vx += push.x;
      other.vy += push.y;
    }
  }

  private take(egg: Egg, state: State) {
    const key = egg.row * COLS + egg.col;
    const view = this.views.get(key);
    this.views.delete(key);
    return {
      kind: kindOf(egg.cell),
      sticker: stickerOf(egg.cell),
      x: xOf(egg.row, egg.col) + (view?.dx ?? 0),
      y: yOf(state, egg.row) + (view?.dy ?? 0),
      turn: view?.turn ?? restOf(egg.row, egg.col),
    };
  }

  private pop(eggs: Egg[], state: State) {
    const first = eggs[0];
    if (!first) return;
    const x0 = xOf(first.row, first.col);
    const y0 = yOf(state, first.row);
    for (const egg of eggs) {
      const from = this.take(egg, state);
      const far = Math.hypot(from.x - x0, from.y - y0);
      this.loose.push({
        ...from,
        ...{ vx: 0, vy: 0, spin: 0, pops: true, age: 0, wait: 0.03 + far * 0.035 },
        axis: FRONT,
      });
    }
  }

  private drop(eggs: Egg[], state: State, wait: number, more: (egg: Egg) => number = () => 0) {
    for (const egg of eggs) {
      const from = this.take(egg, state);
      const side = hash(egg.col, egg.row) - 0.5;
      this.loose.push({
        ...from,
        ...{ vx: side * 3.4, vy: -1.5 - Math.abs(side) * 3, pops: false, age: 0 },
        wait: wait + more(egg),
        axis: new Vector3(side, 0.3, 1 - Math.abs(side)).normalize(),
        spin: side * 12,
      });
    }
  }

  private blast(at: Egg, state: State) {
    const x = xOf(at.row, at.col);
    const y = yOf(state, at.row);
    this.shakes.force = Math.max(this.shakes.force, 0.16);
    this.bit('soft', x, y, 0, 0, 1.4, { color: rgb('#ffe9a8'), life: 0.22, grow: 7 });
    this.bit('ring', x, y, 0, 0, 0.8, { color: rgb('#fff2cf'), life: 0.34, grow: 9, alpha: 0.8 });
    for (let i = 0; i < (this.low ? 18 : 46); i++) {
      const a = Math.random() * 6.283;
      const v = 3 + Math.random() * 11;
      this.bit('scrap', x, y, Math.cos(a) * v, Math.sin(a) * v - 2, 0.2 + Math.random() * 0.22, {
        color: PAPER[i % PAPER.length] as Rgb,
        life: 0.8 + Math.random() * 0.8,
        weight: 0.45,
        spin: (Math.random() - 0.5) * 24,
      });
    }
  }

  private puff(x: number, y: number) {
    for (let i = 0; i < 4; i++) {
      const out = x < GUN.x ? 1 : -1;
      this.bit('soft', x, y, out * (1 + Math.random() * 2), (Math.random() - 0.5) * 4, 0.3, {
        color: rgb('#e6cfa4'),
        life: 0.25,
        grow: 1.5,
        alpha: 0.4,
      });
    }
  }

  private burst(kind: number, x: number, y: number) {
    const colors = BURSTS[kind];
    if (!colors) return;
    this.onBurst(kind, x);
    const { shell, flesh } = colors;
    this.bit('soft', x, y, 0, 0, 0.9, { color: flesh[0] as Rgb, life: 0.2, grow: 3, alpha: 0.75 });
    const n = this.low ? 0.5 : 1;
    for (let i = 0; i < 6 * n; i++) {
      const a = (i / (6 * n)) * 6.283 + Math.random();
      const v = 2.5 + Math.random() * 4;
      this.bit('shard', x, y, Math.cos(a) * v, Math.sin(a) * v - 2, 0.24 + Math.random() * 0.2, {
        color: shell,
        life: 0.55 + Math.random() * 0.3,
        weight: 1,
        spin: (Math.random() - 0.5) * 18,
      });
    }
    for (let i = 0; i < 9 * n; i++) {
      const a = Math.random() * 6.283;
      const v = 1 + Math.random() * 6;
      this.bit('drop', x, y, Math.cos(a) * v, Math.sin(a) * v - 1.5, 0.09 + Math.random() * 0.17, {
        color: flesh[i % flesh.length] as Rgb,
        life: 0.4 + Math.random() * 0.35,
        weight: 1,
      });
    }
  }

  private bit(
    picture: Picture,
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    {
      color = WHITE,
      life = 0.5,
      weight = 0,
      grow = 0,
      spin = 0,
      alpha = 1,
    }: {
      color?: Rgb;
      life?: number;
      weight?: number;
      grow?: number;
      spin?: number;
      alpha?: number;
    } = {},
  ) {
    if (this.bits.length > 700) return;
    this.bits.push({
      ...{ picture, x, y, vx, vy, w: size, h: size, spin, color, life, weight, grow },
      turn: Math.random() * 6.283,
      // An `alpha` below 1 starts it part of the way into its fade.
      age: life * (1 - alpha) * 0.5,
    });
  }

  draw({ state, alpha, dt, aim, guide }: Drawn) {
    this.time += dt;
    const { eggs, under, over } = this;
    eggs.begin();
    under.begin();
    over.begin();
    const sink = fallOf(state) * alpha;
    if (!this.fallen) this.drawBox(state, sink, dt);
    this.drawGun(state, aim, dt);
    this.drawShot(state, alpha, dt);
    if (guide > 0 && !state.over) this.drawGuide(state, aim, guide);
    this.drawLoose(dt);
    this.drawBits(dt);
    eggs.end();
    under.end();
    over.end();
    this.shake(dt);
    this.renderer.render(this.scene, this.camera);
  }

  private shadow(x: number, y: number, strength = 0.55, size = 1.12) {
    this.under.add('soft', x + 0.13, y + 0.17, size, size * 1.08, BLACK, strength);
  }

  private drawBox(state: State, sink: number, dt: number) {
    const lowest = yOf(state, state.top - state.rows.length + 1);
    // Close to the line, the lowest eggs tremble.
    const fear = Math.max(0, 1 - (LINE_Y - lowest) / (2.2 * ROW_H));
    const seen = new Set<number>();
    for (const { row, col, cell } of eggsOf(state)) {
      const key = row * COLS + col;
      seen.add(key);
      let view = this.views.get(key);
      if (!view) {
        const rest = restOf(row, col);
        view = { dx: 0, dy: 0, vx: 0, vy: 0, turn: rest.clone(), rest };
        this.views.set(key, view);
      }
      spring(view, dt);
      view.turn.slerp(view.rest, 1 - Math.exp(-dt * 9));
      const y = yOf(state, row) + sink + view.dy;
      const depth = Math.max(0, 1 - (LINE_Y - yOf(state, row)) / (2.2 * ROW_H));
      const shiver = fear > 0 ? Math.sin(this.time * 46 + col * 2.1) * 0.035 * depth * fear : 0;
      const x = xOf(row, col) + view.dx + shiver;
      const press = Math.min(0.16, Math.hypot(view.vx, view.vy) * 0.012);
      this.shadow(x, y);
      this.eggs.add(kindOf(cell), x, y, 0, view.turn, { sx: 1 + press, sy: 1 - press });
      this.sticker(stickerOf(cell), x, y);
    }
    for (const key of this.views.keys()) if (!seen.has(key)) this.views.delete(key);
  }

  private sticker(sticker: number, x: number, y: number) {
    if (sticker === PLAIN) return;
    const beat = 1 + Math.sin(this.time * 5 + x * 3) * 0.05;
    const size = 0.62 * beat;
    this.over.add(sticker === CLOCK ? 'clock' : 'cracker', x, y, size, size, WHITE);
  }

  private drawGun(state: State, aim: number, dt: number) {
    const goal = (aim * Math.PI) / 18000;
    this.aim += (goal - this.aim) * (1 - Math.exp(-dt * 38));
    spring(this.recoil, dt, 420, 24);
    this.gun?.pose(this.aim, this.recoil.dy);
    this.load = Math.min(1, this.load + dt * 6.5);
    const t = 1 - (1 - this.load) ** 3;
    const far = GUN.barrel - this.recoil.dy;
    const mx = GUN.x + Math.sin(this.aim) * far;
    const my = GUN.y - Math.cos(this.aim) * far;
    const cup = { x: CUP.x, y: CUP.y - 0.3 };
    const hop = Math.sin(t * Math.PI) * 1.1;
    spun.setFromAxisAngle(FRONT, -this.aim - (1 - t) * 4).multiply(restOf(7, 7));
    this.shadow(GUN.x, GUN.y + 0.2, 0.5, 3.6);
    if (!this.fallen) {
      this.eggs.add(
        state.loaded,
        cup.x + (mx - cup.x) * t,
        cup.y + (my - cup.y) * t - hop,
        0,
        spun,
      );
    }
    this.eggs.add(state.next, cup.x, cup.y + (1 - t) * 0.7, 0.2, restOf(5, state.next), {
      sx: 0.94 * t,
      sy: 0.94 * t,
    });
  }

  private drawShot({ shot }: State, alpha: number, dt: number) {
    if (!shot) return;
    const x = shot.x + shot.dx * SHOT_STEP * alpha;
    const y = shot.y + shot.dy * SHOT_STEP * alpha;
    this.shotTurn.premultiply(
      spun.setFromAxisAngle(new Vector3(-shot.dy, shot.dx, 0.4).normalize(), dt * 13),
    );
    this.shadow(x, y);
    this.eggs.add(shot.kind, x, y, 1.6, this.shotTurn, { sx: 0.97, sy: 1.03 });
    for (let i = 1; i < 5; i++) {
      const back = i * 0.42;
      const size = 0.66 - i * 0.1;
      const px = x - shot.dx * back;
      this.under.add('soft', px, y - shot.dy * back, size, size, WHITE, 0.3 - i * 0.05);
    }
  }

  private drawGuide(state: State, aim: number, guide: number) {
    const { path, spot } = foresee(state, aim);
    const start = 0.75 + ((this.time * 1.1) % AIM_GAP);
    const far = Math.min(guide, alongPath(path, Number.POSITIVE_INFINITY).total - 0.3);
    for (let d = start; d < far; d += AIM_GAP) {
      const p = alongPath(path, d);
      const alpha = Math.min(1, (d - 0.7) * 3, (far - d) * 2.5) * 0.85;
      this.under.add('chalk', p.x, p.y, 0.17, 0.17, WHITE, alpha, d);
    }
    if (guide < 50 || state.shot) return;
    const x = xOf(spot.row, spot.col);
    this.under.add('ring', x, yOf(state, spot.row), 0.94, 1.02, WHITE, 0.6);
  }

  private drawLoose(dt: number) {
    this.loose = this.loose.filter((egg) => {
      egg.age += dt;
      const moving = egg.age - egg.wait;
      if (egg.pops) {
        if (moving >= 0) {
          this.burst(egg.kind, egg.x, egg.y);
          return false;
        }
        // Swells before it bursts.
        const swell = Math.max(0, 1 + moving / 0.09);
        const s = 1 + swell * 0.16;
        this.shadow(egg.x, egg.y);
        this.eggs.add(egg.kind, egg.x, egg.y, 0.1, egg.turn, { sx: s, sy: s, flash: swell * 0.7 });
        this.sticker(egg.sticker, egg.x, egg.y);
        return true;
      }
      if (moving > 0) {
        egg.vy += 34 * dt;
        egg.x += egg.vx * dt;
        egg.y += egg.vy * dt;
        egg.turn.premultiply(spun.setFromAxisAngle(egg.axis, egg.spin * dt));
        if ((egg.x < 0.5 && egg.vx < 0) || (egg.x > COLS && egg.vx > 0)) egg.vx *= -0.6;
      } else this.shadow(egg.x, egg.y);
      const z = moving > 0 ? 3 : 0.1;
      this.eggs.add(egg.kind, egg.x, egg.y, z, egg.turn);
      return egg.y < GUN.y + 3;
    });
  }

  private drawBits(dt: number) {
    this.bits = this.bits.filter((bit) => {
      bit.age += dt;
      if (bit.age >= bit.life) return false;
      bit.vy += 26 * bit.weight * dt;
      const drag = Math.exp(-dt * (bit.weight < 1 ? 3.2 : 0.6));
      bit.vx *= drag;
      bit.vy *= bit.weight < 1 ? drag : 1;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      bit.turn += bit.spin * dt;
      bit.w += bit.grow * dt;
      bit.h += bit.grow * dt;
      const t = bit.age / bit.life;
      const alpha = bit.weight ? Math.min(1, (1 - t) * 3) : (1 - t) ** 1.5;
      // A scrap of paper turns over as it flies.
      const flip = bit.picture === 'scrap' ? Math.cos(bit.turn * 1.7) : 1;
      this.over.add(bit.picture, bit.x, bit.y, bit.w, bit.h * flip, bit.color, alpha, bit.turn);
      return true;
    });
  }

  private shake(dt: number) {
    const { shakes } = this;
    shakes.force *= Math.exp(-dt * 7);
    const force = this.low ? 0 : shakes.force;
    this.camera.position.set(
      Math.sin(this.time * 71) * force,
      Math.cos(this.time * 83) * force,
      10,
    );
  }

  /** A picture of each kind of egg, for the notes. */
  pictures(size: number): string[] {
    const { renderer, camera, scene } = this;
    const kept = { layout: this.layout, position: camera.position.clone() };
    const shown = scene.children.filter((c) => c !== this.eggs.mesh && c.visible);
    for (const child of shown) child.visible = false;
    renderer.setPixelRatio(1);
    renderer.setSize(size, size, false);
    Object.assign(camera, { left: -0.55, right: 0.55, top: 0.55, bottom: -0.55 });
    camera.position.set(0, 0, 10);
    camera.updateProjectionMatrix();
    const made = BURST.map((_, kind) => {
      this.eggs.begin();
      this.eggs.add(kind, 0, 0, 0, restOf(3, 2));
      this.eggs.end();
      renderer.render(scene, camera);
      return this.canvas.toDataURL();
    });
    for (const child of shown) child.visible = true;
    camera.position.copy(kept.position);
    this.resize(kept.layout.width, kept.layout.height, kept.layout);
    return made;
  }
}
