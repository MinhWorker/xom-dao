/**
 * Draws the board in a full-window canvas. What never moves (the table, the board, the trays) is
 * painted once per window size into a picture; each frame is a list of sprites over it, compared with
 * the last frame's list so that only the places that changed are painted again, and nothing at all
 * while nothing moves.
 */
import type { State } from '../server/game/model.js';
import { Particles } from './fx.js';
import { type Box, meets, merge, traySpots, trayStep } from './layout.js';
import {
  carry,
  clamp,
  drop,
  ease,
  easeOut,
  felled,
  hop,
  knocked,
  leap,
  mix,
  moveMs,
  type Spot,
  spring,
} from './motion.js';
import { checkers, lost } from './present.js';
import {
  BOARD,
  CUP,
  type Cut,
  column,
  DEPTH,
  FALL,
  FALL_FRAMES,
  PIECE,
  RISE,
  row,
  SHADOW,
  type Sprites,
  surface,
  TUMBLE,
  TUMBLE_FRAMES,
} from './sprites.js';

/** The end: how long after the last move lands the felled king and the cheers take. */
export const END_MS = 2700;
const SETUP_MS = 420;
const FLY_MS = 620;
const FALL_MS = 1000;
/** A king startles, and the light of the check runs to him. */
const ALARM_MS = 520;
const HINT_MS = 190;
const FAR = 7;

/** A move as the board plays it. */
export interface Move {
  piece: string;
  from: number;
  to: number;
  /** What a pawn became. */
  became?: string;
  rook?: { from: number; to: number; piece: string };
  taken?: { at: number; piece: string };
}

/** What the page decides and the board shows. */
export interface Scene {
  state: State | null;
  /** True when Black sits at the bottom. */
  flipped: boolean;
  picked: number | null;
  targets: Set<number>;
  hints: boolean;
  /** A piece in the hand, its foot at a window position (CSS pixels). */
  drag: { from: number; x: number; y: number } | null;
  /** A pawn about to become something, on its way from here to there. */
  promo: { from: number; to: number } | null;
}

/** Sounds and shakes that go with what is seen: called when a move is played, with the milliseconds
 * from now at which each thing happens. */
export type Cue = 'slide' | 'land' | 'jump' | 'capture' | 'castle' | 'promote' | 'tray' | 'setup';

interface Place {
  /** Sizes in canvas pixels. */
  step: number;
  cx: number;
  cy: number;
  trays: { mine: Box; theirs: Box };
  /** Bare table beside the board, for the cup. */
  spare: Box;
}

interface Point {
  x: number;
  y: number;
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

/** Something on its way: from `start` to `end` it draws instead of the piece at rest on `square` (or
 * in the tray's `slot`). */
interface Track {
  start: number;
  end: number;
  square?: number;
  slot?: string;
  draw: (now: number, items: Item[]) => void;
  /** Called once when it is over. */
  landed?: (now: number) => void;
}

const centre = (square: number, flipped: boolean): Spot => {
  const col = square & 7;
  const line = square >> 3;
  return { x: (flipped ? 7 - col : col) - 3.5, y: 0, z: (flipped ? 7 - line : line) - 3.5 };
};

export class BoardView {
  private readonly ctx: CanvasRenderingContext2D;
  private place: Place | null = null;
  private cut: Cut | null = null;
  private small: Cut | null = null;
  private still: HTMLCanvasElement | null = null;
  private stillFor = '';
  private ratio = 1;
  private tracks: Track[] = [];
  private shown = new Map<string, Item>();
  private all = true;
  private low = false;
  private readonly bits = new Particles();
  private hintsAt = 0;
  private hintsFor = '';
  private pickedAt = 0;
  private pickedFor: number | null = null;
  /** When the king was put in check; the light on his square stays. */
  private alarm: { at: number; king: number } | null = null;
  /** The felled king's square, once he lies there. */
  private lying: number | null = null;
  private light: HTMLCanvasElement | null = null;
  /** Where each taken piece last stood in its tray. */
  private readonly kept = new Map<string, Point>();

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly sprites: Sprites,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false }) as CanvasRenderingContext2D;
  }

  setGraphics(low: boolean) {
    if (this.low === low) return;
    this.low = low;
    this.place = null;
  }

  /** Lays the board out: a square's size and the board's middle in CSS pixels, and the trays. */
  resize(
    width: number,
    height: number,
    square: number,
    x: number,
    y: number,
    trays: Place['trays'],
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
      step: square * ratio,
      cx: Math.round(x * ratio),
      cy: Math.round(y * ratio),
      trays: { mine: px(trays.mine), theirs: px(trays.theirs) },
      spare: px(spare),
    };
    const [w, h] = [Math.round(width * ratio), Math.round(height * ratio)];
    if (
      this.canvas.width === w &&
      this.canvas.height === h &&
      JSON.stringify(place) === JSON.stringify(this.place)
    )
      return;
    this.ratio = ratio;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    if (this.cut?.step !== place.step) this.cut = this.sprites.cut(place.step);
    const tray = trayStep(place.trays.mine);
    if (this.small?.step !== tray) this.small = this.sprites.cut(tray);
    this.place = place;
    this.stillFor = '';
    this.kept.clear();
  }

  /** Paints what stands still again (a font has loaded). */
  repaint() {
    this.stillFor = '';
  }

  /** A square's middle on the page (CSS pixels), `y` squares above the wood. */
  onPage(square: number, flipped: boolean, y = 0) {
    if (!this.place) return { x: 0, y: 0 };
    const spot = centre(square, flipped);
    const at = this.screen({ ...spot, y });
    return { x: at.x / this.ratio, y: at.y / this.ratio };
  }

  /** A square's size on the page, in CSS pixels. */
  get square() {
    return (this.place?.step ?? 0) / this.ratio;
  }

  /** The square whose wood is under a page position, or `null`. */
  squareAt(px: number, py: number, flipped: boolean): number | null {
    if (!this.place) return null;
    const { step, cx, cy } = this.place;
    const col = Math.floor((px * this.ratio - cx) / step + 4);
    const line = Math.floor((py * this.ratio - cy) / (step * DEPTH) + 4);
    if (col < 0 || line < 0 || col > 7 || line > 7) return null;
    return flipped ? (7 - line) * 8 + (7 - col) : line * 8 + col;
  }

  /** The squares a press at a page position may mean, the likeliest first: the square whose wood is
   * there, and every piece seen there (a crown covers the square behind). What counts is how near the
   * press is to the middle of what one sees on each. */
  squaresAt(px: number, py: number, state: State, flipped: boolean): number[] {
    if (!this.place) return [];
    const { step, cx, cy } = this.place;
    const x = (px * this.ratio - cx) / step;
    const y = (py * this.ratio - cy) / step;
    const wood = this.squareAt(px, py, flipped);
    const found: { square: number; far: number }[] = [];
    for (let i = 0; i < 64; i++) {
      const piece = state.board[i] as string;
      const at = centre(i, flipped);
      const [dx, dy] = [x - at.x, y - at.z * DEPTH];
      if (i !== wood && (piece === '.' || !this.sprites.covers(piece, dx, dy))) continue;
      found.push({ square: i, far: Math.hypot(dx, dy + (MIDDLE[piece.toLowerCase()] ?? 0)) });
    }
    return found.sort((a, b) => a.far - b.far).map((f) => f.square);
  }

  private screen(spot: Spot) {
    const { step, cx, cy } = this.place as Place;
    return { x: cx + spot.x * step, y: cy + (spot.z * DEPTH - spot.y * RISE) * step };
  }

  // ---- What happens ------------------------------------------------------------------------

  /** Forgets everything on its way: the next frame shows the state as it is. */
  settle() {
    this.tracks = [];
    this.bits.clear();
    this.alarm = null;
    this.lying = null;
    this.kept.clear();
  }

  get busy() {
    return this.tracks.length > 0 || this.bits.busy;
  }

  /** The pieces of a new Match drop onto their squares, the middle files first. */
  setup(state: State, flipped: boolean, now: number) {
    this.settle();
    let last = 0;
    for (let i = 0; i < 64; i++) {
      const piece = state.board[i] as string;
      if (piece === '.') continue;
      const to = centre(i, flipped);
      const delay = (Math.abs(to.x) - 0.5) * 62 + (3.5 - Math.abs(to.z)) * 90 + (to.z < 0 ? 40 : 0);
      last = Math.max(last, delay);
      this.track({
        start: now,
        end: now + delay + SETUP_MS,
        square: i,
        draw: (t, items) => {
          const k = (t - now - delay) / SETUP_MS;
          if (k <= 0) return;
          this.stand(items, `s${i}`, piece, { ...to, y: drop(k) * 1.5 }, { alpha: clamp(k * 4) });
        },
      });
    }
    return last + SETUP_MS;
  }

  /** Plays a move from `from` (where the piece is now, when it was in the hand). Returns when it
   * lands, in milliseconds from now. */
  play(
    move: Move,
    after: State,
    flipped: boolean,
    now: number,
    hand: Spot | null,
    cue: (cue: Cue, delay: number) => void,
  ) {
    this.finish([move.from, move.to, move.taken?.at, move.rook?.from, move.rook?.to]);
    this.alarm = null;
    const kind = move.piece.toLowerCase();
    const from = hand ?? centre(move.from, flipped);
    const to = centre(move.to, flipped);
    const ms = hand ? 130 : moveMs(kind, from, to);
    const land = now + ms;
    this.track({
      start: now,
      end: land,
      square: move.to,
      draw: (t, items) => {
        const k = clamp((t - now) / ms);
        const spot = hand
          ? {
              x: mix(from.x, to.x, easeOut(k)),
              y: from.y * (1 - k * k),
              z: mix(from.z, to.z, easeOut(k)),
            }
          : carry(kind, from, to, k);
        this.stand(items, 'mover', move.piece, spot);
      },
      landed: (t) => {
        const at = this.screen(to);
        const heavy = move.taken ? 1.25 : kind === 'n' && !hand ? 1 : 0.55;
        if (!this.low) this.bits.dust(at.x, at.y, (this.place as Place).step, t, heavy);
        if (move.taken || (kind === 'n' && !hand)) this.jolt(after, move.to, flipped, t);
        if (move.became) this.become(move.piece, move.became, move.to, flipped, t);
      },
    });
    if (!hand) cue(kind === 'n' ? 'jump' : 'slide', 0);
    if (move.taken) this.knock(move.taken, from, after, flipped, land, cue);
    if (move.rook) {
      const { rook } = move;
      const [a, b] = [centre(rook.from, flipped), centre(rook.to, flipped)];
      const start = land - ms * 0.35;
      this.track({
        start: now,
        end: start + 380,
        square: rook.to,
        draw: (t, items) => this.stand(items, 'rook', rook.piece, leap(a, b, (t - start) / 380)),
        landed: (t) => {
          const at = this.screen(b);
          if (!this.low) this.bits.dust(at.x, at.y, (this.place as Place).step, t, 1);
        },
      });
      cue('land', ms - 25);
      cue('castle', ms * 0.65 + 380 - 25);
    } else if (move.became) {
      cue(move.taken ? 'capture' : 'land', ms - 25);
      cue('promote', ms + 40);
    } else cue(move.taken ? 'capture' : 'land', ms - 25);
    return ms + (move.rook ? 250 : 0) + (move.became ? 520 : 0);
  }

  /** The taken piece is struck off the board and lands in its captor's tray. */
  private knock(
    taken: { at: number; piece: string },
    from: Spot,
    after: State,
    flipped: boolean,
    hit: number,
    cue: (cue: Cue, delay: number) => void,
  ) {
    const { piece } = taken;
    const white = piece !== piece.toLowerCase();
    const at = centre(taken.at, flipped);
    const list = lost(after.board, white);
    const index = list.lastIndexOf(piece);
    const slot = this.slotKey(white, piece, list.filter((p) => p === piece).length - 1);
    const home = this.traySpot(white, flipped, list, index);
    const start = this.screen(at);
    const right = home ? home.x >= start.x : at.x >= from.x;
    const now = performance.now();
    this.track({
      start: now,
      end: hit + FLY_MS,
      square: taken.at === after.last?.to ? undefined : taken.at,
      slot,
      draw: (t, items) => {
        if (t < hit) {
          this.stand(items, 'victim', piece, at);
          return;
        }
        const { along, up, turn } = knocked((t - hit) / FLY_MS, right ? 1 : -1);
        const { step } = this.place as Place;
        const tray = this.small?.step ?? step;
        const goal = home ?? { x: start.x + (right ? 5 : -5) * step, y: start.y };
        const scale = mix(step, tray, ease(along));
        const x = mix(start.x, goal.x, along);
        const y = mix(start.y, goal.y, along) - up * step * 1.5;
        this.turning(items, 'victim', piece, x, y, scale, turn);
      },
    });
    cue('tray', hit + FLY_MS - now - 30);
    const spot = this.screen({ ...at, y: 0.5 });
    if (!this.low)
      this.track({
        start: now,
        end: hit,
        draw: () => {},
        landed: (t) => this.bits.sparks(spot.x, spot.y, (this.place as Place).step, t),
      });
  }

  /** The pieces around a hard landing jump a little. */
  private jolt(state: State, around: number, flipped: boolean, now: number) {
    if (this.low) return;
    const middle = centre(around, flipped);
    for (let i = 0; i < 64; i++) {
      const piece = state.board[i] as string;
      if (piece === '.' || i === around || this.tracks.some((t) => t.square === i)) continue;
      const at = centre(i, flipped);
      const far = Math.hypot(at.x - middle.x, at.z - middle.z);
      if (far > 2.3) continue;
      const delay = far * 26;
      this.track({
        start: now,
        end: now + delay + 190,
        square: i,
        draw: (t, items) =>
          this.stand(items, `s${i}`, piece, {
            ...at,
            y: hop((t - now - delay) / 190) * (0.15 - far * 0.045),
          }),
      });
    }
  }

  /** A pawn on the last row sinks into a column of light, and what it became comes down through it. */
  private become(pawn: string, piece: string, square: number, flipped: boolean, now: number) {
    const at = centre(square, flipped);
    const ms = 680;
    this.track({
      start: now,
      end: now + ms,
      square,
      draw: (t, items) => {
        const k = (t - now) / ms;
        if (k < 0.3)
          this.stand(items, 'pawn', pawn, at, { alpha: 1 - k / 0.3, stretch: 1 + k * 1.4 });
        if (k > 0.16) {
          const u = (k - 0.16) / 0.84;
          this.stand(
            items,
            `s${square}`,
            piece,
            { ...at, y: drop(u) * 1.7 },
            { alpha: clamp(u * 3) },
          );
        }
        this.beam(items, at, k);
      },
      landed: (t) => {
        const spot = this.screen({ ...at, y: 0.3 });
        if (!this.low) {
          this.bits.sparks(spot.x, spot.y, (this.place as Place).step, t, 26);
          this.jolt((this.last ?? {}) as State, square, flipped, t);
        }
      },
    });
  }

  /** The king is in check from `at` ms from now: light runs from each attacker, and he starts. */
  check(state: State, flipped: boolean, now: number, delay: number) {
    const king = state.board.indexOf(state.turn === state.players[0] ? 'K' : 'k');
    if (king < 0) return;
    const start = now + delay;
    const to = centre(king, flipped);
    this.alarm = { at: start, king };
    for (const from of checkers(state.board, king)) {
      const a = centre(from, flipped);
      this.track({
        start: now,
        end: start + ALARM_MS,
        draw: (t, items) => this.ray(items, `ray${from}`, a, to, (t - start) / ALARM_MS),
      });
    }
    const piece = state.board[king] as string;
    this.track({
      start,
      end: start + 330,
      square: king,
      draw: (t, items) => {
        const k = (t - start - 90) / 240;
        const shake = k > 0 && k < 1 ? Math.sin(k * Math.PI * 5) * 0.05 * (1 - k) : 0;
        this.stand(items, `s${king}`, piece, { ...to, x: to.x + shake, y: hop(k) * 0.2 });
      },
    });
  }

  /** The end, `delay` ms from now: the loser's king falls, and the winner's pieces cheer. */
  end(state: State, flipped: boolean, now: number, delay: number, party: boolean) {
    const start = now + delay;
    const winner = state.winner;
    if (!winner) {
      // A draw: the two kings bow to each other.
      for (const king of ['K', 'k']) {
        const i = state.board.indexOf(king);
        const at = centre(i, flipped);
        this.track({
          start,
          end: start + 900,
          square: i,
          draw: (t, items) => {
            const k = (t - start) / 450;
            this.stand(items, `s${i}`, king, { ...at, y: (hop(k) + hop(k - 1) * 0.5) * 0.4 });
          },
        });
      }
      return;
    }
    const white = winner === state.players[0];
    const loser = state.board.indexOf(white ? 'k' : 'K');
    const piece = white ? 'k' : 'K';
    const at = centre(loser, flipped);
    const side = this.fallSide(state, loser, flipped);
    this.track({
      start,
      end: start + FALL_MS,
      square: loser,
      draw: (t, items) => this.felledKing(items, piece, at, felled((t - start) / FALL_MS), side),
      landed: () => {
        this.lying = loser;
      },
    });
    const thud = this.screen({ ...at, x: at.x + side * 0.9 });
    this.track({
      start: now,
      end: start + FALL_MS * 0.74,
      draw: () => {},
      landed: (t) => {
        if (!this.low) this.bits.dust(thud.x, thud.y, (this.place as Place).step, t, 1.5);
      },
    });
    const home = centre(state.board.indexOf(white ? 'K' : 'k'), flipped);
    for (let i = 0; i < 64; i++) {
      const own = state.board[i] as string;
      if (own === '.' || (own !== own.toLowerCase()) !== white) continue;
      const spot = centre(i, flipped);
      const wait = FALL_MS * 0.74 + Math.hypot(spot.x - home.x, spot.z - home.z) * 70;
      this.track({
        start,
        end: start + wait + 720,
        square: i,
        draw: (t, items) => {
          const k = (t - start - wait) / 360;
          this.stand(items, `s${i}`, own, { ...spot, y: hop(k) * 0.42 + hop(k - 1) * 0.26 });
        },
      });
    }
    if (party && !this.low)
      this.track({
        start: now,
        end: start + FALL_MS * 0.8,
        draw: () => {},
        landed: (t) => {
          const { step, cx, cy } = this.place as Place;
          this.bits.papers(cx - 4.4 * step, cy - 4 * step, 8.8 * step, step, t);
        },
      });
  }

  /** Which side of him a king falls to, right (1) or left: where fewer pieces are in the way. */
  private fallSide(state: State, king: number, flipped: boolean) {
    const at = centre(king, flipped);
    const crowd = (side: number) => {
      let n = at.x + side * 1.4 > 3.9 || at.x + side * 1.4 < -3.9 ? 1.5 : 0;
      for (let i = 0; i < 64; i++) {
        if (state.board[i] === '.') continue;
        const spot = centre(i, flipped);
        if (spot.x === at.x + side && (spot.z === at.z || spot.z === at.z + 1))
          n += spot.z === at.z ? 1.2 : 1;
      }
      return n;
    };
    return crowd(-1) < crowd(1) ? -1 : 1;
  }

  /** Shows the end as it stays: the loser's king on his side. */
  ended(state: State) {
    if (state.winner)
      this.lying = state.board.indexOf(state.winner === state.players[0] ? 'k' : 'K');
  }

  /** A piece the hand let go of (or the server refused) glides back to its square. */
  back(piece: string, square: number, from: Spot, flipped: boolean, now: number) {
    const to = centre(square, flipped);
    this.track({
      start: now,
      end: now + 190,
      square,
      draw: (t, items) => {
        const k = easeOut((t - now) / 190);
        this.stand(items, `s${square}`, piece, {
          x: mix(from.x, to.x, k),
          y: mix(from.y, 0, k),
          z: mix(from.z, to.z, k),
        });
      },
    });
  }

  /** Where a dragged piece is on the board. */
  handSpot(drag: { x: number; y: number }): Spot {
    const { step, cx, cy } = this.place as Place;
    const y = 0.32;
    return {
      x: (drag.x * this.ratio - cx) / step,
      y,
      z: (drag.y * this.ratio - cy) / (step * DEPTH),
    };
  }

  centre(square: number, flipped: boolean) {
    return centre(square, flipped);
  }

  private track(track: Track) {
    this.tracks.push(track);
  }

  /** Ends whatever is on its way to these squares, so that a new move starts from rest. */
  private finish(squares: (number | undefined)[]) {
    this.tracks = this.tracks.filter((t) => t.square === undefined || !squares.includes(t.square));
  }

  // ---- The frame ---------------------------------------------------------------------------

  private last: State | null = null;

  /** Draws what changed since the last frame. Returns whether something still moves. */
  draw(scene: Scene, now: number) {
    if (!this.place || !this.cut) return false;
    this.last = scene.state;
    const over = this.tracks.filter((t) => now >= t.end);
    if (over.length) {
      this.tracks = this.tracks.filter((t) => now < t.end);
      for (const t of over) t.landed?.(now);
    }
    this.paintStill(scene.flipped);
    const items = scene.state ? this.items(scene, scene.state, now) : [];
    items.sort((a, b) => a.z - b.z);
    this.paint(items);
    const eager =
      now - this.hintsAt < HINT_MS + FAR * 22 + 40 ||
      now - this.pickedAt < 260 ||
      (this.alarm !== null && now - this.alarm.at < ALARM_MS);
    return this.busy || eager || scene.drag !== null;
  }

  private items(scene: Scene, state: State, now: number) {
    const items: Item[] = [];
    const flip = scene.flipped;
    const live = this.tracks.filter((t) => now >= t.start);
    const hidden = new Set(live.map((t) => t.square));
    const slots = new Set(live.map((t) => t.slot));
    if (state.last)
      for (const i of [state.last.from, state.last.to]) this.tint(items, `l${i}`, i, flip, LAST, 1);
    if (scene.picked !== this.pickedFor) {
      this.pickedFor = scene.picked;
      this.pickedAt = now;
    }
    if (scene.picked !== null) this.tint(items, 'pick', scene.picked, flip, PICKED, 1);
    if (this.alarm || state.last?.check) this.glow(items, state, flip, now);
    this.hints(items, scene, state, now);

    for (let i = 0; i < 64; i++) {
      const piece = state.board[i] as string;
      if (piece === '.' || hidden.has(i) || scene.drag?.from === i) continue;
      const at = centre(i, flip);
      if (this.lying === i) this.felledKing(items, piece, at, 1, this.fallSide(state, i, flip));
      else {
        const lift =
          scene.picked === i || scene.promo?.from === i
            ? spring((now - this.pickedAt) / 240) * 0.2
            : 0;
        this.stand(items, `s${i}`, piece, { ...at, y: lift });
      }
    }
    for (const white of [true, false]) {
      const list = lost(state.board, white);
      const count: Record<string, number> = {};
      list.forEach((piece, i) => {
        const nth = count[piece] ?? 0;
        count[piece] = nth + 1;
        const key = this.slotKey(white, piece, nth);
        if (slots.has(key)) return;
        const spot = this.traySpot(white, flip, list, i);
        if (spot) this.trayPiece(items, key, piece, spot, now);
      });
    }
    for (const track of live) track.draw(now, items);
    if (scene.drag) {
      const spot = this.handSpot(scene.drag);
      this.stand(items, 'hand', state.board[scene.drag.from] as string, spot, {
        top: true,
        scale: 1.08,
      });
    }
    this.particles(items, now);
    return items;
  }

  /** Paints the difference between the last frame's items and these. */
  private paint(items: Item[]) {
    const { ctx, canvas } = this;
    const next = new Map<string, Item>();
    const dirty: Box[] = [];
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

  // ---- Sprites -----------------------------------------------------------------------------

  /** A piece standing (or held) at `spot` with its shadow under it. */
  private stand(
    items: Item[],
    key: string,
    piece: string,
    spot: Spot,
    { alpha = 1, top = false, scale = 1, stretch = 1 } = {},
  ) {
    const { ctx } = this;
    const cut = this.cut as Cut;
    const { step } = cut;
    const ground = this.screen({ ...spot, y: 0 });
    const at = this.screen(spot);
    const [w, h] = [cut.w * scale, cut.h * scale * stretch];
    const still = spot.y === 0 && scale === 1 && stretch === 1;
    let x = at.x - (PIECE.left / PIECE.w) * w;
    let y = at.y - (1 - PIECE.foot / PIECE.h) * h;
    if (still) [x, y] = [Math.round(x), Math.round(y)];
    const c = column(piece);
    const r = row(piece);
    // The light comes from the left and behind: a lifted piece's shadow slides right and fades.
    const spread = 1 + spot.y * 0.16;
    const [sw, sh] = [cut.shadowW * spread, cut.shadowH * spread];
    let sx = ground.x + spot.y * 0.5 * step - (SHADOW.left / SHADOW.w) * sw;
    let sy = ground.y + spot.y * 0.13 * step - (1 - SHADOW.foot / SHADOW.h) * sh;
    if (still) [sx, sy] = [Math.round(sx), Math.round(sy)];
    const dark = alpha * Math.max(0.12, 1 - spot.y * 0.55);
    items.push({
      key: `${key}~`,
      hash: `${c},${sx.toFixed(1)},${sy.toFixed(1)},${dark.toFixed(2)}`,
      x: sx,
      y: sy,
      w: sw,
      h: sh,
      z: -10,
      draw: () => {
        ctx.globalAlpha = dark;
        ctx.drawImage(cut.shadows, c * cut.shadowW, 0, cut.shadowW, cut.shadowH, sx, sy, sw, sh);
        ctx.globalAlpha = 1;
      },
    });
    items.push({
      key,
      hash: `${piece},${x.toFixed(1)},${y.toFixed(1)},${alpha.toFixed(2)},${stretch.toFixed(2)}`,
      x,
      y,
      w,
      h,
      z: top ? 90 : spot.z + spot.y * 0.02,
      draw: () => {
        ctx.globalAlpha = alpha;
        ctx.drawImage(cut.pieces, c * cut.w, r * cut.h, cut.w, cut.h, x, y, w, h);
        ctx.globalAlpha = 1;
      },
    });
  }

  /** A piece turning in the air: the nearest of its rendered angles, turned the rest of the way. */
  private turning(
    items: Item[],
    key: string,
    piece: string,
    x: number,
    y: number,
    step: number,
    turn: number,
  ) {
    const { ctx } = this;
    const { tumble } = this.sprites;
    const frame = Math.round(turn * TUMBLE_FRAMES);
    const rest = (turn - frame / TUMBLE_FRAMES) * Math.PI * 2;
    const c = ((frame % TUMBLE_FRAMES) + TUMBLE_FRAMES) % TUMBLE_FRAMES;
    const r = column(piece) + 6 * row(piece);
    const [w, h] = [tumble.width / TUMBLE_FRAMES, tumble.height / 12];
    const size = TUMBLE.w * step;
    // Its middle, not its foot, is what flies.
    const my = y - 0.36 * step;
    items.push({
      key,
      hash: `${x.toFixed(1)},${my.toFixed(1)},${turn.toFixed(3)}`,
      x: x - size / 2,
      y: my - size / 2,
      w: size,
      h: size,
      z: 80,
      draw: () => {
        ctx.setTransform(Math.cos(rest), Math.sin(rest), -Math.sin(rest), Math.cos(rest), x, my);
        ctx.drawImage(tumble, c * w, r * h, w, h, -size / 2, -size / 2, size, size);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      },
    });
  }

  /** A king `k` of the way over (1: on his side), falling to the right, or mirrored to the left. */
  private felledKing(items: Item[], piece: string, spot: Spot, k: number, side: number) {
    const { ctx } = this;
    const { fall } = this.sprites;
    const cut = this.cut as Cut;
    const { step } = cut;
    const frame = Math.max(0, Math.min(FALL_FRAMES - 1, Math.round(k * (FALL_FRAMES - 1))));
    const half = FALL_FRAMES / 2;
    const [w, h] = [fall.width / half, fall.height / 4];
    const c = frame % half;
    const r = Math.floor(frame / half) + 2 * row(piece);
    const at = this.screen(spot);
    const [dw, dh] = [FALL.w * step, FALL.h * step];
    const y = Math.round(at.y - (FALL.h - FALL.foot) * step);
    const x = Math.round(side > 0 ? at.x - FALL.left * step : at.x + FALL.left * step - dw);
    const long = ease(k) * 1.15;
    items.push({
      key: 'felled~',
      hash: `${frame},${x},${y}`,
      x: at.x - step * (side > 0 ? 0.6 : 2.2),
      y: at.y - step * 0.5,
      w: step * 2.8,
      h: step * 1.2,
      z: -10,
      draw: () => {
        ctx.save();
        ctx.translate(at.x + side * long * step * 0.62 + step * 0.08, at.y + step * 0.06);
        ctx.scale((0.42 + long * 0.55) * step, 0.27 * step);
        const g = ctx.createRadialGradient(0, 0, 0.35, 0, 0, 1);
        g.addColorStop(0, 'rgb(10 4 0 / 0.62)');
        g.addColorStop(1, 'rgb(10 4 0 / 0)');
        ctx.fillStyle = g;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      },
    });
    items.push({
      key: 'felled',
      hash: `${frame},${x},${y},${step}`,
      x,
      y,
      w: dw,
      h: dh,
      z: spot.z + 0.01,
      draw: () => {
        if (side < 0) ctx.setTransform(-1, 0, 0, 1, x * 2 + dw, 0);
        ctx.drawImage(fall, c * w, r * h, w, h, x, y, dw, dh);
        ctx.setTransform(1, 0, 0, 1, 0, 0);
      },
    });
  }

  /** A piece at rest in a tray; when the tray fills up it slides to its new place. */
  private trayPiece(items: Item[], key: string, piece: string, to: Point, now: number) {
    const from = this.kept.get(key);
    this.kept.set(key, to);
    if (!from || (from.x === to.x && from.y === to.y)) {
      this.inTray(items, key, piece, to);
      return;
    }
    this.track({
      start: now,
      end: now + 260,
      slot: key,
      draw: (t, list) => {
        const k = ease((t - now) / 260);
        this.inTray(list, key, piece, { x: mix(from.x, to.x, k), y: mix(from.y, to.y, k) });
      },
    });
    this.inTray(items, key, piece, from);
  }

  private inTray(items: Item[], key: string, piece: string, at: Point) {
    const { ctx } = this;
    const cut = this.small as Cut;
    const x = Math.round(at.x - (PIECE.left / PIECE.w) * cut.w);
    const y = Math.round(at.y - (1 - PIECE.foot / PIECE.h) * cut.h);
    const sx = Math.round(at.x - (SHADOW.left / SHADOW.w) * cut.shadowW);
    const sy = Math.round(at.y - (1 - SHADOW.foot / SHADOW.h) * cut.shadowH);
    const c = column(piece);
    const r = row(piece);
    const [left, top] = [Math.min(x, sx), Math.min(y, sy)];
    items.push({
      key,
      hash: `${x},${y}`,
      x: left,
      y: top,
      w: Math.max(x + cut.w, sx + cut.shadowW) - left,
      h: Math.max(y + cut.h, sy + cut.shadowH) - top,
      z: 20 + at.y * 1e-4 + at.x * 1e-6,
      draw: () => {
        ctx.globalAlpha = 0.8;
        ctx.drawImage(
          cut.shadows,
          c * cut.shadowW,
          0,
          cut.shadowW,
          cut.shadowH,
          sx,
          sy,
          cut.shadowW,
          cut.shadowH,
        );
        ctx.globalAlpha = 1;
        ctx.drawImage(cut.pieces, c * cut.w, r * cut.h, cut.w, cut.h, x, y, cut.w, cut.h);
      },
    });
  }

  private slotKey(white: boolean, piece: string, nth: number) {
    return `t${white ? 'w' : 'b'}${piece}${nth}`;
  }

  /** The foot of the `index`th taken piece: in the tray of the side that took it. */
  private traySpot(white: boolean, flipped: boolean, list: string[], index: number) {
    const { trays } = this.place as Place;
    const tray = white === flipped ? trays.mine : trays.theirs;
    return traySpots(list, tray)[index] ?? { x: tray.x, y: tray.y };
  }

  // ---- Marks and light -----------------------------------------------------------------------

  /** A square's box in canvas pixels. */
  private tile(square: number, flipped: boolean) {
    const { step, cx, cy } = this.place as Place;
    const { x, z } = centre(square, flipped);
    const left = Math.round(cx + (x - 0.5) * step);
    const top = Math.round(cy + (z - 0.5) * step * DEPTH);
    return {
      x: left,
      y: top,
      w: Math.round(cx + (x + 0.5) * step) - left,
      h: Math.round(cy + (z + 0.5) * step * DEPTH) - top,
    };
  }

  private tint(
    items: Item[],
    key: string,
    square: number,
    flipped: boolean,
    [fill, edge]: [string, string],
    alpha: number,
  ) {
    const { ctx } = this;
    const box = this.tile(square, flipped);
    items.push({
      key,
      hash: `${box.x},${box.y},${fill},${alpha}`,
      ...box,
      z: -30,
      draw: () => {
        ctx.fillStyle = fill;
        ctx.fillRect(box.x, box.y, box.w, box.h);
        const line = Math.max(1, Math.round(box.w * 0.035));
        ctx.strokeStyle = edge;
        ctx.lineWidth = line;
        ctx.strokeRect(box.x + line, box.y + line, box.w - line * 2, box.h - line * 2);
      },
    });
  }

  /** The red light on the square of a king in check: it flares, then stays. */
  private glow(items: Item[], state: State, flipped: boolean, now: number) {
    const over = state.phase === 'over' && state.ending !== 'checkmate';
    const king =
      this.alarm?.king ?? state.board.indexOf(state.turn === state.players[0] ? 'K' : 'k');
    if (over || king < 0) return;
    const k = this.alarm ? clamp((now - this.alarm.at) / ALARM_MS) : 1;
    if (this.alarm && now < this.alarm.at) return;
    const { ctx } = this;
    const { step } = this.place as Place;
    const at = this.screen(centre(king, flipped));
    const r = step * (0.72 + 0.4 * hop(k));
    const alpha = 0.85 * easeOut(k * 3);
    items.push({
      key: 'glow',
      hash: `${king},${r.toFixed(1)},${alpha.toFixed(2)}`,
      x: at.x - r,
      y: at.y - r * DEPTH,
      w: r * 2,
      h: r * 2 * DEPTH,
      z: -20,
      draw: () => {
        ctx.save();
        ctx.translate(at.x, at.y);
        ctx.scale(r, r * DEPTH);
        const g = ctx.createRadialGradient(0, 0, 0.2, 0, 0, 1);
        g.addColorStop(0, `rgb(255 58 28 / ${alpha})`);
        g.addColorStop(0.5, `rgb(236 34 12 / ${alpha * 0.62})`);
        g.addColorStop(1, 'rgb(210 10 0 / 0)');
        ctx.fillStyle = g;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      },
    });
  }

  /** The light of a check, running over the wood from the attacker to the king. */
  private ray(items: Item[], key: string, from: Spot, to: Spot, k: number) {
    if (k <= 0 || k >= 1) return;
    const { ctx } = this;
    const { step } = this.place as Place;
    const [a, b] = [this.screen(from), this.screen(to)];
    const head = easeOut(k * 2.2);
    const tail = easeOut((k - 0.35) / 0.65);
    const p = { x: mix(a.x, b.x, tail), y: mix(a.y, b.y, tail) };
    const q = { x: mix(a.x, b.x, head), y: mix(a.y, b.y, head) };
    const pad = step * 0.2;
    items.push({
      key,
      hash: `${k.toFixed(3)}`,
      x: Math.min(p.x, q.x) - pad,
      y: Math.min(p.y, q.y) - pad,
      w: Math.abs(p.x - q.x) + pad * 2,
      h: Math.abs(p.y - q.y) + pad * 2,
      z: -15,
      draw: () => {
        ctx.save();
        ctx.lineCap = 'round';
        ctx.globalCompositeOperation = 'lighter';
        for (const [width, colour] of [
          [0.26, 'rgb(255 60 20 / 0.28)'],
          [0.12, 'rgb(255 110 50 / 0.5)'],
          [0.04, 'rgb(255 220 180 / 0.9)'],
        ] as const) {
          ctx.strokeStyle = colour;
          ctx.lineWidth = step * width;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.stroke();
        }
        ctx.restore();
      },
    });
  }

  /** The column of light a pawn is promoted in. */
  private beam(items: Item[], spot: Spot, k: number) {
    const { ctx } = this;
    const { step } = this.place as Place;
    const at = this.screen(spot);
    const strength = Math.sin(clamp(k) * Math.PI) ** 0.7;
    const w = step * (0.5 + 0.5 * easeOut(k * 2));
    const h = step * 2.7;
    items.push({
      key: 'beam',
      hash: k.toFixed(3),
      x: at.x - w,
      y: at.y - h,
      w: w * 2,
      h: h + step * 0.5,
      z: spot.z + 0.4,
      draw: () => {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.8 * strength;
        ctx.drawImage(this.shaft(), at.x - w, at.y - h, w * 2, h + step * 0.4);
        ctx.restore();
      },
    });
  }

  /** A soft shaft of warm light: brightest in the middle and at the foot, which is round. */
  private shaft() {
    if (this.light) return this.light;
    const { canvas, ctx } = surface(64, 128);
    const image = ctx.createImageData(64, 128);
    for (let y = 0; y < 128; y++)
      for (let x = 0; x < 64; x++) {
        const u = Math.abs(x - 31.5) / 32;
        const foot = 108 + 18 * Math.sqrt(Math.max(0, 1 - u * u));
        const up = clamp(y / 112) ** 1.6 * clamp((foot - y) / 7);
        const a =
          (Math.exp(-u * u * 7) * 0.85 + Math.exp(-u * u * 60) * 0.35) * up * clamp((1 - u) * 5);
        image.data.set([255, 205 + 40 * a, 110 + 90 * a, Math.min(1, a) * 255], (y * 64 + x) * 4);
      }
    ctx.putImageData(image, 0, 0);
    this.light = canvas;
    return canvas;
  }

  /** Where the picked piece may go: a brass stud on a free square, a ring around what it can take.
   * They come up one after another, the nearest first. */
  private hints(items: Item[], scene: Scene, state: State, now: number) {
    const from = scene.picked ?? scene.promo?.from;
    const name = from === undefined ? '' : `${from}:${[...scene.targets].join()}`;
    if (name !== this.hintsFor) {
      this.hintsFor = name;
      this.hintsAt = now;
    }
    if (from === undefined || !(scene.hints || scene.drag)) return;
    const { ctx } = this;
    const { step } = this.place as Place;
    const home = centre(from, scene.flipped);
    const over = scene.drag && this.squareAt(scene.drag.x, scene.drag.y, scene.flipped);
    for (const i of scene.targets) {
      const spot = centre(i, scene.flipped);
      const far = Math.max(Math.abs(spot.x - home.x), Math.abs(spot.z - home.z));
      const k = (now - this.hintsAt - (far - 1) * 22) / HINT_MS;
      if (k <= 0) continue;
      const at = this.screen(spot);
      const take =
        state.board[i] !== '.' || (state.ep === i && state.board[from]?.toLowerCase() === 'p');
      const hot = over === i;
      const r = step * (take ? 0.45 : hot ? 0.24 : 0.15) * spring(k);
      const pad = step * 0.1;
      items.push({
        key: `h${i}`,
        hash: `${r.toFixed(1)},${take},${hot}`,
        x: at.x - r - pad,
        y: at.y - r * DEPTH - pad,
        w: (r + pad) * 2,
        h: (r * DEPTH + pad) * 2,
        z: -12,
        draw: () => {
          const ring = (dy: number, colour: string) => {
            ctx.beginPath();
            ctx.ellipse(at.x, at.y + dy, r, r * DEPTH, 0, 0, Math.PI * 2);
            if (take) {
              ctx.strokeStyle = colour;
              ctx.lineWidth = step * (hot ? 0.11 : 0.075);
              ctx.stroke();
            } else {
              ctx.fillStyle = colour;
              ctx.fill();
            }
          };
          ring(step * 0.025, 'rgb(30 12 2 / 0.55)');
          ring(0, take ? '#e8643c' : '#e9bf5c');
          if (take) return;
          ctx.beginPath();
          ctx.ellipse(at.x - r * 0.22, at.y - r * 0.24, r * 0.5, r * 0.34, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgb(255 246 214 / 0.7)';
          ctx.fill();
        },
      });
    }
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

  /** Paints the table, the board with its letters and the trays, once per size and side. */
  private paintStill(flipped: boolean) {
    const name = `${flipped}`;
    if (this.stillFor === name && this.still) return;
    this.stillFor = name;
    this.all = true;
    const { width, height } = this.canvas;
    const { step, cx, cy, trays } = this.place as Place;
    const { canvas, ctx } = surface(width, height);
    this.still = canvas;
    const { sprites } = this;

    // Patterned cement tiles, foreshortened like the board.
    const size = Math.max(40, Math.round(step * 2.05));
    const deep = Math.round(size * DEPTH);
    const tile = surface(size, deep);
    tile.ctx.drawImage(shrinkTo(sprites.tile, size), 0, 0, size, deep);
    const pattern = ctx.createPattern(tile.canvas, 'repeat') as CanvasPattern;
    pattern.setTransform(new DOMMatrix().translate(cx - size / 2, cy - deep / 2));
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = 'rgb(15 21 19 / 0.6)';
    ctx.fillRect(0, 0, width, height);
    // Light through louvred shutters, blurred by painting it small.
    const k = 24;
    const light = surface(width / k + 2, height / k + 2);
    light.ctx.fillStyle = '#fff';
    light.ctx.globalAlpha = 0.95;
    const reach = Math.max(width, height) / k;
    light.ctx.translate(width / k / 2, height / k / 2);
    light.ctx.rotate(-0.42);
    for (let i = -5; i < 6; i++) light.ctx.fillRect(-reach, (i * reach) / 7, reach * 2, reach / 15);
    ctx.save();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 0.55;
    ctx.drawImage(light.canvas, 0, 0, light.canvas.width * k, light.canvas.height * k);
    ctx.restore();
    const warm = ctx.createRadialGradient(
      width * 0.2,
      0,
      0,
      width * 0.2,
      0,
      Math.hypot(width, height),
    );
    warm.addColorStop(0, 'rgb(255 196 110 / 0.24)');
    warm.addColorStop(0.45, 'rgb(120 60 20 / 0.06)');
    warm.addColorStop(1, 'rgb(4 6 6 / 0.62)');
    ctx.fillStyle = warm;
    ctx.fillRect(0, 0, width, height);

    // The board's shadow, soft and to the right.
    const blur = Math.max(2, step * 0.09);
    const f = BOARD.frame;
    const [bw, bh] = [(8 + 2 * f) * step, (8 + 2 * f) * step * DEPTH + 0.34 * RISE * step];
    const dim = surface(width / blur + 2, height / blur + 2);
    for (const [dx, dy, a, grow] of [
      [0.34, 0.2, 0.5, 0],
      [0.1, 0.1, 0.6, 0.02],
    ] as const) {
      dim.ctx.fillStyle = `rgb(6 3 1 / ${a})`;
      dim.ctx.fillRect(
        (cx - bw / 2 + (dx - grow) * step) / blur,
        (cy - (4 + f) * step * DEPTH + (dy - grow) * step) / blur,
        (bw + grow * 2 * step) / blur,
        (bh + grow * step) / blur,
      );
    }
    ctx.drawImage(dim.canvas, 0, 0, dim.canvas.width * blur, dim.canvas.height * blur);

    this.drawCup(ctx);
    const [w, h] = [BOARD.w * step, BOARD.h * step];
    ctx.drawImage(
      sprites.board,
      Math.round(cx - w / 2),
      Math.round(cy - h + BOARD.foot * step),
      Math.round(w),
      Math.round(h),
    );
    this.letters(ctx, flipped);
    // The shutters' light falls across the board too.
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - 4 * step, cy - 4 * step * DEPTH, 8 * step, 8 * step * DEPTH);
    ctx.clip();
    ctx.globalCompositeOperation = 'soft-light';
    ctx.globalAlpha = 0.3;
    ctx.drawImage(light.canvas, 0, 0, light.canvas.width * k, light.canvas.height * k);
    ctx.restore();
    for (const tray of [trays.mine, trays.theirs]) this.drawTray(ctx, tray);
  }

  /** The files' and rows' names, small in the corners of the near and left squares. */
  private letters(ctx: CanvasRenderingContext2D, flipped: boolean) {
    const { step } = this.place as Place;
    const size = Math.max(7 * this.ratio, step * 0.16);
    if (step / this.ratio < 26) return;
    ctx.font = `800 ${size}px "Be Vietnam Pro", system-ui, sans-serif`;
    for (let k = 0; k < 8; k++) {
      const near = flipped ? 7 - k : 56 + k;
      const left = flipped ? 63 - k * 8 : k * 8;
      const ink = (i: number) =>
        ((i >> 3) + (i & 7)) % 2 ? 'rgb(240 206 150 / 0.8)' : 'rgb(84 44 18 / 0.85)';
      const a = this.tile(near, flipped);
      ctx.fillStyle = ink(near);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'alphabetic';
      ctx.fillText(
        'abcdefgh'[near & 7] as string,
        a.x + a.w - step * 0.06,
        a.y + a.h - step * 0.05,
      );
      const b = this.tile(left, flipped);
      ctx.fillStyle = ink(left);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(String(8 - (left >> 3)), b.x + step * 0.05, b.y + step * 0.05);
    }
  }

  /** A groove in dark wood for the taken pieces. */
  private drawTray(ctx: CanvasRenderingContext2D, tray: Box) {
    if (tray.w < 4 || tray.h < 4) return;
    const { x, y, w, h } = tray;
    const r = Math.min(h / 2, 9 * this.ratio);
    const line = Math.max(1, this.ratio);
    ctx.save();
    ctx.shadowColor = 'rgb(0 0 0 / 0.55)';
    ctx.shadowBlur = 8 * this.ratio;
    ctx.shadowOffsetY = 3 * this.ratio;
    ctx.fillStyle = '#4a2314';
    ctx.beginPath();
    ctx.roundRect(x - 3 * line, y - 3 * line, w + 6 * line, h + 6 * line, r + 3 * line);
    ctx.fill();
    ctx.restore();
    const well = ctx.createLinearGradient(0, y, 0, y + h);
    well.addColorStop(0, '#3a2212');
    well.addColorStop(0.35, '#7a5330');
    well.addColorStop(1, '#94693f');
    ctx.fillStyle = well;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = 'rgb(224 173 78 / 0.55)';
    ctx.lineWidth = line;
    ctx.stroke();
  }

  /** A cup of black coffee on the bare table, when there is room for one. */
  private drawCup(ctx: CanvasRenderingContext2D) {
    const { step, spare } = this.place as Place;
    const size = Math.min(step * 0.9, spare.w / 3, spare.h / 2.9);
    if (size < 40 * this.ratio) return;
    const [w, h] = [CUP.w * size, CUP.h * size];
    const x = spare.x + (spare.w - w) / 2;
    const y = spare.y + (spare.h - h) / 2;
    ctx.save();
    ctx.translate(x + w * 0.55, y + h * 0.56);
    ctx.scale(w * 0.46, h * 0.46);
    const g = ctx.createRadialGradient(0, 0, 0.5, 0, 0, 1);
    g.addColorStop(0, 'rgb(5 3 1 / 0.75)');
    g.addColorStop(1, 'rgb(5 3 1 / 0)');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
    ctx.drawImage(this.sprites.cup, x, y, w, h);
  }
}

/** How far above its square's middle the middle of a piece is seen, in squares. */
const MIDDLE: Record<string, number> = { p: 0.2, r: 0.3, n: 0.33, b: 0.36, q: 0.38, k: 0.42 };
const LAST: [string, string] = ['rgb(240 182 58 / 0.4)', 'rgb(255 214 120 / 0.55)'];
const PICKED: [string, string] = ['rgb(118 186 104 / 0.5)', 'rgb(196 236 160 / 0.75)'];

/** The square image `source` at `size` pixels, smoothly. */
function shrinkTo(source: HTMLImageElement, size: number) {
  if (source.width <= size) return source;
  const out = surface(size, size);
  out.ctx.drawImage(source, 0, 0, size, size);
  return out.canvas;
}
