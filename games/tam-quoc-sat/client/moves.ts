/** The overlay of everything that is played: a blow, a dodge, a trick, a healing. Each is a handful of
 * brush marks, a card's picture and some particles over the paintings it concerns. */
import { faceOf, infoOf, isRed, type Kind } from '../server/game/cards.js';
import type { GeneralId } from '../server/game/generals.js';
import type { Blow } from '../server/game/model.js';
import { both, type Fx, fade, into, lerp, out, type Point, some, span, spring } from './fx.js';
import { AURAS, rgb } from './heroes.js';
import { type Box, centre } from './layout.js';
import type { Mark } from './marks.js';
import type { Rgb } from './painter.js';
import type { Sound } from './sound.js';
import type { Stage } from './stage.js';

/** What effects know of the table. */
export interface Board {
  fx: Fx;
  stage: Stage;
  unit: number;
  box(seat: number): Box;
  middle: Point;
  general(seat: number): GeneralId | null;
  weapon(seat: number): Kind | null;
  /** A word over the table that leaves by itself. */
  word(text: string, at: Point, look?: string, ms?: number): void;
  sound(sound: Sound, seat?: number, gain?: number): void;
}

export const RED = rgb('#e02b1d');
export const BLOOD = rgb('#a5130f');
export const GOLD = rgb('#ffc94d');
export const JADE = rgb('#4be08e');
export const SKY = rgb('#6fc8ff');
export const VIOLET = rgb('#a56bff');
export const INK = rgb('#120a10');
export const BONE = rgb('#fff3da');
export const FIRE = rgb('#ff7a1f');
export const PINK = rgb('#ff9ac4');
export const WHITE: Rgb = [1, 1, 1];

const at = (b: Board, seat: number) => centre(b.box(seat));
const toward = (a: Point, z: Point) => {
  const d = Math.hypot(z.x - a.x, z.y - a.y) || 1;
  return { x: (z.x - a.x) / d, y: (z.y - a.y) / d, d, turn: Math.atan2(z.y - a.y, z.x - a.x) };
};

// ------------------------------------------------------------------------------- The single strokes

/** A stroke drawn from one point to another, then wiped off from its start. */
export function line(b: Board, a: Point, z: Point, color: Rgb, wide: number, ms = 520, after = 0) {
  const { d, turn } = toward(a, z);
  const c = { x: (a.x + z.x) / 2, y: (a.y + z.y) / 2 };
  b.fx.show(
    ms,
    (p, t) => {
      const look = { turn, from: into(span(t, 0.4, 1)), to: out(span(t, 0, 0.45)) };
      p.sprite('stroke', c.x, c.y, d, wide * 1.5, { ...look, color: INK, alpha: 0.6 });
      p.sprite('stroke', c.x, c.y, d, wide * 1.2, { ...look, color, alpha: 0.95 });
      p.sprite('stroke', c.x, c.y, d * 0.96, wide * 0.3, { ...look, color: BONE, alpha: 0.5 });
    },
    { after, layer: 0 },
  );
}

/** A blade's stroke over a painting. */
export function slash(
  b: Board,
  seat: number,
  color: Rgb,
  { after = 0, turn = -0.5, size = 1.9 } = {},
) {
  const c = at(b, seat);
  const w = b.box(seat).h * size;
  const flip = Math.abs(turn) > Math.PI / 2;
  b.fx.show(
    430,
    (p, t) => {
      const look = { turn, from: into(span(t, 0.45, 1)), to: out(span(t, 0, 0.35)) };
      const h = w * 0.5 * (flip ? -1 : 1);
      p.sprite('slash', c.x + 3, c.y + 5, w * 1.05, h * 1.15, { ...look, color: INK, alpha: 0.85 });
      p.sprite('slash', c.x, c.y, w, h, { ...look, color });
      p.sprite('slash', c.x, c.y, w * 0.96, h * 0.7, { ...look, color: WHITE, add: 0.7 });
    },
    { after, layer: 3 },
  );
}

export function wave(b: Board, c: Point, color: Rgb, r: number, ms = 480, after = 0, add = 0.5) {
  const turn = some(0, 6);
  b.fx.show(
    ms,
    (p, t) => {
      const s = lerp(0.35, 2, out(t)) * r;
      p.sprite('ring', c.x, c.y, s, s, { color, alpha: 1 - t, add, turn: turn + t });
    },
    { after, layer: 2 },
  );
}

export function rays(b: Board, c: Point, color: Rgb, r: number, ms = 600, after = 0, add = 0.75) {
  const turn = some(0, 6);
  b.fx.show(
    ms,
    (p, t) => {
      const s = r * 2 * lerp(0.5, 1.12, out(t));
      p.sprite('rays', c.x, c.y, s, s, {
        color,
        alpha: fade(t, 0.12, 0.35),
        add,
        turn: turn + t * 0.7,
      });
    },
    { after, layer: 1 },
  );
}

/** Ink thrown at a painting, running down as it dries. */
export function splat(b: Board, c: Point, color: Rgb, size: number, after = 0) {
  const turn = some(0, 6);
  const mark: Mark = Math.random() < 0.5 ? 'splat' : 'drops';
  b.fx.show(
    900,
    (p, t) => {
      const s = size * spring(span(t, 0, 0.16));
      p.sprite(mark, c.x, c.y + t * size * 0.06, s, s, { color, alpha: 1 - span(t, 0.5, 1), turn });
    },
    { after, layer: 2 },
  );
}

/** A card's picture jumps up, stays, and goes. */
export function emblem(
  b: Board,
  kind: Kind,
  c: Point,
  size: number,
  { ms = 760, after = 0, glow = GOLD, rise = 0, turn = 0 } = {},
) {
  b.fx.show(
    ms,
    (p, t) => {
      const s = size * spring(span(t, 0, 0.28)) * (1 + 0.18 * into(span(t, 0.75, 1)));
      const alpha = 1 - span(t, 0.75, 1);
      const y = c.y - rise * out(t);
      p.sprite('glow', c.x, y, s * 1.9, s * 1.9, { color: glow, alpha: alpha * 0.75, add: 0.8 });
      p.sprite(kind, c.x + s * 0.03, y + s * 0.05, s, s, { color: INK, alpha: alpha * 0.5, turn });
      p.sprite(kind, c.x, y, s, s, { alpha, turn: turn * (1 - out(t)) });
    },
    { after, layer: 4 },
  );
}

/** A picture thrown from one point to another, turning in the air with its trail behind it. */
export function hurl(
  b: Board,
  kind: Kind,
  a: Point,
  z: Point,
  size: number,
  { ms = 380, after = 0, spin = 9, arc = 0, trail = [BONE] as readonly Rgb[], fire = false } = {},
) {
  const spot = (t: number) => ({
    x: lerp(a.x, z.x, t),
    y: lerp(a.y, z.y, t) - Math.sin(t * Math.PI) * arc,
  });
  b.fx.show(
    ms,
    (p, t) => {
      const e = both(t) * 0.6 + t * 0.4;
      for (let i = 4; i > 0; i--) {
        const q = spot(Math.max(0, e - i * 0.05));
        p.sprite(kind, q.x, q.y, size, size, {
          turn: spin * (e - i * 0.05),
          alpha: 0.13 * (5 - i),
          add: 0.5,
        });
      }
      const c = spot(e);
      p.sprite('glow', c.x, c.y, size * 1.7, size * 1.7, {
        color: trail[0] as Rgb,
        alpha: 0.7,
        add: 1,
      });
      p.sprite(kind, c.x, c.y, size, size, { turn: spin * e });
    },
    { after, layer: 4 },
  );
  for (let i = 0; i < 8; i++)
    b.fx.burst({
      mark: fire ? ['puff', 'glow', 'spark'] : ['smoke', 'spark'],
      n: fire ? 3 : 2,
      at: spot(both(i / 8) * 0.6 + (i / 8) * 0.4),
      near: size * 0.2,
      way: -Math.PI / 2,
      wide: 1,
      speed: [10, 60],
      size: [size * 0.25, size * 0.6],
      life: [240, 520],
      color: fire ? [FIRE, GOLD, RED] : trail,
      add: 0.8,
      after: after + (ms * i) / 8,
    });
}

// ------------------------------------------------------------------------------------------- Blows

const EDGE: Partial<Record<Kind, Rgb>> = {
  'thanh-cong': SKY,
  'thanh-long': JADE,
  'xa-mau': VIOLET,
  'hoa-kich': PINK,
  'ky-lan': GOLD,
  'lien-no': GOLD,
};

/** Sát leaves its owner's hand: a leap, and the weapon flies at whom it is meant for. */
export function strike(
  b: Board,
  from: number,
  targets: readonly number[],
  cards: readonly number[],
) {
  const weapon = b.weapon(from) ?? 'sat';
  const fire = cards.length > 0 && cards.every(isRed);
  const trail = [EDGE[weapon] ?? (fire ? FIRE : BONE), WHITE];
  const a = at(b, from);
  b.stage.power(from, 1);
  b.sound('swing', from);
  for (const [i, to] of targets.entries()) {
    const z = at(b, to);
    const way = toward(a, z);
    if (!i) b.stage.push(from, way.x * 26 * b.unit, way.y * 26 * b.unit);
    line(b, a, z, fire ? RED : (EDGE[weapon] ?? BLOOD), 34 * b.unit, 640, 60 + i * 60);
    hurl(
      b,
      weapon,
      a,
      { x: z.x - way.x * 50 * b.unit, y: z.y - way.y * 50 * b.unit },
      84 * b.unit,
      {
        after: 170 + i * 60,
        ms: 400,
        spin: weapon === 'ky-lan' || weapon === 'lien-no' ? 0 : way.x >= 0 ? 11 : -11,
        trail,
        fire,
      },
    );
  }
}

/** An arrow made of strokes: it flies, sticks, and falls away. */
export function arrow(b: Board, a: Point, z: Point, after: number, stay = 420, size = 1) {
  const { turn } = toward(a, z);
  const long = 58 * b.unit * size;
  const feather = oneOfFeathers();
  b.fx.show(
    170 + stay,
    (p, _t, ms) => {
      const e = Math.min(1, ms / 170);
      const gone = span(ms, 170 + stay * 0.6, 170 + stay);
      const shiver = e < 1 ? 0 : Math.sin(ms * 0.09) * 0.07 * Math.exp(-(ms - 170) / 90);
      const r = turn + shiver;
      const cos = Math.cos(r);
      const sin = Math.sin(r);
      const x = lerp(a.x, z.x, e) - (cos * long) / 2;
      const y = lerp(a.y, z.y, e) - (sin * long) / 2 + gone * 30;
      const alpha = 1 - gone;
      p.sprite('flat', x, y, long, 4 * b.unit * size, { turn: r, color: INK, alpha });
      p.sprite('flat', x, y, long, 2 * b.unit * size, { turn: r, color: rgb('#c98a45'), alpha });
      for (const side of [-1, 1])
        p.sprite(
          'flat',
          x - cos * long * 0.4 - sin * side * 3,
          y - sin * long * 0.4 + cos * side * 3,
          long * 0.2,
          5 * b.unit * size,
          {
            turn: r + side * 0.28,
            color: feather,
            alpha,
          },
        );
      if (e < 1)
        p.sprite('stroke', x - cos * long, y - sin * long, long * 2, 8 * b.unit, {
          turn: r,
          color: WHITE,
          alpha: 0.5,
          add: 1,
        });
    },
    { after, layer: 4 },
  );
}
const oneOfFeathers = () => (Math.random() < 0.5 ? RED : rgb('#3f74d8'));

/** A blow lands: each kind leaves its own mark. */
export function wound(b: Board, seat: number, from: number | null, n: number, by: Blow) {
  const { fx, stage, unit: u } = b;
  const box = b.box(seat);
  const c = centre(box);
  const away = from === null ? { x: 0, y: 1 } : toward(at(b, from), c);
  stage.hurt(seat, 1.2);
  const side = away.x > 0.3 ? 1 : away.x < -0.3 ? -1 : Math.random() < 0.5 ? 1 : -1;
  if (by === 'van-tien') {
    for (let i = 0; i < 6; i++) {
      const z = { x: c.x + some(-0.32, 0.32) * box.w, y: c.y + some(-0.3, 0.34) * box.h };
      arrow(b, { x: z.x + side * -190 * u, y: z.y - 250 * u }, z, i * 45, 620);
    }
    b.sound('arrows', seat, 0.8);
    stage.push(seat, side * 8 * u, 6 * u);
  } else if (by === 'nam-man') {
    emblem(b, 'nam-man', { x: c.x, y: c.y - 8 * u }, box.h * 0.95, {
      glow: rgb('#d9a066'),
      ms: 520,
    });
    crater(b, { x: c.x, y: c.y + box.h * 0.3 }, 60 * u, 110);
    b.sound('stomp', seat);
    stage.push(seat, 0, 26 * u);
  } else if (by === 'thiem-dien') {
    return thunder(b, seat);
  } else if (by === 'cuong-liet' || by === 'phan-gian') {
    const hot = by === 'phan-gian' ? [VIOLET, PINK] : [FIRE, GOLD, RED];
    blaze(b, box, hot);
    b.sound('fire', seat);
  } else {
    slash(b, seat, from !== null ? (EDGE[b.weapon(from) ?? 'sat'] ?? RED) : RED, {
      turn: side > 0 ? -0.55 : Math.PI + 0.55,
    });
    if (by === 'quyet-dau')
      slash(b, seat, GOLD, { turn: side > 0 ? Math.PI + 0.5 : -0.5, after: 110 });
    b.sound('hit', seat);
    stage.push(seat, away.x * 22 * u, away.y * 22 * u);
  }
  splat(b, { x: c.x + some(-12, 12) * u, y: c.y + some(-14, 10) * u }, BLOOD, box.h * 0.85, 90);
  fx.burst({
    mark: ['drops', 'shard', 'puff'],
    n: 16,
    at: c,
    way: Math.atan2(away.y, away.x),
    wide: 2.4,
    speed: [120 * u, 420 * u],
    size: [5 * u, 17 * u],
    life: [350, 800],
    g: 700 * u,
    spin: 9,
    color: [RED, BLOOD, FIRE],
    after: 70,
  });
  wave(b, c, WHITE, box.h * 0.5, 320, 40, 1);
  fx.shake((n > 1 ? 11 : 6) * u, n > 1 ? 600 : 360);
  b.word(`-${n}`, { x: c.x, y: c.y - box.h * 0.1 }, 'loss', 900);
}

function crater(b: Board, c: Point, r: number, after = 0) {
  b.fx.show(
    820,
    (p, t) => {
      const s = r * 3 * out(span(t, 0, 0.12));
      p.sprite('crack', c.x, c.y, s, s * 0.7, { color: INK, alpha: 0.9 * (1 - span(t, 0.5, 1)) });
    },
    { after, layer: 0 },
  );
  b.fx.burst({
    mark: ['smoke', 'puff'],
    n: 14,
    at: c,
    near: { x: r, y: r * 0.3 },
    way: -Math.PI / 2,
    wide: 2.6,
    speed: [40, 190],
    size: [r * 0.5, r * 1.1],
    grow: 0.8,
    life: [400, 900],
    color: [rgb('#cbb08a'), rgb('#8d7356')],
    alpha: 0.6,
    drag: 3,
    after,
  });
}

/** Tongues of fire over a painting. */
export function blaze(b: Board, box: Box, colors: readonly Rgb[], ms = 760, after = 0) {
  const foot = box.y + box.h;
  const tongues = Array.from({ length: 7 }, (_, i) => ({
    x: box.x + (box.w * (i + 0.5)) / 7,
    mark: (i % 2 ? 'flame' : 'blaze') as Mark,
    tall: some(0.65, 1.15),
    beat: some(0, 6),
    color: colors[i % colors.length] as Rgb,
  }));
  b.fx.show(
    ms,
    (p, t, time) => {
      const up = out(span(t, 0, 0.22)) * (1 - into(span(t, 0.6, 1)));
      for (const f of tongues) {
        const h = box.h * f.tall * up * (0.9 + 0.1 * Math.sin(time * 0.02 + f.beat));
        const w = box.w * 0.42;
        p.sprite(f.mark, f.x + Math.sin(time * 0.012 + f.beat) * 4, foot - h / 2, w, h, {
          color: f.color,
          alpha: 0.95,
          add: 0.55,
        });
      }
    },
    { after, layer: 3 },
  );
  b.fx.burst({
    mark: ['dust', 'spark'],
    n: 18,
    at: { x: box.x + box.w / 2, y: foot },
    near: { x: box.w / 2, y: 6 },
    way: -Math.PI / 2,
    wide: 0.7,
    speed: [90, 330],
    size: [6, 16],
    life: [400, 900],
    color: colors,
    add: 1,
    sway: 50,
    over: ms * 0.6,
    after,
  });
}

/** The bolt of Thiểm Điện: the sky goes white, and the crack stays in the eyes. */
export function thunder(b: Board, seat: number) {
  const { fx, unit: u } = b;
  const box = b.box(seat);
  const c = centre(box);
  fx.flash(INK, 0.75, 900, 0);
  for (let i = 0; i < 4; i++) {
    const top = { x: c.x + some(-90, 90) * u, y: -40 };
    const { d, turn } = toward(top, c);
    fx.show(
      i === 3 ? 420 : 170,
      (p, t, ms) => {
        const blink = Math.sin(ms * 0.13) > -0.4 ? 1 : 0.35;
        const m = { x: (top.x + c.x) / 2, y: (top.y + c.y) / 2 };
        const look = { turn, alpha: (1 - t ** 3) * blink, add: 1 };
        p.sprite('bolt', m.x, m.y, d * 1.04, 210 * u, { ...look, color: VIOLET });
        p.sprite('bolt', m.x, m.y, d * 1.04, 130 * u, { ...look, color: WHITE });
      },
      { after: 60 + i * 95, layer: 9 },
    );
  }
  fx.flash(WHITE, 0.5, 220);
  fx.show(80, () => fx.flash(rgb('#b79cff'), 0.4, 300), { after: 330 });
  crater(b, { x: c.x, y: c.y + box.h * 0.35 }, 80 * u, 340);
  blaze(b, box, [VIOLET, SKY], 800, 340);
  fx.burst({
    mark: ['spark', 'shard'],
    n: 34,
    at: c,
    speed: [160 * u, 620 * u],
    size: [6 * u, 22 * u],
    color: [WHITE, VIOLET, SKY, GOLD],
    add: 1,
    after: 340,
    g: 500,
  });
  fx.shake(16 * u, 900);
  b.stage.push(seat, 0, 34 * u);
  b.sound('thunder');
  b.word('-3', { x: c.x, y: c.y - box.h * 0.1 }, 'loss big', 1200);
}

// ------------------------------------------------------------------------------------------ Defences

/** Thiểm: the swallow turns around the one who dodges, and the blow cuts the air. */
export function dodge(b: Board, seat: number, from: number) {
  const { fx, unit: u } = b;
  const box = b.box(seat);
  const c = centre(box);
  const way = toward(at(b, from), c);
  const side = Math.random() < 0.5 ? 1 : -1;
  b.stage.push(seat, -way.y * side * 44 * u, way.x * side * 44 * u);
  slash(b, seat, SKY, { turn: way.turn - 0.15, size: 1.6 });
  fx.show(
    620,
    (p, t) => {
      const s = box.h * lerp(0.9, 1.7, out(t));
      p.sprite('gust', c.x, c.y, s, s * 0.45, {
        color: SKY,
        alpha: fade(t, 0.1, 0.3),
        add: 0.6,
        turn: way.turn + side * 1.4,
        from: -1,
        to: out(t) * 1.1,
      });
      p.sprite('ring', c.x, c.y, s, s, {
        color: BONE,
        alpha: 0.8 * (1 - t),
        add: 0.4,
        turn: t * 7 * side,
      });
    },
    { layer: 2 },
  );
  swallow(b, seat, side);
  fx.burst({
    mark: 'leaf',
    n: 8,
    at: c,
    near: box.w * 0.3,
    way: way.turn,
    wide: 1.4,
    speed: [80, 260],
    size: [9 * u, 17 * u],
    spin: 7,
    color: SKY,
    life: [400, 900],
  });
  b.word('Né!', { x: c.x, y: c.y - box.h * 0.12 }, 'dodge', 800);
  b.sound('dodge', seat);
}

function swallow(b: Board, seat: number, side: number) {
  const box = b.box(seat);
  const c = centre(box);
  b.fx.show(
    640,
    (p, t) => {
      const size = 58 * b.unit;
      for (let i = 3; i >= 0; i--) {
        const k = Math.max(0, t - i * 0.035);
        const a = -Math.PI * 0.8 + side * k * Math.PI * 2.3;
        const r = box.h * lerp(0.42, 0.75, k);
        p.sprite('thiem', c.x + Math.cos(a) * r, c.y + Math.sin(a) * r * 0.7, size, size, {
          turn: a + (side * Math.PI) / 2 + 0.6,
          alpha: (i ? 0.2 : 1) * fade(t, 0.08, 0.75),
          add: i ? 0.5 : 0,
        });
      }
    },
    { layer: 4 },
  );
}

/** Bát Quái or Nhân Vương takes the blow for its owner. */
export function ward(b: Board, seat: number, by: 'bat-quai' | 'nhan-vuong') {
  const box = b.box(seat);
  const c = centre(box);
  const u = b.unit;
  const color = by === 'bat-quai' ? JADE : GOLD;
  if (by === 'bat-quai') {
    b.fx.show(
      780,
      (p, t) => {
        const s = box.h * 1.35 * spring(span(t, 0, 0.25)) * (1 + 0.3 * into(span(t, 0.7, 1)));
        const alpha = 1 - span(t, 0.65, 1);
        p.sprite('glow', c.x, c.y, s * 1.3, s * 1.3, { color, alpha: alpha * 0.6, add: 1 });
        p.sprite('bagua', c.x, c.y, s, s, { color, alpha, turn: t * 3.4, add: 0.35 });
      },
      { layer: 3 },
    );
  } else emblem(b, 'nhan-vuong', c, box.h * 1.15, { glow: GOLD, ms: 760 });
  wave(b, c, color, box.h * 0.7, 520, 60);
  b.fx.burst({
    mark: ['spark', 'shard'],
    n: 18,
    at: c,
    near: box.w * 0.4,
    speed: [140 * u, 430 * u],
    size: [6 * u, 18 * u],
    color: [color, WHITE],
    add: 0.9,
    g: 400,
    spin: 8,
  });
  b.fx.shake(3 * u, 220);
  b.word('Chặn!', { x: c.x, y: c.y - box.h * 0.12 }, 'ward', 800);
  b.sound('ward', seat);
}

/** Two blades meet, in a duel or against the elephants. */
export function parry(b: Board, seat: number, to: number | null) {
  const c = at(b, seat);
  const u = b.unit;
  const z = to === null || to === seat ? b.middle : at(b, to);
  const m = { x: lerp(c.x, z.x, 0.42), y: lerp(c.y, z.y, 0.42) };
  const way = toward(c, z);
  b.stage.power(seat, 0.8);
  b.stage.push(seat, way.x * 24 * u, way.y * 24 * u);
  hurl(b, b.weapon(seat) ?? 'sat', c, m, 74 * u, { ms: 250, spin: way.x >= 0 ? 7 : -7 });
  rays(b, m, GOLD, 70 * u, 380, 220);
  wave(b, m, WHITE, 60 * u, 320, 220, 1);
  b.fx.burst({
    mark: 'spark',
    n: 20,
    at: m,
    speed: [150 * u, 520 * u],
    size: [6 * u, 20 * u],
    life: [200, 520],
    color: [GOLD, WHITE, FIRE],
    add: 1,
    g: 500,
    after: 220,
  });
  b.fx.show(1, () => b.fx.shake(4 * u, 240), { after: 220 });
  b.sound('clash', seat);
}

/** Vô Giải: a talisman flies at the trick and holds it. */
export function seal(b: Board, seat: number, to: number | null) {
  const a = at(b, seat);
  const z = to === null ? b.middle : { x: lerp(b.middle.x, at(b, to).x, 0.25), y: b.middle.y };
  const u = b.unit;
  b.stage.power(seat, 0.8);
  line(b, a, z, GOLD, 26 * u, 520);
  hurl(b, 'vo-giai', a, z, 96 * u, { ms: 300, spin: 6.28, trail: [GOLD, WHITE] });
  emblem(b, 'vo-giai', z, 120 * u, { after: 290, ms: 620, glow: GOLD });
  wave(b, z, GOLD, 90 * u, 480, 290);
  b.sound('seal', seat);
}

/** What a talisman held comes to nothing. */
export function fizzle(b: Board, seat: number, as: Kind) {
  const u = b.unit;
  const c = b.middle;
  emblem(b, as, c, 90 * u, { ms: 320, glow: INK });
  b.fx.burst({
    mark: 'shard',
    n: 22,
    at: c,
    speed: [90 * u, 330 * u],
    size: [8 * u, 22 * u],
    color: [rgb('#f5d36b'), rgb('#caa040'), BONE],
    spin: 9,
    g: 520,
    after: 200,
  });
  b.word('Vô hiệu!', at(b, seat), 'ward', 900);
  b.sound('break', seat, 0.7);
}

// -------------------------------------------------------------------------------------- Single tricks

/** A trick shows its picture and points at whom it is for. */
export function trick(b: Board, from: number, as: Kind, targets: readonly number[]) {
  const a = at(b, from);
  const u = b.unit;
  b.stage.power(from, 0.7);
  if (as === 'dao') {
    emblem(b, 'dao', a, 90 * u, { glow: PINK, rise: 14 * u });
    return b.sound('heal', from);
  }
  if (as === 'vo-trung') {
    emblem(b, 'vo-trung', a, 100 * u, { glow: GOLD, rise: 10 * u, ms: 820 });
    rays(b, a, GOLD, 110 * u, 800);
    b.fx.burst({
      mark: ['spark', 'glow'],
      n: 22,
      at: { x: a.x, y: a.y - 20 * u },
      way: -Math.PI / 2,
      wide: 1.6,
      speed: [80, 300],
      size: [7 * u, 20 * u],
      color: [GOLD, JADE, WHITE],
      add: 1,
      sway: 60,
      over: 400,
      after: 200,
    });
    return b.sound('gourd', from);
  }
  for (const to of targets) {
    if (to === from) continue;
    const z = at(b, to);
    line(b, a, z, as === 'qua-ha' ? FIRE : JADE, 26 * u, 700);
    hurl(b, as, a, z, 86 * u, {
      after: 80,
      ms: 420,
      spin: as === 'qua-ha' ? 12 : 0,
      arc: 30 * u,
      trail: [GOLD, WHITE],
    });
  }
  b.sound('swing', from, 0.7);
}

/** Quá Hà: the axe comes down on what someone holds. */
export function chop(b: Board, seat: number) {
  const box = b.box(seat);
  const c = centre(box);
  const u = b.unit;
  b.fx.show(
    420,
    (p, t) => {
      const s = box.h;
      const turn = lerp(-1.5, 0.35, into(span(t, 0, 0.4)));
      p.sprite('qua-ha', c.x + Math.sin(turn) * 24 * u, c.y - 16 * u, s, s, {
        turn,
        alpha: 1 - span(t, 0.65, 1),
      });
    },
    { layer: 4 },
  );
  b.fx.burst({
    mark: 'shard',
    n: 16,
    at: { x: c.x, y: c.y + box.h * 0.1 },
    way: -Math.PI / 2,
    wide: 2.6,
    speed: [120 * u, 360 * u],
    size: [8 * u, 22 * u],
    color: [rgb('#a8672f'), rgb('#7a4520'), rgb('#d89a55')],
    spin: 10,
    g: 900,
    after: 160,
  });
  b.fx.shake(4 * u, 260);
  b.stage.push(seat, 0, 12 * u);
  b.sound('chop', seat);
}

/** Thuận Thủ: a rope pulls the card over. */
export function lasso(b: Board, thief: number, seat: number) {
  const a = at(b, thief);
  const z = at(b, seat);
  const { d, turn } = toward(a, z);
  const u = b.unit;
  b.fx.show(
    560,
    (p, t) => {
      const far = t < 0.35 ? out(t / 0.35) : 1 - both(span(t, 0.4, 1));
      const e = { x: lerp(a.x, z.x, far), y: lerp(a.y, z.y, far) };
      p.sprite('stroke', (a.x + e.x) / 2, (a.y + e.y) / 2, d * far + 20, 15 * u, {
        turn,
        color: rgb('#d2413a'),
      });
      p.sprite('ring', e.x, e.y, 62 * u, 50 * u, { turn: t * 9, color: rgb('#d2413a') });
    },
    { layer: 3 },
  );
  b.stage.push(seat, (a.x - z.x) * 0.06, (a.y - z.y) * 0.06);
  b.sound('rope', thief);
}

/** Lạc Bất closes in, or Thiểm Điện's cloud comes to hang over someone. */
export function omen(b: Board, seat: number, card: number) {
  const { kind } = faceOf(card);
  const c = at(b, seat);
  const u = b.unit;
  const storm = kind === 'thiem-dien';
  emblem(b, kind, { x: c.x, y: c.y - 16 * u }, 104 * u, { glow: VIOLET, ms: 760 });
  b.fx.burst({
    mark: ['smoke', 'puff'],
    n: 16,
    at: c,
    near: { x: 60 * u, y: 40 * u },
    speed: [10, 50],
    size: [40 * u, 84 * u],
    life: [600, 1300],
    color: storm ? [rgb('#4a3b8f'), rgb('#241c4a')] : [VIOLET, PINK, rgb('#5b2f9c')],
    alpha: 0.6,
    grow: 0.5,
  });
  if (storm)
    for (let i = 0; i < 3; i++)
      b.fx.show(
        120,
        (p, t) =>
          p.sprite('bolt', c.x + (i - 1) * 24 * u, c.y + 30 * u, 90 * u, 40 * u, {
            turn: 1.4,
            color: WHITE,
            alpha: 1 - t,
            add: 1,
          }),
        { after: 200 + i * 130, layer: 4 },
      );
  b.sound(storm ? 'thunder' : 'omen', seat, storm ? 0.35 : 1);
}

/** Bound by Lạc Bất, the turn is slept away. */
export function sleep(b: Board, seat: number) {
  const c = at(b, seat);
  const u = b.unit;
  b.fx.burst({
    mark: ['petal', 'smoke'],
    n: 24,
    at: { x: c.x, y: c.y + 30 * u },
    near: 55 * u,
    way: -Math.PI / 2,
    wide: 1,
    speed: [20, 80],
    size: [12 * u, 34 * u],
    color: [VIOLET, PINK],
    alpha: 0.75,
    sway: 60,
    life: [700, 1400],
  });
  b.word('Mất lượt', c, 'spell', 1100);
  b.sound('omen', seat);
}

export function heal(b: Board, seat: number, n: number) {
  const box = b.box(seat);
  const c = centre(box);
  const u = b.unit;
  b.fx.show(
    900,
    (p, t) => {
      p.sprite('glow', c.x, c.y, box.h * 1.8, box.h * 1.8, {
        color: JADE,
        alpha: 0.55 * fade(t),
        add: 1,
      });
      for (let i = 0; i < 3; i++) {
        const k = (t * 1.3 + i / 3) % 1;
        p.sprite('ring', c.x, lerp(box.y + box.h, box.y, k), box.w * 1.15, box.h * 0.24, {
          color: GOLD,
          alpha: 0.8 * fade(k, 0.2, 0.6) * (1 - span(t, 0.7, 1)),
          add: 0.9,
        });
      }
    },
    { layer: 1 },
  );
  b.fx.burst({
    mark: ['petal', 'petal', 'spark'],
    n: 20,
    at: { x: c.x, y: box.y + box.h * 0.8 },
    near: { x: box.w * 0.5, y: box.h * 0.2 },
    way: -Math.PI / 2,
    wide: 0.8,
    speed: [50 * u, 170 * u],
    size: [9 * u, 17 * u],
    life: [600, 1200],
    spin: 4,
    sway: 60,
    over: 250,
  });
  b.stage.power(seat, 0.5);
  b.word(`+${n}`, { x: c.x, y: c.y - box.h * 0.1 }, 'gain', 1000);
  b.sound('heal', seat);
}

export function equip(b: Board, seat: number, card: number) {
  const { kind } = faceOf(card);
  const c = at(b, seat);
  const u = b.unit;
  const color = infoOf(kind).slot === 'weapon' ? (EDGE[kind] ?? GOLD) : GOLD;
  emblem(b, kind, c, 112 * u, { glow: color, ms: 640, turn: -1.2 });
  rays(b, c, color, 90 * u, 620);
  b.fx.show(
    420,
    (p, t) => {
      const s = 60 * u * Math.sin(t * Math.PI);
      p.sprite('spark', c.x + 26 * u, c.y - 28 * u, s, s, { turn: t * 2, add: 1 });
    },
    { after: 200, layer: 5 },
  );
  b.stage.power(seat, 0.5);
  b.sound('equip', seat);
}

/** A skill used again: no scene, only its owner's air and its name. */
export function invoke(b: Board, seat: number, name: string, targets: readonly number[]) {
  const id = b.general(seat);
  const c = at(b, seat);
  const u = b.unit;
  const { hot, cool } = id ? AURAS[id] : { hot: GOLD, cool: WHITE };
  b.stage.power(seat, 1.2);
  rays(b, c, hot, 100 * u, 640);
  wave(b, c, cool, b.box(seat).h * 0.6, 560);
  b.fx.burst({
    mark: ['spark', 'glow'],
    n: 16,
    at: c,
    near: 40 * u,
    way: -Math.PI / 2,
    wide: 2,
    speed: [60, 220],
    size: [8 * u, 22 * u],
    color: [hot, cool],
    add: 1,
  });
  for (const to of targets) if (to !== seat) line(b, c, at(b, to), hot, 24 * u, 560, 60);
  b.word(name, { x: c.x, y: b.box(seat).y + b.box(seat).h * 0.52 }, 'skill', 950);
  b.sound('skill', seat);
}

export function begins(b: Board, seat: number) {
  const box = b.box(seat);
  const c = centre(box);
  b.stage.power(seat, 0.6);
  b.fx.show(
    620,
    (p, t) => {
      const s = lerp(1.5, 1.05, out(t));
      p.sprite('seal', c.x, c.y, box.w * s * 1.12, box.h * s * 1.12, {
        color: GOLD,
        alpha: fade(t, 0.2, 0.5),
        add: 0.7,
      });
    },
    { layer: 2 },
  );
}
