/** Steam, bubbles, sparks and smoke, on one canvas over the window. Nothing is drawn while none is about. */

interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds left, and in all. */
  left: number;
  life: number;
  size: number;
  grow: number;
  /** Pull downward (px/s²). */
  fall: number;
  colour: string;
  look: 'puff' | 'spark' | 'ring';
}

const MOST = 260;

export class Fx {
  low = false;
  private readonly g: CanvasRenderingContext2D;
  private bits: Bit[] = [];
  private readonly puffs = new Map<string, HTMLCanvasElement>();
  private dirty = false;
  private scale = 1;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.g = canvas.getContext('2d') as CanvasRenderingContext2D;
  }

  resize(w: number, h: number) {
    this.scale = Math.min(devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(w * this.scale);
    this.canvas.height = Math.round(h * this.scale);
  }

  clear() {
    this.bits = [];
  }

  private add(bit: Bit) {
    if (this.bits.length < (this.low ? MOST / 3 : MOST)) this.bits.push(bit);
  }

  /** One wisp off the pot. */
  steam(x: number, y: number, u: number, colour = '#ffffff', much = 1) {
    this.add({
      x: x + (Math.random() - 0.5) * 80 * u,
      y,
      vx: (Math.random() - 0.5) * 10 * u,
      vy: -(24 + Math.random() * 26) * u,
      left: 1.8,
      life: 1.8,
      size: (9 + Math.random() * 7) * u * much,
      grow: 15 * u,
      fall: 0,
      colour,
      look: 'puff',
    });
  }

  bubble(x: number, y: number, u: number, colour: string) {
    this.add({
      x: x + (Math.random() - 0.5) * 92 * u,
      y: y + (Math.random() - 0.5) * 12 * u,
      vx: 0,
      vy: -3 * u,
      left: 0.45,
      life: 0.45,
      size: 1.5 * u,
      grow: 9 * u,
      fall: 0,
      colour,
      look: 'ring',
    });
  }

  splash(x: number, y: number, u: number, colour: string, n = 9) {
    for (let i = 0; i < n; i++)
      this.add({
        x,
        y,
        vx: (Math.random() - 0.5) * 130 * u,
        vy: -(50 + Math.random() * 90) * u,
        left: 0.55,
        life: 0.55,
        size: (1.6 + Math.random() * 2) * u,
        grow: 0,
        fall: 380 * u,
        colour,
        look: 'spark',
      });
  }

  burst(x: number, y: number, u: number, colours: readonly string[], n: number, speed = 190) {
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const v = (0.3 + Math.random() * 0.7) * speed * u;
      this.add({
        x,
        y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - 50 * u,
        left: 0.7 + Math.random() * 0.6,
        life: 1.3,
        size: (1.8 + Math.random() * 2.6) * u,
        grow: 0,
        fall: 210 * u,
        colour: colours[i % colours.length] ?? '#fff',
        look: 'spark',
      });
    }
  }

  smoke(x: number, y: number, u: number, colour: string) {
    for (let i = 0; i < (this.low ? 6 : 16); i++)
      this.steam(x, y - Math.random() * 14 * u, u, colour, 1.7);
  }

  private puff(colour: string) {
    let sprite = this.puffs.get(colour);
    if (!sprite) {
      sprite = document.createElement('canvas');
      sprite.width = sprite.height = 64;
      const g = sprite.getContext('2d') as CanvasRenderingContext2D;
      const shade = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      shade.addColorStop(0, `${colour}aa`);
      shade.addColorStop(0.5, `${colour}55`);
      shade.addColorStop(1, `${colour}00`);
      g.fillStyle = shade;
      g.fillRect(0, 0, 64, 64);
      this.puffs.set(colour, sprite);
    }
    return sprite;
  }

  draw(dt: number) {
    if (!this.bits.length && !this.dirty) return;
    const { g } = this;
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.dirty = this.bits.length > 0;
    for (const b of this.bits) {
      b.left -= dt;
      b.vy += b.fall * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.size += b.grow * dt;
      const t = Math.max(0, b.left / b.life);
      if (!t) continue;
      if (b.look === 'puff') {
        g.globalAlpha = Math.min(1, (1 - t) * 5) * t * 0.7;
        g.drawImage(this.puff(b.colour), b.x - b.size, b.y - b.size, b.size * 2, b.size * 2);
      } else {
        g.globalAlpha = Math.min(1, t * 2);
        g.beginPath();
        g.arc(b.x, b.y, b.look === 'ring' ? b.size : b.size * (0.4 + 0.6 * t), 0, Math.PI * 2);
        if (b.look === 'ring') {
          g.strokeStyle = b.colour;
          g.lineWidth = 1.4;
          g.stroke();
        } else {
          g.fillStyle = b.colour;
          g.fill();
        }
      }
    }
    g.globalAlpha = 1;
    this.bits = this.bits.filter((b) => b.left > 0);
  }
}
