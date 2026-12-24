/**
 * Draws the island and whoever digs in it. The rules' state is only read: what moves by itself (the
 * camera, the ride down and up, the fragments) lives here.
 */

import { beastHp, isFull, speciesOf } from '../server/game/beasts.js';
import { K, toolOf } from '../server/game/content.js';
import { coreHp, HEART, island, layerAt, TOPS } from '../server/game/economy.js';
import { cellHp, xOf, yOf } from '../server/game/ground.js';
import type { Beast, Digger, Dive, Event, State } from '../server/game/model.js';
import { MIDDLE, WIDTH } from '../server/game/tuning.js';
import { beast, link } from './beasts.js';
import { bomb, core, digger, mole, rig } from './figures.js';
import { coins } from './format.js';
import { Fx } from './fx.js';
import { campLook, diveLook, type Layout, type Look, layoutOf } from './layout.js';
import { INK, SKIES, strataOf } from './looks.js';
import { alpha, box, type Ctx, canvas, hash, oval, placed, poly, stroke } from './paint.js';
import { Strips } from './strips.js';
import { paintSurface, SKY } from './surface.js';
import { CRYSTAL_COLOURS, chipColour } from './things.js';
import { shownAt } from './world.js';

/** The ride down and the ride up (s). */
export const RIDE = { down: 1.0, up: 1.25 };
/** The dark is drawn this many times smaller. */
const DIM = 8;
/** What glints in the dark, and in what colour. */
const GLINT: Record<number, string> = {
  [K.oreB]: '#ffffff',
  [K.gold]: '#ffe27a',
  [K.chest]: '#ffe27a',
  [K.relic]: '#fff6c8',
  [K.oil]: '#ffb08a',
  [K.pot]: '#ffd0a0',
  ...CRYSTAL_COLOURS,
};
/** What gives light of its own: how far, and the colour of its glow. */
const LIGHTS: Record<number, readonly [number, string]> = {
  [K.lava]: [1.7, '#ff7a2a'],
  [K.cyan]: [1.05, '#4fe3e8'],
  [K.pink]: [1.05, '#ff7ac2'],
  [K.lime]: [1.05, '#c8f25a'],
  [K.relic]: [1.3, '#ffe27a'],
  [K.gas]: [0.9, '#9be05a'],
};
const BLOOD = '#e0576a';
const smooth = (t: number) => t * t * (3 - 2 * t);
const mixed = (a: number, b: number, t: number) => a + (b - a) * t;

export class GroundView {
  layout: Layout;
  readonly fx = new Fx();
  private readonly ctx: Ctx;
  private readonly strips = new Strips();
  private readonly dark: HTMLCanvasElement;
  private readonly darkCtx: Ctx;
  private readonly hole: HTMLCanvasElement;
  private readonly glows = new Map<string, HTMLCanvasElement>();
  private surface: HTMLCanvasElement | null = null;
  private surfaceKey = '';
  private w = 1;
  private h = 1;
  private dpr = 1;
  /** A cell in device pixels. */
  private cell = 48;
  private look: Look = { cx: 0, cy: 0, ax: 0, ay: 0 };
  private time = 0;
  private shake = 0;
  private hit = 0;
  private walk = 0;
  private right = true;
  private struck = 0;
  private white = 0;
  /** Where the rope runs: the cells gone through, without the loops. */
  private trail: [number, number][] = [];
  /** Whether a beast last looked to the right. */
  private readonly sides = new WeakMap<Beast, boolean>();
  /** The ride under way: down to the dive, or up from the last one, whose ground stays in view. */
  private ride: { way: 'down' | 'up'; t: number; from: number } | null = null;
  private last: Dive | null = null;
  private low = false;
  /** The Hub's picture: no digger's rope, no shaking. */
  posed: Look | null = null;
  zoom = 1;

  constructor(private readonly el: HTMLCanvasElement) {
    const ctx = el.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('No 2D canvas');
    this.ctx = ctx;
    this.layout = layoutOf(innerWidth, innerHeight);
    [this.dark, this.darkCtx] = canvas(8, 8);
    this.hole = glow('#000000', 1);
  }

  setGraphics(low: boolean) {
    this.low = low;
    this.fx.amount = low ? 0.4 : 1;
    this.resize(innerWidth, innerHeight);
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.dpr = Math.min(this.low ? 1 : 2, devicePixelRatio || 1);
    this.layout = layoutOf(w, h);
    this.el.width = Math.round(w * this.dpr);
    this.el.height = Math.round(h * this.dpr);
    this.cell = Math.round(this.layout.cell * this.dpr * this.zoom);
    const side = Math.ceil(this.el.width / this.cell / 2) + 2;
    this.strips.resize(this.cell, side);
    this.dark.width = Math.ceil(this.el.width / DIM);
    this.dark.height = Math.ceil(this.el.height / DIM);
    this.surfaceKey = '';
  }

  /** A run is on screen anew. */
  reset(state: State) {
    this.fx.clear();
    this.ride = null;
    this.last = null;
    this.trail = state.dive ? [[state.dive.digger.x, state.dive.digger.y]] : [];
    this.strips.clear();
    this.look = this.wanted(state);
  }

  get riding() {
    return this.ride !== null;
  }

  /** A cell's middle in px of the window. */
  at(x: number, y: number) {
    const cell = this.cell / this.dpr;
    const { cx, cy, ax, ay } = this.look;
    return { x: ax + (x + 0.5 - cx) * cell, y: ay + (y + 0.5 - cy) * cell };
  }

  /** From the digger to a point of the window, in cells. */
  toward(state: State, px: number, py: number): [number, number] {
    const { digger: d } = state.dive ?? {};
    if (!d) return [0, 0];
    const spot = this.at(d.x, d.y);
    const cell = this.cell / this.dpr;
    return [(px - spot.x) / cell, (py - spot.y) / cell];
  }

  private wanted(state: State): Look {
    if (this.posed) return this.posed;
    const { dive } = state;
    if (!dive) return campLook(this.layout);
    const d = place(dive.digger);
    return diveLook(this.layout, this.w, this.h, d.x, d.y + dive.face[1] * 0.8);
  }

  happen(event: Event, state: State) {
    const { fx } = this;
    switch (event.kind) {
      case 'down': {
        const dive = state.dive;
        this.trail = dive ? [[dive.digger.x, dive.digger.y]] : [];
        this.ride = { way: 'down', t: 0, from: 0 };
        this.last = null;
        break;
      }
      case 'up':
        this.ride = { way: 'up', t: 0, from: this.look.cy };
        break;
      case 'strike':
        this.hit = 1;
        if (event.crit) {
          this.shake = Math.max(this.shake, 0.09);
          fx.sparks(event.x + 0.5, event.y + 0.5, 12, '#fff3b0', 1.5);
          fx.ring(event.x + 0.5, event.y + 0.5, 0.9, '#fff3b0');
        }
        fx.chips(event.x + 0.5, event.y + 0.5, 2, chipColour(event.what, layerAt(event.y)), 0.7);
        break;
      case 'broke': {
        const colour = chipColour(event.what, layerAt(event.y));
        const [x, y] = [event.x + 0.5, event.y + 0.5];
        fx.chips(x, y, event.by === 'hand' ? 7 : 4, colour);
        if (event.by === 'hand') fx.smoke(x, y, 2, strataOf(layerAt(event.y)).light);
        if (event.what !== K.soil && event.what !== K.sand && event.cash > 0) {
          const big = event.what === K.oreB || event.what === K.gold || event.what === K.relic;
          if (event.what !== K.rock && event.what !== K.brick) fx.sparks(x, y, 5, colour);
          fx.cash(event.cash, x, y, big);
        }
        break;
      }
      case 'hurt':
        fx.chips(event.x + 0.5, event.y + 0.5, 3, event.clang ? '#f0c587' : BLOOD, 0.9);
        if (event.clang) fx.sparks(event.x + 0.5, event.y + 0.5, 6, '#fff3b0', 1.2);
        break;
      case 'slain': {
        const [x, y] = [event.x + 0.5, event.y + 0.5];
        fx.smoke(x, y, 9, '#f4ead2', 1.8);
        fx.sparks(x, y, 18, '#ffe27a', 2);
        fx.ring(x, y, 1.3, '#fff3b0', true);
        fx.cash(event.cash, x, y, true);
        this.shake = Math.max(this.shake, 0.14);
        break;
      }
      case 'ate': {
        const colour = chipColour(event.what, event.beast);
        fx.chips(event.x + 0.5, event.y + 0.5, 8, colour);
        fx.word(event.full ? 'No căng!' : 'Ngoạm!', event.x + 0.5, event.y, 0.46, '#ff8a6a', 0.7);
        break;
      }
      case 'bite':
        fx.word(`−${coins(event.cash)}`, event.x + 0.5, event.y, 0.72, '#ff6a5a', 1.2);
        fx.sparks(event.x + 0.5, event.y + 0.5, 12, '#ffe27a', 1.4);
        this.shake = Math.max(this.shake, 0.18);
        break;
      case 'gone':
        fx.word('Chuồn!', event.x + 0.5, event.y, 0.55, '#ff8a6a', 1.1);
        fx.smoke(event.x + 0.5, event.y + 0.5, 8, strataOf(event.beast).light, 1.4);
        break;
      case 'boom': {
        const [x, y] = [event.x + 0.5, event.y + 0.5];
        const green = event.what === 'gas';
        fx.ring(x, y, event.r, green ? '#b8f06a' : '#ffb02e', true);
        fx.sparks(x, y, 16, green ? '#d9ffb0' : '#ffe27a', 2.2);
        fx.smoke(x, y, 7, '#6d6673', 2.2);
        this.shake = Math.max(this.shake, event.what === 'bomb' ? 0.3 : green ? 0.12 : 0.2);
        break;
      }
      case 'wave':
        fx.ring(event.x + 0.5, event.y + 0.5, 2.5, '#ffc53d');
        fx.ring(event.x + 0.5, event.y + 0.5, 1.7, '#fff3b0');
        this.shake = Math.max(this.shake, 0.1);
        break;
      case 'bolt':
        fx.bolt(
          event.x + 0.5,
          event.y + 0.5,
          event.to.map(([x, y]) => [x + 0.5, y + 0.5]),
        );
        break;
      case 'burn':
        fx.sparks(event.x + 0.5, event.y + 0.5, 22, event.good ? '#ffe27a' : '#ff6a1c', 1.6);
        fx.ring(event.x + 0.5, event.y + 0.5, 1.2, '#ff7a2a', true);
        fx.word(
          event.good ? '+đèn' : '−2 giây',
          event.x + 0.5,
          event.y,
          0.6,
          event.good ? '#ffe27a' : '#ff8a6a',
        );
        if (!event.good) this.shake = Math.max(this.shake, 0.16);
        break;
      case 'oil':
        fx.word(
          `+${String(event.seconds).replace('.', ',')} giây`,
          event.x + 0.5,
          event.y,
          0.62,
          '#ffd36a',
          1.1,
        );
        fx.ring(event.x + 0.5, event.y + 0.5, 1.4, '#ffd36a');
        break;
      case 'boon':
      case 'relic':
        fx.ring(event.x + 0.5, event.y + 0.5, 2.2, '#ffe27a', true);
        fx.sparks(event.x + 0.5, event.y + 0.5, 26, '#ffe27a', 2);
        break;
      case 'layer':
        this.shake = Math.max(this.shake, 0.22);
        for (let x = 0; x < WIDTH; x += 2)
          fx.smoke(x + 0.5, TOPS[event.layer] ?? 0, 2, strataOf(event.layer).light, 2);
        break;
      case 'core':
        this.struck = 1;
        fx.sparks(event.x + 0.5, event.y + 0.5, 6, '#fff3b0', 1.8);
        if (event.spill) {
          this.shake = Math.max(this.shake, 0.3);
          fx.ring(MIDDLE + 0.5, HEART + 0.5, 3.6, '#ffe27a', true);
          for (let i = 0; i < 6; i++) fx.sparks(MIDDLE + 0.5, HEART + 0.5, 10, '#ffc53d', 3);
        }
        break;
      case 'through':
        this.white = 1;
        this.shake = 0.7;
        break;
      case 'island':
        this.white = 1;
        this.surfaceKey = '';
        this.strips.clear();
        this.last = null;
        break;
    }
  }

  draw(state: State, dt: number) {
    this.time += dt;
    const { ctx, cell, time } = this;
    const { dive } = state;
    if (dive) this.last = dive;
    this.hit = Math.max(0, this.hit - dt * 7);
    this.struck = Math.max(0, this.struck - dt * 6);
    this.shake = Math.max(0, this.shake - dt * (0.5 + this.shake));
    this.white = Math.max(0, this.white - dt * 0.9);
    this.fx.step(dt);
    this.aim(state, dt);

    const { cx, cy, ax, ay } = this.look;
    const quake = this.low ? 0 : this.shake;
    const ox = Math.round(
      (ax * this.dpr) / 1 - cx * cell + Math.sin(time * 71) * quake * cell * 0.5,
    );
    const oy = Math.round(ay * this.dpr - cy * cell + Math.cos(time * 83) * quake * cell * 0.5);
    const first = Math.floor(-oy / cell);
    const last = Math.ceil((this.el.height - oy) / cell);
    const ground = this.ride?.way === 'up' || dive ? this.last : null;
    const deepest = Math.max(state.deepest, TOPS[state.reached] ?? 0);
    const kind = (x: number, y: number) => shownAt(ground, x, y, deepest, state.islands);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const here = island(state);
    const sky = SKIES[here.id];
    if (first < 0) this.drawSurface(state, ox, oy);
    const left = ox - this.strips.side * cell;
    for (let row = Math.max(0, first); row <= last; row++)
      ctx.drawImage(this.strips.row(row, kind, sky), left, oy + row * cell);
    this.strips.keep(first - 6, last + 6);

    ctx.setTransform(cell, 0, 0, cell, ox, oy);
    this.drawRigs(state, first, last);
    if (last >= HEART - 3) this.drawCore(state);
    this.drawRope(state, dive);
    if (ground) this.drawCracks(state, ground, first, last);
    this.fx.drawUnder(ctx);
    this.drawPeople(state, dive);
    if (dive)
      for (const fuse of dive.fuses)
        if (fuse.what === 'bomb')
          placed(
            ctx,
            xOf(fuse.at) + 0.5,
            yOf(dive, fuse.at) + 0.5,
            0,
            1 + (1 - fuse.left / 30) * 0.25,
            () => bomb(ctx, time),
          );

    this.drawDark(state, kind, ox, oy, first, last);
    ctx.setTransform(cell, 0, 0, cell, ox, oy);
    this.drawGlints(kind, ox, first, last);
    if (dive && !this.ride) this.drawEyes(dive);
    this.fx.drawOver(ctx);
    if (this.white > 0) {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = `rgba(255,251,224,${Math.min(1, this.white * 1.3)})`;
      ctx.fillRect(0, 0, this.el.width, this.el.height);
    }
  }

  private aim(state: State, dt: number) {
    const want = this.wanted(state);
    const { ride } = this;
    if (ride) {
      ride.t += dt / RIDE[ride.way];
      const t = smooth(Math.min(1, ride.t));
      const camp = campLook(this.layout);
      if (ride.way === 'down')
        this.look = {
          cx: mixed(camp.cx, want.cx, t),
          cy: mixed(camp.cy, want.cy, t),
          ax: mixed(camp.ax, want.ax, t),
          ay: mixed(camp.ay, want.ay, t),
        };
      else {
        const from = diveLook(this.layout, this.w, this.h, MIDDLE, 0);
        this.look = {
          cx: mixed(this.look.cx, camp.cx, Math.min(1, dt * 7 + t * 0.3)),
          cy: mixed(ride.from, camp.cy, t),
          ax: mixed(from.ax, camp.ax, t),
          ay: mixed(from.ay, camp.ay, t),
        };
      }
      if (ride.t >= 1) this.ride = null;
      return;
    }
    const near = this.posed || !state.dive ? 1 : 1 - Math.exp(-dt * 9);
    this.look = {
      cx: mixed(this.look.cx, want.cx, near),
      cy: mixed(this.look.cy, want.cy, near),
      ax: want.ax,
      ay: want.ay,
    };
  }

  private drawSurface(state: State, ox: number, oy: number) {
    const { cell, ctx } = this;
    const { id, name } = island(state);
    const { side } = this.strips;
    const cols = WIDTH + side * 2;
    const key = `${id}:${cell}:${side}`;
    if (key !== this.surfaceKey) {
      this.surface = paintSurface(id, name, cell, cols, side);
      this.surfaceKey = key;
    }
    ctx.fillStyle = SKIES[id].top;
    ctx.fillRect(0, 0, this.el.width, Math.max(0, oy));
    if (this.surface) ctx.drawImage(this.surface, ox - side * cell, oy - SKY * cell);
  }

  private drawRigs(state: State, first: number, last: number) {
    state.rigs.forEach((level, layer) => {
      const row = (TOPS[layer] ?? 0) + 5;
      if (!level || row > last || row + 3 < first) return;
      for (const x of level >= 10 ? [-3.35, WIDTH + 0.35] : [-3.35])
        placed(this.ctx, x, row, 0, 1, () =>
          rig(this.ctx, level, this.time * (1.6 + level * 0.09), strataOf(layer).light),
        );
    });
  }

  private drawCore(state: State) {
    const hp = coreHp(state);
    if (state.core >= hp) return;
    placed(this.ctx, MIDDLE + 0.5, HEART + 0.5, 0, 1, () =>
      core(this.ctx, 1 - state.core / hp, this.time, this.struck),
    );
  }

  private drawRope(state: State, dive: Dive | null) {
    const { ctx, trail } = this;
    if (this.posed) return;
    const line = (points: [number, number][]) => {
      poly(ctx, points, false);
      stroke(ctx, INK, 0.13);
      stroke(ctx, '#e2b066', 0.06);
    };
    if (dive) {
      const { x, y } = dive.digger;
      const seen = trail.findIndex(([tx, ty]) => tx === x && ty === y);
      if (seen >= 0) trail.length = seen + 1;
      else trail.push([x, y]);
    }
    const hang = this.hanging(state);
    if (hang !== null) {
      line([
        [MIDDLE + 0.5, -2.2],
        [MIDDLE + 0.5, hang],
      ]);
      return;
    }
    if (!dive) {
      line([
        [MIDDLE + 0.5, -2.2],
        [MIDDLE + 0.5, Math.max(1.4, Math.min(3, state.deepest))],
      ]);
      return;
    }
    const me = place(dive.digger);
    const recent = trail.slice(-60).map(([x, y]) => [x + 0.5, y + 0.5] as [number, number]);
    recent[recent.length - 1] = [me.x + 0.5, me.y + 0.35];
    if (recent.length === trail.length) recent.unshift([MIDDLE + 0.5, -2.2]);
    line(recent);
  }

  /** Where the digger hangs on the rope during a ride; null when it stands on its own feet. */
  private hanging(state: State): number | null {
    const { ride } = this;
    if (!ride) return null;
    const t = smooth(Math.min(1, ride.t));
    const foot = state.dive ? state.dive.digger.y + 0.5 : 0;
    return ride.way === 'down' ? mixed(-0.6, foot, t) : mixed(ride.from + 0.4, -0.6, t);
  }

  private drawCracks(state: State, dive: Dive, first: number, last: number) {
    const { ctx } = this;
    for (const [key, hurt] of Object.entries(dive.hurt)) {
      const cell = Number(key);
      const y = yOf(dive, cell);
      if (y < first || y > last) continue;
      const x = xOf(cell);
      const share = Math.min(1, hurt / cellHp(state, y, dive.cells[cell] ?? 0));
      const n = 2 + Math.floor(share * 4);
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + hash(x, y, 5) * 6;
        const r = 0.1 + share * 0.36;
        const bend = (hash(x + i, y, 6) - 0.5) * 0.9;
        ctx.moveTo(x + 0.5, y + 0.5);
        ctx.lineTo(
          x + 0.5 + Math.cos(a + bend) * r * 0.55,
          y + 0.5 + Math.sin(a + bend) * r * 0.55,
        );
        ctx.lineTo(x + 0.5 + Math.cos(a) * r, y + 0.5 + Math.sin(a) * r);
      }
      stroke(ctx, INK, 0.03 + share * 0.03);
    }
  }

  private drawPeople(state: State, dive: Dive | null) {
    const { ctx, time } = this;
    const tier = toolOf(state.ups.tool);
    if (dive && !this.ride) for (const one of dive.beasts) this.drawBeast(state, dive, one);
    if (dive && !this.ride)
      dive.moles.forEach((m, i) => {
        const p = place(m);
        const dx = m.x - m.fx;
        const aim = m.aim >= 0 ? xOf(m.aim) - m.x : dx;
        const down = m.aim >= 0 ? Math.sign(yOf(dive, m.aim) - m.y) : Math.sign(m.y - m.fy);
        placed(ctx, p.x + 0.5, p.y + 0.5, 0, 1, () =>
          mole(
            ctx,
            aim > 0 || (aim === 0 && i % 2 === 0),
            [0, aim === 0 ? down : 0],
            time + i,
            true,
          ),
        );
      });
    const hang = this.hanging(state);
    if (hang !== null) {
      const sway = Math.sin(time * 7) * 0.12;
      placed(ctx, MIDDLE + 0.5, hang, sway, 1, () =>
        digger(ctx, {
          tier,
          face: [0, 1],
          right: true,
          hit: 0,
          walk: 0,
          moving: false,
          time,
          glad: this.ride?.way === 'up',
        }),
      );
      return;
    }
    if (!dive) {
      placed(ctx, 4.75, -0.52, 0, 1.25, () =>
        digger(ctx, { tier, face: [1, 0], right: true, hit: 0, walk: 0, moving: false, time }),
      );
      return;
    }
    const me = place(dive.digger);
    if (dive.face[0]) this.right = dive.face[0] > 0;
    const moving = dive.digger.go < 1;
    if (moving) this.walk += 0.12;
    placed(ctx, me.x + 0.5, me.y + 0.5, 0, 1, () => {
      if (dive.skewer > 0) {
        oval(ctx, 0, 0, 0.62 + Math.sin(time * 16) * 0.05);
        ctx.fillStyle = 'rgba(255,197,61,0.4)';
        ctx.fill();
      }
      digger(ctx, {
        tier,
        face: dive.face,
        right: this.right,
        hit: this.hit,
        walk: this.walk,
        moving,
        time,
      });
    });
  }

  private drawBeast(state: State, dive: Dive, one: Beast) {
    const { ctx, time } = this;
    const p = place(one);
    const middle = (cell: number) => [xOf(cell) + 0.5, yOf(dive, cell) + 0.5] as const;
    const links = one.body.map((cell, i) => {
      const [x, y] = middle(cell);
      const [fx, fy] = middle(one.body[i + 1] ?? cell);
      return [mixed(fx, x, one.go), mixed(fy, y, one.go)] as const;
    });
    if (links.length) {
      const spine = () => poly(ctx, [[p.x + 0.5, p.y + 0.5], ...links], false);
      spine();
      stroke(ctx, INK, 0.24);
      spine();
      stroke(ctx, '#7a1d36', 0.16);
    }
    for (let i = links.length - 1; i >= 0; i--) {
      const [x, y] = links[i] ?? [0, 0];
      const [ax, ay] = i ? (links[i - 1] ?? [x, y]) : [p.x + 0.5, p.y + 0.5];
      placed(ctx, x, y, Math.atan2(ay - y, ax - x), 1, () =>
        link(ctx, i, time, i === links.length - 1),
      );
    }
    const eating = one.chew > 0;
    const [tx, ty] = eating ? [xOf(one.aim), yOf(dive, one.aim)] : [one.x, one.y];
    const [dx, dy] = eating ? [tx - one.x, ty - one.y] : [one.x - one.fx, one.y - one.fy];
    // Straight up or down it keeps the side it last looked to.
    if (dx) this.sides.set(one, dx > 0);
    const right = this.sides.get(one) ?? true;
    const held = one.swing > 0 ? Math.sin(time * 90) * 0.05 : 0;
    placed(ctx, p.x + 0.5 + held, p.y + 0.5, 0, 1, () => {
      ctx.save();
      ctx.scale(right ? 1 : -1, 1);
      beast(ctx, one.kind, {
        time: time + one.kind,
        turn: dx ? 0 : (Math.sign(dy) * Math.PI) / 2,
        fat: Math.min(1, one.ate / speciesOf(one).belly),
        eating,
        scared: one.scared > 0,
        ball: one.ball > 0,
        loot: one.belly > 0,
      });
      ctx.restore();
      if (isFull(one)) {
        const bob = Math.sin(time * 8) * 0.03;
        oval(ctx, 0, -0.62 + bob, 0.15);
        ctx.fillStyle = '#ffc53d';
        ctx.fill();
        stroke(ctx, INK, 0.05);
        box(ctx, -0.03, -0.7 + bob, 0.06, 0.16, 0.02);
        ctx.fillStyle = INK;
        ctx.fill();
      }
      if (!one.hurt) return;
      const left = 1 - one.hurt / beastHp(state, one);
      box(ctx, -0.36, -0.5, 0.72, 0.13, 0.05);
      ctx.fillStyle = INK;
      ctx.fill();
      box(ctx, -0.32, -0.465, 0.64 * Math.max(0.03, left), 0.06, 0.02);
      ctx.fillStyle = '#ff6a5a';
      ctx.fill();
    });
  }

  /** Eyes that shine where the lamp does not reach. */
  private drawEyes(dive: Dive) {
    const { ctx, time } = this;
    const me = place(dive.digger);
    for (const one of dive.beasts) {
      const p = place(one);
      const away = Math.hypot(p.x - me.x, p.y - me.y);
      if (away < 4 || (time + one.x) % 2.6 < 0.14 || one.ball) continue;
      const strength = Math.min(1, (away - 4) / 2);
      for (const x of [-0.1, 0.12]) {
        oval(ctx, p.x + 0.5 + x, p.y + 0.44, 0.05, 0.065);
        ctx.fillStyle = alpha('#ffe27a', strength);
        ctx.fill();
      }
    }
  }

  /** The dark, with holes where there is light, drawn small and stretched. */
  private drawDark(
    state: State,
    kind: (x: number, y: number) => number,
    ox: number,
    oy: number,
    first: number,
    last: number,
  ) {
    const { darkCtx: ctx, dark, cell } = this;
    const scale = 1 / DIM;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, dark.width, dark.height);
    if (last < 0) return;
    // Daylight reaches a few rows down.
    const shade = ctx.createLinearGradient(0, 0, 0, dark.height);
    const camp = !state.dive && !this.ride;
    for (let i = 0; i <= 8; i++) {
      const row = ((i / 8) * this.el.height - oy) / cell;
      const { gloom, deep } = strataOf(layerAt(Math.max(0, row)));
      const reach = camp ? 0.35 : 1;
      shade.addColorStop(i / 8, alpha(gloom, deep * Math.max(0, Math.min(1, row / 5)) * reach));
    }
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, dark.width, dark.height);
    ctx.globalCompositeOperation = 'destination-out';
    const light = (x: number, y: number, r: number, strength = 1) => {
      const d = r * cell * scale;
      ctx.globalAlpha = strength;
      ctx.drawImage(
        this.hole,
        (ox + x * cell) * scale - d,
        (oy + y * cell) * scale - d,
        d * 2,
        d * 2,
      );
    };
    const { dive } = state;
    const hang = this.hanging(state);
    const lamp = dive ? dive.lamp / 60 : 99;
    const fade = lamp < 6 ? 0.55 + 0.45 * (lamp / 6) + Math.sin(this.time * 23) * 0.03 : 1;
    const far = (3.7 + state.ups.lamp * 0.17) * fade;
    if (hang !== null) light(MIDDLE + 0.5, hang, far * 1.2);
    else if (dive) {
      const me = place(dive.digger);
      light(me.x + 0.5, me.y + 0.4, far * 1.5);
      for (const m of dive.moles) {
        const p = place(m);
        light(p.x + 0.5, p.y + 0.5, 1.7, 0.8);
      }
      for (const one of dive.beasts) {
        const p = place(one);
        const fiery = speciesOf(one).nature === 'fiery';
        light(p.x + 0.5, p.y + 0.5, fiery ? 2 : 1, fiery ? 0.8 : 0.45);
      }
      for (const fuse of dive.fuses)
        light(xOf(fuse.at) + 0.5, yOf(dive, fuse.at) + 0.5, fuse.what === 'bomb' ? 2.4 : 2, 0.9);
    }
    if (last >= HEART - 7) light(MIDDLE + 0.5, HEART + 0.5, 9.5);
    const shining: [number, number, string][] = [];
    if (!camp)
      for (let y = Math.max(0, first); y <= last; y++)
        for (let x = 0; x < WIDTH; x++) {
          const glowing = LIGHTS[kind(x, y)];
          if (!glowing) continue;
          light(x + 0.5, y + 0.5, glowing[0] * 1.3, 0.75);
          shining.push([x, y, glowing[1]]);
        }
    ctx.globalAlpha = 1;
    const out = this.ctx;
    out.setTransform(1, 0, 0, 1, 0, 0);
    out.imageSmoothingEnabled = true;
    out.drawImage(dark, 0, 0, dark.width * DIM, dark.height * DIM);
    if (this.low) return;
    out.globalCompositeOperation = 'lighter';
    out.globalAlpha = 0.2;
    for (const [x, y, colour] of shining) {
      const d = cell * 1.5;
      out.drawImage(
        this.glowOf(colour),
        ox + (x + 0.5) * cell - d,
        oy + (y + 0.5) * cell - d,
        d * 2,
        d * 2,
      );
    }
    if (dive && hang === null) {
      const me = place(dive.digger);
      const d = cell * far * 1.2;
      out.globalAlpha = 0.1;
      out.drawImage(
        this.glowOf('#ffb35c'),
        ox + (me.x + 0.5) * cell - d,
        oy + (me.y + 0.3) * cell - d,
        d * 2,
        d * 2,
      );
    }
    out.globalAlpha = 1;
    out.globalCompositeOperation = 'source-over';
  }

  private glowOf(colour: string) {
    let el = this.glows.get(colour);
    if (!el) {
      el = glow(colour, 0.9);
      this.glows.set(colour, el);
    }
    return el;
  }

  /** What is worth something winks in the dark now and then. */
  private drawGlints(
    kind: (x: number, y: number) => number,
    ox: number,
    first: number,
    last: number,
  ) {
    const { ctx, time } = this;
    void ox;
    for (let y = Math.max(0, first); y <= last; y++)
      for (let x = 0; x < WIDTH; x++) {
        const colour = GLINT[kind(x, y)];
        if (!colour) continue;
        const beat = (time * 0.55 + hash(x, y, 33) * 3) % 3;
        if (beat > 0.4) continue;
        const s = Math.sin((beat / 0.4) * Math.PI) * 0.26;
        const [gx, gy] = [x + 0.3 + hash(x, y, 34) * 0.3, y + 0.25 + hash(x, y, 35) * 0.3];
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          const r = i % 2 ? s * 0.2 : s;
          ctx.lineTo(gx + Math.cos(a) * r, gy + Math.sin(a) * r);
        }
        ctx.closePath();
        ctx.fillStyle = colour;
        ctx.fill();
      }
  }
}

/** Where someone on the way from one cell to the next is. */
function place({ x, y, fx, fy, go }: Digger) {
  return { x: mixed(fx, x, go), y: mixed(fy, y, go) };
}

function glow(colour: string, strength: number) {
  const [el, ctx] = canvas(128, 128);
  const light = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  light.addColorStop(0, alpha(colour, strength));
  light.addColorStop(0.45, alpha(colour, strength * 0.82));
  light.addColorStop(0.75, alpha(colour, strength * 0.3));
  light.addColorStop(1, alpha(colour, 0));
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 128, 128);
  return el;
}
