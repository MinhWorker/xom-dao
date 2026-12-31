/**
 * The floor being laid, on one canvas. What stands still is painted once per level and window size
 * (`bake`); over it go the numbers, the pieces and what moves, drawn again only while something does.
 * A piece is three sprites, its shadow, its edge and its face, so that it is lit from above however it
 * is turned.
 */
import { count, fits, type Level, type Need, type Spot } from '../server/game/level.js';
import { ALL, type Event, type Input, type State } from '../server/game/model.js';
import { levelAt } from '../server/game/rules.js';
import { boxOf, cellsOf, turnsOf } from '../server/game/shapes.js';
import { crate, DYES, hand, screed, sheet, tile } from './art.js';
import { emptyCells, outline, paintBed } from './floor.js';
import { gripOf, middleOf, type Point } from './grip.js';
import { lookOf } from './houses.js';
import { type Layout, layoutOf } from './layout.js';

type Ctx = CanvasRenderingContext2D;

interface Pose {
  x: number;
  y: number;
  /** The side of a cell. */
  cell: number;
  /** Quarter turns, counted on past four so that a piece always turns the short way. */
  turn: number;
  /** 0 lying, 1 in the hand. */
  lift: number;
}

interface Sprite {
  size: number;
  face: HTMLCanvasElement;
  edge: HTMLCanvasElement;
  shadow: HTMLCanvasElement;
}

/** A piece in the hand: the point of it that is held (`gripOf`), and where the pointer is. */
interface Held {
  piece: number;
  grip: Point;
  x: number;
  y: number;
}

interface Press {
  id: number;
  piece: number;
  x: number;
  y: number;
}

export interface SceneDeps {
  act(input: Input): void;
  /** A piece is picked up, turned or finds no room. */
  sound(name: 'pick' | 'turn' | 'no'): void;
  /** The finished floor is all there. */
  shown(): void;
}

/** A press that moves further than this drags (px). */
const SLOP = 7;
/** How near a piece has to be to a spot to snap to it, in cells. */
const REACH = 0.9;
/** The finished floor: pieces are knocked down, then plain tiles go in one after another (s). */
const KNOCK = 0.3;
const FILL_EACH = 0.045;
const FILL_DROP = 0.3;
const SHINE = 0.8;

const ease = (t: number) => 1 - (1 - t) ** 3;
const clamp = (t: number) => Math.max(0, Math.min(1, t));

export class FloorView {
  layout: Layout;
  private readonly g: Ctx;
  private w = 1;
  private h = 1;
  private px = 1;
  private low = false;
  private index = 0;
  private level: Level = levelAt(0);
  private spots: (Spot | null)[] = [];
  private fixed: number[] = [];
  private poses: Pose[] = [];
  /** The turn each piece lies at in the crate, counted on. */
  private turns: number[] = [];
  private sprites: Sprite[] = [];
  private back: HTMLCanvasElement | null = null;
  private held: Held | null = null;
  private press: Press | null = null;
  /** Put down here, but the rules have not said so yet. */
  private sent: { piece: number; spot: Spot; until: number } | null = null;
  private shakes = new Map<number, number>();
  private clock = 0;
  /** When the floor was finished, on `clock`; `null` while it is not. */
  private doneAt: number | null = null;
  private told = false;
  private dirty = true;
  private pointer: { x: number; y: number } | null = null;
  /** Shows how a piece is moved or turned until the player does it. */
  private lesson: 'move' | 'turn' | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly deps: SceneDeps,
  ) {
    this.g = canvas.getContext('2d') as Ctx;
    this.layout = layoutOf(800, 600, this.level);
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    canvas.addEventListener('pointerup', (e) => this.up(e));
    canvas.addEventListener('pointercancel', () => this.drop(false));
    canvas.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!this.held) this.turnAt(e.clientX, e.clientY);
    });
    canvas.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        if (this.held && performance.now() - this.wheeled > 140) {
          this.wheeled = performance.now();
          this.turnHeld(e.deltaY < 0 ? 3 : 1);
        }
      },
      { passive: false },
    );
  }
  private wheeled = 0;

  /** The level of `state` is on the floor from now on, as `state` has it. */
  show(state: State) {
    this.index = state.level;
    this.level = levelAt(state.level);
    this.held = null;
    this.press = null;
    this.sent = null;
    this.shakes.clear();
    this.turns = this.level.pieces.map((p) => p.lies);
    this.doneAt = state.done ? this.clock - 60 : null;
    this.told = false;
    const first = !state.stars[state.level];
    this.lesson =
      first && state.level === 0
        ? 'move'
        : first && state.level === 2 && !state.stars[3]
          ? 'turn'
          : null;
    this.sync(state);
    this.fit();
    this.poses = this.level.pieces.map((_, i) => this.goal(i));
  }

  /** Takes over where the pieces are. */
  sync(state: State) {
    this.spots = state.spots.map((s) => s && [...s]);
    this.fixed = [...state.fixed];
    this.spots.forEach((spot, i) => {
      if (spot) this.turns[i] = this.towards(this.turns[i] ?? 0, spot[2]);
    });
    this.dirty = true;
  }

  happen(event: Event, state: State) {
    if (event.kind === 'open') {
      this.show(state);
      return;
    }
    if ('piece' in event && this.sent?.piece === event.piece) this.sent = null;
    if (event.kind === 'hint' && this.held) this.held = null;
    if (event.kind === 'put') this.lesson = null;
    this.sync(state);
    if (event.kind === 'done') {
      this.held = null;
      this.doneAt = this.clock;
      this.told = false;
    }
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.fit();
    this.poses = this.level.pieces.map((_, i) => this.goal(i));
  }

  setGraphics(low: boolean) {
    if (this.low === low) return;
    this.low = low;
    this.fit();
  }

  /** Where the middle of a floor cell is on the screen. */
  cellAt(x: number, y: number) {
    const { floor, cell } = this.layout;
    return { x: floor.x + (x + 0.5) * cell, y: floor.y + (y + 0.5) * cell };
  }

  /** Where a piece is held: the middle of one of its cells. */
  pieceAt(piece: number) {
    const pose = this.poses[piece] as Pose;
    const { shape } = this.level.pieces[piece] as Level['pieces'][number];
    const turn = Math.round(pose.turn);
    const [w, h] = boxOf(shape, turn);
    const [x, y] = cellsOf(shape, turn)[0] as readonly [number, number];
    return { x: pose.x + (x + 0.5 - w / 2) * pose.cell, y: pose.y + (y + 0.5 - h / 2) * pose.cell };
  }

  /** The box around a piece in the window. */
  pieceBox(piece: number) {
    const { x, y, cell, turn } = this.poses[piece] as Pose;
    const { shape } = this.level.pieces[piece] as Level['pieces'][number];
    const [w, h] = boxOf(shape, Math.round(turn)).map((n) => n * cell) as [number, number];
    return { x: x - w / 2, y: y - h / 2, w, h };
  }

  private fit() {
    this.layout = layoutOf(this.w, this.h, this.level);
    this.px = Math.min(this.low ? 1.25 : 2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.w * this.px);
    this.canvas.height = Math.round(this.h * this.px);
    this.bake();
    this.dirty = true;
  }

  private bake() {
    const { px } = this;
    const { floor, cell, crate: box } = this.layout;
    const { house } = ALL[this.index] as (typeof ALL)[number];
    const [canvas, g] = sheet(this.canvas.width, this.canvas.height);
    screed(g, canvas.width, canvas.height, px);
    paintBed(g, floor.x * px, floor.y * px, cell * px, this.level, house);
    crate(g, box.x * px, box.y * px, box.w * px, box.h * px, px);
    this.back = canvas;
    this.sprites = this.level.pieces.map(({ shape, colour }) => {
      const s = Math.max(8, Math.round(cell * px));
      const [bw, bh] = boxOf(shape, 0);
      const size = Math.ceil((Math.max(bw, bh) + 1) * s);
      const make = (paint: (g: Ctx) => void) => {
        const [sprite, sg] = sheet(size, size);
        sg.translate(size / 2, size / 2);
        paint(sg);
        return sprite;
      };
      const body = outline(shape, s);
      const [pattern, dye] = lookOf(house, colour);
      return {
        size: size / s,
        face: make((sg) => {
          const one = tile(pattern, dye, s);
          for (const [x, y] of cellsOf(shape, 0))
            sg.drawImage(one, (x - bw / 2) * s, (y - bh / 2) * s, s, s);
        }),
        edge: make((sg) => {
          sg.fillStyle = DYES[dye].side;
          sg.fill(body);
        }),
        shadow: make((sg) => {
          sg.shadowColor = 'rgb(0 0 0)';
          sg.shadowBlur = s * 0.16;
          sg.shadowOffsetX = size * 4;
          sg.translate(-size * 4, 0);
          sg.fill(body);
        }),
      };
    });
  }

  /** The nearest count of quarter turns that lies as `turn` does, going on clockwise. */
  private towards(from: number, turn: number) {
    return from + ((((turn - from) % 4) + 4) % 4);
  }

  /** Where a piece belongs now: in the hand, on the floor or in the crate. */
  private goal(i: number): Pose {
    const { floor, cell, slots } = this.layout;
    const turn = this.turns[i] ?? 0;
    const { held } = this;
    if (held?.piece === i) return { ...middleOf(held, held.grip, cell, turn), cell, turn, lift: 1 };
    const spot = this.sent?.piece === i ? this.sent.spot : this.spots[i];
    if (spot) {
      const [w, h] = boxOf((this.level.pieces[i] as Level['pieces'][number]).shape, spot[2]);
      return {
        x: floor.x + (spot[0] + w / 2) * cell,
        y: floor.y + (spot[1] + h / 2) * cell,
        cell,
        turn,
        lift: 0,
      };
    }
    const slot = slots[i] as Layout['slots'][number];
    return { x: slot.x + slot.w / 2, y: slot.y + slot.h / 2, cell: slot.cell, turn, lift: 0 };
  }

  // --- The hand ---------------------------------------------------------------------------------

  private get busy() {
    return this.doneAt !== null;
  }

  /** The piece under a point; in the crate its whole place counts. */
  private pick(x: number, y: number): number {
    const { slots, cell } = this.layout;
    let near = -1;
    let least = cell * 0.35;
    this.level.pieces.forEach(({ shape }, i) => {
      const pose = this.poses[i] as Pose;
      if (!this.spots[i]) {
        const s = slots[i] as Layout['slots'][number];
        if (x >= s.x && x < s.x + s.w && y >= s.y && y < s.y + s.h) {
          near = i;
          least = -1;
        }
        return;
      }
      const turn = Math.round(pose.turn);
      const [w, h] = boxOf(shape, turn);
      for (const [u, v] of cellsOf(shape, turn)) {
        const dx = Math.abs(x - (pose.x + (u + 0.5 - w / 2) * cell)) - cell / 2;
        const dy = Math.abs(y - (pose.y + (v + 0.5 - h / 2) * cell)) - cell / 2;
        const off = Math.max(dx, dy, 0);
        if (off < least) {
          near = i;
          least = off;
        }
      }
    });
    return near;
  }

  private down(e: PointerEvent) {
    this.pointer = { x: e.clientX, y: e.clientY };
    // A second finger, or the other button, turns what the first one holds.
    if (this.held) {
      e.preventDefault();
      this.turnHeld();
      return;
    }
    if (this.press || this.busy || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const piece = this.pick(e.clientX, e.clientY);
    if (piece < 0) return;
    if (this.fixed.includes(piece)) {
      this.refuse(piece);
      return;
    }
    this.canvas.setPointerCapture(e.pointerId);
    this.press = { id: e.pointerId, piece, x: e.clientX, y: e.clientY };
  }

  private move(e: PointerEvent) {
    this.pointer = { x: e.clientX, y: e.clientY };
    const { press, held } = this;
    if (!press) {
      if (e.pointerType === 'mouse') {
        const on = this.busy ? -1 : this.pick(e.clientX, e.clientY);
        this.canvas.style.cursor = on >= 0 && !this.fixed.includes(on) ? 'grab' : 'default';
      }
      return;
    }
    if (press.id !== e.pointerId) return;
    if (held) {
      held.x = e.clientX;
      held.y = e.clientY;
    } else if (Math.hypot(e.clientX - press.x, e.clientY - press.y) > SLOP) {
      const pose = this.poses[press.piece] as Pose;
      const { shape } = this.level.pieces[press.piece] as Level['pieces'][number];
      const at = { x: (press.x - pose.x) / pose.cell, y: (press.y - pose.y) / pose.cell };
      const grip = gripOf(shape, at, pose.turn);
      this.held = { piece: press.piece, grip, x: e.clientX, y: e.clientY };
      this.canvas.style.cursor = 'grabbing';
      this.deps.sound('pick');
    }
    this.dirty = true;
  }

  private up(e: PointerEvent) {
    if (this.press?.id !== e.pointerId) return;
    if (this.held) this.drop(true);
    else {
      const { x, y } = this.press;
      this.press = null;
      this.turnAt(x, y);
    }
    this.canvas.style.cursor = 'default';
  }

  /** Lets go of the piece in the hand: onto the floor, back where it was, or into the crate. */
  private drop(wanted: boolean) {
    const { held } = this;
    const spot = held && this.nearest(held);
    this.press = null;
    this.held = null;
    this.dirty = true;
    if (!held || !wanted) return;
    const { piece } = held;
    if (spot) {
      this.sent = { piece, spot, until: this.clock + 0.25 };
      this.deps.act({ act: 'put', piece, spot });
      return;
    }
    const was = this.spots[piece];
    if (!was) return;
    const { floor, cell } = this.layout;
    const over =
      held.x > floor.x - cell / 2 &&
      held.x < floor.x + floor.w + cell / 2 &&
      held.y > floor.y - cell / 2 &&
      held.y < floor.y + floor.h + cell / 2;
    if (over) {
      this.turns[piece] = this.towards(this.turns[piece] ?? 0, was[2]);
      this.deps.sound('no');
    } else this.deps.act({ act: 'lift', piece });
  }

  /** The free spot the held piece is over, if one is near enough. */
  private nearest(held: Held): Spot | null {
    const { floor, cell } = this.layout;
    const { shape } = this.level.pieces[held.piece] as Level['pieces'][number];
    const goal = this.goal(held.piece);
    const turn = goal.turn & 3;
    const [w, h] = boxOf(shape, turn);
    const x = (goal.x - floor.x) / cell - w / 2;
    const y = (goal.y - floor.y) / cell - h / 2;
    let best: Spot | null = null;
    let least = REACH;
    for (let sy = Math.floor(y) - 1; sy <= Math.ceil(y) + 1; sy++)
      for (let sx = Math.floor(x) - 1; sx <= Math.ceil(x) + 1; sx++) {
        const off = Math.hypot(sx - x, sy - y);
        if (off >= least || !fits(this.level, this.spots, held.piece, [sx, sy, turn])) continue;
        least = off;
        best = [sx, sy, turn];
      }
    return best;
  }

  private turnHeld(by = 1) {
    const { held } = this;
    if (!held) return;
    this.turns[held.piece] = (this.turns[held.piece] ?? 0) + (by === 3 ? -1 : 1);
    this.lesson = null;
    this.dirty = true;
    this.deps.sound('turn');
  }

  /** Turns the piece in the hand, or else the one under the pointer. */
  turn() {
    if (this.held) this.turnHeld();
    else if (this.pointer) this.turnAt(this.pointer.x, this.pointer.y);
  }

  private turnAt(x: number, y: number) {
    if (this.busy) return;
    const piece = this.pick(x, y);
    if (piece < 0) return;
    const { shape } = this.level.pieces[piece] as Level['pieces'][number];
    const ways = turnsOf(shape).length;
    if (this.fixed.includes(piece) || ways === 1) {
      this.refuse(piece);
      return;
    }
    const spot = this.spots[piece];
    if (!spot) {
      this.turns[piece] = (this.turns[piece] ?? 0) + 1;
      if (this.lesson === 'turn') this.lesson = null;
      this.dirty = true;
      this.deps.sound('turn');
      return;
    }
    // On the floor it turns about the cell that was tapped, or to the nearest way that has room.
    const { floor, cell } = this.layout;
    const tx = (x - floor.x) / cell;
    const ty = (y - floor.y) / cell;
    for (let k = 1; k < ways; k++) {
      const turn = (spot[2] + k) & 3;
      let best: Spot | null = null;
      let least = Number.POSITIVE_INFINITY;
      for (let sy = spot[1] - 4; sy <= spot[1] + 4; sy++)
        for (let sx = spot[0] - 4; sx <= spot[0] + 4; sx++) {
          if (!fits(this.level, this.spots, piece, [sx, sy, turn])) continue;
          const [w, h] = boxOf(shape, turn);
          const under = cellsOf(shape, turn).some(
            ([u, v]) => sx + u === Math.floor(tx) && sy + v === Math.floor(ty),
          );
          if (!under) continue;
          const off = Math.hypot(sx + w / 2 - tx, sy + h / 2 - ty);
          if (off < least) {
            least = off;
            best = [sx, sy, turn];
          }
        }
      if (!best) continue;
      this.deps.sound('turn');
      this.deps.act({ act: 'put', piece, spot: best });
      return;
    }
    this.refuse(piece);
  }

  private refuse(piece: number) {
    this.shakes.set(piece, this.clock);
    this.dirty = true;
    this.deps.sound('no');
  }

  // --- Drawing ----------------------------------------------------------------------------------

  draw(dt: number) {
    this.clock += dt;
    if (this.sent && this.clock > this.sent.until) {
      this.sent = null;
      this.dirty = true;
    }
    let moving = this.held !== null || this.shakes.size > 0 || this.lesson !== null;
    const near = 1 - Math.exp(-dt * 18);
    this.poses.forEach((pose, i) => {
      const goal = this.goal(i);
      const step = (key: keyof Pose, by: number, done: number) => {
        const off = goal[key] - pose[key];
        if (Math.abs(off) < done) pose[key] = goal[key];
        else {
          pose[key] += off * by;
          moving = true;
        }
      };
      step('cell', near, 0.05);
      step('turn', near, 0.004);
      step('lift', near, 0.01);
      if (this.held?.piece === i) {
        Object.assign(pose, middleOf(this.held, this.held.grip, pose.cell, pose.turn));
        return;
      }
      step('x', near, 0.1);
      step('y', near, 0.1);
    });
    for (const [i, at] of this.shakes) if (this.clock - at > 0.35) this.shakes.delete(i);
    if (this.doneAt !== null && !this.told) {
      moving = true;
      if (this.clock - this.doneAt > this.lasts()) {
        this.told = true;
        this.deps.shown();
      }
    }
    if (!moving && !this.dirty) return;
    this.dirty = false;
    this.paint();
  }

  private order() {
    const { width } = this.level;
    return emptyCells(this.level, this.spots).sort(
      (a, b) =>
        (a % width) + Math.floor(a / width) - ((b % width) + Math.floor(b / width)) || a - b,
    );
  }

  private lasts() {
    return KNOCK + this.order().length * FILL_EACH + FILL_DROP + (this.low ? 0 : SHINE);
  }

  paint() {
    const { g, px, held } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.back) g.drawImage(this.back, 0, 0);
    g.setTransform(px, 0, 0, px, 0, 0);
    const spot = held && this.nearest(held);
    const since = this.doneAt === null ? null : this.clock - this.doneAt;
    if (held && spot) this.ghost(held.piece, spot, 'fill');
    this.numbers(held, spot, since);
    if (since === null) this.places();
    const last = held?.piece ?? -1;
    const rank = (i: number) => (i === last ? 2 : (this.poses[i]?.lift ?? 0) > 0.02 ? 1 : 0);
    const all = this.level.pieces.map((_, i) => i).sort((a, b) => rank(a) - rank(b));
    for (const i of all) this.piece(i, since);
    if (held && spot) this.ghost(held.piece, spot, 'line');
    if (since !== null) this.finish(since);
    if (this.lesson && !held) this.teach();
  }

  /** Where the held piece would go: filled in under the piece, outlined over it. */
  private ghost(piece: number, spot: Spot, part: 'fill' | 'line') {
    const { g } = this;
    const { floor, cell } = this.layout;
    const it = this.level.pieces[piece] as Level['pieces'][number];
    const { house } = ALL[this.index] as (typeof ALL)[number];
    const chalk = DYES[lookOf(house, it.colour)[1]].chalk;
    const cells = cellsOf(it.shape, spot[2]);
    if (part === 'fill') {
      g.fillStyle = chalk;
      g.globalAlpha = 0.42;
      for (const [u, v] of cells)
        g.fillRect(floor.x + (spot[0] + u) * cell, floor.y + (spot[1] + v) * cell, cell, cell);
      g.globalAlpha = 1;
      return;
    }
    g.strokeStyle = chalk;
    g.lineWidth = 3;
    g.beginPath();
    for (const [u, v] of cells) {
      const x = floor.x + (spot[0] + u) * cell;
      const y = floor.y + (spot[1] + v) * cell;
      const free = (a: number, b: number) => !cells.some(([c, d]) => c === u + a && d === v + b);
      if (free(0, -1)) g.rect(x, y, cell, 0);
      if (free(0, 1)) g.rect(x, y + cell, cell, 0);
      if (free(-1, 0)) g.rect(x, y, 0, cell);
      if (free(1, 0)) g.rect(x + cell, y, 0, cell);
    }
    g.stroke();
  }

  /** The arrows that say which pieces in the crate can be turned. */
  private places() {
    const { g } = this;
    this.level.pieces.forEach(({ shape }, i) => {
      if (this.spots[i] || this.held?.piece === i || this.sent?.piece === i) return;
      if (turnsOf(shape).length === 1) return;
      const s = this.layout.slots[i] as Layout['slots'][number];
      const r = Math.min(8, s.w * 0.08);
      const reach = Math.min(s.w, s.h) / 2 - r - 3;
      const x = s.x + s.w / 2 + Math.min(s.w / 2 - r - 3, reach * 1.25);
      const y = s.y + s.h / 2 + reach;
      g.strokeStyle = 'rgb(255 236 205 / 0.72)';
      g.lineWidth = 2;
      g.lineCap = 'round';
      g.beginPath();
      g.arc(x, y, r, -2.4, 1.9);
      g.stroke();
      const tx = x + Math.cos(1.9) * r;
      const ty = y + Math.sin(1.9) * r;
      g.beginPath();
      g.moveTo(tx + 4.5, ty - 4);
      g.lineTo(tx - 0.5, ty);
      g.lineTo(tx + 4.5, ty + 4.5);
      g.stroke();
    });
  }

  private numbers(held: Held | null, spot: Spot | null, since: number | null) {
    const { g, level } = this;
    const { floor, cell, strip } = this.layout;
    const { house } = ALL[this.index] as (typeof ALL)[number];
    const spots = this.spots.map((s, i) =>
      held?.piece === i ? spot : this.sent?.piece === i ? this.sent.spot : s,
    );
    const has = count(level, spots);
    const gap = cell * 0.12;
    const { colours } = level;
    for (let c = 0; c < colours; c++) {
      const [pattern, dye] = lookOf(house, c as 0 | 1 | 2);
      // The first colour is the furthest out.
      const off = gap + (colours - c - 0.5) * strip;
      const col = level.columns[c] as Need[];
      const row = level.rows[c] as Need[];
      col.forEach((need, x) => {
        this.number(floor.x + (x + 0.5) * cell, floor.y - off, need, has.columns[c]?.[x] ?? 0, dye);
      });
      row.forEach((need, y) => {
        this.number(floor.x - off, floor.y + (y + 0.5) * cell, need, has.rows[c]?.[y] ?? 0, dye);
      });
      if (colours > 1) {
        const s = strip * 0.72;
        g.globalAlpha = since === null ? 1 : 0.6;
        g.drawImage(
          tile(pattern, dye, s * 2 * this.px),
          floor.x - off - s / 2,
          floor.y - off - s / 2,
          s,
          s,
        );
        g.globalAlpha = 1;
      }
    }
  }

  private number(x: number, y: number, need: Need, has: number, dye: keyof typeof DYES) {
    const { g } = this;
    const r = this.layout.strip * 0.45;
    const { chalk, dark } = DYES[dye];
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    if (need === null) {
      g.save();
      g.translate(x, y);
      g.fillStyle = chalk;
      for (let i = 0; i < 5; i++) {
        g.globalAlpha = 0.17;
        g.beginPath();
        g.ellipse(
          (i - 2) * r * 0.18,
          (i % 2 ? 1 : -1) * r * 0.16,
          r * 0.82,
          r * 0.42,
          -0.5,
          0,
          6.3,
        );
        g.fill();
      }
      g.globalAlpha = 0.85;
      g.font = `800 ${r * 1.4}px Grandstander`;
      g.fillText('?', 0, r * 0.1);
      g.restore();
      return;
    }
    const right = has === need;
    const size = r * 1.62;
    g.font = `800 ${size}px Grandstander`;
    if (right) {
      g.fillStyle = chalk;
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = dark;
      g.fillText(String(need), x, y + size * 0.07);
      return;
    }
    g.fillStyle = chalk;
    g.fillText(String(need), x, y + size * 0.07);
    if (has > need) {
      g.strokeStyle = '#ff5a3c';
      g.lineWidth = Math.max(2, r * 0.14);
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x - r * 0.85, y + r * 0.6);
      g.lineTo(x + r * 0.85, y - r * 0.6);
      g.stroke();
    }
  }

  private piece(i: number, since: number | null) {
    const { g } = this;
    const pose = this.poses[i] as Pose;
    const sprite = this.sprites[i];
    if (!sprite) return;
    const size = sprite.size * pose.cell;
    const shake = this.shakes.get(i);
    const sx =
      shake === undefined
        ? 0
        : Math.sin((this.clock - shake) * 48) * 4 * (1 - clamp((this.clock - shake) / 0.35));
    const flat = this.fixed.includes(i) || since !== null;
    // Laid for good it is knocked down level with the floor.
    const knock = since === null ? (flat ? 1 : 0) : clamp(since / KNOCK);
    const thick = pose.cell * 0.085 * (1 - knock);
    const up = since !== null ? Math.sin(knock * Math.PI) * 3 : 0;
    const put = (image: HTMLCanvasElement, dx: number, dy: number, alpha = 1) => {
      g.save();
      g.globalAlpha = alpha;
      g.translate(pose.x + sx + dx, pose.y + dy);
      g.rotate((pose.turn * Math.PI) / 2);
      g.drawImage(image, -size / 2, -size / 2, size, size);
      g.restore();
    };
    // The face lies right on its cells, so that a piece is where it is touched: the edge shows below
    // it, and only the shadow tells that it is lifted.
    if (knock < 1 || up > 0) {
      const far = thick + up + pose.lift * pose.cell * 0.16;
      put(sprite.shadow, far * 0.35, far * 1.5, 0.62 - pose.lift * 0.2);
      for (let k = thick; k > 0; k -= 1) put(sprite.edge, 0, k - up);
    }
    put(sprite.face, 0, -up);
  }

  private finish(since: number) {
    const { g, px, level } = this;
    const { floor, cell } = this.layout;
    const order = this.order();
    const plain = tile('tron', null, cell * px);
    order.forEach((at, k) => {
      const t = clamp((since - KNOCK - k * FILL_EACH) / FILL_DROP);
      if (t <= 0) return;
      const s = cell * (1 + (1 - ease(t)) * 0.45);
      const x = floor.x + ((at % level.width) + 0.5) * cell;
      const y = floor.y + (Math.floor(at / level.width) + 0.5) * cell;
      g.globalAlpha = clamp(t * 3);
      g.drawImage(plain, x - s / 2, y - s / 2, s, s);
      g.globalAlpha = 1;
    });
    if (this.low) return;
    const t = (since - KNOCK - order.length * FILL_EACH - FILL_DROP * 0.5) / SHINE;
    if (t <= 0 || t >= 1) return;
    g.save();
    g.beginPath();
    level.board.forEach((c, i) => {
      if (c !== 'hole')
        g.rect(
          floor.x + (i % level.width) * cell,
          floor.y + Math.floor(i / level.width) * cell,
          cell,
          cell,
        );
    });
    g.clip();
    const across = floor.w + floor.h;
    const at = -0.25 + ease(t) * 1.5;
    const gleam = g.createLinearGradient(
      floor.x + (at - 0.2) * across * 0.7,
      floor.y + (at - 0.2) * across * 0.3,
      floor.x + (at + 0.2) * across * 0.7,
      floor.y + (at + 0.2) * across * 0.3,
    );
    gleam.addColorStop(0, 'rgb(255 255 255 / 0)');
    gleam.addColorStop(0.5, 'rgb(255 252 240 / 0.6)');
    gleam.addColorStop(1, 'rgb(255 255 255 / 0)');
    g.fillStyle = gleam;
    g.fillRect(floor.x, floor.y, floor.w, floor.h);
    g.restore();
  }

  /** A hand shows the first move of all, and the first turn. */
  private teach() {
    const { g } = this;
    const { floor, cell } = this.layout;
    const t = (this.clock % 2.6) / 2.6;
    const from = this.poses[0] as Pose;
    const pointAt = (x: number, y: number, press: number, alpha: number) => {
      g.save();
      g.globalAlpha = alpha;
      g.translate(x, y + (1 - press) * 10);
      const s = Math.max(34, cell * 0.62);
      g.scale(s, s);
      hand(g);
      g.restore();
    };
    if (this.lesson === 'turn') {
      const slot = this.layout.slots[0] as Layout['slots'][number];
      const press = t > 0.4 && t < 0.55 ? 1 : 0;
      pointAt(slot.x + slot.w / 2, slot.y + slot.h / 2, press, 1);
      if (t > 0.42 && t < 0.75) {
        const k = (t - 0.42) / 0.33;
        g.strokeStyle = `rgb(255 246 228 / ${1 - k})`;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(slot.x + slot.w / 2, slot.y + slot.h / 2, 8 + k * 26, 0, 6.3);
        g.stroke();
      }
      return;
    }
    const it = this.level.pieces[0] as Level['pieces'][number];
    const [w, h] = boxOf(it.shape, it.home[2]);
    const to = {
      x: floor.x + (it.home[0] + w / 2) * cell,
      y: floor.y + (it.home[1] + h / 2) * cell,
    };
    const k = ease(clamp((t - 0.2) / 0.5));
    const x = from.x + (to.x - from.x) * k;
    const y = from.y + (to.y - from.y) * k;
    const alpha = t < 0.1 ? t * 10 : t > 0.85 ? clamp((1 - t) / 0.15) : 1;
    const sprite = this.sprites[0];
    if (sprite && t > 0.15) {
      const c = from.cell + (cell - from.cell) * k;
      const size = sprite.size * c;
      g.save();
      g.globalAlpha = 0.6 * alpha;
      g.translate(x, y);
      g.rotate(((this.turns[0] ?? 0) * Math.PI) / 2);
      g.drawImage(sprite.face, -size / 2, -size / 2, size, size);
      g.restore();
    }
    pointAt(x, y, t > 0.15 && t < 0.8 ? 1 : 0, alpha);
  }
}
