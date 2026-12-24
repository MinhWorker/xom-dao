/**
 * Draws the night: the land, the shells, their fire and the people. The rules say what bursts where; every
 * spark after that is the graphics card's work (`shaders.ts`), so a full sky costs the processor no more
 * than a bare one. About eight draw calls a frame.
 */
import { jointAt, SPLASH } from '../server/game/dragon.js';
import { rays, sparkAt } from '../server/game/fire.js';
import {
  type Dragon,
  type Event,
  FINE,
  type Fire,
  type State,
  TICK_RATE,
} from '../server/game/model.js';
import { dragonSize } from '../server/game/tuning.js';
import { atlas, CELLS, cellOf, fireOf, OWN, PEOPLE } from './atlas.js';
import { figure } from './dragon.js';
import { Batch, program, texture } from './gl.js';
import { LANDS, paintLand } from './land.js';
import { fitSky, isTall, type Layout } from './layout.js';
import {
  LAND_FRAGMENT,
  LAND_VERTEX,
  SPARK_FRAGMENT,
  SPARK_VERTEX,
  SPRITE_FRAGMENT,
  SPRITE_VERTEX,
} from './shaders.js';

type Rgb = readonly [number, number, number];
interface Flash {
  x: number;
  y: number;
  born: number;
  life: number;
  size: number;
  hue: Rgb;
  ring: boolean;
}

/** A drone that has come loose: it tumbles down, or climbs away. */
interface Loose {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Pulls it down; 0 for one that flies. */
  heavy: number;
  born: number;
  life: number;
  hue: Rgb;
}
/** Drones drawing a figure. */
interface Drawing {
  lights: (readonly [number, number])[];
  born: number;
}

const WATER: Rgb = [0.4, 0.78, 1];
/** How long a figure stays (s). */
export const DRAWN = 3;
/** The lights of a dragon, from neck to tail; each one that comes has the next. */
const SKINS: readonly (readonly [Rgb, Rgb])[] = [
  [
    [1, 0.76, 0.2],
    [1, 0.2, 0.16],
  ],
  [
    [0.3, 1, 0.72],
    [0.1, 0.5, 1],
  ],
  [
    [1, 0.5, 0.95],
    [0.45, 0.25, 1],
  ],
  [
    [0.85, 0.95, 1],
    [0.25, 0.75, 1],
  ],
  [
    [1, 0.95, 0.4],
    [0.35, 0.85, 0.2],
  ],
];
const between = (a: Rgb, b: Rgb, t: number): Rgb => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];

/** The most sparks the shader draws for one fire of many. */
const MANY = 44;
const FEW = 7;
/** Sharpness, as a part of the screen's own: a slow phone steps down these. */
const STEPS = [1, 0.8, 0.62, 0.5];

export class Show {
  layout: Layout;
  private readonly gl: WebGL2RenderingContext;
  private readonly land;
  private readonly sparks;
  private readonly sprites;
  /** Fires of many sparks, of one, and the small bursts at sparks' ends. */
  private readonly many: Batch;
  private readonly single: Batch;
  private readonly small: Batch;
  private readonly under: Batch;
  private readonly over: Batch;
  private readonly pictures: WebGLTexture | null;
  private night: WebGLTexture | null = null;
  private lit: WebGLTexture | null = null;
  private painted = '';
  private flashes: Flash[] = [];
  private loose: Loose[] = [];
  private drawing: Drawing | null = null;
  private now = 0;
  private glow: [number, number, number] = [0, 0, 0];
  private shake = 0;
  private joy = 0;
  private second: Rgb | null = null;
  private low = false;
  private step = 0;
  private slow = 0;
  private place = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: false,
      antialias: false,
      depth: false,
      powerPreference: 'high-performance',
    });
    if (!gl) throw new Error('WebGL 2');
    this.gl = gl;
    this.land = program(gl, LAND_VERTEX, LAND_FRAGMENT);
    this.sparks = program(gl, SPARK_VERTEX, SPARK_FRAGMENT);
    this.sprites = program(gl, SPRITE_VERTEX, SPRITE_FRAGMENT);
    this.many = new Batch(gl, 20, 260);
    this.single = new Batch(gl, 20, 420);
    this.small = new Batch(gl, 20, 900);
    this.under = new Batch(gl, 12, 1100);
    this.over = new Batch(gl, 12, 520);
    this.pictures = texture(gl, atlas(), true);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.layout = fitSky(innerWidth, innerHeight, { w: 1000, h: 500 });
  }

  setGraphics(low: boolean) {
    if (this.low === low) return;
    this.low = low;
    this.sharpen();
  }

  /** Fits the window; the land is painted again only when its size or place changed. */
  resize(state: State | null, sky: { w: number; h: number }) {
    const [w, h] = [innerWidth, innerHeight];
    // A sky hung for the window's other shape stays in its own until the next night.
    this.layout = fitSky(w, h, sky);
    if (state) this.place = state.place;
    const key = `${this.place % LANDS}/${w}/${h}`;
    if (key !== this.painted) {
      this.painted = key;
      const { gl } = this;
      gl.deleteTexture(this.night);
      gl.deleteTexture(this.lit);
      const dpr = Math.min(devicePixelRatio, this.low ? 1 : 1.75);
      const [night, lit] = paintLand(this.place % LANDS, w, h, this.layout.shore, dpr);
      this.night = texture(gl, night);
      this.lit = texture(gl, lit);
    }
    this.sharpen();
  }

  private sharpen() {
    const full = Math.min(devicePixelRatio, this.low ? 1.25 : 2);
    const dpr = Math.max(0.75, full * (STEPS[this.step] ?? 0.5));
    const [w, h] = [Math.round(innerWidth * dpr), Math.round(innerHeight * dpr)];
    if (this.canvas.width !== w || this.canvas.height !== h)
      Object.assign(this.canvas, { width: w, height: h });
  }

  /** Forgets all fire: another night, or a run picked up again. */
  clear() {
    for (const batch of [this.many, this.single, this.small]) batch.clear();
    this.flashes = [];
    this.loose = [];
    this.drawing = null;
    this.glow = [0, 0, 0];
  }

  happen(event: Event) {
    switch (event.kind) {
      case 'shot': {
        const { w, h } = this.layout.sky;
        // From the mortar on the shore, or from the player's hand.
        const from = event.main
          ? { x: w / 2, y: (this.layout.shore - this.layout.y) / this.layout.scale }
          : { x: event.x, y: Math.min(h, event.y + 170) };
        const [dx, dy] = [event.x - from.x, event.y - from.y];
        const far = Math.hypot(dx, dy) || 1;
        this.streak(
          { ...from, dx: (dx / far) * 1024, dy: (dy / far) * 1024, far, life: event.ticks },
          event.main ? 3.4 : 2.2,
        );
        this.second = null;
        if (event.main) this.flash(from.x, from.y, 90, OWN, 0.3);
        break;
      }
      case 'burst': {
        const hue = fireOf(event.k);
        const by = event.mix >= 0 ? this.partner(event.k, event.mix) : -1;
        this.second = by >= 0 ? fireOf(by) : null;
        const big = event.k === 4 || event.mix >= 0;
        this.flash(event.x, event.y, big ? 210 : 130, event.gold ? [1, 0.85, 0.4] : hue, 0.34);
        this.warm(hue, big ? 0.34 : 0.17);
        if (event.k === 4) this.shake = Math.min(1, this.shake + 0.5);
        this.joy = Math.min(1, this.joy + 0.05);
        break;
      }
      case 'spark':
        this.spray(event.fire);
        break;
      case 'dried':
        this.flash(event.x, event.y, 60, [0.6, 0.75, 0.85], 0.5);
        break;
      case 'carry':
        this.flash(event.x, event.y, 80, [1, 0.9, 0.7], 0.25);
        break;
      case 'hung':
        this.release(event.x, event.y - 30, -330, 0, [0.6, 1, 0.75]);
        break;
      case 'ate':
        this.flash(event.x, event.y, 120, fireOf(event.k), 0.4);
        break;
      case 'spit':
        this.spray(
          {
            ...{ x: event.x, y: event.y, dx: event.dx, dy: event.dy, k: -1, pop: 0 },
            ...{ n: 22, arc: 1.1, far: SPLASH * event.size, fall: 150, life: 36 },
          },
          WATER,
        );
        break;
      case 'hit':
        this.flash(event.x, event.y, 85, [1, 1, 1], 0.2);
        break;
      case 'down':
        this.release(event.x, event.y, -120, 760, [1, 0.6, 0.35]);
        this.flash(event.x, event.y, 150, [1, 0.7, 0.4], 0.35);
        this.shake = Math.min(1, this.shake + 0.25);
        break;
      case 'beaten':
      case 'slain':
      case 'swept':
      case 'midnight':
        this.joy = 1;
        this.shake = 1;
        this.warm([1.3, 1.05, 0.7], 1);
        break;
    }
  }

  /** The other kind of a mix. */
  partner: (kind: number, mix: number) => number = () => -1;

  /** The drones draw the picture of a place. */
  draws(place: number) {
    this.drawing = { lights: figure(place), born: this.now + 0.25 };
  }

  private release(x: number, y: number, vy: number, heavy: number, hue: Rgb) {
    if (this.loose.length > 50) this.loose.shift();
    const vx = (Math.random() - 0.5) * 220;
    this.loose.push({ x, y, vx, vy, heavy, born: this.now, life: heavy ? 2.2 : 1.1, hue });
  }

  /** Fire that is only for show. */
  spray(fire: Fire, own?: Rgb) {
    const { now } = this;
    const life = fire.life / TICK_RATE;
    if (fire.n === 0) {
      this.flashes.push({
        x: fire.x,
        y: fire.y,
        born: now,
        life: life * 1.25,
        size: fire.far * 2.15,
        hue: fireOf(fire.k),
        ring: true,
      });
      return;
    }
    const [r, g, b] = own ?? fireOf(fire.k);
    const [r2, g2, b2] = (own ? null : this.second) ?? [
      r + (1 - r) * 0.55,
      g + (1 - g) * 0.5,
      b + (1 - b) * 0.35,
    ];
    const one = fire.n === 1;
    const tail = fire.fall > 150 ? 0.5 : one ? 0.3 : 0.26;
    const values = [
      ...[fire.x, fire.y, now, life],
      ...[fire.dx / 1024, fire.dy / 1024, fire.arc, fire.n],
      ...[fire.far, fire.fall, tail, one ? 3.1 : 2.8],
      ...[r, g, b, fire.k === 3 || fire.fall > 150 ? 1 : 0],
      ...[r2, g2, b2, Math.random() * 50],
    ];
    (one ? this.single : this.many).add(...values);
    if (!fire.pop) return;
    for (const ray of rays(fire)) {
      const [x, y] = sparkAt(fire, ray, 1);
      const [hr, hg, hb] = this.second ?? [1, 0.95, 0.75];
      this.small.add(
        ...[x, y, now + life, 0.42],
        ...[1, 0, 0, FEW],
        ...[fire.pop, 14, 0.45, 1.6],
        ...[hr, hg, hb, 1],
        ...[1, 1, 1, Math.random() * 50],
      );
    }
  }

  private streak(
    f: Pick<Fire, 'x' | 'y' | 'dx' | 'dy' | 'far' | 'life'>,
    width: number,
    hue: Rgb = OWN,
  ) {
    this.single.add(
      ...[f.x, f.y, this.now, f.life / TICK_RATE],
      ...[f.dx / 1024, f.dy / 1024, 0, 1],
      ...[f.far, 0, 0.45, width],
      ...[...hue, 0],
      ...[...hue, 0],
    );
  }

  private flash(x: number, y: number, size: number, hue: Rgb, life: number) {
    this.flashes.push({ x, y, born: this.now, life, size, hue, ring: false });
  }

  private warm(hue: Rgb, by: number) {
    this.glow = this.glow.map((v, i) => v + ((hue[i] ?? 0) * 0.62 - v) * by) as typeof this.glow;
  }

  /** How long a frame may take before the picture is drawn coarser. */
  private pace(dt: number) {
    if (dt >= 0.1) return;
    this.slow = this.slow * 0.96 + (dt > 0.026 ? 0.04 : 0);
    if (this.slow > 0.6 && this.step < STEPS.length - 1) {
      this.step++;
      this.slow = 0;
      this.sharpen();
    }
  }

  draw(state: State, dt: number, alpha: number) {
    const { gl, layout: l } = this;
    this.now += dt;
    const { now } = this;
    this.pace(dt);
    const fade = Math.exp(-dt * 3.6);
    this.glow = this.glow.map((v) => v * fade) as typeof this.glow;
    this.shake *= Math.exp(-dt * 6);
    this.joy *= Math.exp(-dt * 0.9);

    const dead = (data: Float32Array, at: number) =>
      now - (data[at + 2] ?? 0) > (data[at + 3] ?? 0) * 1.5;
    this.many.sweep(dead);
    this.single.sweep(dead);
    this.small.sweep(dead);

    const jolt = this.low ? 0 : this.shake * 5;
    const ox = l.x + Math.sin(now * 71) * jolt;
    const oy = l.y + Math.cos(now * 63) * jolt;
    this.lay(state, ox, oy, alpha);

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    this.land.use();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.night);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.lit);
    gl.uniform1i(this.land.at('night'), 0);
    gl.uniform1i(this.land.at('lit'), 1);
    gl.uniform3f(this.land.at('glow'), ...this.glow);
    gl.uniform1f(this.land.at('shore'), l.shore / l.h);
    gl.uniform1f(this.land.at('now'), now % 1000);
    gl.bindVertexArray(null);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    if (!this.low && this.step < 2) {
      // What the water gives back of the sky.
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, 0, this.canvas.width, this.canvas.height * (1 - l.shore / l.h));
      this.burn(ox, oy, [1 - (2 * l.shore) / l.h, (l.h - l.shore) / l.shore, 0.42, 1], 4, 0);
      gl.disable(gl.SCISSOR_TEST);
    }
    this.pin(this.under);
    this.burn(ox, oy, [0, 0, 0, 0], this.low ? 4 : 7, this.low || this.step > 1 ? 0 : 1.6);
    this.pin(this.over);
  }

  private burn(ox: number, oy: number, mirror: number[], parts: number, extra: number) {
    const { gl, layout: l, sparks } = this;
    sparks.use();
    const [sx, sy] = [(2 * l.scale) / l.w, (-2 * l.scale) / l.h];
    gl.uniform4f(sparks.at('view'), sx, sy, (2 * ox) / l.w - 1, 1 - (2 * oy) / l.h);
    // Streaks thin out with the sky's scale, but not to nothing.
    const wide = Math.max(0.55, Math.min(1.25, l.scale * 1.15));
    gl.uniform2f(sparks.at('px'), (2 * wide) / l.w, (2 * wide) / l.h);
    gl.uniform1f(sparks.at('now'), this.now);
    gl.uniform4f(sparks.at('mirror'), ...(mirror as [number, number, number, number]));
    const run = (batch: Batch, sparksEach: number, segments: number, faint: number) => {
      gl.uniform1i(sparks.at('parts'), segments);
      gl.uniform1f(sparks.at('extra'), faint);
      batch.draw(sparksEach * (2 * segments + 4));
    };
    run(this.many, extra ? MANY : 22, parts, extra);
    run(this.single, 1, parts, 0);
    if (!mirror[3]) run(this.small, FEW, 1, 0);
  }

  private pin(batch: Batch) {
    const { gl, sprites } = this;
    sprites.use();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.pictures);
    gl.uniform1i(sprites.at('atlas'), 0);
    gl.uniform2f(sprites.at('px'), 2 / this.layout.w, 2 / this.layout.h);
    batch.draw(4);
  }

  /** Puts every picture of this frame in its batch. */
  private lay(state: State, ox: number, oy: number, alpha: number) {
    const { layout: l, now, under, over } = this;
    under.clear();
    over.clear();
    const at = (s: { x: number; y: number; vx: number; vy: number }) => [
      ox + ((s.x + s.vx * alpha) / FINE) * l.scale,
      oy + ((s.y + s.vy * alpha) / FINE) * l.scale,
    ];
    const size = Math.max(25, 62 * l.scale);
    const byId = new Map(state.shells.map((s) => [s.id, s]));
    for (const s of state.shells) {
      const next = s.next > 0 ? byId.get(s.next) : undefined;
      if (!next) continue;
      const [x = 0, y = 0] = at(s);
      const [x2 = 0, y2 = 0] = at(next);
      const long = Math.hypot(x2 - x, y2 - y);
      const turn = Math.atan2(y2 - y, x2 - x);
      under.add((x + x2) / 2, (y + y2) / 2, long, size * 0.3, turn, CELLS.cord, 1, 0, 1, 1, 1, 0);
    }
    for (const s of state.shells) {
      const [x = 0, y = 0] = at(s);
      const look = s.wet === 1 ? 'damp' : s.gold ? 'gold' : 'plain';
      const hue: Rgb = s.gold ? [1, 0.8, 0.3] : fireOf(s.k);
      const big = size * (s.k === 4 ? 1.35 : 1) * (s.safe > 4 ? 1 - (s.safe - 4) / 14 : 1);
      const halo = s.wet === 1 ? 0.1 : s.gold ? 0.5 + 0.15 * Math.sin(now * 5 + s.id) : 0.27;
      under.add(x, y, big * 1.5, big * 1.5, 0, CELLS.halo, halo, 1, ...hue, 0);
      const turn = Math.sin(now * 1.3 + s.id * 2.1) * 0.16;
      under.add(x, y, big, big, turn, cellOf(s.k, look), 1, 0, 1, 1, 1, 0);
      // The last ticks of a fuse sputter.
      if (s.fuse > 0 && s.fuse <= 6)
        over.add(x, y - big * 0.2, big * 1.3, big * 1.3, 0, CELLS.glow, 0.9, 1, 1, 0.92, 0.7, 0);
    }
    for (const d of state.drones) {
      const [x = 0, y = 0] = at(d);
      const wide = Math.max(30, 74 * l.scale);
      const lit = d.left > 0;
      const hue: Rgb = lit ? fireOf(d.by) : [0.45, 1, 0.7];
      const beat = lit ? 0.9 : 0.2 + 0.16 * Math.sin(now * 4 + d.id);
      under.add(x, y, wide * 1.4, wide * 1.4, 0, CELLS.halo, beat, 1, ...hue, 0);
      const lean = lit
        ? Math.max(-0.4, Math.min(0.4, d.vx / 600))
        : Math.sin(now * 2 + d.id) * 0.07;
      under.add(x, y, wide, wide, lean, CELLS.drone, 1, 0, 1, 1, 1, 0);
      if (lit) over.add(x, y + wide * 0.3, wide, wide, 0, CELLS.glow, 0.85, 1, 1, 0.85, 0.55, 0);
    }
    if (state.dragon) this.serpent(state, state.dragon, ox, oy, alpha);
    this.drop(ox, oy);
    this.sketch();
    this.flashes = this.flashes.filter((f) => now - f.born < f.life);
    for (const f of this.flashes) {
      const u = (now - f.born) / f.life;
      const grow = f.ring ? 1 - (1 - Math.min(1, u * 1.25)) ** 2 : 0.7 + 0.3 * u;
      const wide = f.size * l.scale * grow * (this.low && !f.ring ? 0.6 : 1);
      const strength = f.ring ? (1 - u) * 0.9 : (1 - u) ** 2 * 0.85;
      const [x, y] = [ox + f.x * l.scale, oy + f.y * l.scale];
      over.add(x, y, wide, wide, 0, f.ring ? CELLS.ring : CELLS.glow, strength, 1, ...f.hue, 0);
    }
    this.crowd();
  }

  /** The dragon: ribs of lights from the tail to the neck, what it has swallowed, and its head. */
  private serpent(state: State, dragon: Dragon, ox: number, oy: number, alpha: number) {
    const { layout: l, now, under } = this;
    const { body } = dragon;
    const full = dragonSize(state).hp;
    const [neck, end] = SKINS[state.slain % SKINS.length] as (typeof SKINS)[number];
    const at = (i: number): [number, number] => {
      const [x, y] = jointAt(dragon, i);
      const [x2, y2] = jointAt(dragon, i, 1);
      return [ox + (x + (x2 - x) * alpha) * l.scale, oy + (y + (y2 - y) * alpha) * l.scale];
    };
    const spots = body.map((_, i) => at(i));
    const wide = Math.max(44, 104 * dragon.size * l.scale);
    const left = dragon.hx < 0 ? -1 : 1;
    for (let i = body.length - 1; i >= 0; i--) {
      const { hp, ate, gold, safe } = body[i] as Dragon['body'][number];
      const [x, y] = spots[i] as [number, number];
      const [fx, fy] = spots[Math.max(0, i - 1)] as [number, number];
      const [bx, by] = spots[Math.min(body.length - 1, i + 1)] as [number, number];
      const turn = Math.atan2(fy - by, fx - bx);
      const t = i / Math.max(8, body.length);
      const wave = 0.6 + 0.3 * Math.sin(now * 7 - i * 0.8);
      const weak = i ? 0.45 + 0.55 * Math.min(1, hp / full) : 1;
      const hue = safe > 3 ? ([1, 1, 1] as const) : between(neck, end, t);
      const strength = wave * weak * (dragon.falls ? 0.6 + 0.4 * Math.sin(now * 40 + i) : 1);
      // Upside down it would fly on its back, so its lights are mirrored.
      const flip = Math.cos(turn) < 0 ? -1 : 1;
      under.add(x, y, wide * 1.4, wide * 1.4, 0, CELLS.halo, 0.12 * weak, 1, ...hue, 0);
      if (i === 0) {
        const cell = dragon.chew > 16 || dragon.spit < 14 ? CELLS.mouth : CELLS.head;
        const ahead = Math.atan2(y - by, x - bx);
        const up = Math.cos(ahead) < 0 ? -1 : 1;
        const big = wide * 1.55;
        under.add(x, y, big, big * up, ahead, cell, 1, 1, ...between(hue, [1, 1, 1], 0.25), 0);
        continue;
      }
      const size = wide * (i === 1 ? 0.8 : 1 - 0.5 * t);
      const last = i === body.length - 1;
      const cell = last ? CELLS.tail : CELLS.joint;
      under.add(x, y, size, size * flip, turn, cell, strength, 1, ...hue, 0);
      if (i === 3 || i === Math.round(body.length * 0.62))
        under.add(
          ...([x, y + size * 0.42, size * 0.72 * left, size * 0.72] as const),
          ...([Math.sin(now * 5 + i) * 0.25, CELLS.claw, strength, 1, ...hue, 0] as const),
        );
      // Single lights fill the gap to the joint in front.
      under.add(
        (x + fx) / 2,
        (y + fy) / 2,
        size * 0.16,
        size * 0.16,
        0,
        CELLS.dot,
        1,
        1,
        ...hue,
        0,
      );
      if (ate < 0) continue;
      const shine: Rgb = gold ? [1, 0.82, 0.35] : fireOf(ate);
      const pulse = 0.5 + 0.3 * Math.sin(now * 6 + i * 2);
      under.add(x, y, size * 1.1, size * 1.1, 0, CELLS.halo, pulse, 1, ...shine, 0);
      const ball = size * 0.52;
      under.add(x, y, ball, ball, 0, cellOf(ate, gold ? 'gold' : 'plain'), 1, 0, 1, 1, 1, 0);
    }
  }

  /** Drones that have come loose. */
  private drop(ox: number, oy: number) {
    const { layout: l, now, over } = this;
    this.loose = this.loose.filter((d) => now - d.born < d.life);
    const wide = Math.max(24, 60 * l.scale);
    for (const d of this.loose) {
      const t = now - d.born;
      const x = ox + (d.x + d.vx * t) * l.scale;
      const y = oy + (d.y + d.vy * t + (d.heavy * t * t) / 2) * l.scale;
      if (y > l.shore) continue;
      const fade = Math.min(1, (d.life - t) * 3);
      const turn = d.heavy ? t * 7 * Math.sign(d.vx) : 0;
      over.add(x, y, wide, wide, turn, CELLS.drone, fade, 0, 1, 1, 1, 0);
      if (d.heavy)
        over.add(x, y, wide * 1.3, wide * 1.3, 0, CELLS.glow, fade * 0.7, 1, ...d.hue, 0);
    }
  }

  /** The figure in a cleared sky: its lights fly up into place, stay and go out. */
  private sketch() {
    const { layout: l, now, over, drawing } = this;
    if (!drawing) return;
    const t = now - drawing.born;
    if (t > DRAWN) {
      this.drawing = null;
      return;
    }
    const size = Math.min(l.sky.w * 0.34, l.sky.h * 0.42) * l.scale;
    const [cx, cy] = [l.w / 2, l.y + l.sky.h * l.scale * 0.54];
    const fade = Math.min(1, (DRAWN - t) * 2);
    drawing.lights.forEach(([u, v], i) => {
      const r = Math.abs(Math.sin(i * 57.3) * 913.7) % 1;
      const go = Math.max(0, Math.min(1, (t - r * 0.45) / 0.8));
      if (!go) return;
      const ease = 1 - (1 - go) ** 3;
      const x = cx + u * size * ease + (1 - ease) * (r - 0.5) * l.w * 0.7;
      const y = l.shore + (cy + v * size - l.shore) * ease;
      const hue = between([1, 0.8, 0.3], [1, 0.3, 0.42], (v + 1) / 2);
      const beat = 0.75 + 0.25 * Math.sin(now * 5 + u * 4);
      const wide = Math.max(10, size * 0.085);
      over.add(x, y, wide, wide, 0, CELLS.dot, fade * beat, 1, ...hue, 0);
    });
  }

  /** People along the near bank jump the higher, the longer the chain. */
  private crowd() {
    const { layout: l, now, glow, under } = this;
    const tall = Math.max(24, Math.min(46, (l.h - l.shore) * 0.42));
    const n = Math.min(60, Math.floor(l.w / (tall * 0.62)));
    for (let i = 0; i < n; i++) {
      const r = Math.abs(Math.sin(i * 91.7) * 437.5) % 1;
      const hop = Math.abs(Math.sin(now * (6 + r * 2.5) + i * 1.9)) * this.joy * tall * 0.45;
      const x = ((i + 0.3 + r * 0.5) / n) * l.w;
      const y = l.h - tall * (0.4 - r * 0.12) - hop;
      const back = 0.075 + r * 0.03;
      const [red, green, blue] = glow.map((v) => back + v * 0.16) as [number, number, number];
      const cell = CELLS.person + ((i * 5 + Math.floor(r * 9)) % PEOPLE);
      under.add(x, y, tall, tall, 0, cell, 1, 0, red, green * 0.9, blue + 0.03, 0);
    }
  }
}

/** The window's shape as the rules name it. */
export const windowTall = () => isTall(innerWidth, innerHeight);
