/**
 * Draws the board in a full-window canvas. What never moves (the mat, the board, the trays) is painted
 * once per window size into a picture; each frame is a list of sprites over it, compared with the last
 * frame's list so that only the places that changed are painted again, and nothing at all while nothing
 * moves.
 */
import type { State } from '../server/game/model.js';
import { Particles } from './fx.js';
import { type Box, meets, merge, trayPlan, traySpot } from './layout.js';
import {
  axes,
  clamp,
  drop,
  ease,
  easeOut,
  felled,
  flung,
  gaitOf,
  hop,
  mix,
  moveMs,
  RECOIL,
  type Spot,
  spring,
  travel,
} from './motion.js';
import { checkers, crosses, isRed, lost } from './present.js';
import {
  BLANK,
  BOARD,
  type Cut,
  column,
  DEPTH,
  DISC,
  type Labels,
  PIECE,
  RISE,
  RIVER,
  row,
  SHADOW,
  type Sprites,
  surface,
  TEA,
} from './sprites.js';

/** The end: how long after the last move lands the beaten general and the cheers take. */
export const END_MS = 2800;
const SETUP_MS = 420;
const FLY_MS = 640;
const FALL_MS = 1350;
/** When in his fall the general comes down on the board. */
const THUD = 0.56;
/** A general startles, and the light of the check runs to him. */
const ALARM_MS = 520;
const HINT_MS = 190;
const FAR = 9;

/** A move as the board plays it. */
export interface Move {
  piece: string;
  from: number;
  to: number;
  taken: string | null;
}

/** What the page decides and the board shows. */
export interface Scene {
  state: State | null;
  /** True when Black sits at the bottom. */
  flipped: boolean;
  picked: number | null;
  targets: Set<number>;
  hints: boolean;
  /** Chinese characters, or Vietnamese names, on the pieces. */
  labels: Labels;
  /** A piece in the hand, its foot at a window position (CSS pixels). */
  drag: { from: number; x: number; y: number } | null;
}

/** Sounds that go with what is seen: called when a move is played, with the milliseconds from now at
 * which each thing happens. */
export type Cue = 'slide' | 'land' | 'jump' | 'fire' | 'capture' | 'tray' | 'river' | 'setup';

interface Place {
  /** Sizes in canvas pixels. */
  step: number;
  cx: number;
  cy: number;
  trays: { mine: Box; theirs: Box };
  /** Bare table beside the board, for the tea. */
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

/** Something on its way: from `start` to `end` it draws instead of the piece at rest on `point` (or
 * in the tray's `slot`). */
interface Track {
  start: number;
  end: number;
  point?: number;
  slot?: string;
  draw: (now: number, items: Item[]) => void;
  /** Called once when it is over. */
  landed?: (now: number) => void;
}

const centre = (point: number, flipped: boolean): Spot => {
  const col = point % 9;
  const line = Math.floor(point / 9);
  return { x: (flipped ? 8 - col : col) - 4, y: 0, z: (flipped ? 9 - line : line) - 4.5 };
};

export class BoardView {
  private readonly ctx: CanvasRenderingContext2D;
  private place: Place | null = null;
  private cut: Cut | null = null;
  private small: Cut | null = null;
  private still: HTMLCanvasElement | null = null;
  private painted = false;
  private ratio = 1;
  private tracks: Track[] = [];
  private shown = new Map<string, Item>();
  private all = true;
  private low = false;
  private labels: Labels = 'han';
  private readonly bits = new Particles();
  private hintsAt = 0;
  private hintsFor = '';
  private pickedAt = 0;
  private pickedFor: number | null = null;
  /** When the general was put in check; the light on his point stays. */
  private alarm: { at: number; king: number } | null = null;
  /** The beaten general's point, once he lies there. */
  private lying: number | null = null;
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

  setLabels(labels: Labels) {
    if (this.labels === labels) return;
    this.labels = labels;
    this.place = null;
  }

  /** Lays the board out: a step's size and the board's middle in CSS pixels, and the trays. */
  resize(
    width: number,
    height: number,
    step: number,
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
      step: step * ratio,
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
    if (this.cut?.step !== place.step || this.cut.labels !== this.labels)
      this.cut = this.sprites.cut(place.step, this.labels);
    const tray = trayPlan(place.trays.mine).step;
    if (this.small?.step !== tray || this.small.labels !== this.labels)
      this.small = this.sprites.cut(tray, this.labels);
    this.place = place;
    this.painted = false;
    this.kept.clear();
  }

  /** A point on the page (CSS pixels), `y` steps above the wood. */
  onPage(point: number, flipped: boolean, y = 0) {
    if (!this.place) return { x: 0, y: 0 };
    const spot = centre(point, flipped);
    const at = this.screen({ ...spot, y });
    return { x: at.x / this.ratio, y: at.y / this.ratio };
  }

  /** A step's size on the page, in CSS pixels. */
  get step() {
    return (this.place?.step ?? 0) / this.ratio;
  }

  /** The point nearest a page position, or `null` off the board. */
  pointAt(px: number, py: number, flipped: boolean): number | null {
    if (!this.place) return null;
    const { step, cx, cy } = this.place;
    const col = Math.round((px * this.ratio - cx) / step + 4);
    const line = Math.round((py * this.ratio - cy) / (step * DEPTH) + 4.5);
    if (col < 0 || line < 0 || col > 8 || line > 9) return null;
    return flipped ? (9 - line) * 9 + (8 - col) : line * 9 + col;
  }

  /** The points a press at a page position may mean, the nearest first: a piece counts from the middle
   * of its face, which stands above its point. */
  pointsAt(px: number, py: number, state: State, flipped: boolean): number[] {
    if (!this.place) return [];
    const { step, cx, cy } = this.place;
    const x = (px * this.ratio - cx) / step;
    const y = (py * this.ratio - cy) / step;
    const found: { point: number; far: number }[] = [];
    for (let i = 0; i < 90; i++) {
      const at = centre(i, flipped);
      const up = state.board[i] === '.' ? 0 : DISC.tall * RISE * 0.7;
      const far = Math.hypot(x - at.x, (y - at.z * DEPTH + up) / DEPTH);
      if (far < 0.72) found.push({ point: i, far });
    }
    return found.sort((a, b) => a.far - b.far).map((f) => f.point);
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

  /** The pieces of a new Match drop onto their points, the middle files first. */
  setup(state: State, flipped: boolean, now: number) {
    this.settle();
    let last = 0;
    for (let i = 0; i < 90; i++) {
      const piece = state.board[i] as string;
      if (piece === '.') continue;
      const to = centre(i, flipped);
      const delay = Math.abs(to.x) * 55 + (4.5 - Math.abs(to.z)) * 75 + (to.z < 0 ? 40 : 0);
      last = Math.max(last, delay);
      this.track({
        start: now,
        end: now + delay + SETUP_MS,
        point: i,
        draw: (t, items) => {
          const k = (t - now - delay) / SETUP_MS;
          if (k <= 0) return;
          this.stand(items, `s${i}`, piece, { ...to, y: drop(k) * 1.6 }, { alpha: clamp(k * 4) });
        },
      });
    }
    return last + SETUP_MS;
  }

  /** Plays a move, from the `hand` when the piece was there. Returns when it lands, in milliseconds
   * from now. */
  play(
    move: Move,
    after: State,
    flipped: boolean,
    now: number,
    hand: Spot | null,
    cue: (cue: Cue, delay: number) => void,
  ) {
    this.finish([move.from, move.to]);
    this.alarm = null;
    const kind = move.piece.toLowerCase();
    const takes = !!move.taken;
    const gait = gaitOf(kind, takes);
    const from = hand ?? centre(move.from, flipped);
    const to = centre(move.to, flipped);
    const ms = hand ? 140 : moveMs(gait, from, to);
    const land = now + ms;
    const spotAt = (k: number): Spot =>
      hand
        ? {
            x: mix(from.x, to.x, easeOut(k)),
            y: from.y * (1 - k * k),
            z: mix(from.z, to.z, easeOut(k)),
          }
        : travel(gait, from, to, k, takes);
    this.track({
      start: now,
      end: land,
      point: move.to,
      draw: (t, items) => {
        const k = clamp((t - now) / ms);
        const spot = spotAt(k);
        if (gait === 'rush' && !hand && !this.low) this.streak(items, spotAt(k - 0.3), spot, k);
        this.stand(items, 'mover', move.piece, spot, { top: spot.y > 0.7 });
      },
      landed: (t) => {
        const heavy = takes ? 1.3 : gait === 'gallop' || gait === 'bound' ? 1 : 0.55;
        this.dust(to, t, heavy);
        if (gait === 'shot' && !hand) this.smoke({ ...to, y: 0.3 }, 0, -0.3, t, 9);
        if (takes || gait === 'bound') this.jolt(after, move.to, flipped, t, takes ? 1 : 0.6);
      },
    });
    if (hand) cue(takes ? 'capture' : 'land', ms - 25);
    else {
      if (gait === 'shot') {
        cue('fire', ms * RECOIL);
        const [dx, dz] = [to.x - from.x, to.z - from.z];
        const way = Math.hypot(dx, dz) || 1;
        this.later(now, now + ms * RECOIL, (t) => {
          const mouth = { x: from.x + (dx / way) * 0.3, y: 0.25, z: from.z + (dz / way) * 0.3 };
          this.smoke(mouth, dx / way, dz / way, t, 14);
          this.sparks(mouth, t, 9);
        });
      } else cue(gait === 'gallop' ? 'jump' : 'slide', 0);
      if (gait === 'bound') {
        const eye = { x: (from.x + to.x) / 2, y: 0, z: (from.z + to.z) / 2 };
        this.later(now, now + ms / 2, (t) => this.dust(eye, t, 0.8));
        cue('land', ms / 2 - 25);
      }
      cue(takes ? 'capture' : 'land', ms - 25);
    }
    if (move.taken) this.knock(move.taken, move.to, from, after, flipped, land, cue);
    if (crosses(move.piece, move.from, move.to)) {
      this.ripples(to, land - ms * 0.45);
      cue('river', ms * 0.5);
    }
    return ms;
  }

  /** The taken piece is struck off the board, turns over in the air and lands in its captor's tray. */
  private knock(
    piece: string,
    point: number,
    from: Spot,
    after: State,
    flipped: boolean,
    hit: number,
    cue: (cue: Cue, delay: number) => void,
  ) {
    const red = isRed(piece);
    const at = centre(point, flipped);
    const list = lost(after.board, red);
    const index = list.lastIndexOf(piece);
    const slot = this.slotKey(piece, list.filter((p) => p === piece).length - 1);
    const home = this.trayFoot(red, flipped, index);
    const start = this.screen(at);
    const turns = home.x >= start.x ? 2 : -2;
    const { step } = this.place as Place;
    // As high as the window lets it fly.
    const height = clamp((Math.min(start.y, home.y) / step - 0.4) / 1.6) * 1.1 + 0.5;
    // It tips over away from what struck it.
    const yaw = Math.atan2(at.z - from.z, at.x - from.x) + Math.PI / 2;
    const now = performance.now();
    this.track({
      start: now,
      end: hit + FLY_MS,
      slot,
      draw: (t, items) => {
        if (t < hit) {
          this.stand(items, 'victim', piece, at);
          return;
        }
        const { along, up, turn } = flung((t - hit) / FLY_MS, turns);
        const scale = mix(step, this.small?.step ?? step, ease(along));
        const x = mix(start.x, home.x, along);
        const y = mix(start.y, home.y, along) - up * step * height;
        this.disc(items, 'victim', piece, x, y, scale, turn * Math.PI * 2, yaw, 95);
      },
    });
    cue('tray', hit + FLY_MS - now - 30);
    this.later(now, hit, (t) => this.sparks({ ...at, y: 0.4 }, t, 16));
  }

  /** The pieces around a hard landing jump a little. */
  private jolt(state: State, around: number, flipped: boolean, now: number, strength: number) {
    if (this.low) return;
    const middle = centre(around, flipped);
    for (let i = 0; i < 90; i++) {
      const piece = state.board[i] as string;
      if (piece === '.' || i === around || this.tracks.some((t) => t.point === i)) continue;
      const at = centre(i, flipped);
      const far = Math.hypot(at.x - middle.x, at.z - middle.z);
      if (far > 2.3) continue;
      const delay = far * 26;
      this.track({
        start: now,
        end: now + delay + 190,
        point: i,
        draw: (t, items) =>
          this.stand(items, `s${i}`, piece, {
            ...at,
            y: hop((t - now - delay) / 190) * (0.2 - far * 0.06) * strength,
          }),
      });
    }
  }

  /** Rings spread on the river where a soldier crosses. */
  private ripples(at: Spot, start: number) {
    const ms = 1000;
    this.track({
      start,
      end: start + ms,
      draw: (t, items) => {
        const { ctx } = this;
        const { step, cx, cy } = this.place as Place;
        const k = (t - start) / ms;
        const middle = this.screen({ x: at.x, y: 0, z: 0 });
        const high = Math.round(step * DEPTH * 0.5);
        const box = {
          x: Math.max(cx - 4 * step, middle.x - step * 1.7),
          y: cy - high,
          w: 0,
          h: high * 2,
        };
        box.w = Math.min(cx + 4 * step, middle.x + step * 1.7) - box.x;
        items.push({
          key: 'ripples',
          hash: k.toFixed(3),
          ...box,
          z: -40,
          draw: () => {
            ctx.save();
            ctx.beginPath();
            ctx.rect(box.x, box.y, box.w, box.h);
            ctx.clip();
            for (let i = 0; i < 3; i++) {
              const u = clamp(k * 1.5 - i * 0.22);
              if (u <= 0 || u >= 1) continue;
              const r = step * (0.12 + 1.5 * easeOut(u));
              ctx.strokeStyle = `rgb(190 244 232 / ${0.85 * (1 - u)})`;
              ctx.lineWidth = step * 0.07 * (1 - u * 0.6);
              ctx.beginPath();
              ctx.ellipse(middle.x, middle.y, r, r * 0.52, 0, 0, Math.PI * 2);
              ctx.stroke();
            }
            ctx.restore();
          },
        });
      },
    });
  }

  /** The general is in check from `delay` ms from now: light runs from each attacker, and he starts. */
  check(state: State, flipped: boolean, now: number, delay: number) {
    const king = generalOf(state, state.turn);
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
      point: king,
      draw: (t, items) => {
        const k = (t - start - 90) / 240;
        const shake = k > 0 && k < 1 ? Math.sin(k * Math.PI * 5) * 0.06 * (1 - k) : 0;
        this.stand(items, `s${king}`, piece, { ...to, x: to.x + shake, y: hop(k) * 0.26 });
      },
    });
  }

  /** The end, `delay` ms from now: the loser's general is turned on his face, and the winner's pieces
   * cheer. */
  end(state: State, flipped: boolean, now: number, delay: number, party: boolean) {
    const start = now + delay;
    const { winner } = state;
    if (!winner) {
      // A draw: the two generals bow to each other.
      for (const king of ['K', 'k']) {
        const i = state.board.indexOf(king);
        const at = centre(i, flipped);
        this.track({
          start,
          end: start + 900,
          point: i,
          draw: (t, items) => {
            const k = (t - start) / 450;
            this.stand(items, `s${i}`, king, { ...at, y: (hop(k) + hop(k - 1) * 0.5) * 0.5 });
          },
        });
      }
      return;
    }
    const red = winner === state.players[0];
    const loser = state.board.indexOf(red ? 'k' : 'K');
    const piece = red ? 'k' : 'K';
    const at = centre(loser, flipped);
    this.track({
      start,
      end: start + FALL_MS,
      point: loser,
      draw: (t, items) => this.felledGeneral(items, piece, at, (t - start) / FALL_MS),
      landed: () => {
        this.lying = loser;
      },
    });
    this.later(now, start + FALL_MS * THUD, (t) => this.dust(at, t, 1.5));
    const home = centre(state.board.indexOf(red ? 'K' : 'k'), flipped);
    for (let i = 0; i < 90; i++) {
      const own = state.board[i] as string;
      if (own === '.' || isRed(own) !== red) continue;
      const spot = centre(i, flipped);
      const wait = FALL_MS * THUD + Math.hypot(spot.x - home.x, spot.z - home.z) * 65;
      this.track({
        start,
        end: start + wait + 720,
        point: i,
        draw: (t, items) => {
          const k = (t - start - wait) / 360;
          this.stand(items, `s${i}`, own, { ...spot, y: hop(k) * 0.5 + hop(k - 1) * 0.3 });
        },
      });
    }
    if (party && !this.low)
      this.later(now, start + FALL_MS * 0.7, (t) => {
        const { step, cx, cy } = this.place as Place;
        this.bits.papers(cx - 4.6 * step, cy - 4.4 * step, 9.2 * step, step, t);
      });
  }

  /** Shows the end as it stays: the loser's general on his face. */
  ended(state: State) {
    if (state.winner)
      this.lying = state.board.indexOf(state.winner === state.players[0] ? 'k' : 'K');
  }

  /** A piece the hand let go of (or the server refused) glides back to its point. */
  back(piece: string, point: number, from: Spot, flipped: boolean, now: number) {
    const to = centre(point, flipped);
    this.track({
      start: now,
      end: now + 190,
      point,
      draw: (t, items) => {
        const k = easeOut((t - now) / 190);
        this.stand(items, `s${point}`, piece, {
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
    return {
      x: (drag.x * this.ratio - cx) / step,
      y: 0.5,
      z: (drag.y * this.ratio - cy) / (step * DEPTH),
    };
  }

  centre(point: number, flipped: boolean) {
    return centre(point, flipped);
  }

  private track(track: Track) {
    this.tracks.push(track);
  }

  /** Does something once, at `at`. */
  private later(now: number, at: number, landed: (now: number) => void) {
    this.track({ start: now, end: at, draw: () => {}, landed });
  }

  private dust(at: Spot, now: number, strength: number) {
    if (this.low) return;
    const { x, y } = this.screen(at);
    this.bits.dust(x, y, (this.place as Place).step, now, strength);
  }

  private sparks(at: Spot, now: number, n: number) {
    if (this.low) return;
    const { x, y } = this.screen(at);
    this.bits.sparks(x, y, (this.place as Place).step, now, n);
  }

  private smoke(at: Spot, dx: number, dz: number, now: number, n: number) {
    if (this.low) return;
    const { x, y } = this.screen(at);
    this.bits.smoke(x, y, dx, dz * DEPTH, (this.place as Place).step, now, n);
  }

  /** Ends whatever is on its way to these points, so that a new move starts from rest. */
  private finish(points: number[]) {
    this.tracks = this.tracks.filter((t) => t.point === undefined || !points.includes(t.point));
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
    this.paintStill();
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
    const hidden = new Set(live.map((t) => t.point));
    const slots = new Set(live.map((t) => t.slot));
    if (scene.picked !== this.pickedFor) {
      this.pickedFor = scene.picked;
      this.pickedAt = now;
    }
    if (state.last) {
      this.ring(items, 'from', state.last.from, flip, 0.24, GOLD);
      this.ring(items, 'to', state.last.to, flip, 0.5, GOLD);
    }
    if (scene.picked !== null) this.ring(items, 'pick', scene.picked, flip, 0.5, JADE);
    if (this.alarm || state.last?.check) this.glow(items, state, flip, now);
    this.hints(items, scene, state, now);

    for (let i = 0; i < 90; i++) {
      const piece = state.board[i] as string;
      if (piece === '.' || hidden.has(i) || scene.drag?.from === i) continue;
      const at = centre(i, flip);
      if (this.lying === i) this.felledGeneral(items, piece, at, 1);
      else {
        const lift = scene.picked === i ? spring((now - this.pickedAt) / 240) * 0.24 : 0;
        this.stand(items, `s${i}`, piece, { ...at, y: lift });
      }
    }
    for (const red of [true, false]) {
      const count: Record<string, number> = {};
      lost(state.board, red).forEach((piece, i) => {
        const nth = count[piece] ?? 0;
        count[piece] = nth + 1;
        const key = this.slotKey(piece, nth);
        if (!slots.has(key)) this.trayPiece(items, key, piece, this.trayFoot(red, flip, i), now);
      });
    }
    for (const track of live) track.draw(now, items);
    if (scene.drag) {
      const piece = state.board[scene.drag.from] as string;
      this.stand(items, 'hand', piece, this.handSpot(scene.drag), { top: true, scale: 1.12 });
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

  /** A piece lying (or held) at `spot` with its shadow under it. */
  private stand(
    items: Item[],
    key: string,
    piece: string,
    spot: Spot,
    { alpha = 1, top = false, scale = 1 } = {},
  ) {
    const { ctx } = this;
    const cut = this.cut as Cut;
    const at = this.screen(spot);
    const [w, h] = [cut.w * scale, cut.h * scale];
    const still = spot.y === 0 && scale === 1;
    let x = at.x - w / 2;
    let y = at.y - (1 - PIECE.foot / PIECE.h) * h;
    if (still) [x, y] = [Math.round(x), Math.round(y)];
    const c = column(piece);
    const r = row(piece);
    this.shade(items, `${key}~`, spot, alpha, still);
    items.push({
      key,
      hash: `${piece},${x.toFixed(1)},${y.toFixed(1)},${alpha.toFixed(2)}`,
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

  /** A piece's shadow. The light comes from the left and behind: when the piece is lifted, its shadow
   * slides right and fades. */
  private shade(items: Item[], key: string, spot: Spot, alpha: number, still: boolean) {
    const { ctx } = this;
    const cut = this.cut as Cut;
    const { step } = cut;
    const ground = this.screen({ ...spot, y: 0 });
    const spread = 1 + spot.y * 0.16;
    const [w, h] = [cut.shadowW * spread, cut.shadowH * spread];
    let x = ground.x + spot.y * 0.5 * step - w / 2;
    let y = ground.y + spot.y * 0.13 * step - (1 - SHADOW.foot / SHADOW.h) * h;
    if (still) [x, y] = [Math.round(x), Math.round(y)];
    const dark = alpha * Math.max(0.12, 1 - spot.y * 0.5);
    items.push({
      key,
      hash: `${x.toFixed(1)},${y.toFixed(1)},${dark.toFixed(2)}`,
      x,
      y,
      w,
      h,
      z: -10,
      draw: () => {
        ctx.globalAlpha = dark;
        ctx.drawImage(cut.shadow, x, y, w, h);
        ctx.globalAlpha = 1;
      },
    });
  }

  /** A piece turned over by `angle` about the level line `yaw`, its foot at `x`, `y` when it lies: the
   * parallel view of a disc is its barrel, a stack of ellipses, under the face that is seen. */
  private disc(
    items: Item[],
    key: string,
    piece: string,
    x: number,
    y: number,
    step: number,
    angle: number,
    yaw: number,
    z: number,
  ) {
    const { ctx } = this;
    const { u, v, n } = axes(angle, yaw);
    const flat = (p: Spot) => [p.x * step, (p.z * DEPTH - p.y * RISE) * step] as const;
    const [ux, uy] = flat(u);
    const [vx, vy] = flat(v);
    const [nx, ny] = flat(n);
    const my = y - (DISC.tall / 2) * RISE * step;
    // The eye is up and toward the player: it sees the face or the underside.
    const face = n.y * DEPTH + n.z * RISE > 0;
    const side = face ? 1 : -1;
    const reach = step * 0.62;
    const sheet = this.sprites.faces[this.labels];
    const cell = sheet.height / 2;
    const red = isRed(piece);
    // The light is up, to the left and behind.
    const lit = clamp(0.55 + 0.45 * side * (n.y * 0.84 - n.x * 0.52 - n.z * 0.15));
    items.push({
      key,
      hash: `${x.toFixed(1)},${my.toFixed(1)},${step.toFixed(1)},${angle.toFixed(3)},${yaw.toFixed(3)}`,
      x: x - reach,
      y: my - reach,
      w: reach * 2,
      h: reach * 2,
      z,
      draw: () => {
        ctx.save();
        const layers = 9;
        for (let i = 0; i <= layers; i++) {
          const k = side > 0 ? i / layers : 1 - i / layers;
          const up = (k - 0.5) * DISC.tall;
          const wood = k * DISC.tall > DISC.lacquer;
          const r = DISC.r - (k === 0 || k === 1 ? 0.03 : k > 0.85 || k < 0.15 ? 0.008 : 0);
          ctx.setTransform(ux, uy, vx, vy, x + nx * up, my + ny * up);
          ctx.fillStyle = wood ? '#b98f57' : red ? '#7d130b' : '#17120f';
          ctx.beginPath();
          ctx.arc(0, 0, r, 0, Math.PI * 2);
          ctx.fill();
        }
        const up = (side / 2) * DISC.tall;
        ctx.setTransform(ux, uy, vx, vy, x + nx * up, my + ny * up);
        ctx.beginPath();
        ctx.arc(0, 0, DISC.r - 0.025, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(
          sheet,
          (face ? column(piece) : BLANK) * cell,
          row(piece) * cell,
          cell,
          cell,
          -DISC.face / 2,
          -DISC.face / 2,
          DISC.face,
          DISC.face,
        );
        ctx.fillStyle = `rgb(40 16 4 / ${(0.62 * (1 - lit)).toFixed(3)})`;
        ctx.fillRect(-0.5, -0.5, 1, 1);
        ctx.restore();
      },
    });
  }

  /** The beaten general at `k` of his fall (1: on his face). */
  private felledGeneral(items: Item[], piece: string, home: Spot, k: number) {
    const { x, y, angle, yaw } = felled(k);
    const spot = { x: home.x + x, y, z: home.z };
    if (angle === 0) {
      this.stand(items, 'felled', piece, spot);
      return;
    }
    const at = this.screen(spot);
    const { step } = this.place as Place;
    this.shade(items, 'felled~', spot, 1, y === 0);
    this.disc(items, 'felled', piece, at.x, at.y, step, angle, yaw, y > 0.7 ? 90 : home.z + 0.01);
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
    const x = Math.round(at.x - cut.w / 2);
    const y = Math.round(at.y - (1 - PIECE.foot / PIECE.h) * cut.h);
    const sx = Math.round(at.x - cut.shadowW / 2);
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
        ctx.globalAlpha = 0.7;
        ctx.drawImage(cut.shadow, sx, sy);
        ctx.globalAlpha = 1;
        ctx.drawImage(cut.pieces, c * cut.w, r * cut.h, cut.w, cut.h, x, y, cut.w, cut.h);
      },
    });
  }

  private slotKey(piece: string, nth: number) {
    return `t${piece}${nth}`;
  }

  /** The foot of the `index`th taken piece of a side: in the tray of the side that took it. */
  private trayFoot(red: boolean, flipped: boolean, index: number) {
    const { trays } = this.place as Place;
    return traySpot(index, red === flipped ? trays.mine : trays.theirs);
  }

  // ---- Marks and light -----------------------------------------------------------------------

  /** A ring of light on the wood around a point. */
  private ring(
    items: Item[],
    key: string,
    point: number,
    flipped: boolean,
    size: number,
    colour: string,
  ) {
    const { ctx } = this;
    const { step } = this.place as Place;
    const at = this.screen(centre(point, flipped));
    const r = size * step;
    const pad = step * 0.1;
    items.push({
      key,
      hash: `${at.x},${at.y},${r}`,
      x: at.x - r - pad,
      y: at.y - r * DEPTH - pad,
      w: (r + pad) * 2,
      h: (r * DEPTH + pad) * 2,
      z: -30,
      draw: () => {
        ctx.beginPath();
        ctx.ellipse(at.x, at.y, r, r * DEPTH, 0, 0, Math.PI * 2);
        for (const [width, alpha] of [
          [0.17, 0.3],
          [0.07, 1],
        ] as const) {
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = colour;
          ctx.lineWidth = step * width;
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      },
    });
  }

  /** The wind behind a chariot, from where it was a moment ago. */
  private streak(items: Item[], from: Spot, to: Spot, k: number) {
    const { ctx } = this;
    const { step } = this.place as Place;
    const [a, b] = [this.screen({ ...from, y: 0.1 }), this.screen({ ...to, y: 0.1 })];
    const way = Math.hypot(b.x - a.x, b.y - a.y);
    if (way < step * 0.3) return;
    const half = step * 0.36;
    items.push({
      key: 'streak',
      hash: k.toFixed(3),
      x: Math.min(a.x, b.x) - half,
      y: Math.min(a.y, b.y) - half,
      w: Math.abs(a.x - b.x) + half * 2,
      h: Math.abs(a.y - b.y) + half * 2,
      z: -4,
      draw: () => {
        const g = ctx.createLinearGradient(a.x, a.y, b.x, b.y);
        g.addColorStop(0, 'rgb(255 226 170 / 0)');
        g.addColorStop(1, 'rgb(255 226 170 / 0.5)');
        ctx.fillStyle = g;
        const [nx, ny] = [(-(b.y - a.y) / way) * half, ((b.x - a.x) / way) * half];
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x + nx, b.y + ny);
        ctx.lineTo(b.x - nx, b.y - ny);
        ctx.fill();
      },
    });
  }

  /** The red light on the point of a general in check: it flares, then stays. */
  private glow(items: Item[], state: State, flipped: boolean, now: number) {
    const over = state.phase === 'over' && state.ending !== 'checkmate';
    const king = this.alarm?.king ?? generalOf(state, state.turn);
    if (over || king < 0) return;
    const k = this.alarm ? clamp((now - this.alarm.at) / ALARM_MS) : 1;
    if (this.alarm && now < this.alarm.at) return;
    const { ctx } = this;
    const { step } = this.place as Place;
    const at = this.screen(centre(king, flipped));
    const r = step * (0.95 + 0.4 * hop(k));
    const alpha = easeOut(k * 3);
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
        const g = ctx.createRadialGradient(0, 0, 0.36, 0, 0, 1);
        g.addColorStop(0, `rgb(255 58 28 / ${alpha})`);
        g.addColorStop(0.5, `rgb(236 34 12 / ${alpha * 0.62})`);
        g.addColorStop(1, 'rgb(210 10 0 / 0)');
        ctx.fillStyle = g;
        ctx.fillRect(-1, -1, 2, 2);
        ctx.restore();
      },
    });
  }

  /** The light of a check, running over the wood from the attacker to the general. */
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

  /** Where the picked piece may go: a pearl on a free point, a ring around what it can take. They come up
   * one after another, the nearest first. */
  private hints(items: Item[], scene: Scene, state: State, now: number) {
    const from = scene.picked;
    const name = from === null ? '' : `${from}:${[...scene.targets].join()}`;
    if (name !== this.hintsFor) {
      this.hintsFor = name;
      this.hintsAt = now;
    }
    if (from === null || !(scene.hints || scene.drag)) return;
    const { ctx } = this;
    const { step } = this.place as Place;
    const home = centre(from, scene.flipped);
    const over = scene.drag && this.pointAt(scene.drag.x, scene.drag.y, scene.flipped);
    for (const i of scene.targets) {
      const spot = centre(i, scene.flipped);
      const far = Math.max(Math.abs(spot.x - home.x), Math.abs(spot.z - home.z));
      const k = (now - this.hintsAt - (far - 1) * 22) / HINT_MS;
      if (k <= 0) continue;
      const at = this.screen(spot);
      const take = state.board[i] !== '.';
      const hot = over === i;
      const r = step * (take ? 0.51 : hot ? 0.26 : 0.15) * spring(k);
      const pad = step * 0.12;
      items.push({
        key: `h${i}`,
        hash: `${r.toFixed(1)},${take},${hot}`,
        x: at.x - r - pad,
        y: at.y - r * DEPTH - pad,
        w: (r + pad) * 2,
        h: (r * DEPTH + pad) * 2,
        z: -12,
        draw: () => {
          const disc = (dy: number, colour: string) => {
            ctx.beginPath();
            ctx.ellipse(at.x, at.y + dy, r, r * DEPTH, 0, 0, Math.PI * 2);
            if (take) {
              ctx.strokeStyle = colour;
              ctx.lineWidth = step * (hot ? 0.15 : 0.1);
              ctx.stroke();
            } else {
              ctx.fillStyle = colour;
              ctx.fill();
            }
          };
          disc(step * 0.03, 'rgb(16 4 0 / 0.6)');
          disc(0, take ? '#ff5a36' : JADE);
          if (take) return;
          ctx.beginPath();
          ctx.ellipse(at.x - r * 0.22, at.y - r * 0.24, r * 0.5, r * 0.34, 0, 0, Math.PI * 2);
          ctx.fillStyle = 'rgb(246 255 240 / 0.75)';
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

  /** Paints the mat, the tea, the board and the trays, once per size and lettering. */
  private paintStill() {
    if (this.painted && this.still) return;
    this.painted = true;
    this.all = true;
    const { width, height } = this.canvas;
    const { step, cx, cy, trays } = this.place as Place;
    const { canvas, ctx } = surface(width, height);
    this.still = canvas;
    const { sprites } = this;

    // The mat, foreshortened like the board.
    const size = Math.max(90, Math.round(step * 3.4));
    const deep = Math.round(size * DEPTH);
    const tile = surface(size, deep);
    tile.ctx.drawImage(sprites.mat, 0, 0, size, deep);
    const pattern = ctx.createPattern(tile.canvas, 'repeat') as CanvasPattern;
    pattern.setTransform(new DOMMatrix().translate(cx - size / 2, cy - deep / 2));
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, width, height);
    // A lamp over the board: the mat falls into the dark around it.
    const far = Math.hypot(width, height) * 0.62;
    const lamp = ctx.createRadialGradient(cx - step * 1.5, cy - step * 2, 0, cx, cy, far);
    lamp.addColorStop(0, 'rgb(48 22 6 / 0.3)');
    lamp.addColorStop(0.5, 'rgb(36 15 5 / 0.58)');
    lamp.addColorStop(1, 'rgb(14 6 3 / 0.88)');
    ctx.fillStyle = lamp;
    ctx.fillRect(0, 0, width, height);

    // The board's shadow, soft and to the right.
    const blur = Math.max(2, step * 0.09);
    const [bw, bh] = [BOARD.x * 2 * step, (BOARD.z * 2 * DEPTH + 0.36 * RISE) * step];
    const dim = surface(width / blur + 2, height / blur + 2);
    for (const [dx, dy, a, grow] of [
      [0.3, 0.2, 0.5, 0],
      [0.1, 0.1, 0.6, 0.02],
    ] as const) {
      dim.ctx.fillStyle = `rgb(8 3 1 / ${a})`;
      dim.ctx.fillRect(
        (cx - bw / 2 + (dx - grow) * step) / blur,
        (cy - BOARD.z * step * DEPTH + (dy - grow) * step) / blur,
        (bw + grow * 2 * step) / blur,
        (bh + grow * step) / blur,
      );
    }
    ctx.drawImage(dim.canvas, 0, 0, dim.canvas.width * blur, dim.canvas.height * blur);

    this.drawTea(ctx);
    const [w, h] = [BOARD.w * step, BOARD.h * step];
    ctx.drawImage(
      sprites.board,
      Math.round(cx - w / 2),
      Math.round(cy - h + BOARD.foot * step),
      Math.round(w),
      Math.round(h),
    );
    // The river's names, in the lettering of the pieces.
    const { river } = sprites;
    const [rw, rh] = [river.width / 2, river.height / 2];
    for (const i of [0, 1]) {
      const [dw, dh] = [RIVER.w * step, RIVER.h * step * DEPTH];
      const x = cx + (i ? 2 : -2) * step - dw / 2;
      const top = this.labels === 'viet' ? rh : 0;
      ctx.globalAlpha = 0.86;
      ctx.drawImage(river, i * rw, top, rw, rh, x, cy - dh / 2, dw, dh);
      ctx.globalAlpha = 1;
    }
    // The lamplight on the board.
    const glow = ctx.createRadialGradient(cx - step * 2, cy - step * 3, 0, cx, cy, step * 7.5);
    glow.addColorStop(0, 'rgb(255 214 150 / 0.16)');
    glow.addColorStop(0.5, 'rgb(255 190 120 / 0.03)');
    glow.addColorStop(1, 'rgb(10 2 0 / 0.36)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - bw / 2, cy - BOARD.z * step * DEPTH, bw, bh);
    for (const tray of [trays.mine, trays.theirs]) this.drawTray(ctx, tray);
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
    ctx.fillStyle = '#35140a';
    ctx.beginPath();
    ctx.roundRect(x - 3 * line, y - 3 * line, w + 6 * line, h + 6 * line, r + 3 * line);
    ctx.fill();
    ctx.restore();
    const well = ctx.createLinearGradient(0, y, 0, y + h);
    well.addColorStop(0, '#1c0a05');
    well.addColorStop(0.35, '#43200f');
    well.addColorStop(1, '#5a2f18');
    ctx.fillStyle = well;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.strokeStyle = 'rgb(232 222 196 / 0.45)';
    ctx.lineWidth = line;
    ctx.stroke();
  }

  /** The tea on the bare mat, when there is room for it. */
  private drawTea(ctx: CanvasRenderingContext2D) {
    const { step, spare } = this.place as Place;
    const size = Math.min(step * 1.05, spare.w / TEA.w, spare.h / TEA.h);
    if (size < 30 * this.ratio) return;
    const [w, h] = [TEA.w * size, TEA.h * size];
    const x = spare.x + (spare.w - w) / 2;
    const y = spare.y + (spare.h - h) / 2;
    ctx.save();
    ctx.translate(x + w * 0.54, y + h * 0.6);
    ctx.scale(w * 0.54, h * 0.48);
    const g = ctx.createRadialGradient(0, 0, 0.6, 0, 0, 1);
    g.addColorStop(0, 'rgb(6 2 0 / 0.8)');
    g.addColorStop(1, 'rgb(6 2 0 / 0)');
    ctx.fillStyle = g;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
    ctx.drawImage(this.sprites.tea, x, y, w, h);
  }
}

const GOLD = '#ffc94d';
const JADE = '#8fe0a4';

/** The point of the general of `id`'s side. */
const generalOf = (state: State, id: string) =>
  state.board.indexOf(id === state.players[0] ? 'K' : 'k');
