/**
 * What the shadows do once the picture is whole: each scene moves the things like a puppeteer and draws what
 * they cannot be, in ink (dark) and light. Places are in units of the screen, in the goal's own picture.
 */
import type { Level } from '../server/game/model.js';
import { type Hold, WALL } from '../server/game/shadow.js';

/** A scene at `t` seconds; it goes on for ever. */
export type Act = (s: Show, t: number) => void;

interface Move {
  x?: number;
  y?: number;
  /** Radians, counterclockwise, about `at`. */
  roll?: number;
  /** Radians about the thing's own axis. */
  turn?: number;
  /** Times its size, about `at`. */
  size?: number;
  /** What it turns about; the thing's own middle without it. */
  at?: readonly [number, number];
}

const PX = 64;
const TAU = Math.PI * 2;
const INK = '#f00';
const LIGHT = '#0f0';

export class Show {
  readonly canvas = document.createElement('canvas');
  private readonly g: CanvasRenderingContext2D;
  /** How far the scene has set in, 0 to 1. */
  private rise = 0;
  private parts: Move[][] = [];
  private whole: Move[] = [];
  private t = 0;

  constructor() {
    this.canvas.width = WALL.width * PX;
    this.canvas.height = WALL.height * PX;
    this.g = this.canvas.getContext('2d') as CanvasRenderingContext2D;
    this.clear();
  }

  clear() {
    this.g.setTransform(1, 0, 0, 1, 0, 0);
    this.g.globalAlpha = 1;
    this.g.fillStyle = '#000';
    this.g.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  begin(level: Level, rise: number) {
    this.clear();
    this.rise = rise * rise * (3 - 2 * rise);
    this.parts = level.goals.map(() => []);
    this.whole = [];
    this.g.setTransform(PX, 0, 0, -PX, (WALL.width / 2) * PX, (WALL.height / 2) * PX);
    this.g.globalAlpha = this.rise;
    this.g.lineCap = 'round';
    this.g.lineJoin = 'round';
  }
  end() {
    this.g.globalAlpha = 1;
  }

  /** Moves the whole picture. */
  all(move: Move) {
    this.whole.push(move);
  }
  /** Moves some of the things, by their places in the goal. */
  part(which: number | readonly number[], move: Move) {
    for (const i of typeof which === 'number' ? [which] : which) this.parts[i]?.push(move);
  }

  private carry(point: { x: number; y: number }, moves: readonly Move[], scale: { by: number }) {
    for (const { x = 0, y = 0, roll = 0, size = 1, at } of moves) {
      const k = this.rise;
      if (at) {
        const [c, s] = [Math.cos(roll * k), Math.sin(roll * k)];
        const grow = 1 + (size - 1) * k;
        const [dx, dy] = [(point.x - at[0]) * grow, (point.y - at[1]) * grow];
        point.x = at[0] + dx * c - dy * s;
        point.y = at[1] + dx * s + dy * c;
      }
      point.x += x * k;
      point.y += y * k;
      scale.by *= 1 + (size - 1) * k;
    }
  }

  /** Where a held thing is taken by the scene. */
  moved(i: number, hold: Hold): Hold {
    const moves = [...(this.parts[i] ?? []), ...this.whole];
    const point = { x: hold.x, y: hold.y };
    const scale = { by: 1 };
    this.carry(point, moves, scale);
    const sum = (key: 'roll' | 'turn') =>
      moves.reduce((n, it) => n + (it[key] ?? 0), 0) * this.rise;
    return {
      ...point,
      roll: hold.roll + sum('roll'),
      turn: hold.turn + sum('turn'),
      scale: Math.min(1.9, hold.scale * scale.by),
    };
  }

  /** Where a spot on thing `i` is taken; -1: a spot of the whole picture. */
  spot(i: number, x: number, y: number) {
    const point = { x, y };
    this.carry(point, [...(this.parts[i] ?? []), ...this.whole], { by: 1 });
    return point;
  }

  /** The pen, for dark or light. */
  pen(light: boolean, width = 0.12): CanvasRenderingContext2D {
    this.g.fillStyle = light ? LIGHT : INK;
    this.g.strokeStyle = light ? LIGHT : INK;
    this.g.lineWidth = width;
    return this.g;
  }
  dot(light: boolean, x: number, y: number, r: number, ry = r) {
    const g = this.pen(light);
    g.beginPath();
    g.ellipse(x, y, r, ry, 0, 0, TAU);
    g.fill();
  }
  line(light: boolean, points: readonly (readonly [number, number])[], width = 0.12) {
    const g = this.pen(light, width);
    g.beginPath();
    points.forEach(([x, y], i) => {
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    });
    g.stroke();
  }
  arc(light: boolean, x: number, y: number, r: number, from: number, to: number, width = 0.1) {
    const g = this.pen(light, width);
    g.beginPath();
    g.arc(x, y, r, from, to);
    g.stroke();
  }
  /** A light eye on thing `i` that blinks now and then. */
  eye(i: number, x: number, y: number, r = 0.15, t = this.t) {
    const at = this.spot(i, x, y);
    const shut = (t + 0.4) % 2.9 < 0.13 ? 0.12 : 1;
    this.dot(true, at.x, at.y, r, r * shut);
  }
  /** Two happy eyes and a mouth. */
  face(i: number, x: number, y: number, wide = 0.35, open = 0) {
    this.eye(i, x - wide, y, 0.11);
    this.eye(i, x + wide, y, 0.11);
    const at = this.spot(i, x, y - 0.32);
    const g = this.pen(true, 0.09);
    g.beginPath();
    g.arc(at.x, at.y, wide * 0.75, Math.PI, TAU);
    if (open > 0.3) g.fill();
    else g.stroke();
  }
  /** Words in light. */
  say(words: string, x: number, y: number, size = 0.75, turn = 0) {
    const g = this.pen(true);
    g.save();
    g.font = `${size * PX}px "Patrick Hand", sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    // Whole on the cloth, however long the words are.
    const side = 5.6 - g.measureText(words).width / PX / 2;
    g.translate(Math.max(-side, Math.min(side, x)), Math.max(-4.1, Math.min(4.1, y)));
    g.scale(1 / PX, -1 / PX);
    g.rotate(turn);
    g.fillText(words, 0, 0);
    g.restore();
  }
  /** Says each in turn, `each` seconds long. */
  talk(lines: readonly string[], x: number, y: number, each = 1.9, size = 0.75) {
    const n = Math.floor(this.t / each) % lines.length;
    const since = this.t % each;
    const words = lines[n];
    if (!words || since > each - 0.25) return;
    this.say(words, x, y + 0.25 * (1 - Math.min(1, since * 6)), size);
  }
  waves(y: number, count = 3, speed = 1) {
    for (let k = 0; k < count; k++) {
      const points: [number, number][] = [];
      for (let x = -6; x <= 6; x += 0.25) {
        const run = x * 1.5 + this.t * speed * (k % 2 ? -1.6 : 1.9) + k * 2;
        points.push([x, y - k * 0.55 + 0.16 * Math.sin(run)]);
      }
      this.line(false, points, 0.14 + k * 0.05);
    }
  }
  bubbles(x: number, y: number, n = 5) {
    for (let k = 0; k < n; k++) {
      const p = (this.t * 0.45 + k / n) % 1;
      const r = 0.1 + 0.13 * p;
      this.arc(true, x + 0.3 * Math.sin(p * 9 + k), y + p * 3.4, r, 0, TAU, 0.07 * (1 - p) + 0.02);
    }
  }
  star(light: boolean, x: number, y: number, r: number, turn = 0, points = 4) {
    const g = this.pen(light);
    g.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = turn + (i / points) * Math.PI;
      const far = i % 2 ? r * 0.38 : r;
      g.lineTo(x + Math.sin(a) * far, y + Math.cos(a) * far);
    }
    g.closePath();
    g.fill();
  }
  twinkle(spots: readonly (readonly [number, number])[], r = 0.26) {
    spots.forEach(([x, y], i) => {
      this.star(true, x, y, r * (0.65 + 0.35 * Math.sin(this.t * 3 + i * 1.9)), 0);
    });
  }
  /** A crescent of a bird far away. */
  bird(x: number, y: number, size = 0.4, beat = 6) {
    const lift = size * (0.25 + 0.4 * Math.sin(this.t * beat + x));
    this.line(
      false,
      [
        [x - size, y + lift],
        [x, y],
        [x + size, y + lift],
      ],
      0.1,
    );
  }
  ground(y: number, speed = 0) {
    this.line(
      false,
      [
        [-6, y],
        [6, y],
      ],
      0.14,
    );
    for (let k = 0; k < 7; k++) {
      const x = 6 - ((this.t * speed + k * 1.9) % 13.3);
      this.line(
        false,
        [
          [x, y],
          [x + 0.18, y + 0.5],
        ],
        0.1,
      );
      this.line(
        false,
        [
          [x, y],
          [x - 0.2, y + 0.36],
        ],
        0.1,
      );
    }
  }
  at(t: number) {
    this.t = t;
  }
}

/** Swings between -1 and 1 once every `period` seconds. */
const wag = (t: number, period: number, phase = 0) => Math.sin((t / period + phase) * TAU);
/** Hops: 0 on the ground, 1 at the top. */
const hop = (t: number, period: number, phase = 0) =>
  Math.abs(Math.sin((t / period + phase) * Math.PI));

const scenes: Record<string, Act> = {
  ca(s, t) {
    s.all({ x: 0.5 * wag(t, 4), y: 0.35 * wag(t, 2.6), roll: 0.09 * wag(t, 2.6, 0.2), at: [0, 0] });
    s.part(1, { turn: 0.95 * wag(t, 0.62) });
    s.waves(4, 2);
    s.eye(0, -2.35, 0.35, 0.2);
    const mouth = s.spot(0, -3.3, 0.2);
    s.bubbles(mouth.x, mouth.y);
  },
  'long-den'(s, t) {
    s.all({ roll: 0.16 * wag(t, 2.4), at: [0, -4.6] });
    s.part(1, { roll: t * 0.9 });
    const c = s.spot(-1, 0, 1.1);
    s.dot(true, c.x, c.y, 0.32 + 0.05 * wag(t, 0.5));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + t * 0.3;
      const [near, far] = [2.05, 2.5 + 0.35 * wag(t, 0.9, i / 3)];
      s.line(
        true,
        [
          [c.x + Math.cos(a) * near, c.y + Math.sin(a) * near],
          [c.x + Math.cos(a) * far, c.y + Math.sin(a) * far],
        ],
        0.09,
      );
    }
    s.talk(['Tùng dinh dinh…', 'cắc tùng dinh dinh!'], 0, 4.2, 1.7);
  },
  tho(s, t) {
    s.all({ y: 0.95 * hop(t, 0.8), roll: 0.07 * wag(t, 1.6), at: [0, -2.8] });
    s.part(1, { roll: 0.24 * wag(t, 0.8), at: [-0.7, 0.2] });
    s.part(2, { roll: -0.24 * wag(t, 0.8, 0.12), at: [0.7, 0.2] });
    s.ground(-3);
    s.eye(0, -0.55, -0.8, 0.17);
    s.eye(0, 0.55, -0.8, 0.17);
    const nose = s.spot(0, 0, -1.35);
    s.dot(true, nose.x, nose.y, 0.12, 0.08);
    for (const side of [-1, 1]) {
      const a = s.spot(0, side * 0.12, -1.65);
      s.arc(true, a.x, a.y, 0.14, Math.PI, TAU, 0.06);
    }
    s.twinkle([
      [-4.6, 3.4],
      [4.4, 3.8],
      [3.6, 1.6],
      [-3.9, 0.9],
    ]);
  },
  vit(s, t) {
    s.all({
      y: 0.18 * wag(t, 1.7),
      roll: 0.07 * wag(t, 1.7, 0.2),
      x: 0.6 * wag(t, 6),
      at: [0.6, -2],
    });
    s.part([1, 2], { roll: 0.16 * wag(t, 0.85), at: [-1.2, -0.9] });
    s.part(2, { roll: 0.35 * Math.max(0, wag(t, 0.42)), at: [-2, 1.7] });
    s.waves(-2.5, 3);
    s.eye(1, -1.95, 2.1, 0.14);
    s.talk(['Cạp!', 'Cạp cạp!', 'Cạp cạp cạp!'], -3.6, 3.4, 1.1);
  },
  thuyen(s, t) {
    s.all({ roll: 0.1 * wag(t, 3), y: 0.16 * wag(t, 1.5), x: 0.5 * wag(t, 7), at: [0, -3] });
    s.part(2, { turn: 0.35 * wag(t, 3, 0.25) });
    s.waves(-3.1, 3);
    s.dot(true, 4.2, 3.2, 0.75 + 0.03 * wag(t, 2));
    s.bird(-3.6 + ((t * 0.4) % 3), 3.2);
    s.bird(-4.4 + ((t * 0.4) % 3), 2.6, 0.3);
  },
  'oc-sen'(s, t) {
    const pull = 0.5 + 0.5 * wag(t, 2.2);
    s.all({ x: 0.7 - ((t * 0.35) % 1.6) });
    s.part(0, { size: 1 + 0.07 * pull, at: [1.5, -2.8] });
    s.part(1, { roll: 0.12 * wag(t, 2.2), at: [0.5, -1.6] });
    s.part(2, { roll: 0.2 * wag(t, 1.1), at: [-2.2, -1.6] });
    s.ground(-2.95);
    const c = s.spot(1, 0.5, 0);
    const g = s.pen(true, 0.13);
    g.beginPath();
    for (let a = 0; a < 15; a += 0.25) {
      const r = 0.09 * a;
      g.lineTo(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r);
    }
    g.stroke();
    s.talk(['Từ từ…', 'rồi cũng tới…'], -2.6, 2.6, 2.4);
  },
  meo(s, t) {
    s.part(3, { roll: 0.32 * wag(t, 1.7), at: [1.1, -2.2] });
    s.part([1, 2], { roll: 0.13 * wag(t, 3.4), at: [0, 0.2] });
    s.part(0, { size: 1 + 0.02 * wag(t, 1.7), at: [0, -3.2] });
    s.ground(-3.3);
    const wide = t % 4 < 2.6 ? 0.21 : 0.05;
    for (const x of [-0.45, 0.45]) {
      const e = s.spot(1, x, 1.35);
      s.dot(true, e.x, e.y, 0.2, wide);
    }
    for (const side of [-1, 1]) {
      for (const lift of [-0.12, 0.08]) {
        const a = s.spot(1, side * 0.25, 0.85);
        const b = s.spot(1, side * 1, 0.85 + lift);
        s.line(
          true,
          [
            [a.x, a.y],
            [b.x, b.y],
          ],
          0.045,
        );
      }
    }
    s.talk(['Meo…', 'Meoo…', 'Có cá không?'], 2.9, 2.6, 1.9);
  },
  cua(s, t) {
    s.all({ x: 1.5 * wag(t, 3.4), y: 0.12 * hop(t, 0.3) });
    s.part(1, { x: 0.16 * wag(t, 0.24) });
    s.part(2, { roll: 0.3 * wag(t, 0.9), at: [-1.2, -0.4] });
    s.part(3, { roll: -0.3 * wag(t, 0.9, 0.2), at: [1.2, -0.4] });
    s.waves(-3.2, 2);
    for (const x of [-0.5, 0.5]) {
      const [a, b] = [s.spot(0, x, 0.3), s.spot(0, x * 1.3, 1)];
      s.line(
        false,
        [
          [a.x, a.y],
          [b.x, b.y],
        ],
        0.12,
      );
      s.dot(false, b.x, b.y, 0.27);
      s.eye(0, x * 1.3, 1, 0.13);
    }
  },

  rua(s, t) {
    s.all({
      x: 0.9 - ((t * 0.25) % 2),
      y: 0.08 * hop(t, 1),
      roll: 0.03 * wag(t, 2),
      at: [0.4, -2],
    });
    s.part(2, { x: 0.35 * wag(t, 2.6), y: -0.3 * wag(t, 2.6) });
    s.part(1, { turn: 0.2 * wag(t, 2) });
    s.ground(-2.35);
    s.eye(2, -2.75, -0.85, 0.12);
    for (const [x, y, r] of [
      [0.4, 0.6, 0.42],
      [-0.7, 0.2, 0.32],
      [1.5, 0.2, 0.32],
    ] as const) {
      const c = s.spot(0, x, y);
      const g = s.pen(true, 0.07);
      g.beginPath();
      for (let i = 0; i <= 6; i++) {
        g.lineTo(c.x + Math.cos((i / 6) * TAU) * r, c.y + Math.sin((i / 6) * TAU) * r);
      }
      g.stroke();
    }
  },
  chuot(s, t) {
    const sniff = wag(t, 0.3) * (t % 2 < 1 ? 1 : 0.1);
    s.part([0, 1], { roll: 0.05 * sniff, at: [1.2, -1] });
    s.part(1, { size: 1 + 0.06 * wag(t, 0.9), at: [-0.4, 0.3] });
    s.part(2, { roll: 0.2 * wag(t, 1.3), at: [1, -0.4] });
    s.all({ x: -0.4 + 0.6 * wag(t, 3.8) });
    s.ground(-2.4);
    s.eye(0, -1, -0.35, 0.14);
    for (const lift of [-0.5, 0, 0.5]) {
      const [a, b] = [s.spot(0, -2, -0.6), s.spot(0, -2.7, -0.6 + lift + 0.06 * sniff)];
      s.line(
        false,
        [
          [a.x, a.y],
          [b.x, b.y],
        ],
        0.05,
      );
    }
    s.talk(['Chít!', 'Chít chít!'], -2.6, 2.4, 1.2);
  },
  trau(s, t) {
    s.all({ roll: 0.1 * wag(t, 2.4), y: 0.1 * wag(t, 1.2), at: [0, 0] });
    s.part(2, { roll: 0.35 * wag(t, 0.8), at: [-1.4, 0] });
    s.part(3, { roll: -0.35 * wag(t, 0.8, 0.1), at: [1.4, 0] });
    s.part(1, { y: 0.06 * wag(t, 0.7) });
    s.eye(1, -0.72, -0.6, 0.17);
    s.eye(1, 0.72, -0.6, 0.17);
    const nose = s.spot(1, 0, -2.75);
    s.arc(true, nose.x, nose.y, 0.32, Math.PI * 1.1, TAU * 0.95, 0.12);
    s.talk(['Nghé ọ…', 'Nghé ơi nghé à…'], 0, 4, 2.2);
  },
  voi(s, t) {
    const up = Math.max(0, wag(t, 3));
    s.part(1, { roll: -0.14 * wag(t, 3), at: [0.2, 0.4] });
    s.all({ y: 0.07 * hop(t, 0.75), roll: 0.02 * wag(t, 1.5), at: [0.8, -3] });
    s.ground(-3.35);
    s.eye(1, -1.75, 1.35, 0.14);
    const tail = [s.spot(0, 3.1, 0.6), s.spot(0, 3.7 + 0.2 * wag(t, 0.8), -0.5)] as const;
    s.line(
      false,
      [
        [tail[0].x, tail[0].y],
        [tail[1].x, tail[1].y],
      ],
      0.14,
    );
    const tip = s.spot(1, -3.85, 1.85);
    for (let k = 0; k < 16; k++) {
      const p = (t * 1.1 + k / 16) % 1;
      const spread = -1.4 + ((k * 7) % 5) * 0.22;
      const y = tip.y + p * 2.6 - p * p * 3.8;
      s.dot(true, tip.x + spread * p, y, 0.1 * Math.min(1, up * 3) * (1 - p * 0.5));
    }
  },
  buom(s, t) {
    s.all({ x: 0.9 * wag(t, 5), y: 0.6 * wag(t, 2.5), roll: 0.14 * wag(t, 5, 0.2), at: [0, 0] });
    const beat = 0.62 + 0.62 * wag(t, 0.55);
    s.part([0, 2], { turn: beat, x: 0.32 * beat });
    s.part([1, 3], { turn: -beat, x: -0.32 * beat });
    for (const [x, h] of [
      [-4.6, 1.5],
      [-3.7, 1.1],
      [4, 1.3],
      [4.8, 1.7],
    ] as const) {
      const lean = 0.12 * wag(t, 2, x);
      s.line(
        false,
        [
          [x, -5],
          [x + lean, -5 + h],
        ],
        0.1,
      );
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * TAU + lean;
        s.dot(false, x + lean + Math.cos(a) * 0.28, -5 + h + Math.sin(a) * 0.28, 0.2);
      }
      s.dot(true, x + lean, -5 + h, 0.13);
    }
  },
  co(s, t) {
    const dip = Math.max(0, wag(t, 3.4)) ** 2;
    s.part([2, 3], { roll: 1.15 * dip, at: [0.1, -0.2] });
    s.part(3, { roll: 0.2 * wag(t, 0.5) * dip, at: [-1.5, 3] });
    s.part(0, { roll: 0.08 * dip, at: [0.6, -0.4] });
    s.waves(-3.9, 2);
    s.eye(2, -1.5, 3.2, 0.12);
    s.dot(true, 4.3, 3.4, 0.7);
    s.bird(-4, 3.6 + 0.2 * wag(t, 3), 0.42, 4);
    s.bird(2.4, 4, 0.35, 5);
  },
  sen(s, t) {
    const open = 0.5 - 0.5 * Math.cos((t / 4) * TAU);
    s.part(1, { roll: 0.42 * open, at: [-0.3, -0.2] });
    s.part(2, { roll: -0.42 * open, at: [0.3, -0.2] });
    s.part([0, 1, 2], { roll: 0.05 * wag(t, 3), at: [0, -4] });
    s.part(4, { turn: 0.16 * wag(t, 3) });
    s.waves(-4.3, 1);
    for (let k = 0; k < 9; k++) {
      const p = (t * 0.22 + k / 9) % 1;
      const x = ((k * 5) % 9) * 0.45 - 1.8 + 0.4 * Math.sin(p * 8 + k);
      s.dot(true, x, 1 + p * 3.8, 0.09 * Math.sin(p * Math.PI));
    }
    const at = [2.6 + 0.8 * wag(t, 2.7), 2.6 + 0.5 * wag(t, 1.9)] as const;
    s.line(
      false,
      [
        [at[0] - 0.5, at[1]],
        [at[0] + 0.4, at[1]],
      ],
      0.09,
    );
    for (const x of [-0.12, 0.12]) {
      s.line(
        false,
        [
          [at[0] + x, at[1] - 0.4],
          [at[0] + x, at[1] + 0.4],
        ],
        0.06 + 0.04 * hop(t, 0.12),
      );
    }
  },
  coc(s, t) {
    const puff = Math.max(0, wag(t, 1.6));
    s.part(0, { size: 1 + 0.12 * puff, at: [0, -1.1] });
    s.part([1, 2], { y: 0.28 * puff });
    s.all({ y: 0.5 * Math.max(0, wag(t, 3.2, 0.5)) });
    s.eye(1, -1.05, 1.4, 0.22);
    s.eye(2, 1.05, 1.4, 0.22);
    const mouth = s.spot(0, 0, 0.35 + 0.2 * puff);
    s.arc(true, mouth.x, mouth.y, 1.05, Math.PI * 1.15, Math.PI * 1.85, 0.1);
    for (let k = 0; k < 22; k++) {
      const p = (t * 1.3 + ((k * 7) % 22) / 22) % 1;
      const x = -6 + (k * 12.4) / 22;
      const y = 5.4 - p * 11;
      s.line(
        false,
        [
          [x, y],
          [x - 0.14, y - 0.6],
        ],
        0.05,
      );
    }
    s.talk(['Ộp!', 'Ộp ộp!', 'Mưa đi trời ơi!'], 0, 3.7, 1.5);
  },

  'cay-da'(s, t) {
    const lift = Math.max(0, wag(t, 7));
    s.part(1, { roll: 0.05 * wag(t, 2), at: [0, -1] });
    s.part(2, { roll: 0.05 * wag(t, 2, 0.15), at: [0, -1] });
    s.part(3, { roll: 0.04 * wag(t, 2.4), at: [0, -1] });
    s.all({ y: 0.55 * lift, roll: 0.05 * lift * wag(t, 0.7), at: [0, 0] });
    // Cuội hangs on to the root.
    const root = s.spot(0, 1.7, -4.1);
    const kick = 0.25 * wag(t, 0.5) * (0.2 + lift);
    const hand = lift > 0.02 ? root : { x: 2.3, y: -3.6 };
    const [x, y] = [hand.x + 0.55, Math.max(-3.7, hand.y - 0.35)];
    s.dot(false, x, y + 0.35, 0.24);
    s.line(
      false,
      [
        [x, y],
        [x + kick * 0.4, y - 0.75],
      ],
      0.26,
    );
    s.line(
      false,
      [
        [x, y - 0.05],
        [hand.x, hand.y],
      ],
      0.1,
    );
    s.line(
      false,
      [
        [x + kick * 0.4, y - 0.7],
        [x + kick - 0.15, y - 1.25],
      ],
      0.1,
    );
    s.line(
      false,
      [
        [x + kick * 0.4, y - 0.7],
        [x - kick + 0.25, y - 1.25],
      ],
      0.1,
    );
    s.line(
      false,
      [
        [-6, -4.95],
        [6, -4.95],
      ],
      0.2,
    );
    if (lift > 0.15) s.say('Ối! Cây của tôi!', 3.6, -1.8, 0.62);
    s.twinkle([
      [-5, 3.9],
      [4.9, 3.6],
      [-4.6, -1],
    ]);
  },
  cong(s, t) {
    const open = 0.5 - 0.5 * Math.cos((t / 4.4) * TAU);
    s.part(0, { turn: 1.25 * open });
    s.part([1, 2], { roll: 0.06 * wag(t, 1.1), at: [0, -4] });
    s.ground(-4.05);
    if (open < 0.55) {
      const wide = Math.cos(1.25 * open);
      for (let i = 0; i < 7; i++) {
        const a = (28 + i * 20.7) * (TAU / 360);
        const [x, y] = [Math.cos(a) * 2.75 * wide, 0.4 + Math.sin(a) * 2.75];
        s.dot(true, x, y, 0.27 * wide, 0.27);
        const g = s.pen(false);
        g.fillStyle = '#000';
        g.beginPath();
        g.ellipse(x, y, 0.13 * wide, 0.13, 0, 0, TAU);
        g.fill();
      }
    }
    for (const x of [-0.25, 0, 0.25]) {
      const [a, b] = [s.spot(1, x * 0.2, 0.55), s.spot(1, x, 1.05)];
      s.line(
        true,
        [
          [a.x, a.y],
          [b.x, b.y],
        ],
        0.06,
      );
    }
    s.eye(1, -0.16, -0.5, 0.1);
    s.eye(1, 0.16, -0.5, 0.1);
  },
  chuon(s, t) {
    s.all({
      x: 1.1 * wag(t, 4.4),
      y: 0.7 * wag(t, 2.2),
      roll: 0.2 * wag(t, 4.4, 0.25),
      at: [0, 0],
    });
    const beat = 0.16 * wag(t, 0.11);
    s.part([2, 4], { roll: beat, turn: 0.5 * wag(t, 0.11), at: [0, 0.6] });
    s.part([3, 5], { roll: -beat, turn: 0.5 * wag(t, 0.11), at: [0, 0.6] });
    s.eye(1, -0.3, 2.3, 0.19);
    s.eye(1, 0.3, 2.3, 0.19);
    s.talk(['Bay thấp thì mưa', 'Bay cao thì nắng', 'Bay vừa thì râm'], 0, -4.2, 2.1, 0.66);
  },
  lon(s, t) {
    s.all({ y: 0.4 * hop(t, 0.62), roll: 0.06 * wag(t, 1.24), at: [0.4, -2] });
    s.part(4, { roll: t * 5, x: 0.05 * wag(t, 0.3) });
    s.part(2, { roll: 0.2 * wag(t, 0.62), at: [-0.4, 1] });
    s.ground(-3.4);
    s.eye(0, -0.7, 0.35, 0.15);
    const p = (t % 1.9) / 1.9;
    const slot = s.spot(0, 0.7, 1.7);
    s.line(
      true,
      [
        [slot.x - 0.35, slot.y],
        [slot.x + 0.35, slot.y],
      ],
      0.09,
    );
    if (p < 0.62) {
      const y = 4.6 - (4.6 - slot.y) * (p / 0.62) ** 2;
      s.dot(true, slot.x, y, 0.32 * Math.abs(Math.cos(p * 22)) + 0.05, 0.32);
    } else if (p < 0.92) s.say('Leng keng!', 2.4, 3.2, 0.7);
  },
  tom(s, t) {
    const flick = Math.max(0, wag(t, 1.8)) ** 3;
    s.all({
      x: 0.4 + 0.7 * flick - 0.2 * wag(t, 3.6),
      y: 0.25 * wag(t, 2.6),
      roll: 0.12 * flick,
      at: [0, 0],
    });
    s.part(2, { roll: -0.8 * flick, at: [1.9, -0.7] });
    s.part(1, { x: 0.12 * wag(t, 0.22) });
    s.part(3, { roll: 0.16 * wag(t, 1.1), at: [-1.8, 0.5] });
    s.part(4, { roll: 0.16 * wag(t, 1.1, 0.3), at: [-1.8, 0.5] });
    s.eye(0, -2.05, 0.35, 0.13);
    s.waves(3.9, 1);
    s.bubbles(-3.4, -1.5, 5);
    for (const x of [-4.8, -4.2, 4.6]) {
      const points = [0, 1, 2, 3, 4].map((i): [number, number] => [
        x + 0.16 * i * wag(t, 2.4, i * 0.12),
        -5 + i * 0.55,
      ]);
      s.line(false, points, 0.2);
    }
  },
  bom(s, t) {
    const n = Math.floor(t / 2) % 4;
    const glad = n === 3;
    s.part(3, { roll: 0.26 * wag(t, 0.8), at: [1.2, -1.3] });
    s.part([0, 1], {
      roll: glad ? 0.14 * wag(t, 0.5) : 0.1 * wag(t, 0.42),
      x: glad ? 0 : 0.14 * wag(t, 0.42),
      at: [0, 1],
    });
    s.all({ y: glad ? 0.45 * hop(t, 0.5) : 0 });
    s.ground(-4.15);
    s.face(0, 0, 2.15, 0.34, glad ? 1 : 0);
    s.talk(
      ['Đổi ba bò chín trâu?', 'Đổi ao sâu cá mè?', 'Đổi ba bè gỗ lim?', 'Nắm xôi? Đổi!'],
      -3.1,
      4,
      2,
      0.62,
    );
  },
  ngua(s, t) {
    s.all({
      y: 0.55 * hop(t, 0.56),
      roll: 0.1 * wag(t, 0.56, 0.1),
      x: 0.4 * wag(t, 3),
      at: [0.6, -1],
    });
    s.part(2, { turn: 0.55 * wag(t, 0.56) });
    s.part(1, { roll: 0.12 * wag(t, 0.56, 0.3), at: [-1, -0.5] });
    s.part(3, { roll: 0.3 * wag(t, 0.56, 0.5), at: [2.3, 0.4] });
    s.ground(-3.5, 6);
    s.eye(1, -2.3, 2.15, 0.1);
    for (let k = 0; k < 6; k++) {
      const p = (t * 1.6 + k / 6) % 1;
      s.dot(false, 2.6 + p * 2.8, -3.2 + p * 0.5, 0.24 * (1 - p));
    }
    s.talk(['Nhong nhong nhong…', 'ngựa ông đã về!'], 0.6, 3.7, 1.8);
  },
  'ca-sau'(s, t) {
    const open = Math.max(0, wag(t, 1.7)) ** 0.6;
    s.part([0, 5], { roll: -0.42 * open, at: [-0.7, 0.1] });
    s.part(1, { roll: 0.16 * open, at: [-0.7, -0.3] });
    s.part(3, { roll: 0.35 * wag(t, 1.7), at: [2.4, -0.3] });
    s.all({ x: 0.3 * wag(t, 3.4), y: 0.1 * wag(t, 2.2) });
    s.waves(-1.9, 3);
    s.eye(5, -1.05, 0.95, 0.17);
    const p = (t % 3.4) / 3.4;
    s.bird(
      -5.4 + p * 3 + (p > 0.55 ? (p - 0.55) * 9 : 0),
      2.1 + (p > 0.55 ? (p - 0.55) * 7 : 0),
      0.4,
      11,
    );
    if (open < 0.05) s.say('Phập!', -3.6, 2.7, 0.8);
  },

  'doi-chuot'(s, t) {
    s.all({ x: 0.5 - ((t * 0.3) % 1.2), y: 0.16 * hop(t, 0.45) });
    s.part(2, { roll: 0.2 * wag(t, 0.9), at: [1, -0.2] });
    s.part(1, { size: 1 + 0.05 * wag(t, 0.45) });
    for (const x of [-1.78, 1.78]) {
      s.eye(0, x - 0.95, -0.2, 0.13);
      const a = s.spot(-1, x + 0.1, -1.6);
      for (const d of [-0.4, 0.4]) {
        const step = 0.22 * wag(t, 0.45, d > 0 ? 0.5 : 0);
        s.line(
          false,
          [
            [a.x + d, a.y],
            [a.x + d + step, a.y - 0.75],
          ],
          0.14,
        );
      }
    }
    // The bride's palanquin light and a trumpet.
    const lamp = s.spot(-1, -4.4, 1.3);
    s.line(
      false,
      [
        [lamp.x, -0.6],
        [lamp.x, lamp.y + 0.9],
      ],
      0.09,
    );
    s.dot(true, lamp.x + 0.06 * wag(t, 0.9), lamp.y + 0.4, 0.4, 0.5);
    s.ground(-2.45, 0.3);
    s.talk(['Tò te tí te…', 'Chuột cưới vợ!', 'Mời mèo đi chỗ khác'], 0, 3.1, 1.9);
  },
  'choi-trau'(s, t) {
    const p = (t % 1.8) / 1.8;
    const rush = p < 0.45 ? (p / 0.45) ** 2 : Math.max(0, 1 - (p - 0.45) / 0.5);
    const size = 1.05 - 0.2 * rush;
    s.part([0, 1], { size, at: [0, 0.4] });
    s.all({ y: 0.1 * hop(t, 0.3) * (1 - rush) });
    const half = 1.15 * (2.5 * size - 1);
    for (const x of [-half, half]) {
      s.eye(1, x - 0.4 * size, -0.05, 0.12);
      s.eye(1, x + 0.4 * size, -0.05, 0.12);
    }
    if (p > 0.42 && p < 0.72) {
      const k = (p - 0.42) / 0.3;
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU + 0.2;
        const [from, to] = [0.3 + k * 1.1, 0.6 + k * 1.7];
        s.line(
          true,
          [
            [Math.cos(a) * from, 1.6 + Math.sin(a) * from],
            [Math.cos(a) * to, 1.6 + Math.sin(a) * to],
          ],
          0.12 * (1 - k),
        );
      }
      s.say('Cốp!', 0, 3.7, 1);
    }
    s.ground(-3.6);
  },
  cu(s, t) {
    s.part(0, { roll: 0.0, y: 0.12 * wag(t, 2.6) });
    s.part(1, { size: 1 + 0.04 * wag(t, 2.6), at: [0, -1.6] });
    s.line(
      false,
      [
        [-6, -4.3],
        [6, -4],
      ],
      0.34,
    );
    const look = [0.17 * wag(t, 3.9), 0.1 * wag(t, 2.7)] as const;
    const shut = (t + 1) % 3.2 < 0.16 ? 0.1 : 1;
    for (const x of [-1.05, 1.05]) {
      const e = s.spot(0, x, 1);
      s.dot(true, e.x, e.y, 0.68, 0.68 * shut);
      const g = s.pen(false);
      g.fillStyle = '#000';
      g.beginPath();
      g.ellipse(e.x + look[0], e.y + look[1], 0.3, 0.3 * shut, 0, 0, TAU);
      g.fill();
    }
    const beak = s.spot(0, 0, 0.35);
    s.star(true, beak.x, beak.y, 0.24, Math.PI, 3);
    s.dot(true, 4.4, 3.5, 0.72);
    s.talk(['Cú…', 'Cú… cú…', 'Ngủ đi, khuya rồi'], -3.9, 3.4, 2, 0.7);
  },
  'xe-do'(s, t) {
    s.all({ y: 0.12 * hop(t, 0.34), roll: 0.02 * wag(t, 0.68), at: [0, -1] });
    s.part(1, { roll: -t * 6 });
    s.ground(-2.5, 5);
    for (let i = 0; i < 5; i++) {
      const c = s.spot(-1, -2 + i, 0.75);
      const g = s.pen(true);
      g.fillRect(c.x - 0.36, c.y - 0.4, 0.72, 0.8);
      const head = s.pen(false);
      head.fillStyle = '#000';
      head.beginPath();
      head.arc(
        c.x + 0.05 * wag(t, 0.6, i * 0.3),
        c.y - 0.14 + 0.05 * hop(t, 0.34, i * 0.2),
        0.21,
        0,
        TAU,
      );
      head.fill();
      head.fillRect(c.x - 0.3, c.y - 0.42, 0.6, 0.14);
    }
    const lamp = s.spot(-1, -2.65, -0.4);
    s.dot(true, lamp.x, lamp.y, 0.2);
    for (let k = 0; k < 6; k++) {
      const p = (t * 0.9 + k / 6) % 1;
      s.dot(false, 2.9 + p * 2.6, -0.9 + p * 1.1, 0.12 + 0.26 * p * (1 - p) * 4);
    }
    s.talk(['Lên xe, lên xe!', 'Còn một chỗ nè!', 'Bíp bíp!'], 0, 3.6, 1.7);
  },
  doi(s, t) {
    const beat = wag(t, 0.7);
    s.all({ y: 0.45 * wag(t, 2.8) - 0.1 * beat, x: 0.5 * wag(t, 4.6) });
    s.part([2, 3], { y: 0.3 * beat, size: 1 + 0.12 * beat, at: [0, 0.9] });
    s.eye(0, -0.32, 0.5, 0.14);
    s.eye(0, 0.32, 0.5, 0.14);
    for (const x of [-0.13, 0.13]) {
      const f = s.spot(0, x, 0.12);
      s.star(true, f.x, f.y, 0.11, Math.PI, 3);
    }
    s.dot(true, -4.3, -2.9, 0.9);
    s.twinkle([
      [4.4, -2.6],
      [2.9, -3.7],
      [-1.8, -3.5],
    ]);
  },
  'tam-cam'(s, t) {
    s.all({ x: 0.3 * wag(t, 2.4), y: 0.12 * hop(t, 0.6) });
    s.part(0, { roll: 0.1 * wag(t, 1.2), at: [0, 1.8] });
    s.part(2, { turn: 0.16 * wag(t, 1.2) });
    const half = 1.05 * (2.5 * 1.16 - 1);
    for (const [x, name] of [
      [-half, 'Tấm'],
      [half, 'Cám'],
    ] as const) {
      s.eye(1, x - 0.2, 1.15, 0.08);
      s.eye(1, x + 0.2, 1.15, 0.08);
      s.say(name, x, -3.4, 0.85);
    }
    const p = (t % 3) / 3;
    const fish = [-0.2 + 0.5 * wag(t, 3), -3.4 + 2.6 * Math.sin(p * Math.PI)] as const;
    s.dot(false, fish[0], fish[1], 0.36, 0.2);
    s.star(false, fish[0] + 0.45, fish[1], 0.25, Math.PI / 6, 3);
    s.waves(-4.4, 1);
  },
  'xe-dap'(s, t) {
    s.all({ y: 0.07 * hop(t, 0.4), roll: 0.02 * wag(t, 1.6), at: [0, -2.8] });
    for (const x of [-1.78, 1.78]) {
      const c = s.spot(0, x, -1.4);
      for (let i = 0; i < 4; i++) {
        const a = -t * 4 + (i / 4) * Math.PI;
        const [dx, dy] = [Math.cos(a) * 1.35, Math.sin(a) * 1.35];
        s.line(
          false,
          [
            [c.x - dx, c.y - dy],
            [c.x + dx, c.y + dy],
          ],
          0.045,
        );
      }
    }
    s.ground(-3.05, 4);
    // Whoever rides, with a hat that the wind takes.
    const seat = s.spot(-1, 0.6, 1.1);
    const pump = 0.25 * wag(t, 0.8);
    s.line(
      false,
      [
        [seat.x, seat.y],
        [seat.x - 0.25, seat.y + 1.3],
      ],
      0.5,
    );
    s.dot(false, seat.x - 0.3, seat.y + 1.85, 0.36);
    s.line(
      false,
      [
        [seat.x - 0.2, seat.y + 1.1],
        [seat.x - 1.55, seat.y + 0.65],
      ],
      0.13,
    );
    s.line(
      false,
      [
        [seat.x, seat.y],
        [seat.x - 0.7, seat.y - 0.8 + pump],
        [seat.x - 0.4, seat.y - 1.9 + pump],
      ],
      0.18,
    );
    const g = s.pen(false);
    g.beginPath();
    g.moveTo(seat.x - 1.1, seat.y + 2);
    g.lineTo(seat.x - 0.3, seat.y + 2.65);
    g.lineTo(seat.x + 0.5, seat.y + 2);
    g.fill();
    s.talk(['Kính coong!', 'Né ra bà con ơi!'], -3.4, 3.4, 1.8);
  },
  'cong-lang'(s, t) {
    s.part([1, 2], { y: 0.06 * hop(t, 0.9) });
    s.line(
      false,
      [
        [-6, -4.2],
        [6, -4.2],
      ],
      0.2,
    );
    for (const x of [-0.75, 0.75]) {
      const swing = 0.12 * wag(t, 1.8, x);
      s.line(
        false,
        [
          [x, 0.8],
          [x + swing, 0],
        ],
        0.05,
      );
      s.dot(true, x + swing, -0.4, 0.36, 0.44);
    }
    // Neighbours walk in and out.
    for (let k = 0; k < 4; k++) {
      const x = ((t * 0.75 + k * 3.1) % 13) - 6.5;
      const y = -4.1 + 0.07 * hop(t, 0.36, k * 0.3);
      const tall = 0.75 + (k % 3) * 0.22;
      s.line(
        false,
        [
          [x, y + 0.45],
          [x, y + tall],
        ],
        0.3,
      );
      s.dot(false, x, y + tall + 0.3, 0.2);
      if (k % 2) {
        const g = s.pen(false);
        g.beginPath();
        g.moveTo(x - 0.45, y + tall + 0.38);
        g.lineTo(x, y + tall + 0.76);
        g.lineTo(x + 0.45, y + tall + 0.38);
        g.fill();
      }
      const step = 0.17 * wag(t, 0.72, k * 0.3);
      s.line(
        false,
        [
          [x, y + 0.5],
          [x + step, y],
        ],
        0.09,
      );
      s.line(
        false,
        [
          [x, y + 0.5],
          [x - step, y],
        ],
        0.09,
      );
    }
    s.dot(true, 4.7, 3.3, 0.65);
    s.bird(-4.5 + ((t * 0.5) % 5), 3.7, 0.35);
  },

  tao(s, t) {
    s.all({ y: 0.45 * wag(t, 2.4), roll: 0.09 * wag(t, 2.4, 0.2), at: [-0.4, -1.6] });
    s.part(1, { turn: 0.9 * wag(t, 0.6) });
    s.part([4, 5], { roll: 0.07 * wag(t, 0.5), at: [-0.4, 3] });
    s.eye(0, -3.2, -1.2, 0.18);
    s.face(3, -0.4, 2.45, 0.3);
    for (let k = 0; k < 4; k++) {
      const x = 6.6 - ((t * 0.9 + k * 3.4) % 13.6);
      const y = [-3.6, 3.4, -4.2, 0.9][k] as number;
      for (const [dx, r] of [
        [-0.55, 0.3],
        [0, 0.44],
        [0.6, 0.32],
      ] as const) {
        s.dot(true, x + dx, y, r * 1.2, r * 0.6);
      }
    }
    s.talk(['Dạ bẩm Ngọc Hoàng…', 'Năm nay cả xóm…', 'chơi game hơi nhiều!'], 0, 4.55, 2.1, 0.62);
  },
  hang(s, t) {
    s.all({ roll: 0.09 * wag(t, 3.6), at: [0, 2.5] });
    s.part(6, { roll: 0.5 * wag(t, 2.6) });
    const pound = hop(t, 0.7);
    s.part([4, 5], { y: 0.22 * pound });
    s.part([2, 3], { roll: 0.1 * wag(t, 2.6), at: [-0.5, 1] });
    s.eye(2, -0.72, 1.35, 0.08);
    s.eye(2, -0.32, 1.35, 0.08);
    const sway = 0.3 * wag(t, 2.6);
    const [a, b] = [s.spot(1, -0.6, 0.6), s.spot(1, -2, 1.2 + sway)];
    s.line(
      false,
      [
        [a.x, a.y],
        [(a.x + b.x) / 2, (a.y + b.y) / 2 + 0.2],
        [b.x, b.y],
      ],
      0.17,
    );
    s.line(
      false,
      [
        [b.x, b.y],
        [b.x - 0.3, b.y - 0.9 - sway],
      ],
      0.24,
    );
    s.twinkle([
      [-4.8, 3.6],
      [-3.2, 4.2],
      [4.8, 0.3],
      [-4.9, -0.4],
      [3.9, -2.9],
      [-3.4, -3.8],
      [1, 4.1],
    ]);
  },
  gong(s, t) {
    s.all({ y: 0.16 * hop(t, 0.5), x: 0.3 * wag(t, 4), roll: 0.02 * wag(t, 1), at: [0, -2] });
    s.part([1, 3], { roll: 0.13 * wag(t, 1), at: [-2.8, 1.5], y: 0.12 * wag(t, 0.5) });
    s.part([2, 4], { roll: 0.13 * wag(t, 1, 0.08), at: [2.8, 1.5], y: 0.12 * wag(t, 0.5, 0.5) });
    s.part(5, { roll: 0.05 * wag(t, 1), at: [0, 2.6] });
    s.part(7, { turn: 0.14 * wag(t, 1) });
    for (const [part, x] of [
      [1, -2.8],
      [2, 2.8],
    ] as const) {
      for (const dx of [-0.75, 0, 0.75]) {
        const c = s.spot(part, x + dx, 0.2 + (dx ? 0 : 0.12));
        s.dot(false, c.x, c.y, 0.42);
      }
      const shine = s.spot(part, x + 0.1, 0.55);
      s.dot(true, shine.x, shine.y, 0.07);
    }
    s.eye(6, -0.2, 2.1, 0.08);
    s.eye(6, 0.2, 2.1, 0.08);
    s.ground(-2.7, 1.2);
    s.talk(['Thị ơi thị rụng bị bà', 'Bà để bà ngửi', 'chứ bà không ăn!'], 0, -3.9, 2.1, 0.72);
  },
  'rua-guom'(s, t) {
    const lift = 0.5 + 0.5 * wag(t, 4);
    s.all({ y: -0.5 + 0.5 * lift, roll: 0.04 * wag(t, 2), at: [0.8, -2] });
    s.part([2, 3, 4], { roll: 0.1 * wag(t, 4), at: [-0.6, -1.4] });
    s.waves(-2.5, 4);
    s.eye(2, -2.6, -0.02, 0.12);
    const tip = s.spot(3, -2.6, 4.2);
    const shine = Math.max(0, wag(t, 2)) ** 2;
    s.star(true, tip.x + 0.2, tip.y - 0.4, 0.2 + 0.7 * shine, t);
    for (let k = 0; k < 7; k++) {
      const p = (t * 0.6 + k / 7) % 1;
      s.dot(true, 2.8 + 0.5 * k - 1.5, -2 + p * 4, 0.07 * Math.sin(p * Math.PI));
    }
    // The tower on its little island.
    const g = s.pen(false);
    g.fillRect(3.9, -2.4, 1.3, 0.9);
    g.fillRect(4.1, -1.5, 0.9, 0.75);
    g.beginPath();
    g.moveTo(3.95, -0.75);
    g.lineTo(4.55, -0.2);
    g.lineTo(5.15, -0.75);
    g.fill();
    s.dot(true, 4.55, -1.15, 0.16, 0.22);
    s.say('Xin bệ hạ hoàn gươm!', 1.4, 3.6, 0.72);
  },
  teu(s, t) {
    const laugh = hop(t, 0.3);
    s.all({ y: 0.3 * hop(t, 0.6), roll: 0.06 * wag(t, 1.2), at: [0, -4] });
    s.part([0, 1, 2], { roll: 0.13 * wag(t, 1.2, 0.1), y: 0.08 * laugh, at: [0, 0.8] });
    s.part(3, { size: 1 + 0.05 * laugh, at: [0, -1.8] });
    s.part(4, { turn: 0.6 * wag(t, 0.5), roll: 0.2 * wag(t, 1), at: [2.7, 0.9] });
    s.part(5, { roll: 0.35 * wag(t, 1.2), at: [-0.9, -0.6] });
    const [hand, arm] = [s.spot(4, 2.75, 1), s.spot(3, 0.8, -0.2)];
    s.line(
      false,
      [
        [arm.x, arm.y],
        [hand.x, hand.y],
      ],
      0.26,
    );
    s.ground(-4.45);
    s.face(0, 0, 2.2, 0.42, 1);
    const navel = s.spot(3, 0, -1.2);
    s.dot(true, navel.x, navel.y, 0.09);
    s.talk(['Bà con ơi!', 'Hề hề hề!', 'Tễu tôi ra đây!'], -3.5, 3.8, 1.7);
  },
  giong(s, t) {
    s.all({
      y: 0.4 + 0.5 * hop(t, 0.6) + 0.25 * wag(t, 4),
      roll: 0.1 + 0.08 * wag(t, 0.6),
      x: 0.4 * wag(t, 3),
      at: [0.6, -1],
    });
    s.part(2, { turn: 0.55 * wag(t, 0.6) });
    s.part(1, { roll: 0.1 * wag(t, 0.6, 0.3), at: [-1, -1.3] });
    s.part(3, { roll: 0.3 * wag(t, 0.6, 0.5), at: [2.3, -0.4] });
    s.part(6, { roll: 0.75 * wag(t, 1.2), at: [0.6, 1] });
    s.eye(1, -2.35, 1.35, 0.1);
    s.eye(5, 0.15, 2.55, 0.08);
    const mouth = s.spot(1, -3.4, 0.75);
    for (let k = 0; k < 14; k++) {
      const p = (t * 1.5 + k / 14) % 1;
      const [x, y] = [mouth.x - p * 2.6, mouth.y - p * 0.6 + 0.5 * p * Math.sin(k * 2.4 + t * 5)];
      s.dot(true, x, y, 0.1 + 0.36 * Math.sin(p * Math.PI) * (1 - p * 0.4));
    }
    for (let k = 0; k < 3; k++) {
      const x = 6.6 - ((t * 3 + k * 4.6) % 13.8);
      for (const dx of [-0.6, 0, 0.6]) s.dot(false, x + dx, -4.4 + (dx ? 0 : 0.14), 0.5, 0.26);
    }
  },
  lac(s, t) {
    s.all({ y: 0.4 * wag(t, 2), x: 0.4 * wag(t, 5), roll: 0.05 * wag(t, 2, 0.2), at: [0, 0] });
    s.part(3, { roll: 0.36 * wag(t, 1), at: [0.4, 0.5] });
    s.part(4, { roll: -0.36 * wag(t, 1), at: [0.4, -0.3] });
    s.part(5, { roll: 0.12 * wag(t, 1, 0.3), at: [1.4, 0] });
    s.eye(2, -1.8, 1.15, 0.14);
    // The sun of the bronze drum and its rings.
    const turn = t * 0.12;
    for (const r of [4.45, 4.75]) s.arc(true, 0, 0, r, 0, TAU, 0.05);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * TAU + turn;
      s.dot(true, Math.cos(a) * 4.6, Math.sin(a) * 4.6, 0.07);
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU - turn;
      s.star(true, Math.cos(a) * 5.4, Math.sin(a) * 5.4, 0.3, Math.PI / 2 - a + Math.PI / 2, 3);
    }
  },
  rong(s, t) {
    const swim = (phase: number) => 0.3 * wag(t, 2.2, -phase);
    s.part([0, 5], { y: swim(0), roll: 0.07 * wag(t, 2.2, 0.2), at: [-3, 0.4] });
    s.part([1, 6], { y: swim(0.05), roll: 0.06 * wag(t, 2.2, -0.05), at: [-1.5, 0] });
    s.part([2, 4, 7], { y: swim(0.13), roll: 0.06 * wag(t, 2.2, -0.1), at: [1.9, 0.4] });
    s.part(3, { y: swim(0.18), roll: 0.25 * wag(t, 2.2, -0.5), at: [3.9, -0.2] });
    s.part([6, 7], { roll: 0.25 * wag(t, 1.1), at: [0, -0.8] });
    s.eye(0, -3.75, 2.05, 0.12);
    const pearl = [-4.9 + 0.25 * wag(t, 2.2), 3.7 + 0.25 * wag(t, 1.7)] as const;
    s.dot(true, pearl[0], pearl[1], 0.42 + 0.05 * wag(t, 0.7));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU + t;
      s.line(
        true,
        [
          [pearl[0] + Math.cos(a) * 0.6, pearl[1] + Math.sin(a) * 0.6],
          [pearl[0] + Math.cos(a) * 0.85, pearl[1] + Math.sin(a) * 0.85],
        ],
        0.07,
      );
    }
    for (const [i, x] of [-1.6, 0.4, 2.3, 4.3].entries()) {
      const p = (t * 0.25 + i * 0.27) % 1;
      s.dot(
        true,
        x,
        -2 - p * 2.6,
        0.08 * Math.sin(p * Math.PI) + 0.02,
        0.2 * Math.sin(p * Math.PI) + 0.02,
      );
    }
    for (let k = 0; k < 4; k++) {
      const x = 6.8 - ((t * 0.6 + k * 3.5) % 14);
      const y = [-3.4, 3.3, -4.3, 4.2][k] as number;
      for (const dx of [-0.65, 0, 0.65]) s.dot(false, x + dx, y + (dx ? 0 : 0.16), 0.5, 0.24);
    }
  },
};

export const ACTS: Record<string, Act> = Object.fromEntries(
  Object.entries(scenes).map(([id, act]): [string, Act] => [
    id,
    (s, t) => {
      s.at(t);
      act(s, t);
    },
  ]),
);
