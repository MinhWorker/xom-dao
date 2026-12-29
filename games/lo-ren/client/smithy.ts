/** The smithy on the canvas: the shop front, and the bench where the four steps are done. */
import { levelAt } from '../server/game/content.js';
import { quenchAt } from '../server/game/craft.js';
import { CELLS, type Job, type State } from '../server/game/model.js';
import {
  MELT_SECONDS,
  meltAim,
  meltBand,
  quenchBand,
  UNDER,
  underBand,
} from '../server/game/steps.js';
import { type Fx, shine } from './fx.js';
import type { Bench, Box } from './layout.js';
import type { Pictures } from './pictures.js';
import {
  aim,
  css,
  drawMetal,
  drawWeapon,
  glow,
  knots,
  type Look,
  lookOf,
  mixRgb,
  type Rgb,
  reach,
  trace,
} from './steel.js';

type Ctx = CanvasRenderingContext2D;

const EMBER: Rgb = [255, 122, 30];
const BATH_LOOK: Record<string, { top: string; light: string; steam: Rgb }> = {
  nuoc: { top: '#2f7fa8', light: '#8fdcf0', steam: [220, 236, 244] },
  dau: { top: '#a8741c', light: '#ffd878', steam: [150, 130, 120] },
  ruou: { top: '#a85a4a', light: '#ffc8a8', steam: [240, 210, 214] },
};

const ease = (t: number) => t * t * (3 - 2 * t);
const toward = (now: number, to: number, dt: number, speed: number) =>
  now + (to - now) * Math.min(1, dt * speed);

/** Tongues of fire standing on a line. */
export function fire(ctx: Ctx, x: number, y: number, w: number, h: number, time: number, seed = 0) {
  const layers: [string, number, number][] = [
    ['#c8321a', 1, 0],
    ['#ff7a1e', 0.76, 1.7],
    ['#ffc34a', 0.5, 3.1],
    ['#fff2b0', 0.26, 4.6],
  ];
  const n = Math.max(3, Math.round(w / Math.max(16, h * 0.34)));
  for (const [colour, size, off] of layers) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.moveTo(x - (w / 2) * (0.6 + size * 0.4), y);
    for (let i = 0; i < n; i++) {
      const wide = (w / n) * (0.6 + size * 0.4);
      const from = x + (i - n / 2) * wide;
      const lean = Math.sin(time * 7 + i * 2.1 + off + seed) * wide * 0.3;
      const mid = 1 - Math.abs((i + 0.5) / n - 0.5) * 0.9;
      const tip = h * size * mid * (0.78 + 0.22 * Math.sin(time * 11 + i * 1.9 + off * 2 + seed));
      ctx.quadraticCurveTo(from - wide * 0.1, y - tip * 0.5, from + wide / 2 + lean, y - tip);
      ctx.quadraticCurveTo(from + wide * 1.05, y - tip * 0.45, from + wide, y - h * 0.04);
    }
    ctx.lineTo(x + (w / 2) * (0.6 + size * 0.4), y);
    ctx.closePath();
    ctx.fill();
  }
}

export class Smithy {
  private wall: HTMLCanvasElement | null = null;
  private time = 0;
  /** How far the anvil, the coals, the trough and the stone have come up, 0 to 1. */
  private readonly up = { melt: 0, anvil: 0, coals: 0, trough: 0, stone: 0 };
  private jolt = 0;
  /** The hammer: raised by the arm, and how long since it fell. */
  private struck = 9;
  private strike = { x: 0, y: 0 };
  private steam = 0;
  private bellows = 0;
  private dipped = 0;
  low = false;
  /** Draws what stands between the wall and the bench: the smith, in the key art. */
  behind: (() => void) | null = null;
  /** Where the pointer is and how far the arm is drawn back, 0 to 1; null when it is away. */
  hand: { x: number; y: number; arm: number } | null = null;

  constructor(
    private readonly pictures: Pictures,
    private readonly fx: Fx,
  ) {}

  resize(w: number, h: number, scale: number) {
    const wall = document.createElement('canvas');
    wall.width = Math.max(1, Math.round(w * scale));
    wall.height = Math.max(1, Math.round(h * scale));
    const ctx = wall.getContext('2d') as Ctx;
    ctx.scale(scale, scale);
    paintWall(ctx, w, h);
    this.wall = wall;
  }

  /** The room by the light of a fire at (x, y) that burns with `power`. */
  private room(ctx: Ctx, w: number, h: number, x: number, y: number, power: number, tools = true) {
    if (this.wall) ctx.drawImage(this.wall, 0, 0, w, h);
    rack(ctx, w, h, tools);
    const flicker = this.low
      ? 1
      : 0.94 + 0.06 * Math.sin(this.time * 9) * Math.sin(this.time * 5.3);
    const far = Math.max(w, h);
    shine(ctx, x, y, far * 0.75, far * 0.6, [255, 104, 32], 0.42 * power * flicker);
    shine(ctx, x, y, far * 0.34, far * 0.3, [255, 150, 60], 0.38 * power * flicker);
  }

  // -------------------------------------------------------------- the shop front

  /** The counter with the customer of the state's level at it, on the `stage` part of the window. */
  shop(ctx: Ctx, state: State, w: number, h: number, stage: Box, dt: number) {
    this.time += dt;
    const { time } = this;
    const floor = stage.y + stage.h * 0.9;
    const u = Math.min(stage.h / 390, stage.w / 400);
    const fx = stage.x + 58 * u;
    const hung = state.wall.slice(0, 4);
    this.room(ctx, w, h, fx, floor - 90 * u, 1, !hung.length);
    // The hearth.
    ctx.fillStyle = '#38222c';
    ctx.beginPath();
    ctx.roundRect(fx - 92 * u, floor - 152 * u, 158 * u, 170 * u, 10 * u);
    ctx.fill();
    ctx.fillStyle = '#5a3336';
    for (let i = 0; i < 5; i++)
      for (let k = 0; k < 4; k++) {
        ctx.beginPath();
        ctx.roundRect(
          fx + (-88 + k * 40 - (i % 2) * 18) * u,
          floor + (-147 + i * 32) * u,
          36 * u,
          28 * u,
          4 * u,
        );
        ctx.fill();
      }
    ctx.fillStyle = '#160b14';
    ctx.beginPath();
    ctx.moveTo(fx - 52 * u, floor - 8 * u);
    ctx.lineTo(fx - 52 * u, floor - 70 * u);
    ctx.quadraticCurveTo(fx - 4 * u, floor - 142 * u, fx + 44 * u, floor - 70 * u);
    ctx.lineTo(fx + 44 * u, floor - 8 * u);
    ctx.fill();
    fire(ctx, fx - 4 * u, floor - 10 * u, 84 * u, 76 * u, time);
    ctx.fillStyle = '#2a1a22';
    ctx.fillRect(fx - 98 * u, floor - 12 * u, 170 * u, 26 * u);
    shine(ctx, fx - 4 * u, floor - 44 * u, 130 * u, 120 * u, EMBER, 0.5);
    if (!this.low && Math.random() < dt * 9)
      this.fx.embers(fx, floor - 60 * u, 34 * u, [255, 170, 70]);
    // What won hangs on the wall.
    const v = Math.min(h / 390, w / 390);
    hung.forEach((it, i) => {
      const { ahead, back } = reach(it.kind);
      const size = (104 * v) / (ahead + back);
      ctx.save();
      ctx.translate((42 + i * 38) * v, h * 0.2 + back * size + 4 * v);
      ctx.rotate(Math.PI / 2 + 0.05 * Math.sin(time * 0.9 + i));
      drawWeapon(ctx, it, size);
      ctx.restore();
    });
    // The smith and the customer.
    const { hero } = levelAt(state.level);
    this.person(ctx, 'tho', stage.x + stage.w * 0.33, floor, 1.02 * u, time, 1);
    this.person(ctx, hero, stage.x + stage.w * 0.74, floor, 1.22 * u, time + 1.3, -1);
  }

  private person(
    ctx: Ctx,
    id: string,
    x: number,
    y: number,
    size: number,
    time: number,
    side: 1 | -1,
  ) {
    const body = this.pictures.get(`folk:${id}`);
    const arm = this.pictures.get(`arm:${id}`);
    const breath = Math.sin(time * 2.1) * 0.012;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgb(16 8 20 / 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 48 * size, 8 * size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.scale(side * size * (1 - breath), size * (1 + breath));
    if (body) ctx.drawImage(body, -72, -192, 140, 200);
    if (arm) {
      ctx.translate(-12, -88);
      ctx.rotate(1.15 + Math.sin(time * 2.1) * 0.03);
      ctx.drawImage(arm, -20, -20, 100, 60);
    }
    ctx.restore();
  }

  // -------------------------------------------------------------- the bench

  /** The metal was struck at (x, y). */
  hit(x: number, y: number, power: number, soft: number) {
    this.struck = 0;
    this.strike = { x, y };
    this.jolt = 0.4 + power * soft;
  }

  bench(
    ctx: Ctx,
    job: Job,
    tools: Record<string, number>,
    w: number,
    h: number,
    at: Bench,
    dt: number,
  ) {
    this.time += dt;
    this.struck += dt;
    this.jolt = Math.max(0, this.jolt - dt * 5);
    const { up, time } = this;
    const step = job.step;
    up.melt = toward(up.melt, step === 'melt' ? 1 : 0, dt, 7);
    up.anvil = toward(up.anvil, step === 'shape' && !job.on ? 1 : 0, dt, 9);
    up.coals = toward(up.coals, step === 'shape' && job.on ? 1 : 0, dt, 9);
    up.trough = toward(up.trough, step === 'quench' ? 1 : 0, dt, 6);
    up.stone = toward(up.stone, step === 'edge' ? 1 : 0, dt, 6);
    const lit =
      step === 'melt'
        ? 0.55 + job.heat * 0.6
        : step === 'edge'
          ? 0.35
          : 0.3 + Math.max(job.heat, job.on ? 0.9 : 0) * 0.65;
    const shake = this.low ? 0 : this.jolt * 5 * at.u;
    ctx.save();
    ctx.translate(Math.sin(time * 90) * shake * 0.4, Math.cos(time * 77) * shake);
    this.room(ctx, w, h, w / 2, at.y + 40 * at.u, lit);
    this.behind?.();
    if (up.melt > 0.01) this.furnace(ctx, job, at, h, dt);
    if (step !== 'melt') this.work(ctx, job, at, w, h, dt);
    ctx.restore();
    this.gauges(ctx, job, tools, at);
  }

  private furnace(ctx: Ctx, job: Job, at: Bench, h: number, dt: number) {
    const { u } = at;
    const { x } = at.pot;
    const y = at.pot.y + (1 - ease(this.up.melt)) * h * 0.7;
    const { time } = this;
    const melting = job.step === 'melt';
    const blow = melting && job.on;
    this.bellows = toward(this.bellows, blow ? 0.5 + 0.5 * Math.sin(time * 11) : 0, dt, 14);
    // The brick bed.
    const wide = 210 * u;
    const bed = y + 86 * u;
    ctx.fillStyle = '#2d1a24';
    ctx.beginPath();
    ctx.roundRect(x - wide, bed, wide * 2, h, 14 * u);
    ctx.fill();
    for (let row = 0; row < 6; row++)
      for (let k = -4; k <= 4; k++) {
        ctx.fillStyle = (row * 3 + k * 5) % 4 === 0 ? '#74393a' : '#5e3036';
        ctx.beginPath();
        ctx.roundRect(
          x + (k * 50 - (row % 2) * 25) * u,
          bed + (5 + row * 26) * u,
          46 * u,
          22 * u,
          4 * u,
        );
        ctx.fill();
      }
    const heat = melting ? job.heat : 0;
    fire(ctx, x, bed + 8 * u, 210 * u, (54 + heat * 120) * u, time, 1);
    shine(ctx, x, bed - 20 * u, 230 * u, 160 * u, EMBER, 0.35 + heat * 0.5);
    // The bellows at the left.
    const bx = x - 246 * u;
    const by = bed + 26 * u;
    const open = (30 - this.bellows * 22) * u;
    ctx.fillStyle = '#5a2c22';
    ctx.beginPath();
    ctx.moveTo(bx + 78 * u, by - 5 * u);
    ctx.lineTo(bx - 52 * u, by - open - 6 * u);
    ctx.lineTo(bx - 52 * u, by + open + 6 * u);
    ctx.lineTo(bx + 78 * u, by + 5 * u);
    ctx.fill();
    ctx.strokeStyle = '#33161a';
    ctx.lineWidth = 3 * u;
    for (let i = 0; i < 5; i++) {
      const t = i / 5;
      ctx.beginPath();
      ctx.moveTo(bx + (-44 + t * 104) * u, by - open * (1 - t));
      ctx.lineTo(bx + (-44 + t * 104) * u, by + open * (1 - t));
      ctx.stroke();
    }
    ctx.strokeStyle = '#a8703f';
    ctx.lineWidth = 11 * u;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(bx + 76 * u, by + side * 5 * u);
      ctx.lineTo(bx - 74 * u, by + side * (open + 12 * u));
      ctx.stroke();
    }
    ctx.strokeStyle = '#7d8996';
    ctx.lineWidth = 9 * u;
    ctx.beginPath();
    ctx.moveTo(bx + 76 * u, by);
    ctx.lineTo(bx + 106 * u, by);
    ctx.stroke();
    if (blow && Math.random() < dt * 60)
      this.fx.sparks(x - 110 * u, by - 8 * u, 1, 260 * u, -0.5, 0.5, [255, 180, 80]);
    if (!this.low && Math.random() < dt * (6 + heat * 26))
      this.fx.embers(x, bed - 30 * u, 90 * u, [255, 160, 60], 110 * u);
    // The pot, and the metals going down in it.
    const rw = 82 * u;
    const melted = melting ? Math.min(1, job.good / MELT_SECONDS) : 1;
    ctx.fillStyle = '#231620';
    ctx.beginPath();
    ctx.ellipse(x, y, rw + 9 * u, 25 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    const soup = glow(0.25 + Math.min(1, job.heat) * 0.75);
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y + 1 * u, rw, 19 * u, 0, 0, Math.PI * 2);
    ctx.fillStyle = css(mixRgb([60, 30, 34], soup, 0.25 + melted * 0.75));
    ctx.fill();
    ctx.beginPath();
    ctx.rect(x - rw * 1.4, y - 130 * u, rw * 2.8, 130 * u);
    ctx.ellipse(x, y + 1 * u, rw, 19 * u, 0, 0, Math.PI);
    ctx.clip();
    const n = job.mix.metals.length;
    job.mix.metals.forEach((id, i) => {
      const it = this.pictures.get(`ware:${id}`);
      if (!it) return;
      const size = 62 * u;
      const sink = melted * 66 * u + Math.sin(time * 3 + i * 2) * 2 * u * melted;
      ctx.save();
      ctx.translate(x + (i - (n - 1) / 2) * (120 / n) * u, y - 14 * u + sink - (i % 2) * 10 * u);
      ctx.rotate((i - (n - 1) / 2) * 0.22);
      ctx.drawImage(it, -size / 2, -size / 2, size, size);
      ctx.restore();
    });
    ctx.restore();
    if (melted > 0.02) shine(ctx, x, y, rw * 1.2, 40 * u, soup, melted * 0.6);
    const side = ctx.createLinearGradient(x - rw, 0, x + rw, 0);
    side.addColorStop(0, '#6b4a52');
    side.addColorStop(0.4, '#4a3240');
    side.addColorStop(1, '#271822');
    ctx.fillStyle = side;
    ctx.beginPath();
    ctx.moveTo(x - rw - 9 * u, y);
    ctx.bezierCurveTo(x - rw - 4 * u, y + 76 * u, x - rw * 0.7, y + 112 * u, x, y + 113 * u);
    ctx.bezierCurveTo(x + rw * 0.7, y + 112 * u, x + rw + 4 * u, y + 76 * u, x + rw + 9 * u, y);
    ctx.ellipse(x, y, rw + 9 * u, 25 * u, 0, 0, Math.PI);
    ctx.fill();
    // The iron takes the colour of its heat from below.
    ctx.save();
    ctx.clip();
    shine(ctx, x, y + 118 * u, rw * 1.3, 82 * u, soup, Math.max(0, job.heat - 0.1) * 0.95);
    ctx.restore();
    ctx.strokeStyle = '#7a5560';
    ctx.lineWidth = 4 * u;
    ctx.beginPath();
    ctx.ellipse(x, y, rw + 5 * u, 22 * u, 0, 0.1, Math.PI - 0.1);
    ctx.stroke();
    fire(ctx, x, bed + 34 * u, 176 * u, (24 + heat * 44) * u, time + 4, 2);
  }

  private work(ctx: Ctx, job: Job, at: Bench, w: number, h: number, dt: number) {
    const { up, time } = this;
    const { u, long } = at;
    const x = at.x;
    const under = job.step === 'quench' && job.on;
    this.dipped = toward(this.dipped, under ? 1 : 0, dt, 12);
    const come = job.step === 'shape' ? Math.min(1, (job.time + (80 - job.rest)) / 40) : 1;
    const y =
      at.y +
      this.dipped * 74 * u -
      (1 - ease(come)) * h * 0.5 +
      (up.coals * 10 - (job.step === 'quench' ? 24 : 0)) * u;
    const look = lookOf(job.mix.metals);
    const cells = job.step === 'shape' ? job.cells : job.outline;
    const line = knots(job.kind, cells, long);
    const thick = Math.max(...line.map((k) => k.down));
    if (up.anvil > 0.01)
      this.anvil(ctx, w / 2, at.y + thick + 4 * u + (1 - ease(up.anvil)) * h * 0.7, u, long);
    if (up.coals > 0.01)
      this.coals(
        ctx,
        w / 2,
        at.y + thick + 18 * u + (1 - ease(up.coals)) * h * 0.7,
        long * 1.25,
        u,
        h,
        dt,
      );
    const heat = job.step === 'edge' ? 0 : job.heat;
    const bath = BATH_LOOK[job.mix.bath] as (typeof BATH_LOOK)[string];
    const water = at.y + 44 * u + (1 - ease(up.trough)) * h * 0.7;
    const tw = Math.max(long * 1.16, 240 * u);
    if (up.trough > 0.01) {
      ctx.fillStyle = '#2a1a20';
      ctx.beginPath();
      ctx.roundRect(w / 2 - tw / 2 - 10 * u, water - 24 * u, tw + 20 * u, 44 * u, 10 * u);
      ctx.fill();
      ctx.fillStyle = bath.top;
      ctx.beginPath();
      ctx.roundRect(w / 2 - tw / 2, water - 16 * u, tw, 40 * u, 7 * u);
      ctx.fill();
    }
    // The metal, lit by its own heat.
    ctx.save();
    ctx.translate(x, y);
    if (job.step === 'edge') ctx.translate(0, -26 * u);
    const colour = glow(heat);
    if (heat > 0.25) {
      shine(ctx, long / 2, 0, long * 0.72, (90 + heat * 70) * u, colour, (heat - 0.2) * 0.55);
      if (!this.low) {
        ctx.shadowColor = css(colour, 0.9);
        ctx.shadowBlur = heat * 26 * u;
      }
    }
    drawMetal(ctx, line, look, heat);
    ctx.shadowBlur = 0;
    if (job.step === 'edge') this.edge(ctx, job, at, line, look);
    if (job.step === 'shape' && job.cells.length && !this.behind) {
      trace(ctx, aim(job.kind, long));
      ctx.setLineDash([9 * u, 7 * u]);
      ctx.lineWidth = 2.4 * u;
      ctx.strokeStyle = heat > 0.5 ? 'rgb(255 250 230 / 0.95)' : 'rgb(255 244 214 / 0.8)';
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // Tongs hold the tang.
    ctx.strokeStyle = '#4f5868';
    ctx.lineCap = 'round';
    ctx.lineWidth = 9 * u;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(14 * u, side * 9 * u);
      ctx.quadraticCurveTo(-26 * u, side * 17 * u, -52 * u, side * 2 * u);
      ctx.lineTo(-230 * u, side * -15 * u - 10 * u);
      ctx.stroke();
    }
    ctx.fillStyle = '#7d8996';
    ctx.beginPath();
    ctx.arc(-52 * u, 0, 6 * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    if (up.trough > 0.01) {
      const front = ctx.createLinearGradient(0, water, 0, water + 130 * u);
      front.addColorStop(0, '#7a4c38');
      front.addColorStop(1, '#3b2228');
      ctx.globalAlpha = 0.62;
      ctx.fillStyle = bath.top;
      ctx.fillRect(w / 2 - tw / 2, water + 2 * u, tw, 24 * u);
      ctx.globalAlpha = 1;
      ctx.fillStyle = bath.light;
      for (let i = 0; i < 5; i++) {
        const wx = w / 2 + Math.sin(time * 0.8 + i * 1.9) * tw * 0.4;
        ctx.fillRect(wx - 16 * u, water + (3 + ((i * 7) % 15)) * u, 32 * u, 2 * u);
      }
      ctx.fillStyle = front;
      ctx.beginPath();
      ctx.roundRect(w / 2 - tw / 2 - 12 * u, water + 22 * u, tw + 24 * u, h, 8 * u);
      ctx.fill();
      ctx.fillStyle = '#2f3644';
      ctx.fillRect(w / 2 - tw / 2 - 12 * u, water + 42 * u, tw + 24 * u, 9 * u);
      ctx.fillRect(w / 2 - tw / 2 - 12 * u, water + 98 * u, tw + 24 * u, 9 * u);
    }
    if (under) {
      this.steam += dt * (job.heat > 0.1 ? 60 : 22) * (this.low ? 0.4 : 1);
      while (this.steam > 0) {
        this.steam--;
        const px = x + Math.random() * long;
        this.fx.puff(px, water, 1, 20 * u, bath.steam, 0.34, 130 * u);
        if (Math.random() < 0.3)
          this.fx.drops(
            px,
            water,
            1,
            170 * u,
            mixRgb([255, 255, 255], [110, 200, 230], 0.6),
            2.6 * u,
          );
      }
    }
    if (up.stone > 0.01) this.stone(ctx, job, at, h, thick);
    if (job.step === 'shape' && !job.on) this.hammer(ctx, at, y);
  }

  /** Dark where still blunt, bright where keen, straw to blue where too warm. */
  private edge(ctx: Ctx, job: Job, at: Bench, line: ReturnType<typeof knots>, look: Look) {
    const { long, u } = at;
    const wide = long / CELLS;
    ctx.save();
    trace(ctx, line);
    ctx.clip();
    for (let i = 0; i < CELLS; i++) {
      const keen = Math.min(1, job.cells[i] ?? 0);
      const warm = job.warm[i] ?? 0;
      const low = Math.max(line[i]?.down ?? 0, line[i + 1]?.down ?? 0);
      ctx.fillStyle = css(mixRgb(look.dark, [255, 255, 255], keen * 0.85), 0.25 + keen * 0.75);
      ctx.beginPath();
      ctx.moveTo(i * wide, (line[i]?.down ?? low) - 13 * u);
      ctx.lineTo((i + 1) * wide + 0.6, (line[i + 1]?.down ?? low) - 13 * u);
      ctx.lineTo((i + 1) * wide + 0.6, low + 4 * u);
      ctx.lineTo(i * wide, low + 4 * u);
      ctx.fill();
      if (warm > 0.25) {
        const tint: Rgb =
          warm < 0.7
            ? mixRgb([235, 190, 90], [190, 80, 60], (warm - 0.25) / 0.45)
            : mixRgb([190, 80, 60], [80, 90, 220], (warm - 0.7) / 0.3);
        ctx.fillStyle = css(tint, Math.min(0.85, warm));
        ctx.fillRect(i * wide, -long, wide + 0.6, long * 2);
      }
    }
    ctx.restore();
  }

  private anvil(ctx: Ctx, x: number, y: number, u: number, long: number) {
    const half = Math.max(150 * u, long * 0.5);
    ctx.fillStyle = '#3b2229';
    ctx.beginPath();
    ctx.roundRect(x - 84 * u, y + 104 * u, 168 * u, 200 * u, 10 * u);
    ctx.fill();
    const body = ctx.createLinearGradient(0, y, 0, y + 110 * u);
    body.addColorStop(0, '#76808f');
    body.addColorStop(0.28, '#4d5564');
    body.addColorStop(1, '#2b2f3c');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(x - half - 46 * u, y + 5 * u);
    ctx.lineTo(x + half, y);
    ctx.lineTo(x + half, y + 30 * u);
    ctx.quadraticCurveTo(x + 58 * u, y + 36 * u, x + 56 * u, y + 70 * u);
    ctx.lineTo(x + 104 * u, y + 88 * u);
    ctx.lineTo(x + 104 * u, y + 110 * u);
    ctx.lineTo(x - 104 * u, y + 110 * u);
    ctx.lineTo(x - 104 * u, y + 88 * u);
    ctx.lineTo(x - 56 * u, y + 70 * u);
    ctx.quadraticCurveTo(x - 60 * u, y + 36 * u, x - half + 20 * u, y + 32 * u);
    ctx.quadraticCurveTo(x - half - 24 * u, y + 24 * u, x - half - 46 * u, y + 5 * u);
    ctx.fill();
    ctx.fillStyle = '#a4aebb';
    ctx.fillRect(x - half + 8 * u, y, half * 2 - 8 * u, 4 * u);
  }

  private coals(ctx: Ctx, x: number, y: number, wide: number, u: number, h: number, dt: number) {
    fire(ctx, x, y + 14 * u, wide * 0.98, 96 * u, this.time * 1.2, 3);
    ctx.fillStyle = '#43262c';
    ctx.beginPath();
    ctx.roundRect(x - wide / 2 - 12 * u, y + 18 * u, wide + 24 * u, h, 10 * u);
    ctx.fill();
    for (let i = 0; i < 22; i++) {
      const at = (i + 0.5) / 22 - 0.5;
      ctx.fillStyle = css(glow(0.45 + 0.35 * Math.abs(Math.sin(this.time * 2 + i * 1.7))));
      ctx.beginPath();
      ctx.ellipse(x + at * wide, y + (16 + ((i * 5) % 9)) * u, 13 * u, 9 * u, i, 0, Math.PI * 2);
      ctx.fill();
    }
    shine(ctx, x, y, wide * 0.7, 120 * u, EMBER, 0.6 * this.up.coals);
    if (!this.low && Math.random() < dt * 40)
      this.fx.embers(x, y - 20 * u, wide * 0.4, [255, 170, 70], 130 * u);
  }

  private stone(ctx: Ctx, job: Job, at: Bench, h: number, thick: number) {
    const { u } = at;
    const r = 62 * u;
    const reach = this.hand && job.step === 'edge' ? this.hand.x : at.x + at.long * 0.5;
    const x = Math.min(at.x + at.long, Math.max(at.x, reach));
    const on = job.at >= 0;
    const y = at.y - 26 * u + thick + r + (on ? -3 : 9) * u + (1 - ease(this.up.stone)) * h * 0.7;
    ctx.strokeStyle = '#6b4430';
    ctx.lineWidth = 13 * u;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - 46 * u, y + 120 * u);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 46 * u, y + 120 * u);
    ctx.stroke();
    ctx.fillStyle = '#8f897f';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b4ac9e';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.84, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(this.time * (on ? 15 : 8));
    ctx.fillStyle = '#9c9488';
    for (let i = 0; i < 7; i++) {
      ctx.rotate((Math.PI * 2) / 7);
      ctx.fillRect(r * 0.3, -3 * u, r * (0.22 + (i % 3) * 0.1), 5 * u);
    }
    ctx.fillStyle = '#4a3a3c';
    ctx.fillRect(-9 * u, -9 * u, 18 * u, 18 * u);
    ctx.restore();
    if (on) {
      const top = y - r;
      shine(ctx, x, top, 60 * u, 46 * u, [255, 190, 90], 0.7);
      this.fx.sparks(x, top, 3, 520 * u, -0.32, 0.34, [255, 200, 110], 1.7 * u);
    }
  }

  private hammer(ctx: Ctx, at: Bench, y: number) {
    const { hand, struck } = this;
    const { u } = at;
    const falling = struck < 0.16;
    if (!hand && !falling) return;
    const x = falling ? this.strike.x : (hand?.x ?? 0);
    const arm = hand?.arm ?? 0;
    const lift = falling ? (struck < 0.05 ? 0 : (struck - 0.05) / 0.11) * 0.5 : 0.5 + arm * 0.5;
    ctx.save();
    ctx.translate(x, y - (10 + lift * 62) * u);
    ctx.rotate(lift * 0.42);
    ctx.fillStyle = '#8a5a3a';
    ctx.beginPath();
    ctx.roundRect(4 * u, -33 * u, 210 * u, 13 * u, 6 * u);
    ctx.fill();
    ctx.fillStyle = '#5d6777';
    ctx.beginPath();
    ctx.roundRect(-21 * u, -58 * u, 42 * u, 58 * u, 6 * u);
    ctx.fill();
    ctx.fillStyle = '#939fae';
    ctx.beginPath();
    ctx.roundRect(-21 * u, -58 * u, 15 * u, 58 * u, 6 * u);
    ctx.fill();
    ctx.fillStyle = '#c3ccd6';
    ctx.fillRect(-21 * u, -6 * u, 42 * u, 6 * u);
    ctx.restore();
    if (hand && arm > 0) {
      ctx.strokeStyle = css(mixRgb([255, 230, 170], [255, 110, 40], arm), 0.95);
      ctx.lineWidth = 5 * u;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y, 38 * u, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * arm);
      ctx.stroke();
    }
  }

  // -------------------------------------------------------------- gauges

  private gauges(ctx: Ctx, job: Job, tools: Record<string, number>, at: Bench) {
    if (job.rest > 0) return;
    if (job.step === 'melt') {
      this.gauge(ctx, at, job.heat, meltAim(job), meltBand(tools.be ?? 0), (t) =>
        css(glow(0.1 + t)),
      );
      const { x, y, w, h } = at.gauge;
      ctx.fillStyle = 'rgb(16 9 18 / 0.75)';
      ctx.beginPath();
      ctx.roundRect(x, y + h + 9 * at.u, w, 7 * at.u, 4 * at.u);
      ctx.fill();
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath();
      ctx.roundRect(
        x,
        y + h + 9 * at.u,
        Math.max(7 * at.u, w * Math.min(1, job.good / MELT_SECONDS)),
        7 * at.u,
        4 * at.u,
      );
      ctx.fill();
    } else if (job.step === 'shape')
      this.gauge(ctx, at, job.heat, 0.82, 0.2, (t) => css(glow(t)), true);
    else if (job.step === 'quench') {
      if (job.on)
        this.gauge(ctx, at, job.flow / 3, UNDER / 3, underBand(tools['be-toi'] ?? 0) / 3, (t) =>
          css(mixRgb([224, 240, 246], [60, 110, 150], t)),
        );
      else
        this.gauge(
          ctx,
          at,
          job.heat,
          quenchAt(job.mix.metals),
          quenchBand(tools['be-toi'] ?? 0) + 0.02,
          (t) => css(glow(t)),
        );
    }
  }

  /** A strip from 0 to 1.1 with what is right marked on it, and where the metal is now. */
  private gauge(
    ctx: Ctx,
    at: Bench,
    now: number,
    aimed: number,
    band: number,
    paint: (t: number) => string,
    faint = false,
  ) {
    const { x, y, w, h } = at.gauge;
    const { u } = at;
    const to = (t: number) => x + (Math.min(1.1, Math.max(0, t)) / 1.1) * w;
    ctx.fillStyle = '#160c18';
    ctx.beginPath();
    ctx.roundRect(x - 5 * u, y - 5 * u, w + 10 * u, h + 10 * u, 9 * u);
    ctx.fill();
    const strip = ctx.createLinearGradient(x, 0, x + w, 0);
    for (let i = 0; i <= 10; i++) strip.addColorStop(i / 10, paint((i / 10) * 1.1));
    ctx.fillStyle = strip;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 5 * u);
    ctx.fill();
    const from = to(aimed - band);
    const wide = to(aimed + band) - from;
    const inside = Math.abs(now - aimed) <= band;
    ctx.fillStyle = 'rgb(16 9 18 / 0.55)';
    if (!faint) {
      ctx.fillRect(x, y, from - x, h);
      ctx.fillRect(from + wide, y, x + w - from - wide, h);
    }
    ctx.strokeStyle = inside && !faint ? '#ffffff' : 'rgb(255 255 255 / 0.75)';
    ctx.lineWidth = (inside && !faint ? 4 : 2.5) * u;
    ctx.beginPath();
    ctx.roundRect(from, y - 3 * u, wide, h + 6 * u, 5 * u);
    ctx.stroke();
    const nx = to(now);
    ctx.fillStyle = '#fff6de';
    ctx.strokeStyle = '#160c18';
    ctx.lineWidth = 3 * u;
    ctx.beginPath();
    ctx.moveTo(nx, y + h * 0.42);
    ctx.lineTo(nx - 10 * u, y - 12 * u);
    ctx.lineTo(nx + 10 * u, y - 12 * u);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
  }
}

/** The empty smithy at night: timbers, tools on the wall and a window. */
function paintWall(ctx: Ctx, w: number, h: number) {
  const u = Math.min(h / 390, w / 390);
  const back = ctx.createLinearGradient(0, 0, 0, h);
  back.addColorStop(0, '#231a2e');
  back.addColorStop(0.75, '#33232f');
  back.addColorStop(1, '#2a1b26');
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, w, h);
  // Planks.
  const plank = 46 * u;
  for (let i = 0; i * plank < w; i++) {
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgb(255 190 140 / 0.035)'
        : i % 3 === 1
          ? 'rgb(10 4 16 / 0.14)'
          : 'rgb(255 190 140 / 0.015)';
    ctx.fillRect(i * plank, 0, plank, h);
    ctx.fillStyle = 'rgb(12 6 18 / 0.5)';
    ctx.fillRect(i * plank, 0, 2 * u, h);
    ctx.fillStyle = 'rgb(12 6 18 / 0.28)';
    for (let k = 0; k < 3; k++)
      ctx.fillRect(
        i * plank + (10 + k * 11) * u,
        h * (((i * 37 + k * 53) % 90) / 100),
        1.5 * u,
        60 * u,
      );
  }
  // A window with the moon and areca palms.
  const ww = 118 * u;
  const wx = w - ww - 34 * u;
  const wy = h * 0.17;
  const wh = 126 * u;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(wx, wy, ww, wh, 6 * u);
  ctx.clip();
  const sky = ctx.createLinearGradient(0, wy, 0, wy + wh);
  sky.addColorStop(0, '#1d3a5f');
  sky.addColorStop(1, '#4a7a8c');
  ctx.fillStyle = sky;
  ctx.fillRect(wx, wy, ww, wh);
  ctx.fillStyle = '#f6eccb';
  ctx.beginPath();
  ctx.arc(wx + ww * 0.68, wy + wh * 0.3, 17 * u, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#173247';
  ctx.fillStyle = '#173247';
  ctx.lineCap = 'round';
  for (const [px, ph] of [
    [0.24, 0.42],
    [0.46, 0.62],
  ] as const) {
    const [tx, ty] = [wx + ww * px, wy + wh * ph];
    ctx.lineWidth = 4 * u;
    ctx.beginPath();
    ctx.moveTo(tx, wy + wh);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.lineWidth = 5 * u;
    for (const [dx, dy] of [
      [-26, 6],
      [-20, -10],
      [0, -20],
      [20, -10],
      [26, 6],
    ] as const) {
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + dx * 0.5 * u, ty + (dy - 9) * u, tx + dx * u, ty + (dy + 8) * u);
      ctx.stroke();
    }
  }
  ctx.fillRect(wx, wy + wh * 0.88, ww, wh);
  ctx.restore();
  ctx.strokeStyle = '#4a3036';
  ctx.lineWidth = 9 * u;
  ctx.strokeRect(wx, wy, ww, wh);
  ctx.lineWidth = 5 * u;
  ctx.beginPath();
  ctx.moveTo(wx + ww / 2, wy);
  ctx.lineTo(wx + ww / 2, wy + wh);
  ctx.moveTo(wx, wy + wh / 2);
  ctx.lineTo(wx + ww, wy + wh / 2);
  ctx.stroke();
  // Beams.
  ctx.fillStyle = '#3d2830';
  ctx.fillRect(0, 0, w, 20 * u);
  ctx.fillStyle = '#1b1020';
  ctx.fillRect(0, 20 * u, w, 5 * u);
  // The floor.
  const floor = ctx.createLinearGradient(0, h * 0.86, 0, h);
  floor.addColorStop(0, '#2b1c26');
  floor.addColorStop(1, '#140c16');
  ctx.fillStyle = floor;
  ctx.fillRect(0, h * 0.86, w, h);
}

/** The rail on the wall at the left, with tools on it or empty. */
function rack(ctx: Ctx, w: number, h: number, tools: boolean) {
  const u = Math.min(h / 390, w / 390);
  ctx.fillStyle = '#3f2a32';
  ctx.fillRect(24 * u, h * 0.2, 150 * u, 7 * u);
  if (!tools) return;
  ctx.strokeStyle = '#141019';
  ctx.fillStyle = '#141019';
  ctx.lineWidth = 6 * u;
  for (let i = 0; i < 4; i++) {
    const tx = (42 + i * 38) * u;
    const ty = h * 0.2;
    ctx.beginPath();
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx, ty + (56 + ((i * 17) % 24)) * u);
    ctx.stroke();
    const by = ty + (56 + ((i * 17) % 24)) * u;
    if (i % 2) {
      ctx.beginPath();
      ctx.roundRect(tx - 15 * u, by, 30 * u, 17 * u, 3 * u);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(tx, by + 10 * u, 10 * u, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
}
