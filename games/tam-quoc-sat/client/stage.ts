/** The four generals at the table: their paintings breathe, lunge, flinch, crack and burn away on a
 * canvas under the page. */
import type { GeneralId } from '../server/game/generals.js';
import { clamp } from './fx.js';
import type { Box } from './layout.js';
import { Painter } from './painter.js';

interface Pose {
  id: GeneralId | null;
  box: Box;
  /** Goes to its target by itself. */
  grey: number;
  crack: number;
  dying: boolean;
  dead: boolean;
  /** A burst that dies down. */
  power: number;
  hurt: number;
  /** Held up while it is their turn. */
  glow: number;
  burnFrom: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  blinkAt: number;
  seed: number;
}

const FRAME_MS = 1000 / 30;
const BURN_MS = 1500;

export class Stage {
  readonly painter: Painter;
  /** Told where each painting has moved to, for the frame around it. */
  onMove = (_seat: number, _x: number, _y: number, _turn: number) => {};
  private readonly poses: Pose[];
  private low = false;
  private paused = false;
  private frame = 0;
  private last = 0;
  private stirred = 0;

  constructor(canvas: HTMLCanvasElement, seats: number) {
    this.painter = new Painter(canvas);
    this.painter.onload = () => this.wake();
    this.poses = Array.from({ length: seats }, (_, i) => ({
      id: null,
      box: { x: 0, y: 0, w: 1, h: 1 },
      grey: 0,
      crack: 0,
      dying: false,
      dead: false,
      power: 0,
      hurt: 0,
      glow: 0,
      burnFrom: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      turn: 0,
      blinkAt: performance.now() + 1500 + i * 900,
      seed: i * 13.7,
    }));
  }

  /** Low graphics draw a still picture, moved only while something happens. */
  setLow(low: boolean) {
    this.low = low;
    this.wake();
  }

  pause(paused: boolean) {
    this.paused = paused;
    if (!paused) this.wake();
  }

  private at(seat: number) {
    return this.poses[seat] as Pose;
  }

  put(seat: number, box: Box) {
    this.at(seat).box = box;
    this.wake();
  }

  set(
    seat: number,
    id: GeneralId | null,
    {
      dying = false,
      dead = false,
      turn = false,
    }: { dying?: boolean; dead?: boolean; turn?: boolean },
  ) {
    const p = this.at(seat);
    if (p.id !== id) Object.assign(p, { id, crack: 0, grey: 0, burnFrom: 0 });
    if (dead && !p.dead && !p.burnFrom) p.grey = 1;
    if (!dead) p.burnFrom = 0;
    Object.assign(p, { dying, dead, glow: turn ? 0.35 : 0 });
    this.stir();
  }

  power(seat: number, much = 1) {
    this.at(seat).power = Math.max(this.at(seat).power, much);
    this.stir(1200);
  }
  hurt(seat: number, much = 1) {
    this.at(seat).hurt = much;
    this.stir(1000);
  }
  /** A push (px); a spring brings the painting back. */
  push(seat: number, x: number, y: number) {
    const p = this.at(seat);
    p.vx += x * 16;
    p.vy += y * 16;
    this.stir(1200);
  }
  burn(seat: number) {
    this.at(seat).burnFrom = performance.now();
    this.stir(BURN_MS + 200);
  }

  private stir(ms = 400) {
    this.stirred = Math.max(this.stirred, performance.now() + ms);
    this.wake();
  }

  private wake() {
    if (!this.frame && !this.paused && this.painter.ok)
      this.frame = requestAnimationFrame((now) => this.draw(now));
  }

  private draw(now: number) {
    this.frame = 0;
    const lively = now < this.stirred;
    if (!lively && !this.low && now - this.last < FRAME_MS - 3) return this.wake();
    const dt = clamp((now - this.last) / 1000, 0, 0.05);
    this.last = now;
    const { painter } = this;
    painter.begin(Math.min(window.devicePixelRatio || 1, this.low ? 1.25 : 2));
    for (const [seat, p] of this.poses.entries()) {
      const ease = 1 - Math.exp(-dt * 4);
      p.grey += ((p.dead ? 1 : 0) - p.grey) * ease;
      p.crack += ((p.dying ? 1.1 : 0) - p.crack) * ease;
      p.power = Math.max(0, p.power - dt * 1.1);
      p.hurt = Math.max(0, p.hurt - dt * 2.4);
      for (let i = 0; i < 2; i++) {
        const h = dt / 2;
        p.vx += (-p.x * 210 - p.vx * 15) * h;
        p.vy += (-p.y * 210 - p.vy * 15) * h;
        p.x += p.vx * h;
        p.y += p.vy * h;
      }
      if (Math.abs(p.x) + Math.abs(p.y) < 0.1 && !lively) p.x = p.y = p.vx = p.vy = 0;
      p.turn = clamp(p.x * 0.0022, -0.12, 0.12);
      this.onMove(seat, p.x, p.y, p.turn);
      if (!p.id) continue;
      if (now > p.blinkAt + 130) p.blinkAt = now + 1800 + Math.random() * 3800;
      const burnt = p.burnFrom ? clamp((now - p.burnFrom) / BURN_MS) : 0;
      const { box } = p;
      const look = {
        x: box.x + p.x,
        y: box.y + p.y,
        w: box.w,
        h: box.h,
        turn: p.turn,
        radius: Math.min(box.w, box.h) * 0.07,
        time: this.low ? p.seed : now / 1000 + p.seed,
        power: Math.max(p.power, p.glow),
        hurt: p.hurt,
        crack: p.crack,
        blink: now > p.blinkAt && !p.dead && !this.low ? 1 : 0,
      };
      // What burns away leaves its own grey memory behind.
      if (burnt > 0 && burnt < 1)
        painter.hero(p.id, { ...look, grey: 1, ink: 0.55, crack: 0, power: 0, hurt: 0 });
      painter.hero(p.id, {
        ...look,
        grey: burnt > 0 && burnt < 1 ? 0.3 : p.grey,
        burn: burnt < 1 ? burnt * 1.15 : 0,
        ink: p.dead && burnt >= 1 ? 0.55 : p.dead && !burnt ? 0.55 : 0,
        crack: p.dead ? 0 : p.crack,
      });
    }
    painter.flush();
    if (!this.low || lively) this.wake();
  }
}
