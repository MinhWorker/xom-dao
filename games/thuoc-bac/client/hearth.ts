/**
 * The fire, the embers and what the pot holds, redrawn every frame on two canvases of the stove's own
 * units (`scene.ts`): the flames between the stove and the kettle, the soup over the kettle.
 */

/** What the canvases show of the stove's 176 × 200 units, with room for flames and sparks around it. */
export const REACH = { x: -44, y: -40, w: 264, h: 244 };

export interface Heat {
  /** 0 to 3, and all between while the scale is being dragged. */
  fire: number;
  /** The pot's colour, as `rgb(r g b)`; null while it is dry. */
  soup: string | null;
  cooking: boolean;
}

interface Lick {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  left: number;
  life: number;
}
interface Bubble {
  x: number;
  y: number;
  size: number;
  at: number;
  life: number;
}

const COLOURS = ['#e2431a', '#ff8a1f', '#ffd84a'] as const;
/** Where the tongues stand: their foot, their width, how tall at a full fire, and how far their tip leans. */
const TONGUES: readonly [x: number, w: number, h: number, lean: number][] = [
  [34, 22, 92, -36],
  [44, 26, 62, -24],
  [62, 24, 40, -8],
  [88, 26, 34, 0],
  [114, 24, 40, 8],
  [132, 26, 62, 24],
  [142, 22, 92, 36],
];
const MOUTH: typeof TONGUES = [
  [77, 13, 22, -1],
  [88, 15, 29, 0],
  [99, 13, 22, 1],
];
const FOOT = 135;
const TAU = Math.PI * 2;
/** The soup's surface. */
const TOP = { x: 88, y: 34, w: 56, h: 9.8 };
/** How much of a full fire's height each strength has. */
const TALL = [0, 0.46, 0.76, 1.12];
const tall = (fire: number) => {
  const i = Math.min(2, Math.floor(fire));
  const [a, b] = [TALL[i] ?? 0, TALL[i + 1] ?? 0];
  return a + (b - a) * (fire - i);
};

export class Hearth {
  low = false;
  private readonly back: CanvasRenderingContext2D;
  private readonly front: CanvasRenderingContext2D;
  private scale = 1;
  private t = 0;
  /** The fire as it burns now, on its way to the one asked for, and how far the pot has come to the boil. */
  private fire = 0;
  private boil = 0;
  private licks: Lick[] = [];
  private bubbles: Bubble[] = [];
  private owed = { lick: 0, bubble: 0, spark: 0 };
  private wait = 0;

  constructor(
    private readonly flames: HTMLCanvasElement,
    private readonly soup: HTMLCanvasElement,
    private readonly glow?: HTMLElement,
  ) {
    this.back = flames.getContext('2d') as CanvasRenderingContext2D;
    this.front = soup.getContext('2d') as CanvasRenderingContext2D;
  }

  /** `u` is one of the stove's units in px. */
  resize(u: number) {
    this.scale = u * Math.min(devicePixelRatio || 1, 2);
    for (const canvas of [this.flames, this.soup]) {
      canvas.width = Math.round(REACH.w * this.scale);
      canvas.height = Math.round(REACH.h * this.scale);
    }
    this.wait = 0;
  }

  /** How hard the pot boils now, 0 to 3. */
  get heat() {
    return this.boil;
  }

  draw(dt: number, now: Heat) {
    this.wait -= dt;
    this.t += dt;
    const step = (from: number, to: number, rate: number) =>
      from + (to - from) * (1 - Math.exp(-dt * rate));
    this.fire = step(this.fire, now.fire, 7);
    if (Math.abs(this.fire - now.fire) < 0.004) this.fire = now.fire;
    this.boil = step(this.boil, now.fire, now.fire > this.boil ? 1.6 : 2.4);
    this.move(dt, now);
    if (this.low && this.wait > 0) return;
    this.wait = 1 / 20;
    this.drawFire();
    this.drawSoup(now);
    if (this.glow)
      this.glow.style.opacity = String(
        this.fire ? tall(this.fire) * (0.62 + 0.1 * this.noise(3, 1.4)) : 0,
      );
  }

  /** Between -1 and 1, never quite the same again. */
  private noise(seed: number, speed = 1) {
    const t = this.t * speed;
    return (
      0.5 * Math.sin(t * 7.3 + seed * 2.1) +
      0.3 * Math.sin(t * 12.7 + seed * 4.7) +
      0.2 * Math.sin(t * 21.1 + seed * 1.3)
    );
  }

  private move(dt: number, { soup, cooking }: Heat) {
    const { owed } = this;
    const high = tall(this.fire);
    const less = this.low ? 0.4 : 1;
    if (this.fire > 0.05) {
      owed.lick += dt * (8 + high * 22) * less;
      owed.spark += dt * high * 5 * less;
    }
    while (owed.lick >= 1) {
      owed.lick--;
      const side = Math.random() < 0.5 ? -1 : 1;
      const life = 0.42 + Math.random() * 0.3;
      this.licks.push({
        x: 88 + side * (44 + Math.random() * 18),
        y: FOOT - 14 - Math.random() * 14 * high,
        vx: side * (34 + Math.random() * 20) * (0.5 + high * 0.5),
        vy: -(50 + Math.random() * 60) * (0.35 + high),
        size: (4 + Math.random() * 5) * (0.55 + high * 0.5),
        left: life,
        life,
      });
    }
    while (owed.spark >= 1) {
      owed.spark--;
      const side = Math.random() < 0.5 ? -1 : 1;
      const life = 0.8 + Math.random() * 0.7;
      this.licks.push({
        x: 88 + side * (44 + Math.random() * 20),
        y: FOOT - 26,
        vx: side * (10 + Math.random() * 16),
        vy: -(60 + Math.random() * 70),
        size: -(0.8 + Math.random() * 1.1),
        left: life,
        life,
      });
    }
    for (const it of this.licks) {
      it.left -= dt;
      it.x += (it.vx + (it.size < 0 ? 22 * this.noise(it.life * 90) : 0)) * dt;
      it.y += it.vy * dt;
      it.vx *= 1 - dt * 2.2;
    }
    this.licks = this.licks.filter((it) => it.left > 0);

    if (soup) owed.bubble += dt * (this.boil * this.boil * 2.6 + (cooking ? 5 : 0)) * less;
    while (owed.bubble >= 1) {
      owed.bubble--;
      const [a, r] = [Math.random() * TAU, Math.sqrt(Math.random()) * 0.88];
      this.bubbles.push({
        x: TOP.x + Math.cos(a) * r * TOP.w,
        y: TOP.y + Math.sin(a) * r * TOP.h,
        size: 1.8 + Math.random() * (1.6 + this.boil * 1.3),
        at: 0,
        life: 0.4 + Math.random() * 0.45,
      });
    }
    for (const b of this.bubbles) b.at += dt;
    this.bubbles = soup ? this.bubbles.filter((b) => b.at < b.life) : [];
  }

  private ready(g: CanvasRenderingContext2D) {
    const s = this.scale;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, g.canvas.width, g.canvas.height);
    g.setTransform(s, 0, 0, s, -REACH.x * s, -REACH.y * s);
  }

  /** All tongues of one colour as one shape, `share` of their full size. */
  private tongues(
    g: CanvasRenderingContext2D,
    list: typeof TONGUES,
    foot: number,
    high: number,
    share: number,
  ) {
    for (const [i, [x, width, full, lean]] of list.entries()) {
      const beat = 0.84 + 0.24 * this.noise(i * 3.1);
      const h = full * high * beat * (share * 0.85 + 0.15) * (share < 1 ? share + 0.18 : 1);
      const w = (width / 2) * share * (0.9 + 0.12 * this.noise(i * 1.7, 0.7));
      const tip = x + (lean * high + 5 * this.noise(i * 5.3, 0.8)) * (0.35 + share * 0.65);
      const belly = x + lean * high * 0.62 + 2.4 * this.noise(i * 2.3 + 9, 0.9);
      g.moveTo(x - w, foot);
      g.bezierCurveTo(
        x - w * 1.5,
        foot - h * 0.34,
        belly - w * 0.35,
        foot - h * 0.52,
        tip,
        foot - h,
      );
      g.bezierCurveTo(belly + w * 0.75, foot - h * 0.6, x + w * 1.6, foot - h * 0.32, x + w, foot);
      g.quadraticCurveTo(x, foot + 5 * share, x - w, foot);
    }
  }

  private drawFire() {
    const g = this.back;
    this.ready(g);
    const high = tall(this.fire);
    // The embers breathe, and are never quite out.
    const lit = Math.min(1, this.fire);
    for (const [i, [x, y, w, h]] of [
      [78, 180, 7, 4.5],
      [90, 182, 8, 4.5],
      [100, 180, 6, 4],
      [84, 176, 5, 3.4],
      [94, 175, 5, 3],
    ].entries()) {
      const warm = Math.max(0, lit * (0.75 + 0.25 * this.noise(i * 4, 0.4)));
      g.fillStyle = `rgb(${90 + 165 * warm} ${36 + 100 * warm * warm} ${22 + 20 * warm})`;
      g.beginPath();
      g.ellipse(x ?? 0, y ?? 0, w ?? 0, h ?? 0, 0, 0, TAU);
      g.fill();
    }
    if (high < 0.02 && !this.licks.length) return;
    for (const [i, colour] of COLOURS.entries()) {
      const share = [1, 0.66, 0.36][i] ?? 1;
      g.fillStyle = colour;
      if (high >= 0.02) {
        g.save();
        g.beginPath();
        g.moveTo(68, 187);
        g.bezierCurveTo(67, 160, 74, 152, 88, 152);
        g.bezierCurveTo(102, 152, 109, 160, 108, 187);
        g.clip();
        g.beginPath();
        this.tongues(g, MOUTH, 185, high, share);
        g.fill();
        g.restore();
        g.beginPath();
        this.tongues(g, TONGUES, FOOT, high, share);
        g.fill();
      }
      g.beginPath();
      for (const it of this.licks) {
        if (it.size < 0) continue;
        const t = it.left / it.life;
        const r = it.size * share * Math.min(1, t * 1.5);
        if (i === 2 && t < 0.5) continue;
        const angle = Math.atan2(it.vy, it.vx);
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
        g.moveTo(it.x + cos * r * 2.6, it.y + sin * r * 2.6);
        g.quadraticCurveTo(
          it.x + cos * r * 0.8 - sin * r,
          it.y + sin * r * 0.8 + cos * r,
          it.x - sin * r,
          it.y + cos * r,
        );
        g.arc(it.x, it.y, r, angle + Math.PI / 2, angle + Math.PI * 1.5);
        g.quadraticCurveTo(
          it.x + cos * r * 0.8 + sin * r,
          it.y + sin * r * 0.8 - cos * r,
          it.x + cos * r * 2.6,
          it.y + sin * r * 2.6,
        );
      }
      g.fill();
    }
    for (const it of this.licks) {
      if (it.size >= 0) continue;
      g.globalAlpha = Math.min(1, (it.left / it.life) * 2);
      g.fillStyle = it.left / it.life > 0.5 ? '#ffe27a' : '#ff8a2a';
      g.beginPath();
      g.arc(it.x, it.y, -it.size, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  private drawSoup({ soup, cooking }: Heat) {
    const g = this.front;
    this.ready(g);
    const high = tall(this.fire);
    if (high > 0.02 && !this.low) {
      // The fire's light on the belly of the pot.
      const shine = g.createRadialGradient(88, 122, 4, 88, 122, 70);
      shine.addColorStop(0, `rgb(255 150 50 / ${0.5 * high * (0.85 + 0.15 * this.noise(8))})`);
      shine.addColorStop(1, 'rgb(255 120 40 / 0)');
      g.save();
      g.beginPath();
      g.moveTo(20, 60);
      g.bezierCurveTo(16, 84, 32, 110, 60, 112);
      g.lineTo(116, 112);
      g.bezierCurveTo(144, 110, 160, 84, 156, 60);
      g.clip();
      g.fillStyle = shine;
      g.fillRect(10, 46, 156, 70);
      g.restore();
    }
    if (!soup) return;
    g.save();
    g.beginPath();
    g.ellipse(TOP.x, TOP.y, TOP.w, TOP.h, 0, 0, TAU);
    g.clip();
    g.fillStyle = soup;
    g.fillRect(TOP.x - TOP.w, TOP.y - TOP.h, TOP.w * 2, TOP.h * 2);
    // Rings of light that go round with the paddle, or just drift.
    const turn = this.t * (cooking ? 2.6 : 0.5);
    const wild = 0.4 + this.boil * 0.55;
    g.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const r = 0.25 + i * 0.2 + 0.03 * Math.sin(this.t * 2.2 + i * 2);
      const from = turn * (1 - i * 0.14) + i * 1.9;
      g.strokeStyle = `rgb(255 255 255 / ${0.3 - i * 0.03})`;
      g.lineWidth = 1.1 + 0.3 * wild;
      for (const half of [0, Math.PI]) {
        g.beginPath();
        g.ellipse(
          TOP.x,
          TOP.y + 0.5 * wild * this.noise(i, 0.6),
          TOP.w * r,
          TOP.h * r,
          0,
          from + half,
          from + half + 1.1,
        );
        g.stroke();
      }
    }
    g.fillStyle = 'rgb(255 255 255 / 0.32)';
    g.beginPath();
    g.ellipse(TOP.x - 27, TOP.y - 5 + 0.4 * wild * this.noise(5, 0.5), 17, 1.8, -0.12, 0, TAU);
    g.fill();
    g.restore();
    for (const b of this.bubbles) {
      const t = b.at / b.life;
      const r = b.size * Math.min(1, t * 1.6);
      if (t < 0.8) {
        g.fillStyle = soup;
        g.strokeStyle = 'rgb(255 255 255 / 0.75)';
        g.lineWidth = 0.8;
        g.beginPath();
        g.ellipse(b.x, b.y - r * 0.4, r, r * 0.82, 0, 0, TAU);
        g.fill();
        g.stroke();
        g.fillStyle = 'rgb(255 255 255 / 0.85)';
        g.beginPath();
        g.arc(b.x - r * 0.35, b.y - r * 0.75, r * 0.24, 0, TAU);
        g.fill();
      } else {
        g.strokeStyle = `rgb(255 255 255 / ${(1 - t) * 3.5})`;
        g.lineWidth = 0.8;
        g.beginPath();
        g.ellipse(b.x, b.y, r * (0.6 + t), r * (0.6 + t) * 0.3, 0, 0, TAU);
        g.stroke();
      }
    }
  }
}
