/**
 * The picture: the street with the stall and its people, or the board with the bread lying open.
 * What stands still is painted once into `back` and `front` for a window, a place and how grown its
 * stall is; each frame lays those down and draws only what moves.
 */
import type { FillId, RegularId } from '../server/game/content.js';
import type { Event, State } from '../server/game/model.js';
import { roundTime } from '../server/game/shops.js';
import { VAN } from '../server/game/tuning.js';
import { drawOpen, stripY } from './foods.js';
import { money } from './format.js';
import { box, type Ctx, canvasOf, noise, oval, path, sign } from './paint.js';
import { drawPerson, type Look, type Mood, passer, REGULAR_LOOKS } from './people.js';
import { paintPlace } from './places.js';
import { drawCrew, drawLights, drawVan, drawWork, HANDS, stallBack, stallFront } from './stall.js';

export interface Rect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export type Spot = 'stall' | 'guest' | 'van' | { strip: number } | null;

interface Walker {
  look: Look;
  x: number;
  /** In the queue, or on the way out with a sandwich. */
  out: boolean;
  /** Seconds walked. */
  t: number;
  menu: number;
  speed: number;
}

interface Bit {
  kind: 'coin' | 'heart' | 'steam' | 'paper' | 'crumb' | 'text';
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  life: number;
  color: string;
  text?: string;
  size: number;
}

const QUEUE = -206;
export const GUEST_X = 226;
/** What of the street has to be seen: across and down from the stall's feet. */
const FRAME = { left: -300, right: 296, top: -350, bottom: 96 };
/** The table the bread lies on. */
const BOARD = { left: -372, right: 372, top: -196, bottom: 150 };
const PAPER = ['#ffd23c', '#ff5f7a', '#4fc4ff', '#8cff9a', '#ffffff'];

/** How grown a stall looks. */
const stage = (level: number) => [10, 25, 50, 100, 200].filter((n) => level >= n).length;

export class StreetView {
  place = 0;
  mode: 'street' | 'bench' = 'street';
  /** The bread on the board, and when each filling was dropped on it. */
  draft: readonly FillId[] = [];
  /** Hides what only the game needs, for the Hub's art. */
  bare = false;
  private dropped = new Map<FillId, number>();
  private readonly ctx: Ctx;
  private w = 1;
  private h = 1;
  private dpr = 1;
  private free: Rect = { left: 0, top: 0, right: 1, bottom: 1 };
  private back: HTMLCanvasElement | null = null;
  private front: HTMLCanvasElement | null = null;
  private table: HTMLCanvasElement | null = null;
  private baked = '';
  private tabled = '';
  private time = 0;
  private low = false;
  private walkers: Walker[] = [];
  private bits: Bit[] = [];
  private shownMode: 'street' | 'bench' = 'street';
  private serial = 1;
  private since = [9, 9, 9];
  private punch = 0;
  private toSell = 0;
  private lastText = 0;
  private guest: {
    who: RegularId;
    x: number;
    out: boolean;
    mood: Mood;
    menu: number;
    t: number;
  } | null = null;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d', { alpha: false }) as Ctx;
  }

  setGraphics(low: boolean) {
    if (this.low === low) return;
    this.low = low;
    this.resize(this.w, this.h);
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.dpr = Math.min(this.low ? 1.25 : 2, devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.baked = '';
    this.tabled = '';
  }

  /** The part of the window nothing lies over. */
  fit(free: Rect) {
    if (JSON.stringify(free) === JSON.stringify(this.free)) return;
    this.free = free;
    this.baked = '';
    this.tabled = '';
  }

  go(place: number) {
    if (place === this.place) return;
    this.place = place;
    this.walkers = [];
    this.bits = [];
  }

  reset() {
    this.walkers = [];
    this.bits = [];
    this.guest = null;
    this.place = 0;
    this.mode = 'street';
  }

  setDraft(draft: readonly FillId[]) {
    for (const id of draft) if (!this.dropped.has(id)) this.dropped.set(id, this.time);
    for (const id of this.dropped.keys()) if (!draft.includes(id)) this.dropped.delete(id);
    this.draft = [...draft];
  }

  private camera(frame: Rect) {
    const { left, top, right, bottom } = this.free;
    const s = Math.min(
      (right - left) / (frame.right - frame.left),
      (bottom - top) / (frame.bottom - frame.top),
    );
    return {
      s,
      x: (left + right) / 2 - (s * (frame.left + frame.right)) / 2,
      // The feet of the street stay near the lower edge; the sky takes what is over.
      y:
        frame === FRAME
          ? bottom - s * frame.bottom
          : (top + bottom) / 2 - (s * (frame.top + frame.bottom)) / 2,
    };
  }

  /** Where a point of the street or the board is in the window. */
  screenOf(spot: 'stall' | 'guest' | 'van', state: State) {
    const cam = this.camera(FRAME);
    const at = {
      stall: [0, -110],
      guest: [GUEST_X, -150],
      van: [this.vanX(state), 20],
    }[spot] as [number, number];
    return { x: cam.x + at[0] * cam.s, y: cam.y + at[1] * cam.s };
  }

  private vanX = (state: State) => 760 - ((VAN.stays - state.van) / VAN.stays) * 1520;

  hit(px: number, py: number, state: State): Spot {
    const cam = this.camera(this.mode === 'bench' ? BOARD : FRAME);
    const x = (px - cam.x) / cam.s;
    const y = (py - cam.y) / cam.s;
    if (this.mode === 'bench') {
      if (Math.abs(x) > 300 || y < -70 || y > 80 || !this.draft.length) return null;
      const n = this.draft.length;
      let best = 0;
      for (let i = 1; i < n; i++)
        if (Math.abs(stripY(i, n) - y) < Math.abs(stripY(best, n) - y)) best = i;
      return { strip: best };
    }
    if (state.van > 0 && Math.abs(x - this.vanX(state)) < 130 && y > -110 && y < 130) return 'van';
    if (state.guest && Math.abs(x - GUEST_X) < 56 && y > -210 && y < 40) return 'guest';
    if (Math.abs(x) < 210 && y > -340 && y < 30) return 'stall';
    return null;
  }

  private bake(state: State) {
    const level = state.shops[this.place]?.level ?? 1;
    const line2 = state.shops[this.place]?.line ?? 0;
    const key = `${this.place}/${stage(level)}/${line2}/${this.w}/${this.h}/${this.dpr}`;
    if (key === this.baked) return;
    this.baked = key;
    const cam = this.camera(FRAME);
    const layer = (paint: (ctx: Ctx) => void) => {
      const [canvas, ctx] = canvasOf(this.canvas.width, this.canvas.height);
      ctx.setTransform(
        this.dpr * cam.s,
        0,
        0,
        this.dpr * cam.s,
        this.dpr * cam.x,
        this.dpr * cam.y,
      );
      paint(ctx);
      return canvas;
    };
    this.back = layer((ctx) => {
      paintPlace(ctx, this.place);
      stallBack(ctx, this.place, level);
    });
    this.front = layer((ctx) => stallFront(ctx, this.place, level, line2));
  }

  private bakeTable() {
    const key = `${this.w}/${this.h}/${this.dpr}`;
    if (key === this.tabled) return;
    this.tabled = key;
    const cam = this.camera(BOARD);
    const [canvas, ctx] = canvasOf(this.canvas.width, this.canvas.height);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // Oilcloth with checks.
    box(ctx, '#2c8f7c', 0, 0, this.w, this.h);
    const cell = Math.max(26, 46 * cam.s);
    ctx.globalAlpha = 0.35;
    for (let i = 0; i * cell < this.w; i += 2) box(ctx, '#f4ead2', i * cell, 0, cell, this.h);
    for (let i = 0; i * cell < this.h; i += 2) box(ctx, '#f4ead2', 0, i * cell, this.w, cell);
    ctx.globalAlpha = 1;
    ctx.translate(cam.x, cam.y);
    ctx.scale(cam.s, cam.s);
    box(ctx, 'rgba(20,40,40,0.3)', -378, -186, 760, 334, 40);
    box(ctx, '#a86f3a', -380, -196, 760, 334, 40);
    box(ctx, '#d9a266', -380, -204, 760, 330, 40);
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(-380, -204, 760, 330, 40);
    ctx.clip();
    for (let i = 0; i < 26; i++) {
      const y = -200 + i * 13;
      ctx.globalAlpha = 0.25 + noise(i, 3) * 0.3;
      path(
        ctx,
        '#bd8347',
        `M-380 ${y}C-200 ${y + noise(i, 1) * 16 - 8} 160 ${y - noise(i, 2) * 14} 380 ${y + 3}V${y + 3 + noise(i, 4) * 3}C160 ${y + 2} -200 ${y + 8} -380 ${y + 2}Z`,
      );
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    oval(ctx, '#2c6f62', 346, -170, 11);
    for (let i = 0; i < 26; i++)
      oval(
        ctx,
        i % 2 ? '#e8bd6c' : '#b0702c',
        noise(i, 8) * 700 - 350,
        108 + noise(i, 9) * 14,
        3 + noise(i, 7) * 3,
        2,
      );
    this.table = canvas;
  }

  draw(state: State, dt: number) {
    this.time += dt;
    const { ctx } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.mode === 'bench') this.drawBench();
    else this.drawStreet(state, dt);
    this.drawBits(dt);
  }

  private drawBench() {
    this.bakeTable();
    const { ctx } = this;
    if (this.table) ctx.drawImage(this.table, 0, 0);
    const cam = this.camera(BOARD);
    ctx.setTransform(this.dpr * cam.s, 0, 0, this.dpr * cam.s, this.dpr * cam.x, this.dpr * cam.y);
    drawOpen(ctx, this.draft, (id) => {
      const t = (this.time - (this.dropped.get(id) ?? -9)) / 0.32;
      if (t >= 1.5) return 0;
      // Falls, then gives a little.
      return t < 1 ? (1 - t) ** 2 * 0.8 : -Math.sin((t - 1) * 6.28) * 0.018;
    });
  }

  private drawStreet(state: State, dt: number) {
    this.bake(state);
    const { ctx } = this;
    const shop = state.shops[this.place];
    if (!shop || !this.back || !this.front) return;
    const cam = this.camera(FRAME);
    const k = this.dpr * cam.s;
    const world = (squash = 0) =>
      ctx.setTransform(
        k * (1 + squash),
        0,
        0,
        k * (1 - squash),
        this.dpr * cam.x,
        this.dpr * cam.y,
      );
    ctx.drawImage(this.back, 0, 0);
    const pace = shop.crew >= 3 ? 1 / Math.max(0.3, roundTime(state, this.place)) : 0;
    for (let i = 0; i < 3; i++) this.since[i] = (this.since[i] as number) + dt;
    this.punch *= Math.exp(-dt * 11);
    const look = { time: this.time, since: this.since, pace, low: this.low };
    world(this.punch * 0.02);
    drawCrew(ctx, shop, look);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (this.punch > 0.02) {
      const p = this.punch * 0.02;
      ctx.setTransform(1 + p, 0, 0, 1 - p, -p * this.dpr * cam.x, p * this.dpr * cam.y);
    }
    ctx.drawImage(this.front, 0, 0);
    world(this.punch * 0.02);
    drawWork(ctx, shop, look);
    drawLights(ctx, shop.level, this.time);
    world();
    if (!this.bare) this.crowd(state, dt, pace);
    if (Math.random() < dt * (3 + pace * 5) && !this.low)
      this.puff(-58 + (Math.random() - 0.5) * 40, -122);
    this.drawGuest(state, dt);
    if (state.van > 0) {
      ctx.save();
      ctx.translate(this.vanX(state), 116);
      drawVan(ctx, this.time);
      ctx.restore();
    }
  }

  private crowd(state: State, dt: number, pace: number) {
    const { ctx } = this;
    const shop = state.shops[this.place];
    if (!shop) return;
    const waiting = this.walkers.filter((w) => !w.out);
    const most = shop.crew >= 3 ? 4 : shop.level > 5 ? 3 : 2;
    const last = waiting.at(-1);
    if (waiting.length < most && (!last || last.x > -560)) {
      const n = this.serial++;
      this.walkers.push({
        look: passer(this.place, n * 7 + this.place),
        x: -720 - Math.random() * 60,
        out: false,
        t: Math.random() * 6,
        menu: shop.menu,
        speed: 150 + Math.random() * 60 + Math.min(1.5, pace) * 70,
      });
    }
    let place = 0;
    for (const w of this.walkers) {
      let walking = true;
      if (w.out) w.x += w.speed * dt;
      else {
        const goal = QUEUE - place * 62;
        place++;
        walking = w.x < goal - 2;
        if (walking) w.x = Math.min(goal, w.x + w.speed * 1.25 * dt);
      }
      w.t += dt;
      ctx.save();
      ctx.translate(w.x, w.out ? 32 : 14 + (place % 2) * 7);
      if (w.out) ctx.globalAlpha = Math.max(0, Math.min(1, (820 - w.x) / 90));
      drawPerson(ctx, w.look, {
        ...(walking && { stride: w.t * (w.speed / 17) }),
        arms: w.out ? 'hold' : 'down',
        mood: w.out ? 'glad' : 'calm',
        menu: w.menu,
        blink: (w.t + w.speed) % 4.1 < 0.12,
      });
      ctx.restore();
    }
    this.walkers = this.walkers.filter((w) => w.x < 820);
    this.toSell = Math.max(0, this.toSell - dt);
  }

  private drawGuest(state: State, dt: number) {
    const { guest: here } = state;
    if (here && (!this.guest || this.guest.out || this.guest.who !== here.who))
      this.guest = { who: here.who, x: 620, out: false, mood: 'calm', menu: 0, t: 0 };
    if (!here && this.guest && !this.guest.out) this.guest.out = true;
    const g = this.guest;
    if (!g) return;
    g.t += dt;
    const goal = g.out ? 760 : GUEST_X;
    const way = Math.sign(goal - g.x);
    const waits = g.out && g.menu && g.t < 1.5;
    const walking = !waits && Math.abs(goal - g.x) > 3;
    if (walking) g.x += way * Math.min(Math.abs(goal - g.x), 215 * dt);
    if (g.out && g.x > 740) {
      this.guest = null;
      return;
    }
    const { ctx } = this;
    ctx.save();
    ctx.translate(g.x, 20);
    drawPerson(ctx, REGULAR_LOOKS[g.who], {
      ...(walking && { stride: this.time * 12 }),
      side: g.out && !waits ? 1 : -1,
      arms: g.menu ? 'hold' : walking ? 'down' : 'wave',
      beat: this.time * 0.55,
      mood: g.mood,
      menu: g.menu || 3,
      blink: this.time % 3.4 < 0.12,
    });
    ctx.restore();
  }

  private puff(x: number, y: number) {
    this.bits.push({
      kind: 'steam',
      x,
      y,
      vx: 6,
      vy: -46,
      t: 0,
      life: 1.5,
      color: '#ffffff',
      size: 7 + Math.random() * 7,
    });
  }

  private toss(kind: Bit['kind'], n: number, x: number, y: number, power: number) {
    for (let i = 0; i < (this.low ? n / 2 : n); i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.1;
      const v = power * (0.5 + Math.random() * 0.7);
      this.bits.push({
        kind,
        x,
        y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        t: 0,
        life: kind === 'paper' ? 2.2 : 0.95,
        color: PAPER[i % PAPER.length] as string,
        size: 6 + Math.random() * 5,
      });
    }
  }

  private say(text: string, x: number, y: number, color: string, size = 24) {
    this.bits.push({ kind: 'text', text, x, y, vx: 0, vy: -62, t: 0, life: 1.15, color, size });
  }

  /** Paper all over, for a find. */
  party() {
    this.toss('paper', 46, 0, -40, 620);
  }

  private drawBits(dt: number) {
    if (this.shownMode !== this.mode) this.bits = [];
    this.shownMode = this.mode;
    const { ctx } = this;
    const cam = this.camera(this.mode === 'bench' ? BOARD : FRAME);
    ctx.setTransform(this.dpr * cam.s, 0, 0, this.dpr * cam.s, this.dpr * cam.x, this.dpr * cam.y);
    for (const b of this.bits) {
      b.t += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.kind === 'coin' || b.kind === 'crumb') b.vy += 1100 * dt;
      if (b.kind === 'paper') {
        b.vy = Math.min(120, b.vy + 760 * dt);
        b.vx *= 1 - dt * 1.4;
      }
      if (b.kind === 'text') b.vy *= 1 - dt * 1.6;
      const left = 1 - b.t / b.life;
      if (left <= 0) continue;
      ctx.save();
      ctx.translate(b.x, b.y);
      switch (b.kind) {
        case 'steam':
          ctx.globalAlpha = left * 0.17;
          oval(ctx, b.color, Math.sin(b.t * 4) * 5, 0, b.size * (1 + b.t * 1.2));
          break;
        case 'coin': {
          const turn = Math.abs(Math.cos(b.t * 13 + b.size));
          ctx.globalAlpha = Math.min(1, left * 3);
          oval(ctx, '#c98a12', 0, 1, b.size * Math.max(0.2, turn), b.size);
          oval(ctx, '#ffd23c', 0, 0, b.size * Math.max(0.16, turn) * 0.86, b.size * 0.86);
          break;
        }
        case 'crumb':
          ctx.globalAlpha = Math.min(1, left * 2);
          oval(ctx, '#e8a84a', 0, 0, b.size * 0.42, b.size * 0.3, b.t * 9);
          break;
        case 'heart':
          ctx.globalAlpha = Math.min(1, left * 2);
          ctx.scale(b.size / 9, b.size / 9);
          path(
            ctx,
            '#ff4f6d',
            'M0 9C-10 2 -12 -3 -9 -7C-6 -10 -2 -9 0 -5C2 -9 6 -10 9 -7C12 -3 10 2 0 9Z',
          );
          break;
        case 'paper':
          ctx.globalAlpha = Math.min(1, left * 3);
          ctx.rotate(b.t * 5 + b.size);
          box(
            ctx,
            b.color,
            -b.size / 2,
            -b.size * 0.3,
            b.size,
            b.size * 0.6 * Math.abs(Math.cos(b.t * 8 + b.size)) + 1,
          );
          break;
        case 'text': {
          ctx.globalAlpha = Math.min(1, left * 2.5);
          const pop = Math.min(1, b.t * 9);
          ctx.scale(pop, pop);
          sign(ctx, b.text ?? '', '#5a1a10', 1.6, 2.4, b.size);
          sign(ctx, b.text ?? '', b.color, 0, 0, b.size);
          break;
        }
      }
      ctx.restore();
    }
    this.bits = this.bits.filter((b) => b.t < b.life);
  }

  /** Shows what has just happened in the street. */
  happen(event: Event) {
    switch (event.kind) {
      case 'tap':
        if (event.place !== this.place || this.mode !== 'street') return;
        this.since[event.step] = 0;
        this.punch = 1;
        this.toss('crumb', 3, HANDS[event.step] ?? 0, -112, 210);
        return;
      case 'sold': {
        if (event.place !== this.place || this.mode !== 'street' || this.toSell > 0) return;
        this.toSell = 0.42;
        const first = this.walkers.find((w) => !w.out && w.x > QUEUE - 90);
        if (first) {
          first.out = true;
          this.walkers = [...this.walkers.filter((w) => w !== first), first];
        }
        this.toss('coin', 3, 98, -110, 330);
        if (this.time - this.lastText > 0.7) {
          this.lastText = this.time;
          this.say(`+${money(event.cash)}`, 98 + (Math.random() - 0.5) * 30, -170, '#ffe08a', 20);
        }
        return;
      }
      case 'served':
        if (this.guest)
          Object.assign(this.guest, {
            out: true,
            mood: event.good ? 'glad' : 'sad',
            menu: 3,
            t: 0,
          });
        if (event.good) this.toss('heart', 9, GUEST_X, -130, 260);
        this.toss('coin', event.good ? 14 : 5, GUEST_X, -90, 420);
        this.say(`+${money(event.cash)}`, GUEST_X - 20, -190, '#ffe08a', 30);
        return;
      case 'gone':
        if (this.guest) Object.assign(this.guest, { out: true, mood: 'sad' });
        return;
      case 'rush':
        this.toss('coin', 26, 0, -120, 560);
        return;
      case 'mark':
        if (event.place === this.place) {
          this.party();
          this.say('GẤP ĐÔI!', 0, -240, '#ffd23c', 40);
        }
        return;
      case 'hired':
      case 'line':
      case 'opened':
        if (event.place === this.place) this.party();
    }
  }
}
