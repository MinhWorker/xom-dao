/** The tray and its tiles. A swipe is one `Show` that ends on the board it made; nothing is drawn while nothing moves. */
import type { Board, Event, Slide } from '../server/game/model.js';
import { dustOf, paintTile, paintTray } from './art.js';
import { cellSpot, type Layout } from './layout.js';

/** Seconds: a tile's slide, a new tile's bump and a new tile's growth. */
const SLIDE = 0.11;
const BUMP = 0.17;
const GROW = 0.15;
const FADE = 0.16;
const NUDGE = 0.16;

type Show =
  | { kind: 'swipe'; slides: Slide[]; merged: number[]; born: number; dusted: boolean }
  | { kind: 'fade'; from: Board }
  | { kind: 'deal' }
  | { kind: 'nudge'; dx: number; dy: number };

interface Fleck {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  turn: number;
  spin: number;
  age: number;
  life: number;
  tone: string;
}

const WAYS = { U: [0, -1], R: [1, 0], D: [0, 1], L: [-1, 0] } as const;
const ease = (t: number) => 1 - (1 - Math.min(1, t)) ** 3;
/** From 0 to 1, a little past it on the way. */
const spring = (t: number) => {
  const k = Math.min(1, Math.max(0, t)) - 1;
  return 1 + 2.4 * k ** 3 + 1.4 * k ** 2;
};

export class BoardView {
  private readonly ctx: CanvasRenderingContext2D;
  private layout: Layout | null = null;
  private ratio = 1;
  private tray: HTMLCanvasElement | null = null;
  private readonly tiles = new Map<number, HTMLCanvasElement>();
  private board: Board = [];
  private show: Show | null = null;
  private time = 0;
  private flecks: Fleck[] = [];
  private dirty = true;
  private low = false;
  /** Room around the tray for what flies off it. */
  private margin = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  }

  setGraphics(low: boolean) {
    this.low = low;
    if (low) this.flecks = [];
    if (this.layout) this.resize(this.layout);
  }

  resize(layout: Layout) {
    this.layout = layout;
    this.ratio = Math.min(window.devicePixelRatio || 1, this.low ? 1.25 : 2.5);
    this.margin = layout.tall ? Math.min(layout.cell / 2, layout.tray.x) : layout.cell / 2;
    const side = layout.tray.w + 2 * this.margin;
    this.canvas.width = this.canvas.height = Math.ceil(side * this.ratio);
    Object.assign(this.canvas.style, {
      left: `${layout.tray.x - this.margin}px`,
      top: `${layout.tray.y - this.margin}px`,
      width: `${side}px`,
      height: `${side}px`,
    });
    this.tray = paintTray(layout, this.ratio);
    this.tiles.clear();
    this.dirty = true;
  }

  /** Puts a board on the tray: dealt out, faded over, or at once. */
  set(board: Board, how: 'deal' | 'fade' | 'still') {
    const from = this.board;
    this.board = [...board];
    this.start(how === 'deal' ? { kind: 'deal' } : how === 'fade' ? { kind: 'fade', from } : null);
  }

  play(event: Extract<Event, { kind: 'swipe' }>, board: Board) {
    this.board = [...board];
    const { slides, merged, born } = event;
    this.start({ kind: 'swipe', slides, merged, born, dusted: false });
  }

  nudge(dir: keyof typeof WAYS) {
    if (this.show) return;
    const [dx, dy] = WAYS[dir];
    this.start({ kind: 'nudge', dx, dy });
  }

  private start(show: Show | null) {
    this.show = show;
    this.time = 0;
    this.dirty = true;
  }

  /** Gold dust over a cell; more of it for a higher tile. */
  burst(cell: number, tile: number, strength = 1) {
    if (this.low || !this.layout) return;
    const { x, y } = cellSpot(this.layout, cell);
    const { cell: side } = this.layout;
    const many = Math.round(Math.min(46, 3 + tile * 2.6) * strength);
    for (let i = 0; i < many; i++) {
      const turn = Math.random() * Math.PI * 2;
      const speed = side * (1.1 + Math.random() * 2.1);
      this.flecks.push({
        x: x + side / 2 + Math.cos(turn) * side * 0.42,
        y: y + side / 2 + Math.sin(turn) * side * 0.42,
        vx: Math.cos(turn) * speed,
        vy: Math.sin(turn) * speed,
        size: side * (0.02 + Math.random() * 0.045),
        turn,
        spin: (Math.random() - 0.5) * 14,
        age: 0,
        life: 0.35 + Math.random() * 0.45,
        tone: dustOf(tile),
      });
    }
  }

  draw(dt: number) {
    if (!this.layout || !this.tray || !(this.dirty || this.show || this.flecks.length)) return;
    this.dirty = false;
    this.time += dt;
    const { ctx, layout, margin, ratio } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(ratio, 0, 0, ratio, margin * ratio, margin * ratio);
    ctx.drawImage(this.tray, 0, 0, layout.tray.w, layout.tray.w);
    if (this.drawShow()) this.show = null;
    this.drawFlecks(dt);
  }

  /** Draws the tiles; returns whether what was playing has ended. */
  private drawShow(): boolean {
    const { show, time, board } = this;
    const all = (each: (tile: number, cell: number) => void) =>
      board.forEach((tile, cell) => {
        if (tile) each(tile, cell);
      });
    if (!show) {
      all((tile, cell) => this.tile(tile, cell));
      return true;
    }
    switch (show.kind) {
      case 'deal':
        all((tile, cell) => this.tile(tile, cell, { scale: spring(time / GROW) }));
        return time >= GROW;
      case 'fade': {
        const k = Math.min(1, time / FADE);
        show.from.forEach((tile, cell) => {
          if (tile && tile !== board[cell]) this.tile(tile, cell, { alpha: 1 - k });
        });
        all((tile, cell) => this.tile(tile, cell, { alpha: tile === show.from[cell] ? 1 : k }));
        return k >= 1;
      }
      case 'nudge': {
        const far = Math.sin(Math.min(1, time / NUDGE) * Math.PI) * this.gap;
        all((tile, cell) => this.tile(tile, cell, { dx: show.dx * far, dy: show.dy * far }));
        return time >= NUDGE;
      }
      case 'swipe': {
        if (time < SLIDE) {
          const k = ease(time / SLIDE);
          const still = show.slides.filter(({ from, to }) => from === to);
          const going = show.slides.filter(({ from, to }) => from !== to);
          for (const { from, to, tile } of [...still, ...going]) {
            const a = this.spot(from);
            const b = this.spot(to);
            this.tile(tile, to, { dx: (a.x - b.x) * (1 - k), dy: (a.y - b.y) * (1 - k) });
          }
          return false;
        }
        if (!show.dusted) {
          show.dusted = true;
          for (const cell of show.merged) this.burst(cell, board[cell] ?? 0);
        }
        const since = time - SLIDE;
        const bump = 1 + 0.13 * Math.sin(Math.min(1, since / BUMP) * Math.PI);
        all((tile, cell) => {
          if (cell === show.born) this.tile(tile, cell, { scale: spring(since / GROW) });
          else if (!show.merged.includes(cell)) this.tile(tile, cell);
        });
        for (const cell of show.merged) this.tile(board[cell] ?? 0, cell, { scale: bump });
        return since >= Math.max(BUMP, GROW);
      }
    }
  }

  private get gap() {
    return (this.layout?.gap ?? 0) * 0.9;
  }

  private spot(cell: number) {
    return this.layout ? cellSpot(this.layout, cell) : { x: 0, y: 0 };
  }

  private tile(
    tile: number,
    cell: number,
    {
      dx = 0,
      dy = 0,
      scale = 1,
      alpha = 1,
    }: Partial<Record<'dx' | 'dy' | 'scale' | 'alpha', number>> = {},
  ) {
    const side = this.layout?.cell ?? 0;
    if (scale <= 0 || alpha <= 0) return;
    let picture = this.tiles.get(tile);
    if (!picture) {
      picture = paintTile(tile, Math.round(side * this.ratio));
      this.tiles.set(tile, picture);
    }
    const { x, y } = this.spot(cell);
    const size = side * scale;
    this.ctx.globalAlpha = alpha;
    this.ctx.drawImage(picture, x + dx + (side - size) / 2, y + dy + (side - size) / 2, size, size);
    this.ctx.globalAlpha = 1;
  }

  private drawFlecks(dt: number) {
    const { ctx } = this;
    for (const fleck of this.flecks) {
      fleck.age += dt;
      const drag = Math.max(0, 1 - 4.2 * dt);
      fleck.vx *= drag;
      fleck.vy = fleck.vy * drag + (this.layout?.cell ?? 0) * 2.2 * dt;
      fleck.x += fleck.vx * dt;
      fleck.y += fleck.vy * dt;
      fleck.turn += fleck.spin * dt;
      const left = 1 - fleck.age / fleck.life;
      if (left <= 0) continue;
      ctx.save();
      ctx.translate(fleck.x, fleck.y);
      ctx.rotate(fleck.turn);
      ctx.globalAlpha = Math.min(1, left * 1.8);
      ctx.fillStyle = fleck.tone;
      // A flake flutters: it narrows as it turns.
      const thin = 0.35 + 0.65 * Math.abs(Math.cos(fleck.turn * 1.7));
      ctx.fillRect(-fleck.size / 2, (-fleck.size * thin) / 2, fleck.size, fleck.size * thin);
      ctx.restore();
    }
    if (this.flecks.length) this.dirty = true;
    this.flecks = this.flecks.filter(({ age, life }) => age < life);
  }
}
