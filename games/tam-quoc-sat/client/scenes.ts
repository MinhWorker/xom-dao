/** The big moments, which take the whole window: the curtain, a skill's first use, a duel, the tricks
 * that sweep over the table, a death and a victory. */
import type { Kind } from '../server/game/cards.js';
import { type GeneralId, generalOf, SKILLS, type SkillId } from '../server/game/generals.js';
import { both, clamp, fade, into, lerp, out, some, span, spring } from './fx.js';
import { AURAS, REALM_COLORS, rgb } from './heroes.js';
import { centre } from './layout.js';
import {
  arrow,
  BONE,
  type Board,
  FIRE,
  GOLD,
  INK,
  JADE,
  PINK,
  RED,
  rays,
  SKY,
  VIOLET,
  WHITE,
  wave,
} from './moves.js';
import type { Painter } from './painter.js';

const LAYER = { layer: 7 };
const size = () => ({ w: window.innerWidth, h: window.innerHeight });

/** Darkens the table behind a scene. */
const dim = (p: Painter, alpha: number) =>
  p.sprite('flat', p.width / 2, p.height / 2, p.width, p.height, { color: INK, alpha });

/** The curtain opens on the four generals, each in a slanted strip of their own. */
export function opening(
  b: Board,
  generals: readonly GeneralId[],
  names: readonly string[],
  ms: number,
) {
  const { w, h } = size();
  const tall = h > w;
  const n = generals.length;
  const slant = tall ? 0 : h * 0.16;
  b.fx.show(
    ms,
    (p, t, time) => {
      const leave = into(span(t, 0.86, 1));
      dim(p, 1 - span(t, 0.84, 1));
      for (const [i, id] of generals.entries()) {
        const come = out(span(time, 260 + i * 130, 760 + i * 130));
        const from = i % 2 ? 1 : -1;
        const time2 = time / 1000 + i * 3;
        if (tall) {
          const each = h / n;
          p.hero(id, {
            x: lerp(from * w, 0, come) + from * leave * w,
            y: i * each,
            w,
            h: each - 3,
            crop: [0, 0.24, 1, 0.24 + (0.8 * (each - 3)) / w],
            time: time2,
            power: 0.5,
          });
        } else {
          const each = w / n;
          const wide = each + slant;
          const high = Math.min(1, (h / wide) * 0.8);
          const side = Math.min(1, (wide / h) * 1.25);
          p.hero(id, {
            x: i * each - slant / 2,
            y: lerp(from * h, 0, come) + from * leave * h,
            w: wide - 3,
            h,
            slant: -slant,
            crop: high < 1 ? [0, 0.02, 1, 0.02 + high] : [0.5 - side / 2, 0, 0.5 + side / 2, 1],
            time: time2,
            power: 0.5,
          });
        }
      }
      // The curtain's halves, drawn aside with a sway.
      const open = both(span(time, 120, 900));
      const half = w * 0.56;
      for (const side of [-1, 1]) {
        const x = w / 2 + side * (half / 2 + open * half * 1.05);
        p.sprite('curtain', x, h * 0.5, half * (1 - open * 0.25), h * 1.04, {
          flip: side > 0,
          turn: side * Math.sin(open * Math.PI) * 0.03,
        });
      }
    },
    LAYER,
  );
  b.sound('open');
  for (const [i, id] of generals.entries()) {
    const spot = tall
      ? { x: w * 0.5, y: (h / n) * (i + 0.84) }
      : { x: (w / n) * (i + 0.5) + slant * -0.36, y: h * 0.86 };
    window.setTimeout(
      () =>
        b.word(`${generalOf(id).name}\n${names[i] ?? ''}`, spot, 'cast', ms * 0.86 - 700 - i * 130),
      620 + i * 130,
    );
  }
}

/** A skill's first use: its general fills the window over a stroke of ink. */
export function unleash(b: Board, id: GeneralId, skill: SkillId, ms: number) {
  const { w, h } = size();
  const tall = h > w;
  const info = generalOf(id);
  const { hot, cool } = AURAS[id];
  const realm = rgb(REALM_COLORS[info.realm]);
  const side = tall ? Math.min(w * 1.05, h * 0.5) : Math.min(h * 0.98, w * 0.5);
  const high = side * 1.25;
  const cx = tall ? w * 0.5 : w * 0.27;
  const foot = tall ? h * 0.66 : h * 1.06;
  const mid = tall ? h * 0.56 : h * 0.52;
  b.fx.show(
    ms,
    (p, t, time) => {
      const alpha = 1 - span(t, 0.88, 1);
      const come = out(span(time, 60, 420));
      const go = into(span(t, 0.84, 1));
      dim(p, 0.72 * fade(t, 0.08, 0.86));
      const sweep = { from: go * 1.1 - 0.1, to: out(span(time, 0, 300)) * 1.1 };
      const turn = tall ? -0.16 : -0.1;
      const band = tall ? h * 0.42 : h * 0.8;
      p.sprite('band', w / 2, mid, w * 1.35, band * 1.14, { turn, color: INK, ...sweep });
      p.sprite('band', w / 2, mid, w * 1.32, band, { turn, color: realm, ...sweep });
      p.sprite('rays', cx, mid - high * 0.1, side * 2.3, side * 2.3, {
        turn: time * 0.0005,
        color: hot,
        alpha: 0.42 * alpha * come,
        add: 0.9,
      });
      for (let i = 0; i < 7; i++) {
        const k = (time * 0.0016 * (1 + (i % 3) * 0.3) + i * 0.37) % 1.4;
        p.sprite(
          'gust',
          w * (1.25 - k * 1.4),
          mid + (((i * 0.61) % 1) - 0.5) * band,
          w * 0.5,
          h * 0.12,
          {
            turn,
            color: cool,
            alpha: 0.4 * alpha,
            add: 1,
          },
        );
      }
      const x = cx - side / 2 + lerp(-w * 0.5, 0, come) + time * 0.012 - go * w * 0.5;
      const look = {
        w: side,
        h: high,
        y: foot - high,
        scenery: 0,
        time: time / 1000,
        power: 0.75 * alpha,
        alpha,
        blink: time > 520 && time < 640 ? 1 : 0,
      };
      p.hero(id, { ...look, x: x + 7, y: look.y + 7, ink: 1, power: 0, alpha: alpha * 0.55 });
      p.hero(id, { ...look, x });
      // A glint runs over the stroke as the name comes down.
      const glint = span(time, 400, 640);
      if (glint > 0 && glint < 1)
        p.sprite('stroke', lerp(-0.2, 1.2, glint) * w, mid, w * 0.7, h * 0.05, {
          turn,
          color: WHITE,
          alpha: 0.9 * Math.sin(glint * Math.PI),
          add: 1,
        });
    },
    LAYER,
  );
  const at = tall ? { x: w * 0.5, y: h * 0.73 } : { x: w * 0.69, y: h * 0.52 };
  window.setTimeout(() => {
    b.word(`${info.name}\n${SKILLS[skill].name}`, at, 'scene', ms - 380);
    b.fx.shake(7 * b.unit, 260);
  }, 300);
  b.fx.burst({
    mark: ['spark', 'glow', 'petal'],
    n: 40,
    at: { x: w * 0.4, y: mid },
    near: { x: w * 0.5, y: h * 0.35 },
    way: Math.PI,
    wide: 0.5,
    speed: [90, 420],
    size: [8, 26],
    color: [hot, cool],
    add: 0.8,
    over: ms * 0.6,
    life: [500, 1100],
    spin: 4,
  });
  b.fx.flash(hot, 0.5, 260);
  b.sound('scene');
}

/** Quyết Đấu: two pairs of eyes, then the clash between them. */
export function duel(b: Board, one: GeneralId, two: GeneralId, ms: number) {
  const { w, h } = size();
  const tall = h > w;
  const strip = tall ? h * 0.2 : h * 0.36;
  const wide = tall ? w * 1.1 : w * 0.62;
  const y = h * 0.46;
  b.fx.show(
    ms,
    (p, t, time) => {
      const come = out(span(time, 0, 260));
      const hit = span(time, 420, 520);
      const go = into(span(t, 0.8, 1));
      dim(p, 0.62 * fade(t, 0.08, 0.82));
      const press = Math.sin(clamp((time - 260) / 160) * Math.PI) * -18 + hit * 14;
      for (const [i, id] of [one, two].entries()) {
        const side = i ? 1 : -1;
        const shift = side * (1 - come) * w + side * go * w - side * press;
        const x = i ? (tall ? -w * 0.05 : w * 0.41) : tall ? -w * 0.05 : -w * 0.03;
        const top = tall ? y + (i ? 4 : -strip - 4) : y - strip / 2 + side * h * 0.1;
        const deep = (0.8 * strip) / wide;
        p.sprite('flat', x + wide / 2 + shift, top + strip / 2, wide, strip + 10, {
          color: i ? SKY : RED,
          alpha: come * (1 - go),
        });
        p.hero(id, {
          x: x + shift,
          y: top,
          w: wide,
          h: strip,
          slant: tall ? 0 : h * 0.12,
          crop: [0.12, 0.43 - deep * 0.36, 0.88, 0.43 + deep * 0.4],
          time: time / 1000 + i * 5,
          power: 0.8 + hit,
        });
      }
      if (hit > 0) {
        const s = h * 1.3 * out(hit);
        const alpha = 1 - span(t, 0.55, 0.9);
        p.sprite('rays', w / 2, y, s, s, { color: GOLD, alpha, add: 1, turn: time * 0.001 });
        p.sprite('sat', w / 2, y, h * 0.3 * spring(hit), h * 0.3 * spring(hit), { alpha: 1 - go });
      }
    },
    LAYER,
  );
  window.setTimeout(() => {
    b.fx.flash(WHITE, 0.55, 260);
    b.fx.shake(9 * b.unit, 420);
    b.sound('clash');
    b.fx.burst({
      mark: 'spark',
      n: 36,
      at: { x: w / 2, y },
      speed: [200, 760],
      size: [8, 30],
      color: [GOLD, WHITE, FIRE],
      add: 1,
      g: 600,
    });
  }, 430);
  b.word('Quyết đấu', { x: w / 2, y: tall ? h * 0.76 : h * 0.84 }, 'title', ms - 100);
  b.sound('duel');
}

/** Nam Man: a herd of war elephants runs over the table. */
export function stampede(b: Board, from: number, ms: number) {
  const { w, h } = size();
  const dir = centre(b.box(from)).x > w / 2 ? -1 : 1;
  const herd = Array.from({ length: b.fx.low ? 5 : 9 }, (_, i) => ({
    y: h * (0.2 + 0.68 * (((i * 0.618) % 1) * 0.9 + 0.05)),
    late: some(0, 0.32),
    big: some(0.3, 0.46) * Math.min(h, w * 0.9),
    beat: some(0, 6),
  })).sort((a, z) => a.y - z.y);
  b.fx.show(
    ms,
    (p, t, time) => {
      dim(p, 0.45 * fade(t, 0.1, 0.8));
      for (const e of herd) {
        const k = span(t, e.late, e.late + 0.68);
        if (k <= 0 || k >= 1) continue;
        const x = dir > 0 ? lerp(-e.big, w + e.big, k) : lerp(w + e.big, -e.big, k);
        const step = Math.abs(Math.sin(time * 0.017 + e.beat));
        const y = e.y - step * e.big * 0.16;
        p.sprite('smoke', x - dir * e.big * 0.3, e.y + e.big * 0.4, e.big * 1.3, e.big * 0.6, {
          color: rgb('#c9a678'),
          alpha: 0.75,
        });
        p.sprite('nam-man', x, y, e.big, e.big * (1 + step * 0.06), {
          turn: Math.sin(time * 0.017 + e.beat) * 0.12,
        });
      }
    },
    LAYER,
  );
  b.fx.burst({
    mark: ['smoke', 'puff'],
    n: 40,
    at: { x: w / 2, y: h * 0.75 },
    near: { x: w * 0.55, y: h * 0.2 },
    way: -Math.PI / 2,
    wide: 2,
    speed: [20, 120],
    size: [50, 120],
    grow: 0.7,
    color: [rgb('#c9a678'), rgb('#8f7350')],
    alpha: 0.5,
    over: ms * 0.7,
  });
  b.fx.shake(9 * b.unit, ms);
  b.word('Nam Man Nhập Xâm', { x: w / 2, y: h * 0.42 }, 'title', ms - 80);
  b.sound('stampede');
}

/** Vạn Tiễn: the sky is full of arrows. */
export function arrowRain(b: Board, targets: readonly number[], ms: number) {
  const { w, h } = size();
  const drops = Array.from({ length: b.fx.low ? 22 : 54 }, () => ({
    x: some(-0.05, 1.3) * w,
    late: some(0, 0.62),
    fast: some(0.24, 0.36),
    long: some(60, 120) * b.unit,
  }));
  const turn = Math.PI * 0.68;
  b.fx.show(
    ms,
    (p, t) => {
      dim(p, 0.5 * fade(t, 0.1, 0.8));
      for (const d of drops) {
        const k = span(t, d.late, d.late + d.fast);
        if (k <= 0 || k >= 1) continue;
        const y = lerp(-h * 0.15, h * 1.15, k);
        const x = d.x + (y / Math.tan(turn)) * 1;
        p.sprite('stroke', x, y, d.long * 2.2, 9 * b.unit, {
          turn,
          color: GOLD,
          alpha: 0.4,
          add: 1,
        });
        p.sprite('flat', x, y, d.long, 3 * b.unit, { turn, color: rgb('#8a5a2b') });
        p.sprite(
          'leaf',
          x - Math.cos(turn) * d.long * 0.45,
          y - Math.sin(turn) * d.long * 0.45,
          20 * b.unit,
          16 * b.unit,
          {
            turn: turn + 0.7,
            color: RED,
          },
        );
        p.sprite(
          'shard',
          x + Math.cos(turn) * d.long * 0.5,
          y + Math.sin(turn) * d.long * 0.5,
          12 * b.unit,
          9 * b.unit,
          {
            turn,
            color: BONE,
          },
        );
      }
    },
    LAYER,
  );
  for (const [i, seat] of targets.entries()) {
    const c = centre(b.box(seat));
    for (let k = 0; k < 3; k++) {
      const z = { x: c.x + some(-50, 50) * b.unit, y: c.y + some(30, 70) * b.unit };
      arrow(b, { x: z.x + 120, y: z.y - 260 }, z, 380 + i * 90 + k * 110, 300);
    }
  }
  b.word('Vạn Tiễn Tề Phát', { x: w / 2, y: h * 0.42 }, 'title', ms - 80);
  b.sound('arrows');
}

/** Đào Viên: branches in bloom, petals over everyone, three cups raised. */
export function garden(b: Board, ms: number) {
  const { w, h } = size();
  const s = Math.min(w, h);
  b.fx.show(
    ms,
    (p, t) => {
      const alpha = fade(t, 0.15, 0.8);
      p.sprite('flat', w / 2, h / 2, w, h, { color: rgb('#5a1f3a'), alpha: 0.45 * alpha });
      p.sprite('rays', w / 2, h * 0.5, s * 2.4, s * 2.4, {
        color: PINK,
        alpha: 0.4 * alpha,
        add: 0.9,
        turn: t,
      });
      const size = s * 0.62 * spring(span(t, 0.03, 0.3));
      p.sprite('dao-vien', w / 2, h * 0.44, size, size, { alpha, turn: Math.sin(t * 9) * 0.03 });
    },
    LAYER,
  );
  b.fx.burst({
    mark: 'petal',
    n: 90,
    at: { x: w * 0.6, y: -10 },
    near: { x: w * 0.7, y: h * 0.4 },
    way: Math.PI * 0.62,
    wide: 0.5,
    speed: [90, 260],
    size: [12, 26],
    life: [1100, 2200],
    spin: 5,
    sway: 90,
    drag: 0.2,
    over: ms * 0.6,
  });
  b.word('Đào Viên Kết Nghĩa', { x: w / 2, y: h * 0.8 }, 'title', ms - 80);
  b.sound('garden');
}

/** Ngũ Cốc: rice pours over the table. */
export function harvest(b: Board, ms: number) {
  const { w, h } = size();
  const s = Math.min(w, h);
  b.fx.show(
    ms,
    (p, t) => {
      const alpha = fade(t, 0.12, 0.8);
      dim(p, 0.4 * alpha);
      p.sprite('rays', w / 2, h * 0.45, s * 2, s * 2, {
        color: GOLD,
        alpha: 0.5 * alpha,
        add: 0.9,
        turn: t,
      });
      const size = s * 0.6 * spring(span(t, 0.03, 0.3));
      p.sprite('ngu-coc', w / 2, h * 0.44, size, size, { alpha });
    },
    LAYER,
  );
  b.fx.burst({
    mark: 'grain',
    n: 110,
    at: { x: w / 2, y: h * 0.42 },
    near: { x: s * 0.2, y: s * 0.05 },
    way: -Math.PI / 2,
    wide: 1.5,
    speed: [260, 720],
    size: [11, 22],
    life: [800, 1600],
    spin: 9,
    g: 1000,
    drag: 0.4,
    over: ms * 0.55,
    after: 200,
  });
  b.word('Ngũ Cốc Phong Đăng', { x: w / 2, y: h * 0.82 }, 'title', ms - 80);
  b.sound('grain');
}

/** Someone falls: their painting burns to ash, and the seal shows who they were. */
export function fall(b: Board, seat: number, id: GeneralId, role: string, who: string, ms: number) {
  const { w, h } = size();
  const tall = h > w;
  const high = Math.min(h * (tall ? 0.5 : 0.94), w * 1.2);
  const wide = high * 0.8;
  const cx = tall ? w / 2 : w * 0.36;
  const cy = tall ? h * 0.38 : h * 0.5;
  const from = centre(b.box(seat));
  b.stage.burn(seat);
  b.fx.show(
    ms,
    (p, t, time) => {
      const come = out(span(time, 0, 300));
      const gone = span(t, 0.88, 1);
      dim(p, 0.84 * come * (1 - gone));
      const burn = span(time, 620, 1900);
      const k = lerp(0.35, 1 + time * 0.00003, come);
      const look = {
        x: lerp(from.x, cx, come) - (wide * k) / 2,
        y: lerp(from.y, cy, come) - (high * k) / 2,
        w: wide * k,
        h: high * k,
        radius: 10,
        time: time / 1000,
      };
      p.sprite('glow', cx, cy, wide * 2.6, high * 2.2, {
        color: RED,
        alpha: 0.35 * come * (1 - gone),
        add: 1,
      });
      p.hero(id, { ...look, grey: 1, ink: 0.72, alpha: 1 - gone });
      p.hero(id, {
        ...look,
        grey: span(time, 100, 700) * 0.75,
        crack: 1.1 * span(time, 60, 420),
        burn: burn * 1.15,
        hurt: 1 - span(time, 0, 500),
        alpha: burn >= 1 ? 0 : 1,
      });
    },
    LAYER,
  );
  b.fx.burst({
    mark: ['dust', 'spark', 'shard'],
    n: 60,
    at: { x: cx, y: cy + high * 0.2 },
    near: { x: wide * 0.45, y: high * 0.3 },
    way: -Math.PI / 2,
    wide: 1.2,
    speed: [60, 260],
    size: [7, 20],
    life: [700, 1500],
    color: [FIRE, GOLD, rgb('#4a3a36')],
    add: 0.6,
    sway: 60,
    spin: 5,
    over: 1200,
    after: 620,
  });
  const spot = tall ? { x: w / 2, y: h * 0.74 } : { x: w * 0.7, y: h * 0.5 };
  b.word(
    `${generalOf(id).name}\n${who}`,
    { x: spot.x, y: spot.y - (tall ? 70 : h * 0.24) },
    'fallen',
    ms - 260,
  );
  window.setTimeout(() => {
    b.word(role, { x: spot.x, y: spot.y + (tall ? 30 : h * 0.1) }, 'stamp', ms - 1050);
    b.fx.shake(9 * b.unit, 320);
    wave(b, { x: spot.x, y: spot.y + (tall ? 30 : h * 0.1) }, RED, 140 * b.unit, 460);
    b.sound('stamp');
  }, 820);
  b.fx.shake(8 * b.unit, 500);
  b.sound('fall');
}

/** The winners stand in front of the rays for as long as the result is up. */
export function triumph(b: Board, winners: readonly GeneralId[], mine: boolean) {
  const { w, h } = size();
  const tall = h > w;
  const n = winners.length;
  const high = tall ? Math.min(h * 0.4, (w / n) * 1.5) : h * 0.86;
  const wide = high * 0.8;
  const step = Math.min(wide * 0.82, (tall ? w * 0.94 : w * 0.56) / n);
  const cx = tall ? w / 2 : w * 0.33;
  const foot = tall ? h * 0.55 : h * 1.02;
  const color = mine ? GOLD : rgb('#7d8fb8');
  b.fx.show(
    Number.MAX_SAFE_INTEGER,
    (p, _t, time) => {
      const come = out(span(time, 0, 500));
      dim(p, 0.8 * come);
      const r = Math.max(w, h) * 1.5 * come;
      p.sprite('rays', cx, foot - high * 0.55, r, r, {
        color,
        alpha: 0.34,
        add: 0.95,
        turn: time * 0.00012,
      });
      p.sprite('glow', cx, foot - high * 0.5, r * 0.8, r * 0.8, { color, alpha: 0.4, add: 1 });
      for (const [i, id] of winners.entries()) {
        const k = spring(span(time, 180 + i * 160, 720 + i * 160));
        const x = cx + (i - (n - 1) / 2) * step - wide / 2;
        const look = {
          w: wide,
          h: high,
          scenery: 0,
          time: time / 1000 + i * 4,
          power: mine ? 0.7 : 0.2,
        };
        p.hero(id, { ...look, x: x + 6, y: foot - high * k + 6, ink: 1, power: 0, alpha: 0.5 });
        p.hero(id, {
          ...look,
          x,
          y: foot - high * k,
          blink: (time + i * 700) % 3600 < 120 ? 1 : 0,
        });
      }
    },
    LAYER,
  );
  if (mine) {
    const rain = () => {
      if (b.fx.idle) return;
      b.fx.burst({
        mark: ['petal', 'spark', 'star', 'leaf'],
        n: 26,
        at: { x: w / 2, y: -20 },
        near: { x: w * 0.6, y: 10 },
        way: Math.PI / 2,
        wide: 0.6,
        speed: [90, 240],
        size: [10, 24],
        life: [1800, 3200],
        color: [WHITE, GOLD, PINK, JADE],
        spin: 5,
        sway: 80,
        drag: 0.1,
        over: 900,
      });
      window.setTimeout(rain, 900);
    };
    rain();
  }
  b.sound(mine ? 'win' : 'lose');
}

/** Tricks with a scene of their own. */
export const isGrand = (as: Kind) => ['nam-man', 'van-tien', 'dao-vien', 'ngu-coc'].includes(as);

/** Someone is about to die: the heart beats in ink. */
export function heartbeat(b: Board, seat: number) {
  const c = centre(b.box(seat));
  for (const after of [0, 170, 640, 810])
    wave(b, c, RED, b.box(seat).h * (after % 640 ? 0.55 : 0.8), 520, after, 0.4);
  rays(b, c, RED, 90 * b.unit, 500, 0, 0.3);
  b.stage.hurt(seat, 1);
  b.word('Hấp hối!', c, 'loss', 1100);
  b.sound('heart', seat);
}

/** The bolt that is still far away. */
export function skyLight(b: Board) {
  b.fx.flash(VIOLET, 0.3, 300);
}
