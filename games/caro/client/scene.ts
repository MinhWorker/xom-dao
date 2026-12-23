/**
 * Draws the desk, the sheet and the two pens in a full-window canvas. What stands still (the desk, the
 * sheet and all dry ink) is one picture; each frame lays the few things that move over it, compares
 * them with the last frame's and repaints only the places that differ. Only while the sheet itself
 * moves is the whole window drawn. Nothing is drawn while nothing moves.
 */
import { at, keyOf, points } from '../server/game/board.js';
import type { Board, Mark, Point, State } from '../server/game/model.js';
import { Confetti } from './fx.js';
import {
  around,
  type Box,
  type Extent,
  type Look,
  lookAt,
  MARGIN,
  meets,
  merge,
  type Plan,
  type Rest,
} from './layout.js';
import { between, clamp, ease, easeOut, Hand, mix, type Pose, type Step } from './motion.js';
import { drawInk, drawUnfolding, paintSheet, sheetShadow, unfoldMs } from './paper.js';
import { PEN, PEN_THICK, penRow, type Sprites, surface } from './sprites.js';
import {
  doodleOf,
  drawWord,
  markOf,
  random,
  ringOf,
  STRIKE_MS,
  seedOf,
  strikeOf,
  tipAt,
  type Writing,
} from './strokes.js';

const INK: Record<Mark, string> = { X: '#b8301f', O: '#234c9c' };
const PENCIL = '#5b5348';
const HIGHLIGHT = '#ffe45c';

/** The other side's pen comes from its place in this time; the player's own writes at the tap. */
const TRAVEL_MS = 330;
const RETURN_MS = 400;
const JOIN_MS = 75;
const RING_MS = 260;
/** The end: a breath, the line, the marker over it, then the doodles. */
const BREATH_MS = 140;
const LEAD_MS = 170;
/** From the last ink dry to the line through. */
export const STRUCK_MS = BREATH_MS + LEAD_MS + STRIKE_MS;
const MARKER_MS = 320;
const DOODLE_STEP = 95;
const ENTER_MS = 620;
const LEAVE_MS = 520;

/** How the Match ended for this player; `watch` is a spectator's view of a win. */
export type Ending = 'win' | 'lose' | 'draw' | 'watch';

/** What the page decides besides the state of the board. */
export interface Scene {
  state: State | null;
  /** The player's mark, `null` for a spectator. */
  mine: Mark | null;
  /** The free cell under the mouse or the finger, and whether a finger is choosing it. */
  aim: { cell: Point; touch: boolean } | null;
  /** Whose pen is held ready. */
  turn: Mark | null;
}

/** Sounds that go with what is seen, each with the milliseconds from now at which it happens. */
export type Cue = 'x' | 'o' | 'strike' | 'marker' | 'unfold' | 'sheet' | 'doodle' | 'pen';
type Tell = (cue: Cue, delay: number) => void;

interface Item extends Box {
  key: string;
  hash: string;
  z: number;
  draw: () => void;
}

/** Something on the sheet that appears over a time, then stays or goes. */
interface Show {
  key: string;
  z: number;
  from: number;
  ms: number;
  stay: boolean;
  box: (look: Look) => Box;
  draw: (look: Look, k: number) => void;
  /** Called once it has played. */
  done?: () => void;
}

const LEAN = 0.92;

export class SceneView {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly confetti = new Confetti();
  private ratio = 1;
  private low = false;
  private plan: Plan | null = null;
  /** The desk, the desk with the sheet and its dry ink, and the sheet alone. */
  private desk: HTMLCanvasElement | null = null;
  private still: HTMLCanvasElement | null = null;
  private page: HTMLCanvasElement | null = null;
  private extent: Extent | null = null;
  private look: Look = { cell: 1, ox: 0, oy: 0 };
  /** The marks that are dry, by cell. */
  private dry = new Map<string, { p: Point; mark: Mark }>();
  private shows: Show[] = [];
  private growing: { from: Extent; at: number; ms: number; look: Look } | null = null;
  /** A growth that waits for the ink of the mark that caused it. */
  private toGrow: { to: Extent; at: number } | null = null;
  private entering: number | null = null;
  private leaving: { picture: HTMLCanvasElement; box: Box; at: number } | null = null;
  private readonly hands: Record<Mark, Hand>;
  private aimed: Record<Mark, string> = { X: '', O: '' };
  /** The pen that follows the mouse, and the last frame's time. */
  private chasing = false;
  private lastFrame = 0;
  private left: Mark = 'X';
  private shown = new Map<string, Item>();
  private all = true;
  private mended: Box[] = [];

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly sprites: Sprites,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
    const nowhere = { x: -999, y: -999, up: 0, turn: 0, lean: 0 };
    this.hands = { X: new Hand(nowhere), O: new Hand(nowhere) };
  }

  /** Whether the pens are drawn: else the mouse keeps its cursor. */
  get hasPens() {
    return this.sprites.pens !== null;
  }

  // ---- What the page tells -------------------------------------------------------------------

  /** Lays everything out for a window in CSS pixels; what was moving goes on in its new place. */
  resize(width: number, height: number, plan: Plan, low: boolean) {
    const ratio = Math.min(window.devicePixelRatio || 1, low ? 1.25 : 2);
    this.ratio = ratio;
    this.low = low;
    this.canvas.width = Math.round(width * ratio);
    this.canvas.height = Math.round(height * ratio);
    const rest = (r: Rest) => ({ x: r.x * ratio, y: r.y * ratio, turn: r.turn });
    const { room } = plan;
    this.plan = {
      room: { x: room.x * ratio, y: room.y * ratio, w: room.w * ratio, h: room.h * ratio },
      long: plan.long * ratio,
      mine: rest(plan.mine),
      theirs: rest(plan.theirs),
    };
    this.desk = null;
    this.leaving = null;
    this.confetti.clear();
    this.growing = null;
    if (this.extent) this.lay(this.extent);
    for (const mark of ['X', 'O'] as const) {
      this.hands[mark].rest(this.home(mark));
      this.aimed[mark] = 'rest';
    }
  }

  /** Ends everything that moves; `board` is what lies on the desk now. */
  settle(board: Board | null) {
    this.shows = [];
    this.growing = this.toGrow = this.leaving = null;
    this.entering = null;
    this.confetti.clear();
    this.dry.clear();
    this.chasing = false;
    for (const mark of ['X', 'O'] as const) {
      this.hands[mark].rest(this.home(mark));
      this.aimed[mark] = 'rest';
    }
    this.extent = null;
    this.still = null;
    if (board) {
      for (const p of points(board)) {
        const mark = at(board, p);
        if (mark) this.dry.set(keyOf(p), { p, mark });
      }
      this.lay(board);
    }
    this.all = true;
  }

  /** A new sheet comes onto the desk, and the old one, if there is one, is taken away. */
  begin(board: Board, now: number, tell: Tell) {
    let old: { picture: HTMLCanvasElement; box: Box; at: number } | null = null;
    if (this.extent && this.page && !this.low) {
      const box = this.sheetBox();
      const { canvas, ctx } = surface(box.w, box.h);
      ctx.drawImage(this.canvas, -box.x, -box.y);
      old = { picture: canvas, box, at: now };
    }
    this.settle(board);
    this.leaving = old;
    this.entering = now + (old ? 200 : 0);
    tell('sheet', old ? 60 : 0);
  }

  /** Which mark lies on the player's side of the desk; the pens change places when it changes. */
  seat(left: Mark, now: number, animate: boolean) {
    if (left === this.left) return;
    this.left = left;
    this.chasing = false;
    for (const mark of ['X', 'O'] as const) {
      this.aimed[mark] = 'rest';
      const to = this.home(mark);
      if (animate) this.hands[mark].move(now, [{ ms: 560, to, arc: mark === left ? 0.35 : 0.15 }]);
      else this.hands[mark].rest(to);
    }
  }

  /** Writes a mark: at once by the player's own hand, or by the other pen, which comes for it first.
   * Returns when its ink is dry. */
  write(p: Point, mark: Mark, own: boolean, now: number, tell: Tell): number {
    const key = keyOf(p);
    const writing = markOf(mark, seedOf(p));
    const from = now + (own ? 0 : TRAVEL_MS);
    const at = { x: p.x + 0.5, y: p.y + 0.5 };
    const hand = this.hands[mark];
    const steps: Step[] = [this.along(writing, at, 1, mark, own ? JOIN_MS : 1)];
    if (!own) {
      const start = this.over(writing, at, 1, mark, 0);
      steps.unshift({ ms: TRAVEL_MS, to: { ...start, up: 0.02 }, arc: 0.16 });
    }
    this.chasing = false;
    this.aimed[mark] = 'writing';
    hand.move(now, steps);
    this.shows.push({
      key: `m${key}`,
      z: 10,
      from,
      ms: writing.ms,
      stay: false,
      box: (look) => cellBox(look, at, 0.5),
      draw: (look, k) => this.ink(writing, k, look, at, 1, INK[mark]),
      done: () => this.dried(p, mark),
    });
    tell(mark === 'X' ? 'x' : 'o', from - now);
    return from + writing.ms;
  }

  /** Whether the mark on `p` is written or being written. */
  has(p: Point) {
    const key = keyOf(p);
    return this.dry.has(key) || this.shows.some((s) => s.key === `m${key}`);
  }

  /** Takes back a mark that the server refused. */
  erase(p: Point) {
    const key = keyOf(p);
    this.shows = this.shows.filter((s) => s.key !== `m${key}`);
    if (!this.dry.delete(key) || !this.extent) return;
    this.lay(this.extent);
  }

  /** The pencil's ring around the last mark. */
  ring(p: Point | null, from: number) {
    this.shows = this.shows.filter((s) => s.key !== 'ring');
    if (!p) return;
    const writing = ringOf(seedOf(p));
    const at = { x: p.x + 0.5, y: p.y + 0.5 };
    this.shows.push({
      key: 'ring',
      z: 8,
      from,
      ms: from ? RING_MS : 0,
      stay: true,
      box: (look) => cellBox(look, at, 0.56),
      draw: (look, k) => this.ink(writing, k, look, at, 1, PENCIL, 0.8),
    });
  }

  /** The sheet opens to `to` once the time `from` has come. */
  grow(to: Board, from: number, now: number, tell: Tell) {
    if (this.toGrow) this.unfold(this.toGrow.to, this.toGrow.at);
    this.toGrow = {
      to: { left: to.left, top: to.top, cols: to.cols, rows: to.rows },
      at: from,
    };
    tell('unfold', from - now);
  }

  /** The player tapped a cell that is taken: its mark is ringed for a moment. */
  poke(p: Point, now: number) {
    const at = { x: p.x + 0.5, y: p.y + 0.5 };
    this.shows = this.shows.filter((s) => s.key !== 'poke');
    this.shows.push({
      key: 'poke',
      z: 20,
      from: now,
      ms: 420,
      stay: false,
      box: (look) => cellBox(look, at, 0.72),
      draw: (look, k) => {
        const { ctx } = this;
        const [x, y] = [look.ox + at.x * look.cell, look.oy + at.y * look.cell];
        const shake = Math.sin(k * Math.PI * 6) * (1 - k) * look.cell * 0.09;
        ctx.globalAlpha = 0.75 * (1 - k * k);
        ctx.strokeStyle = PENCIL;
        ctx.lineWidth = look.cell * 0.05;
        const r = look.cell * 0.46;
        ctx.strokeRect(x - r + shake, y - r, r * 2, r * 2);
        ctx.globalAlpha = 1;
      },
    });
  }

  /**
   * The winner's pen strikes through `line` from the time `from`; for the winner (and those who
   * watch) a marker follows, then doodles and confetti. Returns when all of it has played.
   */
  win(state: State, line: readonly Point[], cheer: boolean, from: number, tell: Tell): number {
    const [a, b] = [line[0] as Point, line[line.length - 1] as Point];
    const mark = at(state.board, a) as Mark;
    const seed = seedOf(a);
    const { last } = state;
    // From the end nearer to the pen.
    const back = !!last && near(last, b) < near(last, a);
    const [p, q] = back ? [b, a] : [a, b];
    const start = { x: p.x + 0.5, y: p.y + 0.5 };
    const strike = strikeOf(q.x - p.x, q.y - p.y, seed);
    const now = performance.now();
    const animate = from > 0;
    const at0 = animate ? from + BREATH_MS + LEAD_MS : 0;
    const span = (look: Look, by: number) =>
      around(
        look.ox + (p.x + 0.5) * look.cell,
        look.oy + (p.y + 0.5) * look.cell,
        look.ox + (q.x + 0.5) * look.cell,
        look.oy + (q.y + 0.5) * look.cell,
        look.cell * by,
      );
    this.ring(null, 0);
    this.shows.push({
      key: 'strike',
      z: 14,
      from: at0,
      ms: animate ? STRIKE_MS : 0,
      stay: true,
      box: (look) => span(look, 0.8),
      draw: (look, k) => this.ink(strike, k, look, start, 1, INK[mark]),
    });
    if (animate) {
      this.aimed[mark] = 'writing';
      const lead = this.over(strike, start, 1, mark, 0);
      this.hands[mark].after(now, [
        { ms: Math.max(0, from + BREATH_MS - now), to: { ...lead, up: 0.05 } },
        { ms: LEAD_MS, to: lead },
        this.along(strike, start, 1, mark, 1),
      ]);
      tell('strike', at0 - now);
    }
    const struck = at0 + (animate ? STRIKE_MS : 0);
    if (!cheer) return struck + 700;

    const marker: Writing = strikeOf(p.x - q.x, p.y - q.y, seed + 3);
    const end = { x: q.x + 0.5, y: q.y + 0.5 };
    const wide: Writing = {
      ms: MARKER_MS,
      strokes: marker.strokes.map((s) => s.map(([x, y], i) => [x, y, 0.74 + 0.03 * Math.sin(i)])),
    };
    this.shows.push({
      key: 'marker',
      z: 16,
      from: animate ? struck + 30 : 0,
      ms: animate ? MARKER_MS : 0,
      stay: true,
      box: (look) => span(look, 1),
      draw: (look, k) => {
        const { ctx } = this;
        drawMarker(ctx, wide, k, look, end);
      },
    });
    if (animate) tell('marker', struck + 30 - now);
    return this.doodles(state, line, mark, animate ? struck + 200 : 0, tell);
  }

  /** The winner's little drawings on free cells near `line`, and confetti out of it. */
  private doodles(
    state: State,
    line: readonly Point[],
    mark: Mark,
    from: number,
    tell: Tell,
  ): number {
    if (this.low) return from + 900;
    const r = random(seedOf(line[0] as Point) + 5);
    const now = performance.now();
    const far = (p: Point) => Math.min(...line.map((q) => near(p, q)));
    const free = points(state.board)
      .filter((p) => at(state.board, p) === null && far(p) >= 1 && far(p) < 3.6)
      .map((p) => ({ p, at: r() }))
      .sort((a, b) => a.at - b.at);
    const chosen: Point[] = [];
    for (const { p } of free) {
      if (chosen.length === 9) break;
      if (chosen.every((q) => near(p, q) > 1.5)) chosen.push(p);
    }
    chosen.sort((a, b) => far(a) - far(b));
    let end = from + 500;
    for (const [i, p] of chosen.entries()) {
      const writing = doodleOf(i, seedOf(p));
      const middle = { x: p.x + 0.5 + (r() - 0.5) * 0.12, y: p.y + 0.5 + (r() - 0.5) * 0.12 };
      const begin = from ? from + i * DOODLE_STEP : 0;
      this.shows.push({
        key: `d${keyOf(p)}`,
        z: 12,
        from: begin,
        ms: from ? writing.ms : 0,
        stay: true,
        box: (look) => cellBox(look, middle, 0.55),
        draw: (look, k) => this.ink(writing, k, look, middle, 1, INK[mark], 0.78),
      });
      end = Math.max(end, begin + writing.ms);
    }
    if (from) {
      const { cell, ox, oy } = this.look;
      const colours = [INK.X, INK.O, HIGHLIGHT, '#fdf8ea', '#3f9d6b', INK[mark]];
      for (const [i, p] of line.entries())
        this.confetti.burst(
          ox + (p.x + 0.5) * cell,
          oy + (p.y + 0.5) * cell,
          Math.max(cell, 26 * this.ratio),
          from + i * 45,
          13,
          colours,
        );
      tell('doodle', from - now);
      end = Math.max(end, from + 1250);
    }
    return end;
  }

  /** Confetti alone: the player wins because the other left. */
  cheer(from: number, tell: Tell): number {
    if (this.low) return from + 700;
    const { room } = this.plan as Plan;
    const unit = Math.max(this.look.cell, 26 * this.ratio);
    for (const i of [0, 1, 2])
      this.confetti.burst(
        room.x + room.w * (0.32 + i * 0.18),
        room.y + room.h * 0.5,
        unit,
        from + i * 110,
        22,
        [INK.X, INK.O, HIGHLIGHT, '#fdf8ea', '#3f9d6b'],
      );
    tell('doodle', from - performance.now());
    return from + 1400;
  }

  /** A draw: the marks pale and the pens write "HOÀ" across the sheet in turn. */
  tie(from: number, tell: Tell): number {
    const extent = this.extent as Extent;
    const now = performance.now();
    const size = extent.cols / 7.2;
    const middle = {
      x: extent.left + extent.cols / 2,
      y: extent.top + extent.rows / 2 + size * 0.2,
    };
    this.ring(null, 0);
    this.shows.push({
      key: 'haze',
      z: 13,
      from,
      ms: from ? 420 : 0,
      stay: true,
      box: () => this.sheetBox(),
      draw: (_, k) => {
        const { x, y, w, h } = this.sheetBox();
        this.ctx.fillStyle = `rgb(250 243 226 / ${(0.66 * ease(k)).toFixed(3)})`;
        this.ctx.fillRect(x, y, w, h);
      },
    });
    let begin = from + 420;
    const free: Record<Mark, number> = { X: now, O: now };
    for (const [i, writing] of drawWord().entries()) {
      const mark: Mark = i % 2 ? 'O' : 'X';
      this.shows.push({
        key: `w${i}`,
        z: 14,
        from: from ? begin : 0,
        ms: from ? writing.ms : 0,
        stay: true,
        box: (look) =>
          around(
            look.ox + (middle.x - 3 * size) * look.cell,
            look.oy + (middle.y - 1.9 * size) * look.cell,
            look.ox + (middle.x + 3 * size) * look.cell,
            look.oy + (middle.y + 1.3 * size) * look.cell,
            2,
          ),
        draw: (look, k) => this.ink(writing, k, look, middle, size, INK[mark]),
      });
      if (from) {
        const first = this.over(writing, middle, size, mark, 0);
        const hand = this.hands[mark];
        const wait = Math.max(0, begin - TRAVEL_MS - free[mark]);
        if (free[mark] === now && !hand.busy(now)) hand.move(now, []);
        hand.after(now, [
          { ms: wait, to: free[mark] === now ? this.home(mark) : { ...first, up: 0.14 } },
          { ms: TRAVEL_MS, to: first, arc: 0.12 },
          this.along(writing, middle, size, mark, 1),
        ]);
        free[mark] = begin + writing.ms;
        this.aimed[mark] = 'writing';
        tell(mark === 'X' ? 'strike' : 'o', begin - now);
      }
      begin += writing.ms + 110;
    }
    return from ? begin + 650 : 0;
  }

  // ---- What the page asks --------------------------------------------------------------------

  /** The cell under a point of the page (CSS pixels), or `null` off the board. */
  cellAt(board: Board, x: number, y: number): Point | null {
    const { cell, ox, oy } = this.look;
    const p = {
      x: Math.floor((x * this.ratio - ox) / cell),
      y: Math.floor((y * this.ratio - oy) / cell),
    };
    return at(board, p) === undefined ? null : p;
  }

  /** The middle of a cell on the page, and the size of a cell, in CSS pixels. */
  spot(p: Point): { x: number; y: number; cell: number } {
    const { cell, ox, oy } = this.look;
    const k = 1 / this.ratio;
    return { x: (ox + (p.x + 0.5) * cell) * k, y: (oy + (p.y + 0.5) * cell) * k, cell: cell * k };
  }

  /** Copies what is around a page point into `into`, `zoom` times as large. */
  magnify(into: HTMLCanvasElement, x: number, y: number, zoom: number) {
    const ctx = into.getContext('2d') as CanvasRenderingContext2D;
    const [w, h] = [into.width / zoom, into.height / zoom];
    ctx.fillStyle = '#6d4526';
    ctx.fillRect(0, 0, into.width, into.height);
    ctx.drawImage(
      this.canvas,
      x * this.ratio - w / 2,
      y * this.ratio - h / 2,
      w,
      h,
      0,
      0,
      into.width,
      into.height,
    );
  }

  // ---- Frames ----------------------------------------------------------------------------------

  /** Draws the frame at `now`; `true` while something still moves. */
  draw(scene: Scene, now: number): boolean {
    if (!this.plan) return false;
    const { canvas } = this;
    if (this.desk?.width !== canvas.width || this.desk.height !== canvas.height) {
      this.desk = this.paintDesk();
      this.still = null;
    }
    if (this.toGrow && now >= this.toGrow.at) {
      this.unfold(this.toGrow.to, now);
      this.toGrow = null;
    }
    const moving = this.follow(now);
    for (const show of this.shows.filter((s) => now >= s.from + s.ms)) {
      const { done } = show;
      show.done = undefined;
      done?.();
    }
    this.shows = this.shows.filter((s) => s.stay || now < s.from + s.ms);
    if (!this.still && !this.growing) this.paintStill();

    this.steer(scene, now);
    const items = this.items(scene, now);
    items.sort((a, b) => a.z - b.z);
    if (moving) this.paintMoving(items, now);
    else this.paint(items);
    this.lastFrame = now;
    return (
      moving ||
      this.all ||
      this.chasing ||
      this.toGrow !== null ||
      this.confetti.busy(now) ||
      this.hands.X.busy(now) ||
      this.hands.O.busy(now) ||
      this.shows.some((s) => now < s.from + s.ms)
    );
  }

  /** Follows a sheet that opens, comes or goes; `true` while it does. */
  private follow(now: number) {
    let moving = false;
    if (this.growing) {
      const { at, ms, look } = this.growing;
      const k = (now - at) / ms;
      const to = this.extent as Extent;
      const end = lookAt(to, (this.plan as Plan).room);
      if (k >= 1) {
        this.growing = null;
        this.look = end;
        this.still = null;
      } else {
        const t = ease(k);
        // Zooms by the same factor in every moment, around what stays in place.
        const cell = look.cell * (end.cell / look.cell) ** t;
        const s = end.cell === look.cell ? t : (cell - look.cell) / (end.cell - look.cell);
        this.look = { cell, ox: mix(look.ox, end.ox, s), oy: mix(look.oy, end.oy, s) };
        moving = true;
      }
    }
    if (this.entering !== null) {
      if (now >= this.entering + ENTER_MS) {
        this.entering = null;
        this.all = true;
      } else moving = true;
    }
    if (this.leaving) {
      if (now >= this.leaving.at + LEAVE_MS) {
        this.leaving = null;
        this.all = true;
      } else moving = true;
    }
    return moving;
  }

  /** Sends each pen where it belongs once it has nothing left to do. */
  private steer(scene: Scene, now: number) {
    const { mine, turn } = scene;
    // The new sheet has to lie still first.
    const aim = this.entering === null ? scene.aim : null;
    for (const mark of ['X', 'O'] as const) {
      const hand = this.hands[mark];
      if (aim && mark === mine && !hand.busy(now)) {
        this.chasing = true;
        this.aimed[mark] = 'aim';
        const target = this.hover(aim.cell, mark);
        const k = 1 - Math.exp(-Math.min(64, now - this.lastFrame) / 26);
        const pose = hand.at(now);
        const next = between(pose, target, k);
        if (
          Math.hypot(next.x - target.x, next.y - target.y) < 0.4 &&
          Math.abs(next.up - target.up) < 0.002
        ) {
          hand.rest(target);
          this.chasing = false;
        } else hand.rest(next);
        continue;
      }
      if (mark === mine && !aim) this.chasing = false;
      const want = turn === mark ? 'ready' : 'rest';
      if (this.aimed[mark] === want || (this.aimed[mark] === 'writing' && hand.busy(now))) continue;
      if (this.entering !== null) continue;
      const wrote = this.aimed[mark] === 'writing';
      this.aimed[mark] = want;
      const to = want === 'ready' ? this.ready(mark) : this.home(mark);
      hand.move(now, [{ ms: wrote ? RETURN_MS : 300, to, arc: wrote ? 0.16 : 0.03 }]);
    }
  }

  private items(scene: Scene, now: number): Item[] {
    const { ctx, look } = this;
    const items: Item[] = [];
    const where = `${look.cell.toFixed(2)},${look.ox.toFixed(1)},${look.oy.toFixed(1)}`;
    for (const show of this.shows) {
      if (now < show.from) continue;
      const k = show.ms ? clamp((now - show.from) / show.ms) : 1;
      items.push({
        key: show.key,
        hash: `${k.toFixed(3)},${where}`,
        z: show.z,
        ...show.box(look),
        draw: () => show.draw(look, k),
      });
    }
    const { aim, mine } = scene;
    if (aim && mine && this.entering === null && !this.has(aim.cell)) {
      const at = { x: aim.cell.x + 0.5, y: aim.cell.y + 0.5 };
      const key = keyOf(aim.cell);
      const writing = markOf(mine, seedOf(aim.cell));
      items.push({
        key: 'ghost',
        hash: `${key},${mine},${where}`,
        z: 11,
        ...cellBox(look, at, 0.5),
        draw: () => {
          const { cell, ox, oy } = look;
          ctx.fillStyle = mine === 'X' ? 'rgb(184 48 31 / 0.09)' : 'rgb(35 76 156 / 0.1)';
          ctx.fillRect(ox + aim.cell.x * cell + 1, oy + aim.cell.y * cell + 1, cell - 1, cell - 1);
          this.ink(writing, 1, look, at, 1, INK[mine], aim.touch ? 0.62 : 0.26);
        },
      });
      if (aim.touch) this.cross(items, aim.cell, mine, where);
    }
    let n = 0;
    const unit = Math.max(look.cell, 26 * this.ratio);
    for (const bit of this.confetti.at(now, unit))
      items.push({
        key: `c${n++}`,
        hash: `${bit.x.toFixed(1)},${bit.y.toFixed(1)}`,
        x: bit.x - bit.r,
        y: bit.y - bit.r,
        w: bit.r * 2,
        h: bit.r * 2,
        z: 60,
        draw: () => bit.draw(ctx),
      });
    for (const mark of ['X', 'O'] as const) this.pen(items, mark, this.hands[mark].at(now));
    return items;
  }

  /** The row and the column that a finger is choosing in. */
  private cross(items: Item[], p: Point, mine: Mark, where: string) {
    const { ctx, look } = this;
    const { left, top, cols, rows } = this.extent as Extent;
    const { cell, ox, oy } = look;
    const band = (key: string, x: number, y: number, w: number, h: number) =>
      items.push({
        key,
        hash: `${keyOf(p)},${where}`,
        z: 5,
        x,
        y,
        w,
        h,
        draw: () => {
          ctx.fillStyle = mine === 'X' ? 'rgb(184 48 31 / 0.08)' : 'rgb(35 76 156 / 0.09)';
          ctx.fillRect(x, y, w, h);
        },
      });
    band('across', ox + left * cell, oy + p.y * cell, cols * cell, cell);
    band('down', ox + p.x * cell, oy + top * cell, cell, rows * cell);
  }

  /** Paints the difference between the last frame's items and these, and what was mended. */
  private paint(items: readonly Item[]) {
    const { ctx, canvas } = this;
    const next = new Map<string, Item>();
    const dirty: Box[] = this.mended;
    this.mended = [];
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
      : merge(dirty, canvas);
    this.all = false;
    if (!boxes.length) return;
    ctx.save();
    ctx.beginPath();
    for (const b of boxes) ctx.rect(b.x, b.y, b.w, b.h);
    ctx.clip();
    for (const b of boxes)
      ctx.drawImage(this.still as HTMLCanvasElement, b.x, b.y, b.w, b.h, b.x, b.y, b.w, b.h);
    for (const item of items) if (boxes.some((b) => meets(b, item))) item.draw();
    ctx.restore();
  }

  /** Paints the whole window while the sheet itself moves. */
  private paintMoving(items: readonly Item[], now: number) {
    const { ctx, look, page, extent } = this;
    ctx.drawImage(this.desk as HTMLCanvasElement, 0, 0);
    if (page && extent) {
      if (this.growing) {
        const { from, at, ms } = this.growing;
        drawUnfolding(ctx, page, from, extent, look, (now - at) / ms);
      } else {
        const k = this.entering === null ? 1 : clamp((now - this.entering) / ENTER_MS);
        if (k > 0) this.carry(page, this.sheetBox(), 1 - easeOut(k), 1);
      }
    }
    if (this.leaving) {
      const { picture, box, at } = this.leaving;
      this.carry(picture, box, clamp((now - at) / LEAVE_MS) ** 2, -1);
    }
    for (const item of items) item.draw();
    this.shown.clear();
    this.mended = [];
  }

  /** A sheet on its way over the desk, `away` of the whole way: up and out, or in from below. */
  private carry(picture: HTMLCanvasElement, box: Box, away: number, way: 1 | -1) {
    const { ctx, canvas } = this;
    const out = way > 0 ? canvas.height - box.y : box.y + box.h;
    const x = box.x + box.w / 2 + (way > 0 ? 0.12 : -0.2) * away * canvas.width;
    const y = box.y + box.h / 2 + way * away * out * 1.15;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(away * (way > 0 ? 0.16 : -0.3));
    const s = 1 + 0.05 * Math.min(1, away * 3);
    ctx.scale(s, s);
    const at = { x: -box.w / 2, y: -box.h / 2, w: box.w, h: box.h };
    sheetShadow(ctx, at, this.look.cell, Math.min(0.9, away * 2.5));
    ctx.drawImage(picture, at.x, at.y, at.w, at.h);
    ctx.restore();
  }

  // ---- Pens --------------------------------------------------------------------------------------

  private home(mark: Mark): Pose {
    if (!this.plan) return { x: -999, y: -999, up: 0, turn: 0, lean: 0 };
    const { x, y, turn } = mark === this.left ? this.plan.mine : this.plan.theirs;
    return { x, y, turn, up: 0, lean: 0 };
  }

  /** Held up from where it lies, for the side whose turn it is. */
  private ready(mark: Mark): Pose {
    const home = this.home(mark);
    const { long } = this.plan as Plan;
    return {
      x: home.x + Math.cos(home.turn) * long * 0.08,
      y: home.y + Math.sin(home.turn) * long * 0.08,
      turn: home.turn + (mark === this.left ? -0.14 : 0.14),
      up: 0.1,
      lean: 0.42,
    };
  }

  private bodyTurn(mark: Mark) {
    return mark === this.left ? 0.86 : -0.8;
  }

  private hover(cell: Point, mark: Mark): Pose {
    const { cell: size, ox, oy } = this.look;
    return {
      x: ox + (cell.x + 0.72) * size,
      y: oy + (cell.y + 0.72) * size,
      up: 0.07,
      turn: this.bodyTurn(mark),
      lean: LEAN,
    };
  }

  /** The pen over a writing around `middle`, `size` cells a unit, at `t` of it. */
  private over(writing: Writing, middle: Point, size: number, mark: Mark, t: number): Pose {
    const tip = tipAt(writing, t);
    const { cell, ox, oy } = this.look;
    return {
      x: ox + (middle.x + tip.x * size) * cell,
      y: oy + (middle.y + tip.y * size) * cell,
      up: tip.up * 0.035,
      turn: this.bodyTurn(mark) + tip.x * 0.12,
      lean: LEAN + tip.y * 0.12,
    };
  }

  private along(writing: Writing, middle: Point, size: number, mark: Mark, join: number): Step {
    return { ms: writing.ms, join, path: (t) => this.over(writing, middle, size, mark, t) };
  }

  private pen(items: Item[], mark: Mark, pose: Pose) {
    const { ctx, plan, sprites } = this;
    if (!plan || !sprites.pens) return;
    const { x, y, up, turn, lean } = pose;
    const pens = sprites.pens;
    const long = plan.long * (1 + up * 0.14);
    const thick = long * PEN_THICK;
    const hash = [x, y, up * 200, turn * 99, lean * 99].map((v) => v.toFixed(1)).join();
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const flat = Math.cos(lean) * long;
    const [ex, ey] = [x + c * flat, y + s * flat];
    // The lamp hangs at the upper left: whatever is higher casts its shadow further off.
    const off = (height: number) => [height * long * 0.3, height * long * 0.42] as const;
    const [ax, ay] = off(up + 0.02);
    const [bx, by] = off(up + 0.02 + Math.sin(lean));
    const [sx, sy, tx, ty] = [x + ax, y + ay, ex + bx, ey + by];
    const soft = thick * (0.75 + up * 2.2 + Math.sin(lean) * 0.35);
    items.push({
      key: `${mark}~`,
      hash,
      z: 40,
      ...around(sx, sy, tx, ty, soft * 1.6),
      draw: () => {
        const span = Math.hypot(tx - sx, ty - sy);
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(Math.atan2(ty - sy, tx - sx));
        ctx.globalAlpha = 0.52 / (1 + up * 3.2);
        ctx.drawImage(
          penShadow(),
          0,
          0,
          160,
          40,
          -soft * 0.4,
          -soft * 1.25,
          span + soft * 0.8,
          soft * 2.5,
        );
        ctx.restore();
      },
    });
    items.push({
      key: `${mark}-pen`,
      hash,
      z: 50 + up,
      ...around(x, y, ex, ey, thick),
      draw: () => {
        const row = penRow(mark, lean);
        const painted = ((row % PEN.leans) / (PEN.leans - 1)) * PEN.most;
        const k = long / PEN.long;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(turn);
        ctx.scale(k * (Math.cos(lean) / Math.cos(painted)), k);
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(pens, 0, row * PEN.h, PEN.w, PEN.h, -PEN.tip, -PEN.h / 2, PEN.w, PEN.h);
        ctx.restore();
      },
    });
  }

  // ---- What stands still --------------------------------------------------------------------------

  private ink(
    writing: Writing,
    t: number,
    look: Look,
    middle: Point,
    size: number,
    colour: string,
    alpha = 1,
  ) {
    const { cell, ox, oy } = look;
    drawInk(
      this.ctx,
      writing,
      t,
      ox + middle.x * cell,
      oy + middle.y * cell,
      cell * size,
      colour,
      alpha,
    );
  }

  /** The sheet as it lies, in canvas pixels. */
  private sheetBox(): Box {
    const { left, top, cols, rows } = this.extent as Extent;
    const { cell, ox, oy } = this.look;
    const m = Math.round(MARGIN * cell);
    return {
      x: ox + left * cell - m,
      y: oy + top * cell - m,
      w: cols * cell + m * 2,
      h: rows * cell + m * 2,
    };
  }

  /** Lays a sheet of `extent` at rest, with all the dry ink. */
  private lay(extent: Extent) {
    const { left, top, cols, rows } = extent;
    this.extent = { left, top, cols, rows };
    if (!this.plan) return;
    this.look = lookAt(extent, this.plan.room);
    const { cell } = this.look;
    this.page = paintSheet(extent, cell, this.low);
    for (const { p, mark } of this.dry.values()) this.stamp(p, mark);
    this.still = null;
    this.all = true;
  }

  private stamp(p: Point, mark: Mark) {
    const ctx = this.page?.getContext('2d');
    const extent = this.extent;
    if (!ctx || !this.page || !extent) return;
    const m = Math.round(MARGIN * this.pageCell());
    const cell = this.pageCell();
    drawInk(
      ctx,
      markOf(mark, seedOf(p)),
      1,
      m + (p.x - extent.left + 0.5) * cell,
      m + (p.y - extent.top + 0.5) * cell,
      cell,
      INK[mark],
    );
  }

  /** The size of a cell in the picture of the sheet. */
  private pageCell() {
    return lookAt(this.extent as Extent, (this.plan as Plan).room).cell;
  }

  /** The ink of a mark is dry: it goes into the pictures. */
  private dried(p: Point, mark: Mark) {
    this.dry.set(keyOf(p), { p, mark });
    this.stamp(p, mark);
    const box = cellBox(this.look, { x: p.x + 0.5, y: p.y + 0.5 }, 0.5);
    if (this.growing || !this.still || !this.page) return;
    const sheet = this.sheetBox();
    const [x, y] = [Math.round(box.x), Math.round(box.y)];
    const [w, h] = [Math.round(box.w), Math.round(box.h)];
    (this.still.getContext('2d') as CanvasRenderingContext2D).drawImage(
      this.page,
      x - sheet.x,
      y - sheet.y,
      w,
      h,
      x,
      y,
      w,
      h,
    );
    this.mended.push(box);
  }

  private unfold(to: Extent, now: number) {
    const from = this.extent;
    if (!from) return;
    const { look } = this;
    this.lay(to);
    this.look = look;
    this.growing = { from, at: now, ms: unfoldMs(from, to), look };
  }

  private paintStill() {
    const { canvas } = this;
    const { canvas: still, ctx } = surface(canvas.width, canvas.height);
    ctx.drawImage(this.desk as HTMLCanvasElement, 0, 0);
    if (this.page && this.extent) {
      const box = this.sheetBox();
      sheetShadow(ctx, box, this.look.cell);
      ctx.drawImage(this.page, box.x, box.y);
    }
    this.still = still;
    this.all = true;
  }

  /** The wood, cut to the window, under the light of a lamp. */
  private paintDesk() {
    const { width, height } = this.canvas;
    const { canvas, ctx } = surface(width, height);
    ctx.fillStyle = '#7a4c2b';
    ctx.fillRect(0, 0, width, height);
    const { desk } = this.sprites;
    if (desk) {
      const k = Math.max(width / desk.naturalWidth, height / desk.naturalHeight);
      const [w, h] = [desk.naturalWidth * k, desk.naturalHeight * k];
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(desk, (width - w) / 2, (height - h) / 2, w, h);
    }
    const far = Math.hypot(width, height);
    const lamp = ctx.createRadialGradient(
      width * 0.4,
      height * 0.24,
      0,
      width * 0.48,
      height * 0.42,
      far * 0.64,
    );
    lamp.addColorStop(0, 'rgb(255 214 150 / 0.2)');
    lamp.addColorStop(0.3, 'rgb(120 66 26 / 0.06)');
    lamp.addColorStop(0.65, 'rgb(34 14 4 / 0.42)');
    lamp.addColorStop(1, 'rgb(16 6 2 / 0.8)');
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, width, height);
    return canvas;
  }
}

const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);

/** The square around a point of the board, `by` cells to every side. */
const cellBox = ({ cell, ox, oy }: Look, { x, y }: Point, by: number): Box => ({
  x: ox + (x - by) * cell,
  y: oy + (y - by) * cell,
  w: by * 2 * cell,
  h: by * 2 * cell,
});

/** A broad, even stroke of a highlighter. */
function drawMarker(
  ctx: CanvasRenderingContext2D,
  writing: Writing,
  t: number,
  { cell, ox, oy }: Look,
  from: Point,
) {
  const stroke = writing.strokes[0];
  if (!stroke || t <= 0) return;
  const n = Math.max(1, Math.round(ease(t) * (stroke.length - 1)));
  ctx.save();
  ctx.globalCompositeOperation = 'multiply';
  ctx.strokeStyle = HIGHLIGHT;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 0.76 * cell;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const [x, y] = stroke[i] as readonly [number, number, number];
    ctx.lineTo(ox + (from.x + x) * cell, oy + (from.y + y) * cell);
  }
  ctx.stroke();
  ctx.restore();
}

let shadow: HTMLCanvasElement | null = null;
/** The blurred shadow of a pen lying along x, sharper and thinner at its tip. */
function penShadow() {
  if (shadow) return shadow;
  const { canvas, ctx } = surface(160, 40);
  const image = ctx.createImageData(160, 40);
  for (let y = 0; y < 40; y++)
    for (let x = 0; x < 160; x++) {
      const u = (x + 0.5) / 160;
      const v = Math.abs(y + 0.5 - 20) / 20;
      const half = 0.12 + 0.4 * ease(u * 4);
      const edge = ease(1 - clamp((v - half * 0.35) / (half * 1.05)));
      const ends = ease(u * 14) * ease((1 - u) * 16);
      image.data[(y * 160 + x) * 4 + 3] = 255 * edge * ends;
    }
  ctx.putImageData(image, 0, 0);
  shadow = canvas;
  return canvas;
}
