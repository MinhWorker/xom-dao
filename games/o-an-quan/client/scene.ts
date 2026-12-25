/**
 * The picture: the yard is painted once per window size, and over it go the marks, the shadows
 * and every stone. Each stone is one thing that lives through the whole Match and moves on a track
 * of keys, all of which are laid when a move starts; nothing is drawn while nothing moves.
 */
import type { State } from '../server/game/model.js';
import { YOUNG_UNDER } from '../server/game/model.js';
import { dropTime, PACE } from '../server/game/pace.js';
import type { Step } from '../server/game/rules.js';
import {
  type Canvas,
  canvasOf,
  halfRound,
  LOOKS,
  MARGIN,
  paintPebble,
  paintQuan,
  paintShadow,
  paintYard,
} from './art.js';
import {
  centre,
  type Layout,
  layOut,
  PILE_SCALE,
  type Point,
  pileSpot,
  placeAt,
  placeOf,
  type Rect,
  spot,
  squareOf,
} from './layout.js';
import { endOf, type Key, type Pose, poseAt } from './motion.js';

interface Stone {
  quan: boolean;
  look: number;
  /** A square of the board, or -1 and -2 for the leaves of players[0] and players[1]. */
  on: number;
  slot: number;
  track: Key[] | null;
}

/** What happens on the way, for sounds, numbers and dust. */
export type Cue =
  | { kind: 'lift'; square: number; n: number }
  | { kind: 'drop'; square: number; n: number }
  | { kind: 'take'; square: number; points: number; quan: boolean }
  | { kind: 'deal' };

export interface Marks {
  /** Squares that may be sown. */
  open: number[];
  picked: number | null;
  /** The square the last move started from. */
  last: number | null;
}

interface Puff extends Point {
  t: number;
  dx: number;
  dy: number;
  r: number;
  gold: boolean;
}

const leafOf = (side: 0 | 1) => (side ? -2 : -1);
/** In the hand, or not placed yet. */
const NOWHERE = 99;
const PUFF_MS = 620;
const CHALK = '255 250 236';

export class YardView {
  private readonly ctx: CanvasRenderingContext2D;
  private yard: Canvas | null = null;
  private pebbles: Canvas[] = [];
  private quans: Canvas[] = [];
  private shadow: Canvas | null = null;
  private layout: Layout = layOut({ x: 0, y: 0, width: 700, height: 220 });
  /** The viewer's leaf, then the other player's. */
  private leaves: Rect[] = [];
  private window = { width: 1, height: 1 };
  private dpr = 1;
  private low = false;
  /** How much higher than wide stones are drawn, to stand up in a picture that is tilted. */
  upright = 1;
  private side: 0 | 1 = 0;
  private stones: Stone[] = [];
  /** The numbers beside the squares, which follow the stones as they land. */
  private counts: number[] = [];
  private young = false;
  private numbers = true;
  private marks: Marks = { open: [], picked: null, last: null };
  private puffs: Puff[] = [];
  private frame = 0;
  private timers: number[] = [];
  /** Ends the wait for the move under way when the board is drawn anew. */
  private cut: (() => void) | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  }

  setGraphics(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    this.repaint();
  }

  setNumbers(numbers: boolean) {
    this.numbers = numbers;
    this.wake();
  }

  resize(width: number, height: number, region: Rect, leaves: [Rect, Rect]) {
    this.window = { width, height };
    this.layout = layOut(region);
    this.leaves = leaves;
    this.repaint();
  }

  private repaint() {
    const { width, height } = this.window;
    const dpr = Math.min(window.devicePixelRatio || 1, this.low ? 1.5 : 2.5);
    this.dpr = dpr;
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    const [yard, ctx] = canvasOf(width * dpr, height * dpr);
    ctx.scale(dpr, dpr);
    paintYard(ctx, { width, height, layout: this.layout, leaves: this.leaves, low: this.low });
    this.yard = yard;
    const r = this.layout.stone * dpr;
    this.pebbles = Array.from({ length: LOOKS }, (_, look) => paintPebble(r, look));
    this.quans = [paintQuan(this.layout.quan * dpr, 0), paintQuan(this.layout.quan * dpr, 1)];
    this.shadow = paintShadow(48);
    this.wake();
  }

  /** Shows `state` at once, seen from `side`. */
  show(state: State, side: 0 | 1) {
    this.stop();
    this.side = side;
    this.stones = [];
    this.puffs = [];
    this.settle(state);
  }

  /** Makes the stones on the ground those of `state`, moving as few as can be. */
  settle(state: State) {
    const { board, taken } = state;
    const want = new Map<number, number>(board.dan.map((n, square) => [square, n]));
    for (const side of [0, 1] as const) want.set(leafOf(side), pebblesOf(state, side));
    const loose = this.stones.filter((stone) => !stone.quan && !want.has(stone.on));
    for (const [on, n] of want) loose.push(...this.on(on, false).slice(n));
    for (const stone of loose) stone.on = NOWHERE;
    for (const [on, n] of want) {
      for (let have = this.on(on, false).length; have < n; have++) {
        const stone = loose.pop() ?? this.add(false);
        stone.slot = this.free(on);
        stone.on = on;
      }
    }
    this.stones = this.stones.filter((stone) => !loose.includes(stone));
    for (const square of [5, 11]) {
      const look = square === 5 ? 0 : 1;
      let stone = this.stones.find((s) => s.quan && s.look === look);
      if (board.quan.includes(square)) {
        stone ??= this.add(true);
        [stone.look, stone.on, stone.slot] = [look, square, 0];
      } else if (!stone || stone.on >= 0) {
        // Who has it is told by the totals only when the Match is joined halfway.
        const side = ([0, 1] as const).find((i) => this.on(leafOf(i), true).length < taken[i].quan);
        if (stone) stone.on = NOWHERE;
        if (side === undefined) continue;
        stone ??= this.add(true);
        stone.look = look;
        stone.slot = this.free(leafOf(side), true);
        stone.on = leafOf(side);
      }
    }
    for (const stone of this.stones) stone.track = null;
    this.counts = [...board.dan];
    this.young = !state.young;
    this.wake();
  }

  private add(quan: boolean): Stone {
    const look = quan ? 0 : (this.stones.length * 7) % LOOKS;
    const stone: Stone = { quan, look, on: NOWHERE, slot: 0, track: null };
    this.stones.push(stone);
    return stone;
  }

  private on(where: number, quan: boolean) {
    return this.stones
      .filter((s) => s.on === where && s.quan === quan)
      .sort((a, b) => a.slot - b.slot);
  }

  private home({ on, slot, quan }: Stone): Pose {
    const { layout } = this;
    if (on < 0) {
      const leaf = this.leaves[on === leafOf(this.side) ? 0 : 1];
      if (!leaf) return { x: -99, y: -99, h: 0, size: PILE_SCALE };
      return { ...pileSpot(leaf, layout, slot, quan), h: 0, size: PILE_SCALE };
    }
    const place = placeOf(on, this.side);
    if (quan) return { ...centre(layout, place), h: 0, size: 1 };
    return { ...spot(layout, place, slot), size: 1 };
  }

  /** The first free slot of a place. */
  private free(where: number, quan = false) {
    const used = new Set(this.on(where, quan).map((s) => s.slot));
    let slot = 0;
    while (used.has(slot)) slot++;
    return slot;
  }

  setMarks(marks: Marks) {
    this.marks = marks;
    this.wake();
  }

  /**
   * Plays a move: `steps` as the rules told them, then the stones dealt to an empty row, or those
   * gathered at the end. Settles once it is over, or at once when the board is drawn anew.
   */
  async play(before: State, after: State, steps: readonly Step[], cue: (cue: Cue) => void) {
    this.stop();
    this.settle(before);
    const now = performance.now();
    const side = before.turn;
    let t = now + 40;
    let hand: Stone[] = [];
    let dropped = 0;
    const lift = this.layout.stone * 3.4;
    /** Where the nth stone of the hand is held over a square. */
    const held = (n: number, square: number): Pose => {
      const mid = centre(this.layout, placeOf(square, this.side));
      const out = Math.sqrt(n + 0.3) * this.layout.stone * 0.72;
      return {
        x: mid.x + Math.cos(n * 2.4) * out,
        y: mid.y + Math.sin(n * 2.4) * out * 0.8,
        h: lift + (n % 3) * this.layout.stone * 0.35,
        size: 1.06,
      };
    };
    const go = (stone: Stone, start: number, key: Key) => {
      stone.track ??= [{ ...this.home(stone), t: start, by: 'glide' }];
      const track = stone.track;
      if (endOf(track) < start)
        track.push({ ...(track[track.length - 1] as Key), t: start, by: 'glide' });
      track.push(key);
    };
    const land = (stone: Stone, on: number, slot: number) => {
      stone.on = on;
      stone.slot = slot;
      return this.home(stone);
    };
    for (const step of steps) {
      if (step.kind === 'lift') {
        hand = this.on(step.at, false);
        const end = t + PACE.lift;
        for (const [i, stone] of hand.entries())
          go(stone, t, { ...held(i, step.at), t: end, by: 'glide' });
        for (const stone of hand) stone.on = NOWHERE;
        this.at(t, () => {
          this.counts[step.at] = 0;
          cue({ kind: 'lift', square: step.at, n: step.n });
        });
        t = end;
      } else if (step.kind === 'drop') {
        const dt = dropTime(dropped);
        const over = t + dt * 0.55;
        const n = dropped++;
        const stone = hand.pop();
        for (const [i, other] of hand.entries())
          go(other, t, { ...held(i, step.at), t: over, by: 'glide' });
        if (stone) {
          const last = held(hand.length, step.at);
          go(stone, t, { ...last, t: over, by: 'glide' });
          const slot = this.free(step.at);
          go(stone, over, { ...land(stone, step.at, slot), t: over + 260, by: 'fall' });
        }
        this.at(over + 150, () => {
          this.counts[step.at] = (this.counts[step.at] ?? 0) + 1;
          cue({ kind: 'drop', square: step.at, n });
        });
        t += dt;
      } else {
        t += 140;
        const prey = [...this.on(step.at, true), ...this.on(step.at, false)];
        const each = Math.min(28, 260 / Math.max(1, prey.length));
        for (const [i, stone] of prey.entries()) {
          const start = t + i * each;
          const slot = this.free(leafOf(side), stone.quan);
          const from = this.home(stone);
          stone.track ??= [{ ...from, t: start, by: 'glide' }];
          go(stone, start, {
            ...land(stone, leafOf(side), slot),
            t: start + PACE.take - 200,
            by: 'fly',
            arc: this.layout.ch * (stone.quan ? 0.75 : 0.5),
          });
        }
        this.at(t, () => {
          this.counts[step.at] = 0;
          this.dust(step.at, step.quan);
          cue({
            kind: 'take',
            square: step.at,
            points: step.dan + (step.quan ? 10 : 0),
            quan: step.quan,
          });
        });
        t += PACE.take - 140;
      }
    }
    if (steps.some((step) => step.kind === 'take')) t += 180;
    t += 60;
    const dealt = after.last?.dealt ?? null;
    if (dealt !== null) this.deal(t, dealt, go, land, cue);
    else if (after.phase === 'over') this.gather(t, go, land, cue);
    const end = Math.max(t, ...this.stones.map((s) => (s.track ? endOf(s.track) : 0)));
    this.wake();
    await new Promise<void>((done) => {
      this.cut = done;
      this.at(end + 20, done);
    });
    this.cut = null;
  }

  /** The owner of an empty row puts a stone in each square, borrowed ones from the other leaf. */
  private deal(
    t: number,
    side: 0 | 1,
    go: (stone: Stone, start: number, key: Key) => void,
    land: (stone: Stone, on: number, slot: number) => Pose,
    cue: (cue: Cue) => void,
  ) {
    for (let i = 0; i < 5; i++) {
      const square = side * 6 + i;
      const stone =
        this.on(leafOf(side), false).pop() ??
        this.on(leafOf(side ? 0 : 1), false).pop() ??
        this.add(false);
      if (stone.on === NOWHERE) stone.on = leafOf(side);
      const start = t + i * 60;
      const arc = this.layout.ch * 0.45;
      stone.track ??= [{ ...this.home(stone), t: start, by: 'glide' }];
      go(stone, start, { ...land(stone, square, 0), t: start + 280, by: 'fly', arc });
      this.at(start + 280, () => {
        this.counts[square] = 1;
        cue({ kind: 'drop', square, n: i });
      });
    }
    this.at(t, () => cue({ kind: 'deal' }));
  }

  /** At the end each player takes the stones left on their own row. */
  private gather(
    t: number,
    go: (stone: Stone, start: number, key: Key) => void,
    land: (stone: Stone, on: number, slot: number) => Pose,
    cue: (cue: Cue) => void,
  ) {
    let moved = 0;
    for (const side of [0, 1] as const) {
      for (let i = 0; i < 5; i++) {
        const square = side * 6 + i;
        const prey = this.on(square, false);
        if (!prey.length) continue;
        const start = t + i * 110;
        for (const [k, stone] of prey.entries()) {
          const slot = this.free(leafOf(side));
          const arc = this.layout.ch * 0.4;
          stone.track ??= [{ ...this.home(stone), t: start, by: 'glide' }];
          const key = land(stone, leafOf(side), slot);
          go(stone, start + k * 18, { ...key, t: start + k * 18 + 420, by: 'fly', arc });
        }
        this.at(start, () => {
          this.counts[square] = 0;
          cue({ kind: 'lift', square, n: moved++ });
        });
      }
    }
  }

  private at(t: number, run: () => void) {
    this.timers.push(
      window.setTimeout(
        () => {
          run();
          this.wake();
        },
        Math.max(0, t - performance.now()),
      ),
    );
  }

  private stop() {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers = [];
    this.cut?.();
    this.cut = null;
  }

  private dust(square: number, gold: boolean) {
    if (this.low) return;
    const mid = centre(this.layout, placeOf(square, this.side));
    const now = performance.now();
    for (let i = 0; i < (gold ? 30 : 12); i++) {
      const a = Math.random() * Math.PI * 2;
      const far = this.layout.ch * (0.2 + Math.random() * (gold ? 0.7 : 0.35));
      this.puffs.push({
        ...mid,
        t: now + Math.random() * 80,
        dx: Math.cos(a) * far,
        dy: Math.sin(a) * far * 0.8,
        r: this.layout.stone * (gold ? 0.12 + Math.random() * 0.2 : 0.25 + Math.random() * 0.4),
        gold: gold && Math.random() < 0.75,
      });
    }
  }

  /** Draws the next frame, and more while something moves. */
  private wake() {
    if (this.frame) return;
    this.frame = requestAnimationFrame((now) => {
      this.frame = 0;
      this.draw(now);
      const moving = this.stones.some((s) => s.track && endOf(s.track) > now);
      if (moving || this.puffs.length) this.wake();
    });
  }

  /** Traces the edge of a square, a little inside its lines. */
  private trace(square: number, inset: number) {
    const { ctx, layout } = this;
    const place = placeOf(square, this.side);
    ctx.beginPath();
    if (place === 5 || place === 11) {
      for (const [x, y] of halfRound(layout, place === 5, inset)) ctx.lineTo(x, y);
      ctx.closePath();
      return;
    }
    const mid = centre(layout, place);
    const { cw, ch } = layout;
    ctx.roundRect(
      mid.x - cw / 2 + inset,
      mid.y - ch / 2 + inset,
      cw - inset * 2,
      ch - inset * 2,
      6,
    );
  }

  draw(now: number) {
    const { ctx, dpr, layout, marks } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.yard) ctx.drawImage(this.yard, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (marks.last !== null) {
      this.trace(marks.last, layout.ch * 0.06);
      ctx.fillStyle = 'rgb(40 12 6 / 0.2)';
      ctx.fill();
    }
    for (const square of marks.open) {
      const picked = square === marks.picked;
      this.trace(square, layout.ch * 0.06);
      ctx.fillStyle = picked ? 'rgb(255 214 110 / 0.42)' : 'rgb(255 226 150 / 0.16)';
      ctx.fill();
      ctx.strokeStyle = picked ? '#ffe08a' : 'rgb(255 226 150 / 0.5)';
      ctx.lineWidth = picked ? 3 : 1.5;
      ctx.stroke();
    }
    if (this.numbers) this.drawCounts();

    const poses = this.stones.map((stone) => {
      const pose = stone.track ? poseAt(stone.track, now) : this.home(stone);
      const lifted = stone.on === marks.picked && !stone.track && !stone.quan;
      return { stone, pose: lifted ? { ...pose, h: pose.h + layout.stone * 0.7 } : pose };
    });
    for (const { stone, pose } of poses) {
      const r = (stone.quan ? layout.quan : layout.stone) * pose.size;
      const size = r * (3.1 + pose.h / (layout.stone * 9));
      ctx.globalAlpha = Math.max(0.35, 1 - pose.h / (layout.stone * 11));
      const shift = r * 0.24 + pose.h * 0.42;
      if (this.shadow)
        ctx.drawImage(
          this.shadow,
          pose.x + shift - size / 2,
          pose.y + shift - size / 2,
          size,
          size,
        );
    }
    ctx.globalAlpha = 1;
    poses.sort((a, b) => Math.round((a.pose.h - b.pose.h) / 2) || a.pose.y - b.pose.y);
    for (const { stone, pose } of poses) {
      const sprite = stone.quan ? this.quans[stone.look] : this.pebbles[stone.look];
      if (!sprite) continue;
      const r = (stone.quan ? layout.quan : layout.stone) * pose.size;
      const size = r * MARGIN * 2;
      const high = size * this.upright;
      ctx.drawImage(
        sprite,
        pose.x - size / 2,
        pose.y - pose.h * 0.55 + size / 2 - high,
        size,
        high,
      );
    }
    this.puffs = this.puffs.filter((puff) => now - puff.t < PUFF_MS);
    for (const puff of this.puffs) {
      const p = Math.max(0, (now - puff.t) / PUFF_MS);
      const out = 1 - (1 - p) ** 3;
      ctx.globalAlpha = (1 - p) * (puff.gold ? 1 : 0.45);
      ctx.fillStyle = puff.gold ? '#ffd873' : `rgb(${CHALK})`;
      ctx.beginPath();
      ctx.arc(
        puff.x + puff.dx * out,
        puff.y + puff.dy * out,
        puff.r * (puff.gold ? 1 - p * 0.5 : 1 + p),
        0,
        7,
      );
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** How many stones each square has, in chalk at its outer edge. */
  private drawCounts() {
    const { ctx, layout } = this;
    const { board, cw, ch } = layout;
    const size = Math.max(12, Math.min(26, ch * 0.17));
    ctx.font = `800 ${size}px "Be Vietnam Pro", system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    for (let square = 0; square < 12; square++) {
      const place = placeOf(square, this.side);
      const n = this.counts[square] ?? 0;
      const quan = place === 5 || place === 11;
      const here = quan && this.stones.some((s) => s.quan && s.on === square && !s.track);
      if (!n && !here) continue;
      let text = String(n);
      let [x, y] = [0, 0];
      if (quan) {
        const young = here && this.young && n < YOUNG_UNDER;
        if (young) text = `non ${n}/${YOUNG_UNDER}`;
        ctx.textAlign = 'center';
        x = place === 5 ? board.x + cw * 6.36 : board.x + cw * 0.64;
        y = board.y + ch * 2 - ch * 0.2;
      } else {
        const mid = centre(layout, place);
        ctx.textAlign = 'right';
        x = mid.x + cw * 0.44;
        y = mid.y + (place < 5 ? 1 : -1) * (ch * 0.47 - size * 0.62);
      }
      ctx.strokeStyle = 'rgb(70 26 14 / 0.75)';
      ctx.lineWidth = size * 0.26;
      ctx.strokeText(text, x, y);
      ctx.fillStyle = `rgb(${CHALK})`;
      ctx.fillText(text, x, y);
    }
  }

  /** The square at a point of the window, or null. */
  squareAt(x: number, y: number) {
    const place = placeAt(this.layout, { x, y });
    return place === null ? null : squareOf(place, this.side);
  }

  /** The middle of a square on screen, and the board's sizes. */
  whereIs(square: number) {
    const { cw, ch, board } = this.layout;
    return { ...centre(this.layout, placeOf(square, this.side)), cw, ch, board };
  }
}

/** How many of a player's taken stones lie on their leaf: what the other owes them is missing. */
export function pebblesOf({ taken }: State, side: 0 | 1) {
  const mine = taken[side].dan;
  const theirs = taken[side ? 0 : 1].dan;
  return Math.max(0, mine + Math.min(0, theirs));
}
