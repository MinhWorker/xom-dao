/**
 * What flies over the whole window, above the HUD: goods and coins on their way, and the numbers
 * they leave. One canvas, drawn on only while something moves.
 */
import { type IconId, INK, iconUrl } from './icons.js';
import type { Ctx } from './iso.js';
import type { Spot } from './places.js';

interface Flight {
  icon: IconId;
  from: Spot;
  to: Spot;
  /** How far the way bends, and to which side. */
  bend: Spot;
  age: number;
  life: number;
  size: number;
  land(): void;
}
interface Label {
  text: string;
  color: string;
  x: number;
  y: number;
  /** Which way it goes: up for a gain, down for a loss, 0 to stay. */
  way: number;
  age: number;
}
interface Fleck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color: string;
}

export const GAIN = '#4c7028';
export const LOSS = '#b93c28';
const PAPER = '#fbf1d9';
/** Above this many in the air, more would only be noise. */
const CROWD = 26;
const LABEL_S = 1.15;

export class Effects {
  /** No flights, only numbers: for low graphics and for those who want less motion. */
  calm = false;
  private readonly c: Ctx;
  private w = 1;
  private h = 1;
  private dpr = 1;
  private flights: Flight[] = [];
  private labels: Label[] = [];
  private flecks: Fleck[] = [];
  private dirty = false;
  private readonly icons = new Map<IconId, HTMLImageElement>();

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d') as Ctx;
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
  }

  /** Sends `count` pictures over; `land` is told which share of the whole each brings. */
  fly(
    icon: IconId,
    from: Spot | null,
    to: Spot | null,
    count: number,
    land: (share: number) => void,
  ) {
    if (this.calm || !from || !to || this.flights.length + count > CROWD) {
      land(1);
      return;
    }
    const far = Math.hypot(to.x - from.x, to.y - from.y);
    for (let i = 0; i < count; i++) {
      const spread = count > 1 ? 16 : 0;
      this.flights.push({
        icon,
        from: {
          x: from.x + (Math.random() - 0.5) * spread * 2,
          y: from.y + (Math.random() - 0.5) * spread,
        },
        to,
        bend: { x: (Math.random() - 0.5) * 50, y: -30 - far * 0.18 - Math.random() * 24 },
        age: -i * 0.07,
        life: 0.5 + Math.min(0.35, far / 1600),
        size: 26,
        land: () => land(1 / count),
      });
    }
  }

  /** A number that rises from a place, falls from it, or stays there. */
  label(at: Spot | null, text: string, color: string, still = false) {
    if (!at) return;
    const near = still
      ? 0
      : this.labels.filter((l) => l.way && Math.abs(l.x - at.x) < 26 && l.age < 0.35).length;
    if (this.labels.length > 14) this.labels.shift();
    this.labels.push({
      text,
      color,
      x: at.x,
      y: at.y + near * 15,
      way: still ? 0 : color === LOSS ? 1 : -1,
      age: 0,
    });
  }

  /** Gold flecks bursting from a place. */
  spark(at: Spot | null, n = 18) {
    if (!at || this.calm) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const speed = 70 + Math.random() * 110;
      this.flecks.push({
        x: at.x + Math.cos(a) * 22,
        y: at.y + Math.sin(a) * 22,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 40,
        age: 0,
        life: 0.5 + Math.random() * 0.4,
        size: 3 + Math.random() * 3.5,
        color: ['#e3a62c', '#f0cf72', '#8fb35a', '#b93c28'][i % 4] as string,
      });
    }
  }

  /** Drops all that is under way; what flew has landed. */
  clear() {
    for (const flight of this.flights) flight.land();
    this.flights = [];
    this.labels = [];
    this.flecks = [];
  }

  step(dt: number) {
    if (!this.flights.length && !this.labels.length && !this.flecks.length) {
      if (this.dirty) this.c.clearRect(0, 0, this.canvas.width, this.canvas.height);
      this.dirty = false;
      return;
    }
    this.dirty = true;
    const { c } = this;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, this.w, this.h);
    this.drawFlecks(dt);
    this.drawFlights(dt);
    this.drawLabels(dt);
  }

  private drawFlights(dt: number) {
    const { c } = this;
    const landed: Flight[] = [];
    for (const f of this.flights) {
      f.age += dt;
      if (f.age < 0) continue;
      const t = Math.min(1, f.age / f.life);
      if (t >= 1) {
        landed.push(f);
        continue;
      }
      const e = t * t * (1.9 - 0.9 * t);
      const mid = { x: (f.from.x + f.to.x) / 2 + f.bend.x, y: (f.from.y + f.to.y) / 2 + f.bend.y };
      const at = (a: number, b: number, z: number) =>
        (1 - e) ** 2 * a + 2 * (1 - e) * e * b + e * e * z;
      const size = f.size * (t < 0.2 ? 0.5 + t * 3 : 1.1 - (t - 0.2) * 0.45);
      const image = this.image(f.icon);
      if (image)
        c.drawImage(
          image,
          at(f.from.x, mid.x, f.to.x) - size / 2,
          at(f.from.y, mid.y, f.to.y) - size / 2,
          size,
          size,
        );
    }
    if (!landed.length) return;
    this.flights = this.flights.filter((f) => !landed.includes(f));
    for (const f of landed) f.land();
  }

  private drawLabels(dt: number) {
    const { c } = this;
    c.font = '800 16px "Alegreya Sans", sans-serif';
    c.textBaseline = 'middle';
    c.textAlign = 'center';
    c.lineJoin = 'round';
    for (const l of this.labels) {
      l.age += dt;
      const t = Math.min(1, l.age / LABEL_S);
      const go = this.calm ? 0 : 14 * (1 - (1 - t) ** 2) * l.way;
      c.globalAlpha = Math.min(1, (1 - t) * 3);
      c.lineWidth = 4.5;
      c.strokeStyle = PAPER;
      const x = Math.max(24, Math.min(this.w - 24, l.x));
      if (!l.way) {
        const wide = c.measureText(l.text).width + 6;
        c.fillStyle = PAPER;
        c.fillRect(x - wide / 2, l.y - 9, wide, 18);
      }
      c.strokeText(l.text, x, l.y + go);
      c.fillStyle = l.color;
      c.fillText(l.text, x, l.y + go);
    }
    c.globalAlpha = 1;
    this.labels = this.labels.filter((l) => l.age < LABEL_S);
  }

  private drawFlecks(dt: number) {
    const { c } = this;
    c.lineWidth = 1.2;
    c.strokeStyle = INK;
    for (const f of this.flecks) {
      f.age += dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += 260 * dt;
      c.globalAlpha = Math.max(0, Math.min(1, (1 - f.age / f.life) * 2.5));
      c.beginPath();
      c.ellipse(f.x, f.y, f.size, f.size * 0.6, f.age * 6, 0, 7);
      c.fillStyle = f.color;
      c.fill();
      c.stroke();
    }
    c.globalAlpha = 1;
    this.flecks = this.flecks.filter((f) => f.age < f.life);
  }

  private image(id: IconId): HTMLImageElement | null {
    let image = this.icons.get(id);
    if (!image) {
      image = new Image();
      image.src = iconUrl(id);
      this.icons.set(id, image);
    }
    return image.complete && image.naturalWidth ? image : null;
  }
}
