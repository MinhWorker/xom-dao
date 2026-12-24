/**
 * The river with its boats, on one canvas. The river itself and the poles are painted once per level and
 * window size; over them go the boats as sprites, moved by glides that end, and what passes by: ropes,
 * boats that leave, splashes and words. The rules are ahead of the picture: a pair is gone from them at the tap,
 * and leaves on screen as a `Leaving` while the others already drift.
 */
import { lanesOf } from '../server/game/current.js';
import { type Level, levelAt } from '../server/game/levels.js';
import {
  type Event,
  type Input,
  MARK,
  POLE,
  type Point,
  type State,
  WEED,
} from '../server/game/model.js';
import { besides, flowOf, linkOf } from '../server/game/rules.js';
import { type Layout, layoutOf, ropeOf, spotOf } from './layout.js';
import { lookOf } from './looks.js';
import { along, clamp, easeIn, easeOut, type Glide, glideAt, lengthOf, part } from './motion.js';
import { river } from './river.js';
import { type Ctx, makeSprites, SEAT, type Sprites, sheet } from './sprites.js';

export interface SceneDeps {
  act(input: Input): void;
  /** A tile is picked or put back, or finds no way to its twin. */
  sound(name: 'pick' | 'no'): void;
}

interface Boat {
  glide: Glide;
  /** Shakes from here on. */
  shake: number;
  hop: number;
  blink: number;
}

/** A tile the rules have let go. */
interface Leaving {
  tile: number;
  from: Point;
  /** The way to its twin, or none for one a horn called. */
  path: Point[] | null;
  start: number;
}

interface Rope {
  path: Point[];
  start: number;
}

interface Bit {
  look: 'drop' | 'leaf' | 'coin' | 'petal' | 'hat' | 'ring';
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Pull downwards. */
  g: number;
  turn: number;
  spin: number;
  size: number;
  start: number;
  seconds: number;
  tint: string;
}

interface Word {
  text: string;
  x: number;
  y: number;
  size: number;
  start: number;
  seconds: number;
  tint: string;
}

/** A streak of light that the current carries. */
interface Streak {
  x: number;
  y: number;
  life: number;
  long: number;
}

/** Seconds: the rope is thrown, then both boats run along it to the middle. */
const THROW = 0.11;
const PULL = 0.26;
const DRIFT_WAIT = 0.13;
const HERD_STEP = 0.05;

const TAU = Math.PI * 2;

export class RiverView {
  layout: Layout;
  private readonly g: Ctx;
  private w = 1;
  private h = 1;
  private px = 1;
  private low = false;
  private state: State | null = null;
  private level: Level = levelAt(0);
  private back: HTMLCanvasElement | null = null;
  private sprites: Sprites | null = null;
  private boats = new Map<number, Boat>();
  private leaving: Leaving[] = [];
  private ropes: Rope[] = [];
  private bits: Bit[] = [];
  private words: Word[] = [];
  private streaks: Streak[] = [];
  /** By cell: where the current takes a streak. */
  private field: Point[] = [];
  private picked: number | null = null;
  private tip: Point[] | null = null;
  private clock = 0;
  private busyUntil = 0;
  private idle = 0;
  private wink = 0;
  private dirty = true;
  private hidden = false;
  /** Events come while the rules are still at it: the boats set off at the next frame. */
  private due: { wait: number; whirl: boolean } | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly deps: SceneDeps,
  ) {
    this.g = canvas.getContext('2d', { alpha: false }) as Ctx;
    this.layout = layoutOf(800, 600, this.level.w, this.level.h);
    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointerup', (e) => this.up(e));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** The level of `state` is on screen from now on; when `fresh` its boats row in. */
  show(state: State, fresh: boolean) {
    this.state = state;
    this.level = levelAt(state.level);
    this.boats.clear();
    this.leaving = [];
    this.ropes = [];
    this.bits = [];
    this.words = [];
    this.picked = null;
    this.tip = null;
    this.due = null;
    this.fit();
    this.steer();
    const middle: Point = [(this.level.w - 1) / 2, (this.level.h - 1) / 2];
    state.cells.forEach((tile, cell) => {
      if (tile < 0) return;
      const to = this.pointOf(cell);
      const far = Math.hypot(to[0] - middle[0], to[1] - middle[1]);
      const away = this.level.w + this.level.h;
      const angle = Math.atan2(to[1] - middle[1], to[0] - middle[0]);
      const from: Point = [to[0] + Math.cos(angle) * away, to[1] + Math.sin(angle) * away];
      this.boats.set(tile, {
        glide: {
          from: fresh ? from : to,
          to,
          start: this.clock + (fresh ? far * 0.045 : 0),
          seconds: fresh ? 0.75 : 0.01,
          bow: 0,
        },
        shake: -9,
        hop: -9,
        blink: -9,
      });
    });
    this.keepBusy(fresh ? 1.6 : 0.1);
    this.showTip();
  }

  /** Nothing of the board shows while the game is paused. */
  hide(hidden: boolean) {
    this.hidden = hidden;
    this.dirty = true;
  }

  happen(event: Event, state: State) {
    this.state = state;
    this.dirty = true;
    switch (event.kind) {
      case 'open':
        this.show(state, true);
        return;
      case 'pair':
        this.leave(event);
        break;
      case 'weeds':
        for (const cell of event.cells) this.scatter(this.pointOf(cell), 'leaf', 9, 0.1);
        break;
      case 'hats':
        for (const tile of event.tiles) {
          const boat = this.boats.get(tile);
          if (!boat) continue;
          const [x, y] = glideAt(boat.glide, this.clock);
          this.bit('hat', x, y - 0.1, {
            vx: (Math.random() - 0.5) * 3,
            vy: -5,
            g: 7,
            spin: (Math.random() - 0.5) * 9,
            size: 1,
            seconds: 0.75,
          });
          boat.hop = this.clock;
        }
        break;
      case 'horn': {
        const boat = this.boats.get(event.tile);
        if (!boat) break;
        boat.hop = this.clock;
        const [x, y] = boat.glide.to;
        this.bit('ring', x, y, { size: 1.6, seconds: 0.6, tint: '#ffe27a' });
        break;
      }
      case 'turn':
        this.steer();
        break;
      case 'hint':
        this.picked = null;
        this.showTip();
        break;
      case 'mix':
        this.picked = null;
        this.tip = null;
        this.due = { wait: event.auto ? 0.45 : 0.05, whirl: true };
        return;
      case 'won':
        this.party();
        break;
      case 'lost':
        this.picked = null;
        break;
    }
    if (!state.tip) this.tip = null;
    this.due ??= { wait: DRIFT_WAIT, whirl: false };
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.fit();
  }

  setGraphics(low: boolean) {
    if (this.low === low) return;
    this.low = low;
    this.fit();
  }

  /** Where a cell is on the screen. */
  cellAt(cell: number) {
    return spotOf(this.layout, this.pointOf(cell));
  }

  private pointOf(cell: number): Point {
    return [cell % this.level.w, Math.floor(cell / this.level.w)];
  }

  private keepBusy(seconds: number) {
    this.busyUntil = Math.max(this.busyUntil, this.clock + seconds);
    this.dirty = true;
  }

  private fit() {
    const { level } = this;
    this.layout = layoutOf(this.w, this.h, level.w, level.h);
    this.px = Math.min(this.low ? 1.25 : 2, window.devicePixelRatio || 1);
    const { px } = this;
    this.canvas.width = Math.round(this.w * px);
    this.canvas.height = Math.round(this.h * px);
    if (!this.state) return;
    const { board, cell, hud } = this.layout;
    const look = lookOf(level.market);
    this.sprites = makeSprites(cell * px, look);
    const [back, g] = sheet(this.canvas.width, this.canvas.height);
    g.scale(px, px);
    const ring = cell * 0.5;
    const clear = [
      { x: board.x - ring, y: board.y - ring, w: board.w + ring * 2, h: board.h + ring * 2 },
      ...hud,
    ];
    river(g, this.w, this.h, level.market, Math.max(40, cell), clear, this.state.level + 1);
    this.back = back;
    this.dirty = true;
  }

  /** Reads off the lanes which way the water runs at each cell. */
  private steer() {
    const { state, level } = this;
    if (!state) return;
    this.field = [];
    for (const lane of lanesOf(flowOf(state), level.w, level.h))
      lane.forEach((cell, i) => {
        const [ax, ay] = this.pointOf(lane[Math.max(1, i)] ?? cell);
        const [bx, by] = this.pointOf(lane[Math.max(1, i) - 1] ?? cell);
        this.field[cell] = [bx - ax, by - ay];
      });
  }

  // --- What the rules did -------------------------------------------------------------------------

  /** Sends every boat to where the rules have it now. */
  private sync(state: State, wait: number, whirl: boolean) {
    state.cells.forEach((tile, cell) => {
      if (tile < 0) return;
      const boat = this.boats.get(tile);
      const to = this.pointOf(cell);
      if (!boat || (boat.glide.to[0] === to[0] && boat.glide.to[1] === to[1])) return;
      const from = glideAt(boat.glide, this.clock);
      const far = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const seconds = whirl ? 0.65 : 0.24 + Math.min(far, 8) * 0.045;
      boat.glide = {
        from,
        to,
        start: this.clock + wait + (whirl ? Math.random() * 0.12 : 0),
        seconds,
        bow: whirl ? 0.35 : 0,
      };
      this.keepBusy(wait + seconds + 0.2);
    });
  }

  private leave(event: Extract<Event, { kind: 'pair' }>) {
    const { a, b, herd, coins, combo } = event;
    const { w, h } = this.level;
    const path = event.path.map((p) => ropeOf(p, w, h));
    // The rules ran on; the picture's boats may still be on their way to where the rope starts.
    this.ropes.push({ path, start: this.clock });
    const middle = along(path, lengthOf(path) / 2);
    for (const [tile, way] of [
      [a, path],
      [b, [...path].reverse()],
    ] as const) {
      this.boats.delete(tile);
      this.leaving.push({ tile, from: way[0] as Point, path: way, start: this.clock });
    }
    herd.forEach((tile, i) => {
      const boat = this.boats.get(tile);
      if (!boat) return;
      const from = glideAt(boat.glide, this.clock);
      this.boats.delete(tile);
      this.leaving.push({ tile, from, path: null, start: this.clock + 0.2 + i * HERD_STEP });
    });
    if (herd.length)
      this.bit('ring', ...middle, { size: 9, seconds: 0.8, tint: '#ffe27a', wait: THROW + PULL });
    this.picked = null;
    this.say(`+${coins}`, middle, 0.36 + Math.min(combo, 15) * 0.012, '#ffe27a', THROW + PULL);
    this.keepBusy(1.4 + herd.length * HERD_STEP);
  }

  private showTip() {
    const { state, level } = this;
    this.tip = null;
    if (!state?.tip) return;
    const path = linkOf(state, ...state.tip);
    if (path) this.tip = path.map((p) => ropeOf(p, level.w, level.h));
    this.dirty = true;
  }

  /** Apricot petals over the empty river. */
  private party() {
    const { w, h } = this.level;
    for (let i = 0; i < (this.low ? 26 : 80); i++)
      this.bit('petal', Math.random() * (w + 4) - 2, Math.random() * (h + 1) - 1 - h * 0.6, {
        vx: (Math.random() - 0.5) * 1.6,
        vy: 1.2 + Math.random() * 2.2,
        spin: (Math.random() - 0.5) * 6,
        size: 0.14 + Math.random() * 0.12,
        seconds: 2.6 + Math.random() * 1.4,
        tint: ['#ffd23c', '#ffe98a', '#ff9ec2'][i % 3] as string,
        wait: 0.2 + Math.random() * 1.2,
      });
  }

  private bit(
    look: Bit['look'],
    x: number,
    y: number,
    { wait = 0, ...more }: Partial<Bit> & { wait?: number },
  ) {
    this.bits.push({
      look,
      x,
      y,
      vx: 0,
      vy: 0,
      g: 0,
      turn: Math.random() * TAU,
      spin: 0,
      size: 0.1,
      tint: '#fff',
      seconds: 0.6,
      ...more,
      start: this.clock + wait,
    });
    this.keepBusy(wait + (more.seconds ?? 0.6) + 0.1);
  }

  private scatter([x, y]: Point, look: 'drop' | 'leaf' | 'coin', n: number, wait = 0) {
    for (let i = 0; i < (this.low ? n / 2 : n); i++) {
      const a = Math.random() * TAU;
      const v = 1.6 + Math.random() * 2.6;
      this.bit(look, x + Math.cos(a) * 0.15, y + Math.sin(a) * 0.12, {
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v * 0.7 - 2.2,
        g: look === 'leaf' ? 3 : 11,
        spin: (Math.random() - 0.5) * 10,
        size: look === 'coin' ? 0.13 : look === 'leaf' ? 0.55 : 0.05 + Math.random() * 0.05,
        seconds: 0.45 + Math.random() * 0.3,
        tint: lookOf(this.level.market).glint,
        wait,
      });
    }
  }

  say(text: string, [x, y]: Point, size: number, tint: string, wait = 0, seconds = 0.8) {
    this.words.push({ text, x, y, size, tint, start: this.clock + wait, seconds });
    this.keepBusy(wait + seconds + 0.1);
  }

  /** Words over the middle of the board. */
  shout(text: string) {
    const { w, h } = this.level;
    this.say(text, [(w - 1) / 2, (h - 1) / 2], 0.95, '#fff3cf', 0.3, 1.15);
  }

  // --- The hand -----------------------------------------------------------------------------------

  /** The tile or thing whose picture is under a point of the screen: its cell, or -1. */
  private pick(x: number, y: number): number {
    const { state } = this;
    if (!state) return -1;
    let best = -1;
    let least = 0.62;
    state.cells.forEach((what, cell) => {
      if (what < 0 && what !== WEED) return;
      const boat = what >= 0 ? this.boats.get(what) : null;
      const at = spotOf(this.layout, boat ? glideAt(boat.glide, this.clock) : this.pointOf(cell));
      const off = Math.max(Math.abs(x - at.x), Math.abs(y - at.y)) / this.layout.cell;
      if (off < least) {
        least = off;
        best = cell;
      }
    });
    return best;
  }

  private down(e: PointerEvent) {
    if (!e.isPrimary || e.button > 0) return;
    this.choose(this.pick(e.clientX, e.clientY));
  }

  /** A press that ends on another boat is a rope drawn from one to the other. */
  private up(e: PointerEvent) {
    const { state } = this;
    if (!state || this.picked === null || !e.isPrimary) return;
    const cell = this.pick(e.clientX, e.clientY);
    const tile = state.cells[cell] ?? -1;
    if (tile >= 0 && tile !== this.picked && state.kinds[tile] === state.kinds[this.picked])
      this.choose(cell);
  }

  private choose(cell: number) {
    const { state } = this;
    if (!state || state.phase !== 'play' || this.hidden) return;
    this.dirty = true;
    const tile = state.cells[cell] ?? -1;
    if (tile < 0 || state.hats[tile]) {
      this.picked = null;
      if (cell < 0) return;
      // Something in the way: the boats that could free it answer.
      this.deps.sound('no');
      if (tile >= 0) this.shake(tile);
      for (const near of besides(this.level, cell)) {
        const boat = this.boats.get(state.cells[near] ?? -1);
        if (boat && !state.hats[state.cells[near] as number]) boat.hop = this.clock;
      }
      this.keepBusy(0.5);
      return;
    }
    const first = this.picked;
    if (first === tile) {
      this.picked = null;
      this.deps.sound('pick');
      return;
    }
    if (first === null || state.kinds[first] !== state.kinds[tile]) {
      this.picked = tile;
      this.deps.sound('pick');
      return;
    }
    const from = state.cells.indexOf(first);
    if (linkOf(state, from, cell)) {
      this.picked = null;
      this.deps.act({ act: 'pair', a: from, b: cell });
      return;
    }
    this.shake(first);
    this.shake(tile);
    this.deps.sound('no');
  }

  private shake(tile: number) {
    const boat = this.boats.get(tile);
    if (boat) boat.shake = this.clock;
    this.keepBusy(0.45);
  }

  // --- Drawing ------------------------------------------------------------------------------------

  draw(dt: number) {
    this.clock += dt;
    const { state } = this;
    if (!state || !this.back || !this.sprites) return;
    if (this.due) {
      this.sync(state, this.due.wait, this.due.whirl);
      this.due = null;
    }
    const busy =
      this.clock < this.busyUntil || this.picked !== null || this.tip !== null || this.dirty;
    if (!busy) {
      // At rest only the water moves, at half the pace.
      if (this.low) return;
      this.idle += dt;
      if (this.idle < 0.03) return;
    }
    const passed = busy ? dt + this.idle : this.idle;
    this.idle = 0;
    this.dirty = false;
    const { g, px } = this;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.drawImage(this.back, 0, 0);
    if (this.hidden) return;
    g.setTransform(px, 0, 0, px, 0, 0);
    if (!this.low) this.drawStreaks(passed);
    this.drawBoats(state);
    if (this.tip) this.drawTip(this.tip);
    this.drawRopes();
    this.drawLeaving(state);
    this.drawBits(passed);
    this.drawWords();
  }

  private drawStreaks(dt: number) {
    const { g, layout, level } = this;
    const { cell } = layout;
    const still = !this.field.length;
    const wanted = still ? 8 : Math.round((level.w * level.h) / 3.2);
    while (this.streaks.length > wanted) this.streaks.pop();
    while (this.streaks.length < wanted)
      this.streaks.push({
        x: Math.random() * level.w - 0.5,
        y: Math.random() * level.h - 0.5,
        life: Math.random(),
        long: 0.25 + Math.random() * 0.45,
      });
    g.strokeStyle = lookOf(level.market).glint;
    g.lineCap = 'round';
    g.lineWidth = Math.max(1.2, cell * 0.045);
    for (const s of this.streaks) {
      const at = Math.round(s.y) * level.w + Math.round(s.x);
      const [vx, vy] = this.field[at] ?? [0.12, 0];
      s.life += dt / 1.7;
      s.x += vx * dt * 1.5;
      s.y += vy * dt * 1.5;
      if (s.life >= 1) {
        s.life = 0;
        s.x = Math.random() * level.w - 0.5;
        s.y = Math.random() * level.h - 0.5;
        continue;
      }
      const a = spotOf(layout, [s.x, s.y]);
      const b = spotOf(layout, [s.x - vx * s.long, s.y - vy * s.long]);
      const sway = Math.sin(s.life * 9 + s.long * 20) * cell * 0.05;
      g.globalAlpha = Math.sin(Math.PI * s.life) * 0.62;
      g.beginPath();
      g.moveTo(a.x, a.y);
      g.quadraticCurveTo(
        (a.x + b.x) / 2 + (vy ? sway : 0),
        (a.y + b.y) / 2 + (vx ? sway : 0),
        b.x,
        b.y,
      );
      g.stroke();
    }
    g.globalAlpha = 1;
  }

  /** Draws a sprite with its middle at a point of the screen. */
  private put(image: HTMLCanvasElement, x: number, y: number, turn = 0, sx = 1, sy = sx) {
    const { g, px } = this;
    const w = image.width / px;
    const h = image.height / px;
    if (!turn && sx === 1 && sy === 1) {
      g.drawImage(image, x - w / 2, y - h / 2, w, h);
      return;
    }
    g.save();
    g.translate(x, y);
    g.rotate(turn);
    g.scale(sx, sy);
    g.drawImage(image, -w / 2, -h / 2, w, h);
    g.restore();
  }

  private drawBoats(state: State) {
    const { layout, clock } = this;
    const sprites = this.sprites as Sprites;
    const { cell } = layout;
    if (!this.low && clock > this.wink) {
      // Now and then somebody looks around.
      this.wink = clock + 0.35 + Math.random() * 0.8;
      const all = [...this.boats.values()];
      const one = all[Math.floor(Math.random() * all.length)];
      if (one) one.blink = clock;
    }
    const items: { x: number; y: number; tile: number; cell: number }[] = [];
    state.cells.forEach((what, at) => {
      if (what === POLE || what === WEED)
        items.push({ ...spotOf(layout, this.pointOf(at)), tile: what, cell: at });
    });
    for (const [tile, boat] of this.boats) {
      if (clock < boat.glide.start && boat.glide.seconds === 0.75) continue;
      items.push({ ...spotOf(layout, glideAt(boat.glide, clock)), tile, cell: -1 });
    }
    items.sort((a, b) => a.y - b.y || a.x - b.x);
    for (const { x, y, tile, cell: at } of items) {
      if (tile === POLE) this.put(sprites.pole, x, y);
      else if (tile === WEED)
        this.put(sprites.weeds[(at * 7) % sprites.weeds.length] as HTMLCanvasElement, x, y);
      else if (tile !== this.picked) this.drawBoat(state, tile, x, y);
    }
    // What they carry goes over the boats beside them.
    for (const { x, y, tile } of items)
      if (tile >= 0 && tile !== this.picked) this.badge(state, tile, x, y);
    if (this.picked === null) return;
    const boat = this.boats.get(this.picked);
    if (!boat) {
      this.picked = null;
      return;
    }
    const { x, y } = spotOf(layout, glideAt(boat.glide, clock));
    const shake = this.shaking(boat);
    this.halo(x + shake, y - cell * 0.03, '#fff6cf');
    this.put(sprites.lit, x + shake, y - cell * 0.06, 0, 1.08);
    const kind = state.kinds[this.picked] ?? 0;
    const bounce = Math.abs(Math.sin(clock * 6.5));
    this.put(
      sprites.animal(kind),
      x + shake,
      y + (SEAT - 0.07 - bounce * 0.1) * cell,
      Math.sin(clock * 6.5) * 0.07,
      1.1 - bounce * 0.03,
      1.07 + bounce * 0.05,
    );
    this.badge(state, this.picked, x + shake, y - cell * 0.06);
  }

  private shaking({ shake }: Boat) {
    const t = this.clock - shake;
    return t < 0.4 ? Math.sin(t * 48) * (1 - t / 0.4) * this.layout.cell * 0.1 : 0;
  }

  private drawBoat(state: State, tile: number, x: number, y: number) {
    const { clock } = this;
    const sprites = this.sprites as Sprites;
    const boat = this.boats.get(tile) as Boat;
    const { cell } = this.layout;
    const kind = state.kinds[tile] ?? 0;
    const left = x + this.shaking(boat);
    const hop = clock - boat.hop;
    const { glide } = boat;
    const under = clock > glide.start && clock < glide.start + glide.seconds;
    // A boat under way leans into the current.
    const lean = under ? Math.sin(((clock - glide.start) / glide.seconds) * Math.PI) * 0.06 : 0;
    const turn = lean * Math.sign(glide.to[0] - glide.from[0] || glide.to[1] - glide.from[1]);
    if (state.hats[tile]) {
      this.put(sprites.boat, left, y, turn);
      this.put(sprites.hat, left, y, turn);
      return;
    }
    if (hop < 0.36) {
      const up = Math.sin((hop / 0.36) * Math.PI);
      this.put(sprites.boat, left, y);
      this.put(
        sprites.animal(kind),
        left,
        y + (SEAT - up * 0.2) * cell,
        0,
        1 - up * 0.05,
        1 + up * 0.1,
      );
    } else this.put(sprites.tile(kind, clock - boat.blink < 0.16), left, y, turn);
  }

  /** What a boat carries, at its corner. */
  private badge(state: State, tile: number, x: number, y: number) {
    const mark = state.marks[tile];
    if (!mark || state.hats[tile]) return;
    const sprites = this.sprites as Sprites;
    const { cell } = this.layout;
    const pulse = mark === MARK.horn && !this.low ? 1 + Math.sin(this.clock * 7) * 0.08 : 1;
    const turn = mark === MARK.sun && !this.low ? this.clock * 0.6 : 0;
    this.put(
      mark === MARK.sun ? sprites.sun : sprites.horn,
      x + cell * 0.29,
      y - cell * 0.31,
      turn,
      mark === MARK.horn ? pulse * 0.78 : 1.05,
    );
  }

  private halo(x: number, y: number, tint: string) {
    const { g } = this;
    const { cell } = this.layout;
    g.strokeStyle = tint;
    g.lineWidth = cell * 0.09;
    g.beginPath();
    g.roundRect(x - cell * 0.51, y - cell * 0.55, cell * 1.02, cell * 1.06, cell * 0.22);
    g.stroke();
  }

  private trace(path: readonly Point[]) {
    const { g } = this;
    const { cell } = this.layout;
    const spots = path.map((p) => spotOf(this.layout, p));
    g.beginPath();
    spots.forEach((p, i) => {
      const next = spots[i + 1];
      if (!i) g.moveTo(p.x, p.y);
      else if (next) g.arcTo(p.x, p.y, next.x, next.y, cell * 0.22);
      else g.lineTo(p.x, p.y);
    });
  }

  private rope(path: readonly Point[], alpha = 1) {
    const { g } = this;
    const { cell } = this.layout;
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.globalAlpha = alpha;
    this.trace(path);
    g.strokeStyle = '#2b1712';
    g.lineWidth = cell * 0.19;
    g.stroke();
    g.strokeStyle = '#ffd86b';
    g.lineWidth = cell * 0.12;
    g.stroke();
    g.lineCap = 'butt';
    g.setLineDash([cell * 0.05, cell * 0.09]);
    g.strokeStyle = '#c4832a';
    g.stroke();
    g.restore();
  }

  private drawRopes() {
    const { clock } = this;
    this.ropes = this.ropes.filter((r) => clock < r.start + THROW + PULL);
    for (const { path, start } of this.ropes) {
      const t = clock - start;
      const long = lengthOf(path);
      if (t < THROW) this.rope(part(path, 0, long * easeOut(t / THROW)));
      else {
        const e = easeIn(clamp((t - THROW) / PULL));
        this.rope(part(path, (long / 2) * e, long - (long / 2) * e));
      }
    }
  }

  private drawTip(path: readonly Point[]) {
    const { g, clock } = this;
    const { cell } = this.layout;
    const glow = 0.6 + Math.sin(clock * 6) * 0.4;
    for (const end of [path[0], path.at(-1)] as Point[]) {
      const { x, y } = spotOf(this.layout, end);
      g.globalAlpha = 0.5 + glow * 0.5;
      this.halo(x, y - cell * 0.01, '#ffe14d');
    }
    g.globalAlpha = 1;
    g.save();
    g.lineCap = 'round';
    this.trace(path);
    g.setLineDash([cell * 0.02, cell * 0.22]);
    g.lineDashOffset = -clock * cell * 0.9;
    g.strokeStyle = '#2b1712';
    g.lineWidth = cell * 0.17;
    g.stroke();
    g.strokeStyle = '#ffe14d';
    g.lineWidth = cell * 0.1;
    g.stroke();
    g.restore();
  }

  private drawLeaving(state: State) {
    const { clock } = this;
    const sprites = this.sprites as Sprites;
    const { cell } = this.layout;
    const still: Leaving[] = [];
    for (const one of this.leaving) {
      const t = clock - one.start;
      const kind = state.kinds[one.tile] ?? 0;
      if (one.path) {
        const e = easeIn(clamp((t - THROW) / PULL));
        const at = along(one.path, (lengthOf(one.path) / 2) * e);
        if (t >= THROW + PULL) {
          if (one.tile === state.kinds.length) continue;
          this.scatter(at, 'drop', 7);
          this.scatter(at, 'coin', 2);
          this.bit('ring', ...at, {
            size: 1.1,
            seconds: 0.4,
            tint: lookOf(this.level.market).glint,
          });
          continue;
        }
        const { x, y } = spotOf(this.layout, at);
        this.put(sprites.tile(kind, true), x, y, 0, 1.06);
      } else {
        const { x, y } = spotOf(this.layout, one.from);
        if (t < 0) this.put(sprites.tile(kind, true), x, y);
        else {
          const up = Math.sin(clamp(t / 0.34) * Math.PI);
          if (t >= 0.34) {
            this.scatter(one.from, 'drop', 6);
            this.scatter(one.from, 'coin', 1);
            continue;
          }
          const s = 1 + up * 0.22 - easeIn(t / 0.34) * 0.35;
          this.put(sprites.tile(kind, true), x, y - up * cell * 0.35, 0, s);
        }
      }
      still.push(one);
    }
    this.leaving = still;
  }

  private drawBits(dt: number) {
    const { g, clock, layout } = this;
    const sprites = this.sprites as Sprites;
    const { cell } = layout;
    const { tall } = layout;
    this.bits = this.bits.filter((b) => clock < b.start + b.seconds);
    for (const b of this.bits) {
      if (clock < b.start) continue;
      const t = (clock - b.start) / b.seconds;
      b.vy += b.g * dt;
      // They fly on the screen, not on the board, so that falling is down also when it is turned.
      b.x += (tall ? b.vy : b.vx) * dt;
      b.y += (tall ? b.vx : b.vy) * dt;
      b.turn += b.spin * dt;
      const { x, y } = spotOf(layout, [b.x, b.y]);
      g.globalAlpha = b.look === 'ring' ? (1 - t) * 0.8 : clamp((1 - t) * 2.5);
      switch (b.look) {
        case 'ring':
          g.strokeStyle = b.tint;
          g.lineWidth = cell * 0.09 * (1 - t) + 1;
          g.beginPath();
          g.arc(x, y, easeOut(t) * b.size * cell, 0, TAU);
          g.stroke();
          break;
        case 'drop':
          g.fillStyle = b.tint;
          g.beginPath();
          g.arc(x, y, b.size * cell, 0, TAU);
          g.fill();
          break;
        case 'coin':
          g.fillStyle = '#2b1712';
          g.beginPath();
          g.ellipse(
            x,
            y,
            cell * (b.size * Math.abs(Math.cos(b.turn)) + 0.03),
            cell * (b.size + 0.02),
            0,
            0,
            TAU,
          );
          g.fill();
          g.fillStyle = '#ffcf3a';
          g.beginPath();
          g.ellipse(
            x,
            y,
            cell * b.size * Math.abs(Math.cos(b.turn)),
            cell * b.size * 0.88,
            0,
            0,
            TAU,
          );
          g.fill();
          break;
        case 'petal':
          g.save();
          g.translate(x, y);
          g.rotate(b.turn);
          g.scale(1, 0.4 + Math.abs(Math.sin(b.turn * 1.7)) * 0.6);
          g.fillStyle = b.tint;
          g.beginPath();
          g.ellipse(0, 0, cell * b.size, cell * b.size * 0.72, 0, 0, TAU);
          g.fill();
          g.restore();
          break;
        case 'leaf':
          this.put(sprites.leaf, x, y, b.turn, b.size * 1.6);
          break;
        case 'hat':
          this.put(sprites.hat, x, y, b.turn, 1 + t * 0.35);
          break;
      }
    }
    g.globalAlpha = 1;
  }

  private drawWords() {
    const { g, clock, layout } = this;
    this.words = this.words.filter((w) => clock < w.start + w.seconds);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    for (const { text, x, y, size, start, seconds, tint } of this.words) {
      if (clock < start) continue;
      const t = (clock - start) / seconds;
      const at = spotOf(layout, [x, y]);
      let px =
        size *
        layout.cell *
        (t < 0.18 ? 0.5 + (t / 0.18) * 0.6 : 1.1 - Math.min(0.1, (t - 0.18) * 0.7));
      g.font = `400 ${px}px Bungee`;
      const wide = g.measureText(text).width;
      const room = this.w * 0.92;
      if (wide > room) {
        px *= room / wide;
        g.font = `400 ${px}px Bungee`;
      }
      const half = Math.min(wide, room) / 2 + 4;
      const cx = Math.max(half, Math.min(this.w - half, at.x));
      const cy = at.y - easeOut(t) * layout.cell * 0.55;
      g.globalAlpha = clamp((1 - t) * 3.5);
      g.strokeStyle = '#2b1712';
      g.lineWidth = px * 0.22;
      g.strokeText(text, cx, cy);
      g.fillStyle = tint;
      g.fillText(text, cx, cy);
    }
    g.globalAlpha = 1;
  }
}
