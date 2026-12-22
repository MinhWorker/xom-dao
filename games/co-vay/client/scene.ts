/**
 * Draws the board in a full-window canvas, in three layers. What never moves (the gravel, the board, the
 * bowls) is painted once per window size; the stones at rest lie on a copy of that, mended only around
 * the points that change; each frame lays the few things that move over it, compares them with the last
 * frame's and paints again only the places that differ. Nothing is drawn while nothing moves.
 */
import { pointName, starPoints } from '../server/game/board.js';
import { BLACK, type Cell, EMPTY, type State, type Stone, WHITE } from '../server/game/model.js';
import { Particles } from './fx.js';
import { type Island, paintGravel } from './garden.js';
import { type Box, LID_HOLDS, lidSpot, meets, merge, type TrayPlan, trayPlan } from './layout.js';
import { carried, clamp, ease, easeOut, flung, hop, mix, shiver, slam, spring } from './motion.js';
import {
  inLid,
  KOMI_MS,
  koPoint,
  owners,
  stoneOf,
  sweepAt,
  sweepMs,
  threatened,
} from './present.js';
import {
  BOARD,
  BOWL,
  BOWL_SHADOW,
  type Cut,
  DEPTH,
  LEAVES,
  RISE,
  ROCKS,
  SHADOW,
  SKINS,
  type Sprites,
  STONE,
  surface,
  TALL,
  TURNS,
} from './sprites.js';

/** The player's own stone comes down at once; another's is carried from its bowl. */
const SLAM_MS = 150;
const CARRY_MS = 520;
const FLING_MS = 620;
/** How far apart the taken stones leave the board, and the most they all take to go. */
const TAKE_STEP = 42;
const TAKE_MOST = 620;
const MARK_MS = 260;
/** From the last stone off the board to the final count, and from its end to the result. */
const SWEEP_WAIT = 260;
const CHEER_MS = 1100;
/** Below this many CSS pixels a step the lines go without their names. */
const NAMED = 21;

const INK = '#d8412f';

/** What the page decides and the board shows. */
export interface Scene {
  state: State | null;
  /** The point under the mouse, or chosen by a finger and not placed yet. */
  ghost: { point: number; chosen: boolean; wrong: boolean } | null;
  /** The player's colour, `null` for a spectator. */
  mine: Stone | null;
}

/** Sounds that go with what is seen, each with the milliseconds from now at which it happens. */
export type Cue = 'place' | 'other' | 'capture' | 'lid' | 'lidMany' | 'sweep' | 'komi' | 'clatter';
type Tell = (cue: Cue, delay: number) => void;

interface Place {
  /** Sizes in canvas pixels. */
  step: number;
  cx: number;
  cy: number;
  /** Where the bowl and lid of each side stand; the player's own is `mine`. */
  trays: { mine: TrayPlan | null; theirs: TrayPlan | null };
  /** Bare gravel beside the board, for the rocks. */
  spare: Box;
}

/** A sprite of the frame. `hash` changes when it looks different; its box covers it all. */
interface Item {
  key: string;
  hash: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Paint order: what is nearer the player is painted later. */
  z: number;
  draw: () => void;
}

/** Something on its way: from `start` to `end` it draws instead of the stone at rest on `point`. */
interface Track {
  start: number;
  end: number;
  point?: number;
  /** The stones of this colour's bowl gain one when it is over. */
  lid?: Stone;
  draw: (now: number, items: Item[]) => void;
  landed?: (now: number) => void;
}

/** What lies on a point at rest: a stone, a dead one, or whose land it is. */
const DEAD = 4;
const LAND = 8;

const foe = (stone: Stone): Stone => (stone === BLACK ? WHITE : BLACK);
const skinOf = (i: number) => (i * 7 + (i >> 3)) % SKINS;

export class BoardView {
  private readonly ctx: CanvasRenderingContext2D;
  private place: Place | null = null;
  private cut: Cut | null = null;
  private small: Cut | null = null;
  private still: HTMLCanvasElement | null = null;
  private base: HTMLCanvasElement | null = null;
  private ratio = 1;
  private size = 19;
  private low = false;
  /** Who plays from the near bowl. */
  private near: Stone = BLACK;
  private tracks: Track[] = [];
  private shown = new Map<string, Item>();
  /** What the base layer shows: each point's code, then the stones in Black's and White's lids. */
  private rest: number[] = [];
  private all = true;
  private readonly bits: Particles;
  /** Whose each point is, and since when the board shows it. */
  private land = new Map<number, { stone: Stone; at: number }>();
  /** The last stone's mark comes up once the stone is down. */
  private markAt = 0;
  /** Two stones laid on the board by a player who resigned. */
  private laid: { stone: Stone; at: number } | null = null;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly sprites: Sprites,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
    this.bits = new Particles(sprites.leaves);
  }

  setGraphics(low: boolean) {
    if (this.low === low) return;
    this.low = low;
    this.place = null;
  }

  /** Seats a colour at the near bowl, on a board of `size` lines. */
  seat(near: Stone, size: number) {
    if (this.near === near && this.size === size) return;
    this.near = near;
    this.size = size;
    this.still = null;
  }

  /** Lays the board out: a step's size and the board's middle in CSS pixels, and the trays. */
  resize(
    width: number,
    height: number,
    step: number,
    x: number,
    y: number,
    trays: { mine: Box; theirs: Box },
    spare: Box,
  ) {
    const ratio = Math.min(window.devicePixelRatio || 1, this.low ? 1.5 : 3);
    const px = (box: Box): Box => ({
      x: Math.round(box.x * ratio),
      y: Math.round(box.y * ratio),
      w: Math.round(box.w * ratio),
      h: Math.round(box.h * ratio),
    });
    const place: Place = {
      step: step * ratio,
      cx: Math.round(x * ratio),
      cy: Math.round(y * ratio),
      trays: { mine: trayPlan(px(trays.mine)), theirs: trayPlan(px(trays.theirs)) },
      spare: px(spare),
    };
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
    if (
      this.canvas.width === w &&
      this.canvas.height === h &&
      JSON.stringify(place) === JSON.stringify(this.place)
    )
      return;
    // What is on its way was bound for where things stood before.
    this.tracks = [];
    this.bits.clear();
    this.ratio = ratio;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (this.cut?.step !== place.step) this.cut = this.sprites.cut(place.step);
    const unit = place.trays.mine?.unit ?? place.trays.theirs?.unit ?? 0;
    if (unit && this.small?.step !== unit) this.small = this.sprites.cut(unit);
    this.place = place;
    this.still = null;
  }

  /** A step's size on the page, in CSS pixels. */
  get step() {
    return (this.place?.step ?? 0) / this.ratio;
  }

  private spot(i: number) {
    const mid = (this.size - 1) / 2;
    const { step, cx, cy } = this.place as Place;
    return {
      x: Math.round(cx + ((i % this.size) - mid) * step),
      y: Math.round(cy + (Math.floor(i / this.size) - mid) * step * DEPTH),
    };
  }

  /** The middle of a stone on a point, on the page (CSS pixels). */
  onPage(i: number) {
    if (!this.place) return { x: 0, y: 0 };
    const at = this.spot(i);
    return {
      x: at.x / this.ratio,
      y: (at.y - (TALL / 2) * RISE * this.place.step) / this.ratio,
    };
  }

  /** Where the bowl of a colour's player stands on the page, or `null` where there is no room for it. */
  bowlOnPage(stone: Stone) {
    const tray = this.tray(stone);
    return tray && { x: tray.lid.x / this.ratio, y: tray.lid.y / this.ratio };
  }

  /** The point nearest a page position, or `null` off the board. */
  pointAt(px: number, py: number): number | null {
    if (!this.place) return null;
    const { step, cx, cy } = this.place;
    const mid = (this.size - 1) / 2;
    const x = Math.round((px * this.ratio - cx) / step + mid);
    const y = Math.round((py * this.ratio - cy) / (step * DEPTH) + mid);
    // A little outside the edge still means the edge.
    const last = this.size - 1;
    if (x < -1 || y < -1 || x > last + 1 || y > last + 1) return null;
    return Math.min(last, Math.max(0, y)) * this.size + Math.min(last, Math.max(0, x));
  }

  private tray(stone: Stone) {
    const trays = this.place?.trays;
    return (stone === this.near ? trays?.mine : trays?.theirs) ?? null;
  }

  // ---- What happens ------------------------------------------------------------------------

  /** Forgets everything on its way: the next frame shows the state as it is. */
  settle() {
    this.tracks = [];
    this.bits.clear();
    this.land.clear();
    this.laid = null;
    this.markAt = 0;
  }

  get busy() {
    return this.tracks.length > 0 || this.bits.busy;
  }

  /** A new Match: light runs out over the star points from the middle. */
  setup(now: number) {
    const mid = (this.size - 1) / 2;
    for (const i of starPoints(this.size)) {
      const far = Math.max(
        Math.abs((i % this.size) - mid),
        Math.abs(Math.floor(i / this.size) - mid),
      );
      this.ripple(i, now + 150 + far * 60, 700, 1.5);
    }
  }

  /** Plays a move: a stone on `point`, then the `taken` stones go to the lid of who took them. Returns
   * when the stone lands, in milliseconds from now. */
  play(before: State, after: State, point: number, taken: number[], own: boolean, tell: Tell) {
    const now = performance.now();
    const stone = after.board[point] as Stone;
    this.tracks = this.tracks.filter((t) => t.point !== point);
    const from = own ? null : this.tray(stone);
    const ms = from ? CARRY_MS : SLAM_MS;
    const to = this.spot(point);
    const { step } = this.place as Place;
    const heavy = taken.length ? 1.5 : 1;
    this.markAt = now + ms + 60;
    this.track({
      start: now,
      end: now + ms,
      point,
      draw: (t, items) => {
        const k = (t - now) / ms;
        if (!from) {
          const up = slam(k) * 1.7;
          this.stone(items, 'mover', stone, skinOf(point), to.x, to.y, up, {
            top: true,
            alpha: clamp(k * 5),
          });
          return;
        }
        const { along, up } = carried(k);
        const start = { x: from.bowl.x, y: from.bowl.y };
        const high = mix(3, 1.5, along) * up;
        const [x, y] = [mix(start.x, to.x, along), mix(start.y, to.y, along)];
        const scale = mix(from.unit / step, 1, along);
        this.stone(items, 'mover', stone, skinOf(point), x, y, high, { top: true, scale });
      },
      landed: (t) => {
        this.dust(point, t, heavy);
        this.jolt(after, point, t, heavy);
        for (const i of threatened(after)) this.shake(after, i, t + 170);
      },
    });
    this.ripple(point, now + ms, 420, heavy > 1 ? 1.5 : 1.05);
    tell(own ? 'place' : 'other', ms - 20);
    if (taken.length) this.take(before.board, taken, point, now + ms + 90, tell);
    return ms;
  }

  /** Stones leave the board for the lid of the side that took them, those nearest `around` first.
   * Returns when the last is in, on the page's clock. */
  private take(
    board: readonly Cell[],
    taken: readonly number[],
    around: number,
    start: number,
    tell: Tell,
  ) {
    const now = performance.now();
    const { step } = this.place as Place;
    const middle = this.spot(around);
    const order = taken
      .map((i) => ({ i, far: Math.hypot(this.spot(i).x - middle.x, this.spot(i).y - middle.y) }))
      .sort((a, b) => a.far - b.far);
    const gap = Math.min(TAKE_STEP, TAKE_MOST / order.length);
    let end = start;
    order.forEach(({ i }, n) => {
      const stone = board[i] as Stone;
      const by = foe(stone);
      const tray = this.tray(by);
      const at = this.spot(i);
      const off = start + n * gap;
      end = off + FLING_MS;
      const home = lidSpot(Math.min(LID_HOLDS - 1, this.lidCount(by) + this.pending(by)));
      const to = tray
        ? { x: tray.lid.x + home.x * tray.unit, y: tray.lid.y + home.z * DEPTH * tray.unit }
        : { x: at.x, y: at.y };
      const small = tray ? tray.unit / step : 1;
      const turns = to.x >= at.x ? 2 : -2;
      const high = 1.5 + (n % 3) * 0.35;
      this.track({
        start: now,
        end,
        point: i,
        lid: by,
        draw: (t, items) => {
          const k = (t - off) / FLING_MS;
          if (k <= 0) {
            this.stone(items, `s${i}`, stone, skinOf(i), at.x, at.y, 0);
            return;
          }
          const { along, up, turn } = flung(k, turns);
          this.stone(
            items,
            `s${i}`,
            stone,
            skinOf(i),
            mix(at.x, to.x, along),
            mix(at.y, to.y, along),
            up * high + (tray ? along * home.y * small : 0),
            {
              top: true,
              scale: mix(1, small, ease(along)),
              turn,
              alpha: tray ? 1 : 1 - k * k,
            },
          );
        },
        landed: n % 4 ? undefined : (t) => this.glint(to.x, to.y, t, 4),
      });
    });
    tell('capture', start - now);
    if (this.tray(BLACK)) tell(order.length > 3 ? 'lidMany' : 'lid', start + FLING_MS - now - 20);
    return end;
  }

  /** The stones on their way to a colour's lid. */
  private pending(stone: Stone) {
    return this.tracks.filter((t) => t.lid === stone).length;
  }

  private lidCount(stone: Stone) {
    return this.rest[this.size * this.size + stone - 1] ?? 0;
  }

  /** The stones around a landing jump a little. */
  private jolt(state: State, around: number, now: number, strength: number) {
    if (this.low) return;
    const [ax, ay] = [around % this.size, Math.floor(around / this.size)];
    for (let y = Math.max(0, ay - 1); y <= Math.min(this.size - 1, ay + 1); y++)
      for (let x = Math.max(0, ax - 1); x <= Math.min(this.size - 1, ax + 1); x++) {
        const i = y * this.size + x;
        if (i === around || state.board[i] === EMPTY || this.tracks.some((t) => t.point === i))
          continue;
        this.bounce(state.board[i] as Stone, i, now, 150, 0.13 * strength);
      }
  }

  /** A stone hops where it lies. */
  private bounce(stone: Stone, i: number, start: number, ms: number, high: number) {
    const at = this.spot(i);
    this.track({
      start,
      end: start + ms,
      point: i,
      draw: (t, items) =>
        this.stone(items, `s${i}`, stone, skinOf(i), at.x, at.y, hop((t - start) / ms) * high),
    });
  }

  /** A stone left with one liberty shivers. */
  private shake(state: State, i: number, start: number) {
    if (this.low) return;
    const at = this.spot(i);
    const { step } = this.place as Place;
    this.track({
      start,
      end: start + 380,
      point: i,
      draw: (t, items) =>
        this.stone(
          items,
          `s${i}`,
          state.board[i] as Stone,
          skinOf(i),
          at.x + shiver((t - start) / 380) * 0.075 * step,
          at.y,
          0,
        ),
    });
  }

  /** A ring of light spreads on the wood from a point. */
  private ripple(i: number, start: number, ms: number, reach: number) {
    const at = this.spot(i);
    const { step } = this.place as Place;
    this.track({
      start,
      end: start + ms,
      draw: (t, items) => {
        const k = (t - start) / ms;
        const r = step * (0.3 + reach * easeOut(k));
        const line = step * 0.13 * (1 - k * 0.7);
        const { ctx } = this;
        items.push({
          key: `r${i}`,
          hash: k.toFixed(3),
          x: at.x - r - line,
          y: at.y - r * DEPTH - line,
          w: (r + line) * 2,
          h: (r * DEPTH + line) * 2,
          z: -20,
          draw: () => {
            ctx.strokeStyle = `rgb(255 246 220 / ${0.8 * (1 - k)})`;
            ctx.lineWidth = line;
            ctx.beginPath();
            ctx.ellipse(at.x, at.y, r, r * DEPTH, 0, 0, Math.PI * 2);
            ctx.stroke();
          },
        });
      },
    });
  }

  /** The land each side holds shows (or changes), spreading from `around`. */
  score(state: State, around: number | null, animate: boolean) {
    const now = performance.now();
    const next = owners(state);
    const mid = around ?? (this.size * this.size - 1) / 2;
    for (const i of this.land.keys()) if (!next.has(i)) this.land.delete(i);
    for (const [i, stone] of next) {
      if (this.land.get(i)?.stone === stone) continue;
      const far = Math.hypot(
        (i % this.size) - (mid % this.size),
        Math.floor(i / this.size) - Math.floor(mid / this.size),
      );
      const at = animate ? now + 40 + far * 34 : 0;
      this.land.set(i, { stone, at });
    }
  }

  /** The end by counting: the dead go to the lids, then the count sweeps the board. Returns when it sets
   * off and when all is told, in milliseconds from now. */
  count(state: State, tell: Tell) {
    const now = performance.now();
    const dead = state.dead.filter((i) => state.board[i] !== EMPTY);
    let start = now + 300;
    if (dead.length) {
      const middle = (this.size * this.size - 1) / 2;
      start = this.take(state.board, dead, middle, now + 200, tell) + SWEEP_WAIT;
    }
    this.land.clear();
    for (const [i, stone] of owners(state)) {
      const at = start + sweepAt(this.size, i);
      this.land.set(i, { stone, at });
    }
    if (!this.low)
      state.board.forEach((cell, i) => {
        if (cell !== EMPTY && !dead.includes(i))
          this.bounce(cell, i, start + sweepAt(this.size, i), 260, 0.34);
      });
    tell('sweep', start - now);
    const over = start + sweepMs(this.size) + KOMI_MS;
    tell('komi', over - now - 20);
    return { from: start - now, till: over + 350 - now };
  }

  /** The end by resigning: two stones are laid across the board. Returns when, from now. */
  resign(loser: Stone, tell: Tell) {
    const now = performance.now();
    const start = now + 250;
    this.laid = { stone: loser, at: start };
    this.later(now, start + 620);
    this.track({
      start: now,
      end: start + 430,
      draw: () => {},
      landed: (t) => {
        const { x, y } = this.laidSpot(1);
        this.glint(x, y, t, 8);
      },
    });
    tell('clatter', start + 380 - now);
    return 900;
  }

  /** The winner's stones cheer, in a wave from the middle, and leaves fall if there is a `party`.
   * Returns when it is over, `delay` ms from now included. */
  cheer(state: State, winner: Stone, delay: number, party: boolean) {
    const now = performance.now();
    const start = now + delay;
    if (this.low) return delay + 300;
    const mid = (this.size - 1) / 2;
    const dead = new Set(state.ending === 'count' ? state.dead : []);
    state.board.forEach((cell, i) => {
      if (cell !== winner || dead.has(i)) return;
      const far = Math.hypot((i % this.size) - mid, Math.floor(i / this.size) - mid);
      this.bounce(cell, i, start + far * 52, 330, 0.7);
    });
    if (party)
      this.later(now, start, (t) => {
        const { step } = this.place as Place;
        const { width, height } = this.canvas;
        this.bits.shed(-0.05 * width, 0, width, height, step * 1.15, t);
      });
    return delay + CHEER_MS;
  }

  /** Shows the end as it stays. */
  ended(state: State) {
    this.score(state, null, false);
    if (state.ending === 'resign' && state.winner)
      this.laid = { stone: foe(stoneOf(state, state.winner) as Stone), at: 0 };
  }

  /** A stone the server refused goes back up. */
  back(stone: Stone, point: number) {
    const now = performance.now();
    const at = this.spot(point);
    this.track({
      start: now,
      end: now + 260,
      draw: (t, items) => {
        const k = (t - now) / 260;
        this.stone(items, 'back', stone, skinOf(point), at.x, at.y, easeOut(k) * 1.5, {
          top: true,
          alpha: 1 - k,
        });
      },
    });
  }

  private track(track: Track) {
    this.tracks.push(track);
  }

  /** Keeps the frames coming until `at`, and does something then. */
  private later(now: number, at: number, landed?: (now: number) => void) {
    this.track({ start: now, end: at, draw: () => {}, landed });
  }

  private dust(point: number, now: number, strength: number) {
    if (this.low) return;
    const { x, y } = this.spot(point);
    this.bits.dust(x, y, (this.place as Place).step, now, strength);
    if (strength > 1) this.glint(x, y, now, 8);
  }

  private glint(x: number, y: number, now: number, n: number) {
    if (this.low) return;
    this.bits.glints(x, y, (this.place as Place).step, now, n);
  }

  // ---- The frame ---------------------------------------------------------------------------

  /** Draws what changed since the last frame. Returns whether something still moves. */
  draw(scene: Scene, now: number) {
    if (!this.place || !this.cut) return false;
    const over = this.tracks.filter((t) => now >= t.end);
    if (over.length) {
      this.tracks = this.tracks.filter((t) => now < t.end);
      for (const t of over) t.landed?.(now);
    }
    if (!this.still) this.paintStill();
    const live = this.tracks.filter((t) => now >= t.start);
    const dirty = this.mend(scene.state, now, new Set(live.map((t) => t.point)));
    const items = scene.state ? this.items(scene, scene.state, now, live) : [];
    items.sort((a, b) => a.z - b.z);
    this.paint(items, dirty);
    let last = this.markAt;
    for (const { at } of this.land.values()) last = Math.max(last, at);
    return this.busy || (last > 0 && now < last + MARK_MS);
  }

  /** Brings the stones at rest up to date. Returns the places it painted. */
  private mend(state: State | null, now: number, moving: ReadonlySet<number | undefined>): Box[] {
    const { size } = this;
    const total = size * size;
    const rest: number[] = new Array(total + 2).fill(0);
    if (state) {
      const dead = new Set(state.phase === 'play' ? [] : state.dead);
      const gone = state.phase === 'over' && state.ending === 'count';
      for (let i = 0; i < total; i++) {
        const cell = state.board[i] as Cell;
        const land = this.land.get(i);
        let code = 0;
        if (cell !== EMPTY && !moving.has(i)) code = dead.has(i) ? (gone ? 0 : cell | DEAD) : cell;
        if (land && now >= land.at + MARK_MS) code |= land.stone * LAND;
        rest[i] = code;
      }
      for (const stone of [BLACK, WHITE] as const)
        rest[total + stone - 1] = Math.max(0, inLid(state, stone) - this.pending(stone));
    }
    const { step } = this.place as Place;
    const dirty: Box[] = [];
    const [w, h] = [SHADOW.w * step, SHADOW.h * step];
    for (let i = 0; i < total; i++) {
      if (rest[i] === this.rest[i]) continue;
      const at = this.spot(i);
      dirty.push({ x: at.x - w / 2, y: at.y - h / 2, w, h });
    }
    for (const stone of [BLACK, WHITE] as const) {
      const k = total + stone - 1;
      const tray = this.tray(stone);
      if (!tray || Math.min(LID_HOLDS, rest[k] ?? 0) === Math.min(LID_HOLDS, this.rest[k] ?? 0))
        continue;
      const r = tray.unit * 3.1;
      dirty.push({ x: tray.lid.x - r, y: tray.lid.y - r, w: r * 2, h: r * 2 });
    }
    this.rest = rest;
    if (!dirty.length) return dirty;
    const { canvas } = this;
    const boxes = dirty.length > 90 ? [around(dirty, canvas)] : merge(dirty, canvas);
    const ctx = (this.base as HTMLCanvasElement).getContext('2d') as CanvasRenderingContext2D;
    ctx.save();
    ctx.beginPath();
    for (const b of boxes) ctx.rect(b.x, b.y, b.w, b.h);
    ctx.clip();
    for (const b of boxes)
      ctx.drawImage(this.still as HTMLCanvasElement, b.x, b.y, b.w, b.h, b.x, b.y, b.w, b.h);
    this.paintRest(ctx, boxes);
    ctx.restore();
    return boxes;
  }

  /** Lays the stones at rest that reach into `boxes`. */
  private paintRest(ctx: CanvasRenderingContext2D, boxes: readonly Box[]) {
    const { step } = this.place as Place;
    const cut = this.cut as Cut;
    const total = this.size * this.size;
    const seen: { i: number; x: number; y: number; code: number }[] = [];
    const [w, h] = [SHADOW.w * step, SHADOW.h * step];
    for (let i = 0; i < total; i++) {
      const code = this.rest[i] as number;
      if (!code) continue;
      const { x, y } = this.spot(i);
      const box = { x: x - w / 2, y: y - h / 2, w, h };
      if (boxes.some((b) => meets(b, box))) seen.push({ i, x, y, code });
    }
    for (const { x, y, code } of seen) {
      if (!(code & 3)) continue;
      ctx.globalAlpha = code & DEAD ? 0.3 : 0.88;
      ctx.drawImage(
        cut.shadow,
        Math.round(x - cut.shadowW / 2),
        Math.round(y - (1 - SHADOW.foot / SHADOW.h) * cut.shadowH),
      );
    }
    for (const { i, x, y, code } of seen) {
      ctx.globalAlpha = code & DEAD ? 0.42 : 1;
      if (code & 3) blit(ctx, cut, (code & 3) as Stone, skinOf(i), x, y);
      ctx.globalAlpha = 1;
      const land = code >> 3;
      if (land) this.landMark(ctx, land as Stone, x, y, 1, !!(code & 3));
    }
    for (const stone of [BLACK, WHITE] as const) {
      const tray = this.tray(stone);
      const n = Math.min(LID_HOLDS, this.lidCount(stone));
      if (!tray || !n || !this.small) continue;
      const small = this.small;
      for (let i = 0; i < n; i++) {
        const at = lidSpot(i);
        const x = Math.round(tray.lid.x + at.x * tray.unit);
        const y = Math.round(tray.lid.y + (at.z * DEPTH - at.y * RISE) * tray.unit);
        ctx.globalAlpha = 0.6;
        ctx.drawImage(
          small.shadow,
          Math.round(x - small.shadowW / 2),
          Math.round(y - (1 - SHADOW.foot / SHADOW.h) * small.shadowH),
        );
        ctx.globalAlpha = 1;
        blit(ctx, small, foe(stone), i % SKINS, x, y);
      }
    }
  }

  /** A little stone of the side whose land a point is. */
  private landMark(
    ctx: CanvasRenderingContext2D,
    stone: Stone,
    x: number,
    y: number,
    k: number,
    onStone = false,
  ) {
    const { step } = this.place as Place;
    const r = step * 0.19 * k;
    const cy = onStone ? y - (TALL * RISE * step) / 2 : y;
    ctx.fillStyle = 'rgb(58 26 4 / 0.42)';
    ctx.beginPath();
    ctx.ellipse(x + r * 0.22, cy + r * 0.22, r * 1.06, r * DEPTH * 1.06, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = stone === BLACK ? '#17191d' : '#fdfbf3';
    ctx.beginPath();
    ctx.ellipse(x, cy, r, r * DEPTH, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  private items(scene: Scene, state: State, now: number, live: readonly Track[]) {
    const items: Item[] = [];
    for (const [i, land] of this.land) {
      const k = (now - land.at) / MARK_MS;
      if (k > 0 && k < 1) this.landing(items, i, land.stone, spring(k), k);
    }
    const { last } = state;
    if (last && 'x' in last && now >= this.markAt) {
      const i = last.y * this.size + last.x;
      const k = this.markAt ? spring((now - this.markAt) / 200) : 1;
      if (state.board[i] !== EMPTY && !(this.land.size && state.dead.includes(i)))
        this.lastMark(items, i, k, live);
    }
    const ko = koPoint(state);
    if (ko !== null && now >= this.markAt) this.koMark(items, ko);
    for (const track of live) track.draw(now, items);
    if (this.laid) this.laidStones(items, this.laid, now);
    if (scene.ghost && scene.mine && state.board[scene.ghost.point] === EMPTY)
      this.ghost(items, scene.ghost, scene.mine);
    this.particles(items, now);
    return items;
  }

  /** Paints the difference between the last frame's items and these, and what was mended. */
  private paint(items: Item[], mended: Box[]) {
    const { ctx, canvas } = this;
    const next = new Map<string, Item>();
    const dirty: Box[] = [...mended];
    for (const item of items) {
      next.set(item.key, item);
      const old = this.shown.get(item.key);
      if (old?.hash === item.hash) continue;
      dirty.push(item);
      if (old) dirty.push(old);
    }
    for (const [key, old] of this.shown) if (!next.has(key)) dirty.push(old);
    this.shown = next;
    const boxes = this.all
      ? [{ x: 0, y: 0, w: canvas.width, h: canvas.height }]
      : dirty.length > 160
        ? [around(dirty, canvas)]
        : merge(dirty, canvas);
    this.all = false;
    if (!boxes.length) return;
    ctx.save();
    ctx.beginPath();
    for (const b of boxes) ctx.rect(b.x, b.y, b.w, b.h);
    ctx.clip();
    for (const b of boxes)
      ctx.drawImage(this.base as HTMLCanvasElement, b.x, b.y, b.w, b.h, b.x, b.y, b.w, b.h);
    for (const item of items) if (boxes.some((b) => meets(b, item))) item.draw();
    ctx.restore();
  }

  // ---- Sprites -----------------------------------------------------------------------------

  /** A stone over the ground point `x`, `y` (canvas pixels), `up` steps above it, with its shadow. */
  private stone(
    items: Item[],
    key: string,
    stone: Stone,
    skin: number,
    x: number,
    y: number,
    up: number,
    { alpha = 1, top = false, scale = 1, turn = 0 } = {},
  ) {
    const { ctx } = this;
    const cut = this.cut as Cut;
    const { step } = cut;
    // The light comes from the left and behind: a lifted stone's shadow slides right and fades.
    const spread = scale * (1 + up * 0.14);
    const [sw, sh] = [cut.shadowW * spread, cut.shadowH * spread];
    const sx = x + up * 0.42 * step - sw / 2;
    const sy = y + up * 0.12 * step - (1 - SHADOW.foot / SHADOW.h) * sh;
    const dark = 0.88 * alpha * Math.max(0.1, 1 - up * 0.42);
    items.push({
      key: `${key}~`,
      hash: `${sx.toFixed(1)},${sy.toFixed(1)},${dark.toFixed(2)}`,
      x: sx,
      y: sy,
      w: sw,
      h: sh,
      z: top ? 55 : -10,
      draw: () => {
        ctx.globalAlpha = dark;
        ctx.drawImage(cut.shadow, sx, sy, sw, sh);
        ctx.globalAlpha = 1;
      },
    });
    const [w, h] = [cut.w * scale, cut.h * scale];
    const left = x - w / 2;
    const above = y - up * RISE * step - (1 - STONE.foot / STONE.h) * h;
    const row = stone === BLACK ? 0 : 1;
    // Half turns in eight steps; whole half turns look as at rest.
    const phase = (((turn * TURNS) % TURNS) + TURNS) % TURNS;
    const frame = Math.round(phase) % TURNS;
    items.push({
      key,
      hash: `${stone},${left.toFixed(1)},${above.toFixed(1)},${alpha.toFixed(2)},${frame},${w.toFixed(1)}`,
      x: left,
      y: above,
      w,
      h,
      z: top ? 60 + up : y * 1e-4,
      draw: () => {
        ctx.globalAlpha = alpha;
        if (frame)
          ctx.drawImage(cut.tumble, frame * cut.w, row * cut.h, cut.w, cut.h, left, above, w, h);
        else ctx.drawImage(cut.stones, skin * cut.w, row * cut.h, cut.w, cut.h, left, above, w, h);
        ctx.globalAlpha = 1;
      },
    });
  }

  private laidSpot(n: number) {
    const { step, cx, cy } = this.place as Place;
    return { x: cx + (n ? 0.62 : -0.5) * step, y: cy + (n ? 5.35 : 5) * step * DEPTH };
  }

  private laidStones(items: Item[], { stone, at }: { stone: Stone; at: number }, now: number) {
    const from = this.tray(stone);
    const { step } = this.place as Place;
    for (const n of [0, 1]) {
      const k = clamp((now - at - n * 110) / 430);
      if (k <= 0) continue;
      const to = this.laidSpot(n);
      const start = from ? from.bowl : { x: to.x, y: to.y - step * 3 };
      const { along, up } = carried(k);
      this.stone(
        items,
        `laid${n}`,
        stone,
        n,
        mix(start.x, to.x, along),
        mix(start.y, to.y, along),
        TALL + up * 1.6,
        { top: true, scale: from ? mix(from.unit / step, 1, along) : 1 },
      );
    }
  }

  // ---- Marks -------------------------------------------------------------------------------

  private landing(items: Item[], i: number, stone: Stone, size: number, k: number) {
    const { x, y } = this.spot(i);
    const r = (this.place as Place).step * 0.32;
    items.push({
      key: `l${i}`,
      hash: k.toFixed(2),
      x: x - r,
      y: y - r * 1.4,
      w: r * 2,
      h: r * 2.6,
      z: 1,
      draw: () => this.landMark(this.ctx, stone, x, y, size, !!((this.rest[i] ?? 0) & 3)),
    });
  }

  /** A vermilion dot on the last stone. */
  private lastMark(items: Item[], i: number, k: number, live: readonly Track[]) {
    if (live.some((t) => t.point === i)) return;
    const { ctx } = this;
    const { step } = this.place as Place;
    const at = this.spot(i);
    const y = at.y - TALL * RISE * step * 0.72;
    const r = step * 0.155 * k;
    items.push({
      key: 'last',
      hash: `${i},${r.toFixed(1)}`,
      x: at.x - r - 1,
      y: y - r - 1,
      w: r * 2 + 2,
      h: r * 2 + 2,
      z: 2,
      draw: () => {
        ctx.fillStyle = INK;
        ctx.beginPath();
        ctx.ellipse(at.x, y, r, r * DEPTH, 0, 0, Math.PI * 2);
        ctx.fill();
      },
    });
  }

  /** A small square on the point that may not be taken back yet. */
  private koMark(items: Item[], i: number) {
    const { ctx } = this;
    const { step } = this.place as Place;
    const { x, y } = this.spot(i);
    const [w, h] = [step * 0.44, step * 0.44 * DEPTH];
    const line = Math.max(1.5, step * 0.07);
    items.push({
      key: 'ko',
      hash: `${i}`,
      x: x - w / 2 - line,
      y: y - h / 2 - line,
      w: w + line * 2,
      h: h + line * 2,
      z: -30,
      draw: () => {
        ctx.strokeStyle = INK;
        ctx.lineWidth = line;
        ctx.strokeRect(x - w / 2, y - h / 2, w, h);
      },
    });
  }

  /** The stone that would be placed; for a finger, with the lines that lead to it. */
  private ghost(items: Item[], ghost: NonNullable<Scene['ghost']>, stone: Stone) {
    const { ctx } = this;
    const { step } = this.place as Place;
    const at = this.spot(ghost.point);
    if (ghost.chosen) {
      const [first, last] = [this.spot(0), this.spot(this.size * this.size - 1)];
      const line = Math.max(1.5, step * 0.075);
      const mark = (key: string, x: number, y: number, w: number, h: number) =>
        items.push({
          key,
          hash: `${ghost.point},${ghost.wrong}`,
          x,
          y,
          w,
          h,
          z: -15,
          draw: () => {
            ctx.fillStyle = 'rgb(216 65 47 / 0.85)';
            ctx.fillRect(x, y, w, h);
          },
        });
      mark('across', first.x, at.y - line / 2, last.x - first.x, line);
      mark('down', at.x - line / 2, first.y, line, last.y - first.y);
    }
    if (!ghost.wrong) {
      this.stone(items, 'ghost', stone, skinOf(ghost.point), at.x, at.y, ghost.chosen ? 0.16 : 0, {
        alpha: ghost.chosen ? 0.86 : 0.5,
      });
      return;
    }
    const r = step * 0.24;
    const line = step * 0.12;
    items.push({
      key: 'wrong',
      hash: `${ghost.point}`,
      x: at.x - r - line,
      y: at.y - r - line,
      w: (r + line) * 2,
      h: (r + line) * 2,
      z: 3,
      draw: () => {
        ctx.strokeStyle = INK;
        ctx.lineWidth = line;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (const s of [-1, 1]) {
          ctx.moveTo(at.x - r, at.y - s * r);
          ctx.lineTo(at.x + r, at.y + s * r);
        }
        ctx.stroke();
        ctx.lineCap = 'butt';
      },
    });
  }

  private particles(items: Item[], now: number) {
    const { step } = this.place as Place;
    let n = 0;
    for (const { bit, k, x, y, r } of this.bits.at(now, step)) {
      items.push({
        key: `p${n++}`,
        hash: `${x.toFixed(1)},${y.toFixed(1)}`,
        x: x - r,
        y: y - r,
        w: r * 2,
        h: r * 2,
        z: bit.kind === 'dust' ? -5 : 85,
        draw: () => this.bits.draw(this.ctx, bit, k, x, y, r, now),
      });
    }
  }

  // ---- What stands still ---------------------------------------------------------------------

  /** Paints the gravel, the rocks, the bowls and the board with its lines, once per size. */
  private paintStill() {
    this.all = true;
    this.rest = [];
    const { width, height } = this.canvas;
    const { step, cx, cy, trays, spare } = this.place as Place;
    const { canvas, ctx } = surface(width, height);
    this.still = canvas;
    const { sprites } = this;
    const down = BOARD.tall * RISE * step;

    // The rocks are as large as the bare gravel lets them be.
    const rock = Math.min(step * 1.7, spare.w / (ROCKS.w + 1), spare.h / (ROCKS.h + 1.2));
    const rocks = rock * ROCKS.w > 60 * this.ratio && {
      x: spare.x + spare.w * 0.54,
      y: spare.y + spare.h / 2 + rock * 1.1,
    };
    const islands: Island[] = [
      {
        x: cx,
        y: cy + down,
        halfW: BOARD.half * step,
        halfH: BOARD.half * step * DEPTH,
        r: 0,
      },
    ];
    const ring = (x: number, y: number, r: number) => islands.push({ x, y, halfW: 0, halfH: 0, r });
    for (const tray of [trays.mine, trays.theirs]) {
      if (!tray) continue;
      ring(tray.bowl.x, tray.bowl.y, 2.5 * tray.unit);
      ring(tray.lid.x, tray.lid.y, 2.4 * tray.unit);
    }
    if (rocks) ring(rocks.x, rocks.y, rock * 2.2);
    paintGravel(ctx, islands, Math.max(9 * this.ratio, step * 0.46), this.ratio, {
      x: cx - step * 3,
      y: cy - step * 4,
      far: Math.hypot(width, height) * 0.62,
    });
    if (!this.low) this.scatter(ctx, islands);

    if (rocks) {
      const [w, h] = [ROCKS.w * rock, ROCKS.h * rock];
      soften(ctx, rocks.x + rock * 0.55, rocks.y + rock * 0.25, rock * 2.7, rock * 1.7, 0.62);
      ctx.drawImage(sprites.rocks, rocks.x - w / 2, rocks.y - h + ROCKS.foot * rock, w, h);
    }

    // The board's shadow, soft and to the right.
    const blur = Math.max(2, step * 0.12);
    const [bw, bh] = [BOARD.half * 2 * step, BOARD.half * 2 * step * DEPTH];
    const dim = surface(width / blur + 2, height / blur + 2);
    for (const [dx, dy, a, grow] of [
      [0.75, 0.45, 0.4, 0],
      [0.3, 0.2, 0.55, 0.05],
    ] as const) {
      dim.ctx.fillStyle = `rgb(6 8 14 / ${a})`;
      dim.ctx.fillRect(
        (cx - bw / 2 + (dx - grow) * step) / blur,
        (cy - bh / 2 + down + (dy - grow) * step) / blur,
        (bw + grow * 2 * step) / blur,
        (bh + grow * step) / blur,
      );
    }
    ctx.drawImage(dim.canvas, 0, 0, dim.canvas.width * blur, dim.canvas.height * blur);

    const [w, h] = [BOARD.w * step, BOARD.h * step];
    ctx.drawImage(
      sprites.board,
      Math.round(cx - w / 2),
      Math.round(cy - h + BOARD.foot * step),
      Math.round(w),
      Math.round(h),
    );
    this.drawLines(ctx);
    // Lamplight from the upper left.
    const glow = ctx.createRadialGradient(cx - step * 5, cy - step * 6, 0, cx, cy, step * 14.5);
    glow.addColorStop(0, 'rgb(255 232 180 / 0.2)');
    glow.addColorStop(0.5, 'rgb(255 214 150 / 0.03)');
    glow.addColorStop(1, 'rgb(48 14 2 / 0.3)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - bw / 2, cy - bh / 2, bw, bh);

    for (const stone of [BLACK, WHITE] as const) {
      const tray = this.tray(stone);
      if (!tray) continue;
      this.drawBowl(ctx, stone === BLACK ? 0 : 1, 0, tray.bowl, tray.unit);
      this.drawBowl(ctx, 2, 1, tray.lid, tray.unit);
    }
    const base = surface(width, height);
    base.ctx.drawImage(canvas, 0, 0);
    this.base = base.canvas;
  }

  /** The lines in lacquer, crisp on whole pixels, the star points and the names of the lines. */
  private drawLines(ctx: CanvasRenderingContext2D) {
    const { size } = this;
    const { step } = this.place as Place;
    const [first, last] = [this.spot(0), this.spot(size * size - 1)];
    const thin = Math.max(1, Math.round(step * 0.036));
    const thick = Math.max(thin + 1, Math.round(step * 0.066));
    for (const [dy, colour] of [
      [thin, 'rgb(255 226 170 / 0.32)'],
      [0, 'rgb(40 17 6 / 0.86)'],
    ] as const) {
      ctx.fillStyle = colour;
      for (let k = 0; k < size; k++) {
        const line = k === 0 || k === size - 1 ? thick : thin;
        const x = this.spot(k).x - Math.floor(line / 2);
        const y = this.spot(k * size).y - Math.floor(line / 2) + dy;
        ctx.fillRect(first.x, y, last.x - first.x, line);
        ctx.fillRect(x + dy, first.y, line, last.y - first.y);
      }
    }
    ctx.fillStyle = 'rgb(34 14 5 / 0.95)';
    for (const i of starPoints(size)) {
      const { x, y } = this.spot(i);
      const r = Math.max(2, step * 0.115);
      ctx.beginPath();
      ctx.ellipse(x + 0.5, y + 0.5, r, r * DEPTH, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    if (step / this.ratio < NAMED) return;
    ctx.fillStyle = 'rgb(66 30 10 / 0.74)';
    ctx.font = `800 ${Math.round(step * 0.27)}px "Be Vietnam Pro", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let k = 0; k < size; k++) {
      const letter = pointName(size, { x: k, y: k })[0] as string;
      ctx.fillText(letter, this.spot(k).x, first.y - step * 0.74 * DEPTH);
      ctx.fillText(String(size - k), first.x - step * 0.72, this.spot(k * size).y);
    }
  }

  private drawBowl(
    ctx: CanvasRenderingContext2D,
    column: number,
    shade: number,
    foot: { x: number; y: number },
    unit: number,
  ) {
    const { bowls, bowlShadows } = this.sprites;
    const [sw, sh] = [BOWL_SHADOW.w * unit, BOWL_SHADOW.h * unit];
    const cell = bowlShadows.width / 2;
    ctx.globalAlpha = 0.85;
    ctx.drawImage(
      bowlShadows,
      shade * cell,
      0,
      cell,
      bowlShadows.height,
      foot.x - sw / 2,
      foot.y - sh / 2,
      sw,
      sh,
    );
    ctx.globalAlpha = 1;
    const [w, h] = [BOWL.w * unit, BOWL.h * unit];
    const wide = bowls.width / 3;
    ctx.drawImage(
      bowls,
      column * wide,
      0,
      wide,
      bowls.height,
      foot.x - w / 2,
      foot.y - h + BOWL.foot * unit,
      w,
      h,
    );
  }

  /** A few fallen leaves on the gravel, clear of everything that stands there. */
  private scatter(ctx: CanvasRenderingContext2D, islands: readonly Island[]) {
    const { width, height } = this.canvas;
    const { leaves } = this.sprites;
    const { step } = this.place as Place;
    const cell = leaves.height;
    let seed = 4021;
    const r = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 16; i++) {
      const [x, y, turn, size] = [
        r() * width,
        r() * height,
        r() * 6.3,
        Math.max(step, 24 * this.ratio) * (0.95 + r() * 0.5),
      ];
      const kind = Math.floor(r() * LEAVES);
      const clear = islands.every(
        (o) => Math.abs(x - o.x) > o.halfW + o.r + size || Math.abs(y - o.y) > o.halfH + o.r + size,
      );
      if (!clear) continue;
      soften(ctx, x + size * 0.12, y + size * 0.14, size * 0.62, size * 0.5, 0.5);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1, DEPTH);
      ctx.rotate(turn);
      ctx.drawImage(leaves, kind * cell, 0, cell, cell, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
  }
}

/** One box around all of `boxes`, in whole pixels within `canvas`. */
function around(boxes: readonly Box[], canvas: { width: number; height: number }): Box {
  const x = Math.max(0, Math.floor(Math.min(...boxes.map((b) => b.x))) - 1);
  const y = Math.max(0, Math.floor(Math.min(...boxes.map((b) => b.y))) - 1);
  const right = Math.min(canvas.width, Math.ceil(Math.max(...boxes.map((b) => b.x + b.w))) + 1);
  const bottom = Math.min(canvas.height, Math.ceil(Math.max(...boxes.map((b) => b.y + b.h))) + 1);
  return { x, y, w: Math.max(0, right - x), h: Math.max(0, bottom - y) };
}

/** A stone at rest with its foot on `x`, `y`. */
function blit(
  ctx: CanvasRenderingContext2D,
  cut: Cut,
  stone: Stone,
  skin: number,
  x: number,
  y: number,
) {
  ctx.drawImage(
    cut.stones,
    skin * cut.w,
    (stone === BLACK ? 0 : 1) * cut.h,
    cut.w,
    cut.h,
    Math.round(x - cut.w / 2),
    Math.round(y - (1 - STONE.foot / STONE.h) * cut.h),
    cut.w,
    cut.h,
  );
}

/** A soft dark spot on the ground. */
function soften(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  rx: number,
  ry: number,
  alpha: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1);
  g.addColorStop(0, `rgb(6 8 14 / ${alpha})`);
  g.addColorStop(1, 'rgb(6 8 14 / 0)');
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}
