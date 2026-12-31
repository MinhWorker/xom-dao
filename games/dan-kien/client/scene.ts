/** The floor in the window: everything that is drawn, and where things are on the screen. */
import { FOES, type Kind, MAP, NEST, ROOM_IDS, ZONES } from '../server/game/content.js';
import type { Event, Foe, State } from '../server/game/model.js';
import { level } from '../server/game/nest.js';
import { walkOf } from '../server/game/path.js';
import { STOMP } from '../server/game/tuning.js';
import { ATLAS, atlasImage, floorImage, heapOf, LOOKS, STEPS, TALL } from './art.js';
import { Painter, type Sprite } from './gl.js';
import { type Layout, layoutOf, toMap, toScreen } from './layout.js';
import { Swarm } from './swarm.js';

type Rgb = readonly [number, number, number];
const DARK: Rgb = [0.13, 0.07, 0.05];
const SCENT: Rgb = [0.9, 0.2, 0.62];
const PALE: Rgb = [0.52, 0.4, 0.78];
const BLUSH: Rgb = [1, 0.78, 0.93];
const GOLD: Rgb = [1, 0.75, 0.16];
const WHITE: Rgb = [1, 1, 1];
const MOTE: Rgb = [1, 0.95, 0.8];
const GREEN: Rgb = [0.42, 0.68, 0.24];
const RED: Rgb = [0.85, 0.22, 0.14];
const INK: Rgb = [0.09, 0.2, 0.42];
const DUST: Rgb = [0.86, 0.74, 0.58];

interface Speck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color: Rgb;
  round: boolean;
}

/** How long a sandal or glass stands before it is lifted (s). */
const STANDS = 0.62;

/** How high over the floor the eye was when the floors were rendered, in hundreds of the map's units. */
const EYE = 60;

/** Dust in the light: where it starts, how it drifts, its size and its beat. */
const MOTES = Array.from({ length: 26 }, (_, i) => {
  const odd = (k: number) => (Math.sin(i * 127.1 + k * 311.7) * 43758.5) % 1;
  return {
    ...{ x: 600 + odd(1) * 760, y: 320 + odd(2) * 420 },
    ...{ vx: 5 + Math.abs(odd(3)) * 9, vy: odd(4) * 5 },
    ...{ size: 5 + Math.abs(odd(5)) * 8, beat: odd(6) * 6 },
  };
});

export class FloorView {
  /** The pictures are there; until then nothing is drawn. */
  readonly ready: Promise<unknown>;
  layout: Layout = layoutOf(1200, 640);
  /** The trail under the finger, as it would be laid. */
  sketch: number[] | null = null;
  readonly swarm: Swarm;
  private readonly painter: Painter;
  private low = false;
  private dpr = 1;
  private zone = -1;
  private time = 0;
  private specks: Speck[] = [];
  private rings: { x: number; y: number; r: number; age: number; life: number; color: Rgb }[] = [];
  private fallen: { x: number; y: number; age: number; kind: string }[] = [];
  private shake = 0;
  private readonly foes = new Map<
    number,
    { x: number; y: number; a: number; bite: number; walk: number }
  >();
  private readonly born = new Map<number, number>();

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.painter = new Painter(canvas, 16_000);
    this.ready = atlasImage.then((image) => this.painter.setAtlas(image));
    this.swarm = new Swarm(this.painter);
    canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      this.painter.build();
      void atlasImage.then((image) => this.painter.setAtlas(image));
      this.zone = -1;
    });
  }

  setGraphics(low: boolean) {
    if (this.low === low) return;
    this.low = low;
    this.resize(innerWidth, innerHeight);
  }

  resize(w: number, h: number) {
    this.dpr = Math.min(this.low ? 1.25 : 2, devicePixelRatio || 1);
    this.layout = layoutOf(w, h);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
  }

  /** Another run or place: nothing on the screen goes on. */
  reset() {
    this.swarm.reset();
    this.specks = [];
    this.rings = [];
    this.fallen = [];
    this.foes.clear();
    this.born.clear();
    this.sketch = null;
  }

  screenOf(x: number, y: number) {
    return toScreen(this.layout, x, y);
  }

  mapOf(px: number, py: number) {
    return toMap(this.layout, px, py);
  }

  burst(x: number, y: number, n: number, color: Rgb, speed = 90, size = 7, round = true) {
    if (this.low) n = Math.ceil(n / 2);
    for (let i = 0; i < n && this.specks.length < 500; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random());
      this.specks.push({
        ...{ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, color, round },
        life: 0.35 + Math.random() * 0.5,
        size: size * (0.5 + Math.random()),
      });
    }
  }

  ring(x: number, y: number, r: number, color: Rgb, life = 0.7) {
    this.rings.push({ x, y, r, age: 0, life, color });
  }

  happen(event: Event, state: State) {
    switch (event.kind) {
      case 'grab':
        this.burst(event.x, event.y, 3, DUST, 50, 5);
        break;
      case 'lift': {
        const m = state.morsels.find(({ id }) => id === event.id);
        if (!m) break;
        const { rx } = LOOKS[m.kind];
        this.ring(m.x, m.y, rx * 1.7, WHITE, 0.6);
        this.burst(m.x, m.y, 12 + rx / 4, DUST, 60 + rx, 9);
        break;
      }
      case 'hauled': {
        const big = event.trophy;
        this.ring(NEST.x, NEST.y, big ? 420 : 120, GOLD, big ? 1.3 : 0.7);
        if (big) this.ring(NEST.x, NEST.y, 700, WHITE, 1.7);
        this.burst(NEST.x, NEST.y, big ? 130 : 22, GOLD, big ? 420 : 150, big ? 14 : 8);
        if (big) this.burst(NEST.x, NEST.y, 60, WHITE, 300, 8);
        break;
      }
      case 'fall':
        this.ring(event.x, event.y, 46, WHITE, 0.5);
        break;
      case 'bite': {
        const near = [...this.foes.values()].sort(
          (a, b) =>
            Math.hypot(a.x - event.x, a.y - event.y) - Math.hypot(b.x - event.x, b.y - event.y),
        )[0];
        if (near) near.bite = 0.28;
        break;
      }
      case 'beaten':
        this.burst(event.x, event.y, 40, WHITE, 170, 11);
        this.ring(event.x, event.y, 150, RED, 0.7);
        break;
      case 'stomp':
        this.fallen.push({ ...event, age: 0, kind: ZONES[state.zone]?.stomp ?? 'dep' });
        break;
      case 'alarm':
        if (state.stomp) this.ring(state.stomp.x, state.stomp.y, STOMP.r * 1.5, GREEN, 0.6);
        break;
      case 'sweet':
        this.burst(event.x, event.y, 60, GOLD, 230, 11);
        this.ring(event.x, event.y, 260, GOLD, 0.9);
        break;
      case 'rally':
        for (const [r, life] of [
          [380, 0.7],
          [800, 1.1],
          [1300, 1.6],
        ] as const)
          this.ring(NEST.x, NEST.y, r, SCENT, life);
        break;
    }
  }

  /** A ribbon of scent, with a stream of brighter motes in it that runs from the nest. */
  private trail(pts: readonly number[], color: Rgb, alpha: number, size: number, drift: number) {
    const walk = walkOf(pts);
    const { painter } = this;
    const { dot } = ATLAS;
    const gap = this.low ? 9 : 6;
    for (let s = 40; s < walk.length; s += gap) {
      const { x, y, dx, dy } = walk.at(s);
      const sway = Math.sin(s * 0.05 + this.time * 0.8) * 2.6;
      const fade = Math.min(1, (walk.length - s) / 26, (s - 30) / 40);
      const wide = size * (1 + 0.16 * Math.sin(s * 0.09 - this.time * 1.4));
      painter.shape(dot, x - dy * sway, y + dx * sway, color, alpha * 0.44 * fade, 0, wide * 1.9);
    }
    for (let s = ((this.time * drift) % 21) + 44; s < walk.length; s += 21) {
      const { x, y, dx, dy } = walk.at(s);
      const sway = Math.sin(s * 0.31) * size * 0.32;
      const fade = Math.min(1, (walk.length - s) / 26);
      painter.shape(dot, x - dy * sway, y + dx * sway, BLUSH, alpha * fade, 0, size * 0.62);
    }
  }

  private heap(kind: Kind, x: number, y: number, left: number, id: number, long: number) {
    const grain = Math.min(1, long / 27) * 1.24;
    const picture = heapOf(kind, left);
    const turn = Math.sin(id * 7.3) * 0.7;
    this.painter.shape(picture, x + 6 * grain, y + 7 * grain, DARK, 0.42, turn, grain, grain, 2.4);
    this.painter.shape(picture, x + 1.5, y + 2, DARK, 0.4, turn, grain * 1.02, grain * 1.02, 0.8);
    this.painter.sprite(picture, x, y, turn, grain);
  }

  private load(state: State, id: number, kind: Kind) {
    const load = this.swarm.loads.get(id);
    if (!load) return;
    const { painter } = this;
    const age = this.time - (this.born.get(id) ?? this.time);
    // New food drops in from above.
    const drop = Math.max(0, 1 - age / 0.32);
    const rock = load.up * Math.sin(this.time * 9 + id) * 0.02;
    const size = 1 + load.up * 0.05 + drop * drop * 0.7;
    const off = 3 + load.up * 7 + drop * 60;
    const picture = ATLAS.foods[kind];
    // The larger, the taller, the longer its shadow.
    const tall = 0.6 + Math.min(2.2, LOOKS[kind].rx / 34);
    const turn = load.turn + rock;
    const fade = 1 - drop * 0.6;
    if (load.up < 0.98)
      painter.shape(
        ...([picture, load.x + 2, load.y + 2.5, DARK, 0.5 * (1 - load.up) * fade] as const),
        ...([turn, size * 1.02, size * 1.02, 1] as const),
      );
    painter.shape(
      ...([picture, load.x + off * tall, load.y + off * tall, DARK, 0.45 * fade] as const),
      ...([turn, size, size, 2.6] as const),
    );
    painter.sprite(picture, load.x, load.y, turn, size, 1 - drop * 0.5);
    const m = state.morsels.find((o) => o.id === id);
    if (m?.t && !this.low && Math.random() < 0.25)
      this.burst(
        load.x + (Math.random() - 0.5) * LOOKS[kind].rx,
        load.y + (Math.random() - 0.5) * LOOKS[kind].ry,
        1,
        DUST,
        24,
        7,
      );
  }

  private foe(state: State, foe: Foe, dt: number) {
    const { painter } = this;
    let show = this.foes.get(foe.id);
    if (!show) {
      show = { x: foe.x, y: foe.y, a: Math.PI, bite: 0, walk: 0 };
      this.foes.set(foe.id, show);
    }
    const dx = foe.x - show.x;
    const dy = foe.y - show.y;
    const away = Math.hypot(dx, dy);
    const ease = Math.min(1, dt * 10);
    show.x += dx * ease;
    show.y += dy * ease;
    show.bite = Math.max(0, show.bite - dt);
    const going = Math.hypot(foe.tx - foe.x, foe.ty - foe.y) > 4;
    const near = [...state.trails]
      .map((t) => walkOf(t.pts))
      .map((walk) => ({ walk, ...walk.near(foe.x, foe.y) }))
      .sort((a, b) => a.far - b.far)[0];
    const look = near?.walk.at(near.s);
    const want = going
      ? Math.atan2(foe.ty - foe.y, foe.tx - foe.x)
      : near && look && near.far > 8
        ? Math.atan2(look.y - foe.y, look.x - foe.x)
        : show.a;
    let turn = want - show.a;
    turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    show.a += turn * Math.min(1, dt * 5);
    show.walk += away * 0.9 + dt * 2;
    const step = Math.floor(show.walk / (going ? 9 : 1.2)) % 4;
    const lunge = Math.sin((show.bite / 0.28) * Math.PI) * 26;
    const x = show.x + Math.cos(show.a) * lunge;
    const y = show.y + Math.sin(show.a) * lunge;
    if (foe.kind === 'kienlua') {
      const long = (ZONES[state.zone]?.ant ?? 20) * 1.25;
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4 + this.time * (i % 2 ? 0.8 : -0.6);
        const d = 10 + ((i * 17) % 44) + (going ? 0 : Math.sin(this.time * 2 + i) * 8);
        const px = show.x + Math.cos(a) * d;
        const py = show.y + Math.sin(a) * d * 0.8;
        const turned = going ? show.a + Math.sin(this.time * 3 + i) * 0.4 : a + Math.PI * 0.5;
        const sprite = ATLAS.ants.lua[Math.floor(this.time * 18 + i) % STEPS] as Sprite;
        painter.shape(sprite, px + 2.5, py + 3, DARK, 0.5, turned, long, long, 1);
        painter.sprite(sprite, px, py, turned, long);
        if (foe.loot > i)
          painter.sprite(
            ATLAS.foods.ngo,
            px + Math.cos(turned) * long * 0.6,
            py + Math.sin(turned) * long * 0.6,
            i,
            0.7,
          );
      }
    } else {
      if (foe.kind === 'nhen') painter.sprite(ATLAS.web, foe.x, foe.y, foe.id, 1, 0.9);
      const sheet = {
        nhen: ATLAS.spider,
        thachsung: ATLAS.gecko,
        gacon: ATLAS.chick,
      }[foe.kind];
      const peck = foe.kind === 'gacon' && show.bite > 0 ? 4 : step;
      const sprite = sheet[peck] as Sprite;
      const high = foe.kind === 'gacon' ? 22 : 6;
      painter.shape(sprite, x + 3, y + 4, DARK, 0.4, show.a, 1, 1, 1.2);
      painter.shape(sprite, x + high, y + high * 1.1, DARK, 0.42, show.a, 1, 1, 2.8);
      painter.sprite(sprite, x, y, show.a);
    }
    if (foe.hp < foe.max * 0.995) {
      const w = 88;
      const top = show.y - 66;
      const share = Math.max(0, foe.hp / foe.max);
      this.bar(show.x, top + 2, w + 9, 17, DARK, 0.35);
      this.bar(show.x, top, w + 8, 15, WHITE, 1);
      this.bar(show.x, top, w + 3, 10, INK, 1);
      const long = Math.max(10, w * share);
      this.bar(show.x - (w - long) / 2, top, long, 7, share > 0.35 ? GOLD : RED, 1);
    }
  }

  /** A strip with round ends. */
  private bar(x: number, y: number, w: number, h: number, color: Rgb, alpha: number) {
    const { painter } = this;
    painter.shape(ATLAS.pixel, x, y, color, alpha, 0, Math.max(0, w - h), h);
    // The disc fills 124 of its picture's 128 dots.
    for (const s of [-1, 1])
      painter.shape(ATLAS.ball, x + (s * (w - h)) / 2, y, color, alpha, 0, h * 1.03);
  }

  private falling(state: State, dt: number) {
    const { painter } = this;
    const sprites: Record<string, Sprite> = { dep: ATLAS.sandal, coc: ATLAS.glass };
    const { stomp } = state;
    if (stomp) {
      const near = 1 - stomp.t / STOMP.warn;
      const sprite = sprites[ZONES[state.zone]?.stomp ?? 'dep'] ?? ATLAS.sandal;
      const size = 1.75 - near * 0.7;
      painter.shape(
        ...([sprite, stomp.x, stomp.y, DARK, 0.14 + near * 0.44, 0.5] as const),
        ...([size, size, 3.6 - near * 2] as const),
      );
      const beat = 1 + Math.sin(this.time * (8 + near * 14)) * 0.04;
      painter.shape(
        ATLAS.ring,
        stomp.x,
        stomp.y,
        stomp.alarm ? GREEN : RED,
        stomp.alarm ? 0.5 : 0.55 + near * 0.4,
        0,
        STOMP.r * 2.1 * beat,
      );
    }
    this.fallen = this.fallen.filter((f) => {
      const first = f.age === 0;
      f.age += dt;
      const sprite = sprites[f.kind] ?? ATLAS.sandal;
      if (first) {
        this.shake = 0.34;
        this.burst(f.x, f.y, 46, DUST, 330, 15);
        this.ring(f.x, f.y, 300, DUST, 0.55);
      }
      const lift = Math.max(0, f.age - STANDS) / 0.4;
      const slam = Math.max(0, 1 - f.age / 0.07);
      const size = 1 + slam * 0.3 + lift * 0.55;
      const off = 8 + lift * 90;
      painter.shape(
        ...([sprite, f.x + off * 1.6, f.y + off * 1.8, DARK, 0.5 * (1 - lift), 0.5] as const),
        ...([size, size, 2.6 + lift] as const),
      );
      painter.sprite(sprite, f.x, f.y - lift * 40, 0.5, size, 1 - lift * lift);
      return lift < 1;
    });
  }

  draw(state: State, tick: number, alpha: number, dt: number) {
    if (this.zone !== state.zone) {
      const { zone } = state;
      this.zone = zone;
      void floorImage(zone).then((image) => {
        if (this.zone === zone) this.painter.setGround(image);
      });
    }
    this.time += dt;
    const { painter, time } = this;
    const long = ZONES[state.zone]?.ant ?? 20;
    painter.begin();

    for (const { pts, focus, scout, gone, idle } of state.trails) {
      const strong = gone ? 0.16 : Math.max(0.25, 1 - idle / 6);
      const color = scout ? PALE : SCENT;
      if (focus && !gone) this.trail(pts, GOLD, 0.75, 30, 90);
      this.trail(pts, color, (scout ? 0.6 : 0.85) * strong, focus ? 17 : 14, focus ? 64 : 34);
    }
    const { sketch } = this;
    if (sketch) {
      this.trail(sketch, WHITE, 0.8, 30, 80);
      this.trail(sketch, SCENT, 1, 17, 80);
    }

    const dug = ROOM_IDS.reduce((sum, id) => sum + level(state, id), 0);
    const hill = 0.82 + Math.min(0.5, dug * 0.006);
    painter.shape(ATLAS.dot, NEST.x + 10, NEST.y + 12, DARK, 0.62, 0, 230 * hill);
    painter.sprite(ATLAS.mound, NEST.x, NEST.y, 0, hill);

    for (const m of state.morsels) {
      if (!this.born.has(m.id)) this.born.set(m.id, state.clock < 1 ? -9 : time);
      if (m.weight <= 0) this.heap(m.kind, m.x, m.y, m.left, m.id, long);
    }
    const { honey } = state;
    if (honey) {
      const beat = 1 + Math.sin(time * 5) * 0.06;
      const last = honey.t < 5 ? 0.55 + 0.45 * Math.sin(time * 16) : 1;
      painter.shape(ATLAS.dot, honey.x, honey.y, GOLD, 0.65 * last, 0, 210 * beat);
      painter.sprite(ATLAS.honey, honey.x, honey.y, 0.2, 1.05 * beat, last);
      if (Math.random() < dt * 5)
        this.burst(
          honey.x + (Math.random() - 0.5) * 60,
          honey.y + (Math.random() - 0.5) * 60,
          1,
          GOLD,
          20,
          8,
        );
    }

    // What nobody has lifted lies under the ants on the trails, what is carried over them.
    const wholes = state.morsels.filter((m) => m.weight > 0);
    const tray = wholes.find(({ trophy }) => trophy === 7);
    if (tray && !tray.t) this.load(state, tray.id, tray.kind);
    for (const m of wholes) if (!m.t && m !== tray) this.load(state, m.id, m.kind);
    const crews = this.swarm.draw(state, tick, alpha, dt, this.low);
    for (const m of wholes) if (m.t) this.load(state, m.id, m.kind);
    crews();
    for (const [x, y, r, high] of TALL[state.zone] ?? []) {
      // Seen from over the map's middle, the top of a tall thing leans outwards.
      const lean = high / (EYE - high);
      for (const k of [0, 0.5, 1])
        painter.patch(x + (x - MAP.w / 2) * lean * k, y + (y - MAP.h / 2) * lean * k, r);
    }

    for (const foe of state.foes) this.foe(state, foe, dt);
    for (const id of this.foes.keys())
      if (!state.foes.some((f) => f.id === id)) this.foes.delete(id);

    this.specks = this.specks.filter((p) => {
      p.age += dt;
      if (p.age >= p.life) return false;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const slow = Math.exp(-dt * 3.4);
      p.vx *= slow;
      p.vy *= slow;
      const k = 1 - p.age / p.life;
      painter.shape(p.round ? ATLAS.ball : ATLAS.pixel, p.x, p.y, p.color, k, p.age, p.size * k);
      return true;
    });
    if (!this.low)
      for (const { x, y, vx, vy, size, beat } of MOTES) {
        const px = ((((x + vx * time + 300) % 1800) + 1800) % 1800) - 300;
        const py = y + vy * 8 * Math.sin(time * 0.21 + beat) + 14 * Math.sin(time * 0.5 + beat);
        const glow = 0.26 + 0.2 * Math.sin(time * 0.9 + beat);
        painter.shape(ATLAS.dot, px, py, MOTE, glow, 0, size);
      }
    this.rings = this.rings.filter((r) => {
      r.age += dt;
      if (r.age >= r.life) return false;
      const k = r.age / r.life;
      const size = r.r * 2 * (1 - (1 - k) ** 3);
      painter.shape(ATLAS.ring, r.x, r.y, r.color, (1 - k) * 0.85, 0, size);
      return true;
    });
    this.falling(state, dt);

    this.shake = Math.max(0, this.shake - dt);
    const jolt = this.shake * 26;
    const jx = Math.sin(time * 90) * jolt;
    const jy = Math.cos(time * 77) * jolt;
    const { w, h, tall, scale, cx, cy } = this.layout;
    const [mx, my] = tall ? [320, -600] : [600, 320];
    const sx = (2 * scale) / w;
    const sy = (-2 * scale) / h;
    painter.end(
      [this.canvas.width, this.canvas.height],
      [sx, sy, (2 * (cx + jx)) / w - 1 - sx * mx, 1 - (2 * (cy + jy)) / h - sy * my],
      tall,
      [time, this.low ? 0 : 1],
    );
  }

  /** What lies at a spot of the map, for a tap. */
  at(state: State, x: number, y: number) {
    const slack = 14 / this.layout.scale;
    const { stomp } = state;
    if (stomp && !stomp.alarm && Math.hypot(stomp.x - x, stomp.y - y) < STOMP.r + 30)
      return { stomp } as const;
    const m = [...state.morsels].reverse().find((o) => {
      const { rx, ry } = LOOKS[o.kind];
      const r = o.weight > 0 ? Math.max(rx, ry) : 30;
      return Math.hypot(o.x - x, o.y - y) < Math.max(r, slack);
    });
    const foe = state.foes.find((f) => Math.hypot(f.x - x, f.y - y) < 50);
    if (foe) return { foe: FOES[foe.kind].name } as const;
    if (Math.hypot(NEST.x - x, NEST.y - y) < 56) return { nest: true } as const;
    let trail = 0;
    let far = 16 + slack;
    for (const t of state.trails) {
      if (t.gone) continue;
      const near = walkOf(t.pts).near(x, y);
      if (near.far < far) {
        far = near.far;
        trail = t.id;
      }
    }
    // A trail runs up to its food: right on the food the food is meant.
    if (m && (!trail || Math.hypot(m.x - x, m.y - y) < LOOKS[m.kind].rx))
      return { food: m } as const;
    return trail ? ({ trail } as const) : null;
  }
}
