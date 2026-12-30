/**
 * The sea on screen. The bed, what is under the water, the water and what floats on it are drawn over
 * each other in that order, with one call each; `State` says where all is, the rest lives only here.
 */
import { around, type Layout, layoutOf } from '../server/game/bays.js';
import { CREATURES, FINDS, SPAN, TRASH } from '../server/game/content.js';
import {
  cleanOf,
  holdOf,
  hullOf,
  priceOf,
  reachOf,
  seaOf,
  tankOf,
} from '../server/game/economy.js';
import { type Event, type State, TICK_RATE } from '../server/game/model.js';
import { clearAt, isAwaited, isGone, NET, sizeOf } from '../server/game/sea.js';
import { RAFT, WORK } from '../server/game/tuning.js';
import { type Atlas, makeAtlas } from './atlas.js';
import { Batch, Painter, type SeaLook, type Sprite, type Tone } from './gl.js';
import { type Camera, cameraFor, edgePoint } from './layout.js';
import { type Colours, coloursOf, scaleOf } from './looks.js';
import { Murk } from './murk.js';
import { makeNoise, NOISE_SIDE } from './noise.js';
import { chance } from './paint.js';
import { COAST, MARGIN } from './shaders.js';
import { Swarm } from './swarm.js';

const MOST = 9000;
const COAST_SIDE = 320;
const INK: Tone = [0.03, 0.1, 0.16];
const FOAM: Tone = [0.97, 1, 0.98];
const GOLD: Tone = [1, 0.82, 0.25];
const PETROL: Tone = [1, 0.5, 0.3];
/** The share of the tank below which the way to the nearest can is shown. */
const THIRSTY = 0.6;

/** A piece on its way: into the mouth, or from the hold to the press. */
interface Flight {
  sprite: Sprite;
  x: number;
  y: number;
  /** -1 for the player's boat, else a small one; `raft` flies to the press. */
  to: number | 'raft';
  t: number;
  long: number;
  bow: number;
  turn: number;
  size: number;
}

interface Mote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  t: number;
  long: number;
  from: number;
  to: number;
  tone: Tone;
  alpha: number;
  sprite: 'dot' | 'ball' | 'ring' | 'spark';
  /** Under the boats, with the foam. */
  low: boolean;
}

interface Decor {
  sprite: Sprite;
  x: number;
  y: number;
  size: number;
  angle: number;
}

export type Label = (text: string, x: number, y: number, look: string) => void;

export class SeaView {
  camera: Camera = { x: 0, y: 0, scale: 20, w: 1, h: 1 };
  /** Called with words to show over a place of the window. */
  label: Label = () => {};
  /** A piece reached the mouth: how large, and where from -1 to 1 across the window. */
  swallow: (size: number, pan: number) => void = () => {};
  low = false;
  /** How far from the middle of the picture the boat stands, and how close the view is (`?splash`). */
  aside = { x: 0, y: 0, close: 1 };
  readonly atlas: Atlas;
  private readonly painter: Painter;
  private readonly batch = new Batch(MOST);
  private readonly murk = new Murk();
  private readonly swarm = new Swarm();
  private colours: Colours = coloursOf(0);
  private bay = -1;
  private time = 0;
  private sight = 21;
  private sharp = 1;
  private slow = 0;
  private flights: Flight[] = [];
  private motes: Mote[] = [];
  private land: Decor[] = [];
  /** How far each plant of the bed has come back to life, by its cell. */
  private readonly bloom = new Map<number, number>();
  private angle = -Math.PI / 2;
  private gulp = 0;
  private press = 0;
  private shake = 0;
  private swirl = 0;
  private wake = 0;
  private crew: { x: number; y: number; angle: number }[] = [];
  private cargo: Sprite[] = [];
  private cheer = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.painter = new Painter(canvas, MOST);
    this.atlas = makeAtlas();
    this.load();
    canvas.addEventListener('webglcontextlost', (event) => event.preventDefault());
    canvas.addEventListener('webglcontextrestored', () => {
      this.painter.build();
      this.load();
      this.bay = -1;
    });
  }

  private load() {
    this.painter.setAtlas(this.atlas.canvas);
    this.painter.setNoise(makeNoise(), NOISE_SIDE);
  }

  setGraphics(low: boolean) {
    this.low = low;
    this.resize(this.camera.w, this.camera.h);
  }

  resize(w: number, h: number) {
    this.camera.w = w;
    this.camera.h = h;
    const dots = Math.min(this.low ? 1 : 2, devicePixelRatio || 1) * this.sharp;
    this.canvas.width = Math.max(1, Math.round(w * dots));
    this.canvas.height = Math.max(1, Math.round(h * dots));
  }

  /** Draws from scratch: a run was picked up, or the server's copy differed. */
  reset(state: State) {
    this.bay = -1;
    this.flights = [];
    this.motes = [];
    this.sight = hullOf(state).sight;
    this.enter(state);
  }

  private enter(state: State) {
    if (this.bay === state.bay) return;
    this.bay = state.bay;
    this.colours = coloursOf(state.bay);
    this.flights = [];
    this.motes = [];
    this.bloom.clear();
    this.crew = [];
    const { boat } = state;
    Object.assign(this.camera, { x: boat.x, y: boat.y });
    const layout = layoutOf(state.bay);
    this.murk.enter(state.bay, seaOf(state));
    this.painter.setMurk(this.murk.picture, this.murk.side);
    this.painter.setCoast(coastOf(layout), COAST_SIDE);
    this.land = this.landOf(layout);
    this.swarm.enter(state, this.sight);
  }

  /** Palms and houses on the coast, buoys along the open side. */
  private landOf(layout: Layout): Decor[] {
    const { atlas } = this;
    const rest = chance(layout.n);
    const decor: Decor[] = [];
    const size = scaleOf(this.bay);
    layout.rocks.forEach((rock, i) => {
      const coast = Math.hypot(rock.x, rock.y) > layout.r;
      const room = rock.r * (coast ? 1.1 : 0.45);
      const count = coast ? 3 + Math.floor(rock.r / (3 * size)) : rock.r > 3.4 ? 2 : 0;
      for (let k = 0; k < count; k++) {
        const a = rest() * 6.3;
        const far = Math.sqrt(rest()) * room;
        const [x, y] = [rock.x + Math.cos(a) * far, rock.y + Math.sin(a) * far];
        const inland = layout.rocks.some((o) => Math.hypot(x - o.x, y - o.y) < o.r - 3 * size);
        const home = coast && inland && (i + k) % 4 === 0 && this.bay !== 1;
        const sprite = home ? atlas.houses[(i + k) % 3] : atlas.palm;
        if (sprite && (inland || !coast))
          decor.push({
            sprite,
            x,
            y,
            size: (home ? 5.4 : 3.6 + rest() * 1.6) * size,
            angle: rest() * 6.3,
          });
      }
    });
    const buoys = Math.round((layout.r * 6.283) / (5 * size));
    for (let i = 0; i < buoys; i++) {
      const a = (i / buoys) * Math.PI * 2;
      const [x, y] = [Math.cos(a) * (layout.r + 0.6), Math.sin(a) * (layout.r + 0.6)];
      if (layout.rocks.every((o) => Math.hypot(x - o.x, y - o.y) > o.r + 2))
        decor.push({ sprite: atlas.buoy, x, y, size: 0.75 * size, angle: 0 });
    }
    return decor;
  }

  /** Where a place of the map is in the window, in CSS px. */
  at(x: number, y: number): { x: number; y: number } {
    const { camera: c } = this;
    return { x: (x - c.x) * c.scale + c.w / 2, y: (y - c.y) * c.scale + c.h / 2 };
  }
  /** The place of the map under a point of the window. */
  place(px: number, py: number): { x: number; y: number } {
    const { camera: c } = this;
    return { x: (px - c.w / 2) / c.scale + c.x, y: (py - c.h / 2) / c.scale + c.y };
  }

  private say(text: string, x: number, y: number, look: string) {
    const at = this.at(x, y);
    this.label(text, at.x, at.y, look);
  }

  private sprite(piece: number): Sprite | undefined {
    const kind = layoutOf(this.bay).kind[piece] ?? 0;
    const looks = this.atlas.trash[kind] ?? [];
    return looks[(piece * 7) % looks.length];
  }

  private mote(mote: Partial<Mote> & Pick<Mote, 'x' | 'y'>) {
    if (this.motes.length > (this.low ? 160 : 700)) return;
    this.motes.push({
      ...{ vx: 0, vy: 0, t: 0, long: 0.7, from: 0.3, to: 0, alpha: 1 },
      ...{ tone: FOAM, sprite: 'dot', low: false },
      ...mote,
    });
  }

  private burst(x: number, y: number, count: number, size: number, tone: Tone, spark = false) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.3;
      const v = (1.5 + Math.random() * 4) * size;
      this.mote({
        ...{ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, tone },
        ...{ long: 0.4 + Math.random() * 0.5, from: (0.25 + Math.random() * 0.35) * size },
        sprite: spark ? 'spark' : 'dot',
      });
    }
  }

  private fly(piece: number, to: number, delay = 0) {
    const layout = layoutOf(this.bay);
    const sprite = this.sprite(piece);
    if (!sprite || this.flights.length > 700) return;
    const size = sizeOf(layout, piece);
    this.flights.push({
      ...{ sprite, x: layout.x[piece] ?? 0, y: layout.y[piece] ?? 0, to, t: -delay, size },
      long: 0.26 + size * 0.05 + Math.random() * 0.1,
      bow: (Math.random() < 0.7 ? 1 : -1) * (0.25 + Math.random() * 0.35),
      turn: (Math.random() - 0.5) * 9,
    });
  }

  /** Shows what has just happened. */
  happen(event: Event, state: State) {
    if (this.bay !== state.bay && event.kind !== 'sailed') return;
    const { boat } = state;
    const size = hullOf(state).r;
    const layout = layoutOf(state.bay);
    switch (event.kind) {
      case 'take':
        this.murk.take(event.i);
        this.fly(event.i, event.by);
        break;
      case 'sell': {
        const from = event.by < 0 ? boat : (state.fleet[event.by] ?? boat);
        const count = event.by < 0 ? 3 : 2;
        for (let k = 0; k < count; k++) {
          const sprite = this.cargo[Math.floor(Math.random() * this.cargo.length)];
          if (!sprite) continue;
          this.flights.push({
            ...{ sprite, x: from.x, y: from.y, to: 'raft', t: -k * 0.03, long: 0.38 },
            ...{ bow: (Math.random() - 0.5) * 0.8, turn: 6, size: 0 },
          });
        }
        break;
      }
      case 'can':
        this.flights.push({
          ...{ sprite: this.atlas.can, x: event.x, y: event.y, to: -1, t: 0, long: 0.3 },
          ...{ bow: 0.3, turn: 7, size: 1 },
        });
        this.burst(event.x, event.y, 14, size * 0.8, PETROL, true);
        break;
      case 'swirl':
        this.shake = 0.35;
        for (let i = 0; i < 3; i++)
          this.mote({
            ...{ x: boat.x, y: boat.y, t: -i * 0.16, long: 0.7, sprite: 'ring', low: true },
            ...{ from: size * 2, to: reachOf(state) * 2.1, alpha: 0.8 },
          });
        break;
      case 'return':
        this.swarm.add(state, event.creature, this.sight);
        this.cheer = 1;
        break;
      case 'find':
      case 'freed':
        this.burst(event.x, event.y, 26, size * 0.8, GOLD, true);
        this.say(event.kind === 'freed' ? 'Bơi đi nào!' : '', event.x, event.y, 'good');
        for (let i = 0; i < 2; i++)
          this.mote({
            ...{ x: event.x, y: event.y, t: -i * 0.15, sprite: 'ring', from: size },
            ...{ to: size * 7, long: 0.8, tone: GOLD, alpha: 0.9 },
          });
        break;
      case 'letter':
        if (layout.letter) this.burst(layout.letter.x, layout.letter.y, 20, size, FOAM, true);
        break;
      case 'clear': {
        const near = event.rest
          .map(
            (i) =>
              [i, Math.hypot((layout.x[i] ?? 0) - boat.x, (layout.y[i] ?? 0) - boat.y)] as const,
          )
          .sort((a, b) => a[1] - b[1]);
        near.forEach(([i, far], k) => {
          this.murk.take(i);
          if (far < this.sight * 1.6) this.fly(i, -1, k * 0.02);
        });
        for (let i = 0; i < 5; i++)
          this.mote({
            ...{ x: boat.x, y: boat.y, t: -i * 0.22, sprite: 'ring', long: 2, low: true },
            ...{ from: 2, to: this.sight * 3, alpha: 0.9 },
          });
        this.cheer = 4;
        break;
      }
      case 'bump':
        this.shake = Math.max(this.shake, 0.14);
        this.burst(event.x, event.y, 6, size * 0.6, FOAM);
        break;
      case 'launched':
        this.burst(boat.x, boat.y, 40, size, FOAM);
        this.burst(boat.x, boat.y, 18, size, GOLD, true);
        for (let i = 0; i < 3; i++)
          this.mote({
            ...{ x: boat.x, y: boat.y, t: -i * 0.12, sprite: 'ring', long: 1, low: true },
            ...{ from: size, to: size * 14, alpha: 0.9 },
          });
        this.gulp = 1.6;
        break;
    }
  }

  draw(state: State, dt: number, alpha: number) {
    this.enter(state);
    this.watch(dt);
    this.time += dt;
    const { camera, batch, painter, time } = this;
    const { boat } = state;
    const hull = hullOf(state);
    const layout = layoutOf(state.bay);
    const sea = seaOf(state);
    const clean = cleanOf(state, state.bay);
    const bx = boat.x + (boat.vx * alpha) / TICK_RATE;
    const by = boat.y + (boat.vy * alpha) / TICK_RATE;

    this.sight +=
      (hull.sight * (state.swirl > 0 ? 1.14 : 1) - this.sight) * (1 - Math.exp(-dt * 1.8));
    Object.assign(
      camera,
      cameraFor(
        camera,
        bx - this.aside.x,
        by - this.aside.y,
        boat,
        this.sight / this.aside.close,
        dt,
      ),
    );
    this.shake = Math.max(0, this.shake - dt);
    const jolt = this.low ? 0 : this.shake * this.sight * 0.03;
    const [ex, ey] = [Math.sin(time * 71) * jolt, Math.cos(time * 83) * jolt];
    const { w, h, scale } = camera;
    const [sx, sy] = [(2 * scale) / w, (-2 * scale) / h];
    painter.begin(
      [this.canvas.width, this.canvas.height],
      [sx, sy, -(camera.x + ex) * sx, -(camera.y + ey) * sy],
    );
    const view = { x0: camera.x - w / 2 / scale, x1: camera.x + w / 2 / scale, y0: 0, y1: 0 };
    view.y0 = camera.y - h / 2 / scale;
    view.y1 = camera.y + h / 2 / scale;

    if (this.murk.tick(dt, (1 - clean) * 0.13)) painter.setMurk(this.murk.picture, this.murk.side);
    this.swirl += ((state.swirl > 0 ? 1 : 0) - this.swirl) * (1 - Math.exp(-dt * 7));
    const full = state.hold >= holdOf(state) && state.swirl <= 0;
    const { flow, spin = 0 } = layout.bay;
    const look: SeaLook = {
      ...{ ...this.colours, time, extent: layout.r, size: scaleOf(state.bay) },
      ...{ life: clean, low: this.low },
      flow: flow ?? [(-camera.y / layout.r) * spin, (camera.x / layout.r) * spin],
      ...{ boat: [bx, by], reach: reachOf(state), swirl: this.swirl },
      draw: full || sea.done ? 0 : 1,
    };
    painter.sea('bed', look);

    this.swarm.move(state, this.murk, dt, time, this.sight);
    this.drawBed(state, layout, view, clean, dt);
    this.swarm.draw(batch, this.atlas, false, time, !this.low);
    painter.draw(batch);
    painter.sea('water', look);

    this.drawMotes(dt, true);
    this.drawTrash(state, layout, view, [bx, by], full);
    this.drawPlaces(state, layout);
    this.drawCrew(state, dt);
    this.drawFlights(state, layout, dt, [bx, by]);
    this.drawBoat(state, bx, by, dt);
    this.drawMotes(0, false);
    this.swarm.draw(batch, this.atlas, true, time, !this.low);
    this.drawArrows(state, layout, clean, full);
    painter.draw(batch);
  }

  /** Lowers the sharpness when frames keep coming late. */
  private watch(dt: number) {
    if (dt <= 0 || document.hidden) return;
    this.slow = this.slow * 0.98 + (dt > 0.026 ? 0.02 : 0);
    if (this.slow > 0.7 && this.sharp > 0.5) {
      this.sharp *= 0.8;
      this.slow = 0;
      this.resize(this.camera.w, this.camera.h);
    }
  }

  private drawBed(state: State, layout: Layout, view: View, clean: number, dt: number) {
    const { batch, atlas, murk, time } = this;
    const size = scaleOf(state.bay);
    const step = 3.4 * size;
    for (let row = Math.floor(view.y0 / step) - 1; row <= view.y1 / step + 1; row++)
      for (let column = Math.floor(view.x0 / step) - 1; column <= view.x1 / step + 1; column++) {
        const key = (row + 500) * 1000 + column + 500;
        const h = Math.imul(key ^ (state.bay * 7919), 0x9e3779b1) >>> 0;
        if (h % 100 > (state.bay === 2 ? 66 : 46)) continue;
        const x = (column + 0.15 + ((h >>> 8) % 70) / 100) * step;
        const y = (row + 0.15 + ((h >>> 15) % 70) / 100) * step;
        if (Math.hypot(x, y) > layout.r * 1.1) continue;
        if (layout.rocks.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + 1.6)) continue;
        const big = size * (1.1 + ((h >>> 5) % 90) / 60);
        const angle = (h % 628) / 100;
        if (h % 7 === 0) {
          batch.put(atlas.stone, x, y, { angle, sx: big });
          continue;
        }
        const pair = atlas.plants[(h >>> 11) % atlas.plants.length];
        if (!pair) continue;
        const wake = murk.at(x, y) < 0.3 && ((h >>> 20) % 100) / 100 < 0.35 + clean * 0.75;
        const was = this.bloom.get(key) ?? (wake ? 1 : 0);
        const now = Math.max(0, Math.min(1, was + (wake ? dt * 0.9 : -dt)));
        this.bloom.set(key, now);
        const sway = angle + Math.sin(time * 0.9 + x) * 0.05;
        if (!this.low)
          batch.put(pair[0], x + big * 0.09, y + big * 0.13, {
            ...{ angle: sway, sx: big, tone: INK, flat: 1, alpha: 0.25 },
          });
        if (now < 1) batch.put(pair[0], x, y, { angle: sway, sx: big * 0.86 });
        // It springs a little past its size as it opens.
        const grown = now >= 1 ? 1 : 1 - (1 - now) ** 3 * Math.cos(now * 7);
        if (now > 0)
          batch.put(pair[1], x, y, {
            angle: sway,
            sx: big * (0.5 + 0.5 * grown),
            alpha: Math.min(1, now * 3),
          });
        if (was < 0.02 && now > 0.02) this.burst(x, y, 3, 0.3 * size, FOAM);
      }
    // What lies on the bed shines once it can be seen.
    const sea = seaOf(state);
    layout.finds.forEach(({ x, y }, i) => {
      const sprite = atlas.finds[state.bay * 4 + i];
      if (!sprite || (sea.finds >> i) & 1) return;
      const seen = clearAt(state, x, y);
      const up = state.work === i ? state.worked / (WORK.find * TICK_RATE) : 0;
      batch.put(atlas.dot, x + 0.2, y + 0.3, { sx: size * 2.4, tone: INK, alpha: 0.4 });
      batch.put(sprite, x, y - up * size, {
        ...{ angle: Math.sin(i * 9) * 0.6 * (1 - up), sx: size * (0.85 + up * 0.5) },
      });
      if (!seen) return;
      const beat = (time * 0.7 + i * 0.4) % 1;
      batch.put(atlas.ring, x, y, {
        ...{ sx: size * (1.4 + beat * 2.6), tone: GOLD, alpha: (1 - beat) * 0.9 },
      });
      batch.put(atlas.spark, x + size * 0.7, y - size * 0.7, {
        ...{ sx: size * 0.8 * Math.abs(Math.sin(time * 2.4 + i)), angle: time, tone: GOLD },
      });
    });
    this.land.forEach(({ sprite, x, y, size: big, angle }) => {
      if (sprite === atlas.buoy || !inView(view, x, y, big)) return;
      const sway = sprite === atlas.palm ? angle + Math.sin(time * 1.1 + x) * 0.03 : angle;
      batch.put(sprite, x + big * 0.07, y + big * 0.12, {
        ...{ angle: sway, sx: big, tone: INK, flat: 1, alpha: 0.28 },
      });
      batch.put(sprite, x, y, { angle: sway, sx: big });
    });
  }

  private drawTrash(
    state: State,
    layout: Layout,
    view: View,
    [bx, by]: readonly [number, number],
    full: boolean,
  ) {
    const { batch, atlas, time } = this;
    for (const { sprite, x, y, size } of this.land)
      if (sprite === atlas.buoy && inView(view, x, y, size))
        batch.put(sprite, x, y + Math.sin(time * 1.6 + x) * 0.08, { sx: size });
    const sea = seaOf(state);
    if (sea.done) return;
    const reach = reachOf(state);
    // The largest come first in the layout, so the small ones lie on top.
    for (let i = 0; i < layout.n; i++) {
      const x = layout.x[i] ?? 0;
      const y = layout.y[i] ?? 0;
      const size = sizeOf(layout, i);
      const span = SPAN[size] ?? 1;
      if (!inView(view, x, y, span) || isGone(sea, i)) continue;
      const sprite = this.sprite(i);
      if (!sprite) continue;
      let px = x + Math.sin(time * 0.7 + i) * 0.05 * span;
      let py = y + Math.cos(time * 0.9 + i * 1.7) * 0.05 * span;
      let angle = ((i * 2.399) % 6.283) + Math.sin(time * 0.6 + i * 0.7) * 0.08;
      const [dx, dy] = [bx - x, by - y];
      const far = Math.hypot(dx, dy);
      if (!full && far < reach * 1.15 + span * 0.3) {
        // What is in reach strains towards the mouth; what is too large only trembles.
        const pull =
          size > state.hull ? 0 : Math.min(0.5, 0.3 * (1.2 - far / (reach * 1.15 + span)) * 2);
        px += dx * pull * 0.5;
        py += dy * pull * 0.5;
        angle += Math.sin(time * 34 + i) * (size > state.hull ? 0.02 : 0.09);
      }
      if (!this.low && size > 0)
        batch.put(sprite, px + span * 0.05, py + span * 0.09, {
          ...{ angle, tone: INK, flat: 1, alpha: 0.3 },
        });
      batch.put(sprite, px, py, { angle });
    }
  }

  /** The raft, nets with a creature in them, and the bottle. */
  private drawPlaces(state: State, layout: Layout) {
    const { batch, atlas, time } = this;
    const sea = seaOf(state);
    const size = scaleOf(state.bay);
    layout.nets.forEach(({ x, y }, i) => {
      if ((sea.nets >> i) & 1) return;
      const id = i % 2 ? 'heo' : 'rua';
      const sprite = atlas.life[id];
      const busy = state.work === NET + i;
      const angle = i * 2 + Math.sin(time * (busy ? 9 : 2.4) + i) * 0.14;
      if (sprite)
        batch.put(sprite, x, y, {
          angle,
          sx: size * 3.4,
          bend: 0.05,
          phase: time * (busy ? 14 : 5),
        });
      batch.put(atlas.net, x, y, { angle: i + Math.sin(time * 1.3) * 0.04, sx: size * 4.3 });
      const beat = (time * 0.8 + i * 0.3) % 1;
      batch.put(atlas.ring, x, y, {
        ...{ sx: size * (4 + beat * 2.4), tone: [1, 0.42, 0.34], alpha: (1 - beat) * 0.9 },
      });
    });
    if (layout.letter && !sea.letter) {
      const { x, y } = layout.letter;
      const seen = clearAt(state, x, y);
      batch.put(atlas.bottle, x, y, {
        angle: Math.sin(time * 1.1) * 0.4 - 0.5,
        sx: size * (seen ? 1.2 : 1),
      });
      if (seen)
        batch.put(atlas.spark, x + size * 0.5, y - size * 0.6, {
          ...{ sx: size * Math.abs(Math.sin(time * 2)), angle: time, tone: FOAM },
        });
    }
    state.cans.forEach(({ x, y }, i) => {
      const beat = (time * 0.9 + i * 0.4) % 1;
      batch.put(atlas.ring, x, y, {
        ...{ sx: size * (1.8 + beat * 2.4), tone: PETROL, alpha: (1 - beat) * 0.95 },
      });
      batch.put(atlas.can, x + size * 0.12, y + size * 0.2, {
        ...{ sx: size * 1.7, tone: INK, flat: 1, alpha: 0.3 },
      });
      batch.put(atlas.can, x, y + Math.sin(time * 2 + i) * 0.1 * size, {
        ...{ angle: Math.sin(time * 1.4 + i * 2) * 0.22, sx: size * 1.7 },
      });
    });
    const { raft } = layout;
    this.press = Math.max(0, this.press - 0.06);
    const squash = 1 + Math.sin(this.press * 9) * this.press * 0.05;
    const tilt = Math.sin(time * 0.8) * 0.02;
    batch.put(atlas.raft, raft.x + 0.4, raft.y + 0.7, {
      angle: tilt,
      tone: INK,
      flat: 1,
      alpha: 0.3,
    });
    batch.put(atlas.raft, raft.x, raft.y, { angle: tilt, sx: squash, sy: 2 - squash });
  }

  private drawCrew(state: State, dt: number) {
    const { batch, atlas, time } = this;
    const size = Math.max(1, hullOf(state).r * 0.5);
    state.fleet.forEach((boat, i) => {
      this.crew[i] ??= { x: boat.x, y: boat.y, angle: 0 };
      const crew = this.crew[i];
      const sprite = atlas.helpers[i % atlas.helpers.length];
      if (!crew || !sprite) return;
      const ease = 1 - Math.exp(-dt * 14);
      const [mx, my] = [boat.x - crew.x, boat.y - crew.y];
      crew.x += mx * ease;
      crew.y += my * ease;
      if (Math.hypot(mx, my) > 0.04) crew.angle = turn(crew.angle, Math.atan2(my, mx), dt * 7);
      const angle = crew.angle + Math.sin(time * 5 + i * 2) * 0.12;
      batch.put(atlas.ball, crew.x + size * 0.16, crew.y + size * 0.26, {
        ...{ sx: size * 1.8, tone: INK, alpha: 0.28 },
      });
      batch.put(sprite, crew.x, crew.y, { angle, sx: size });
      if (Math.hypot(mx, my) > 0.04 && Math.random() < dt * 9)
        this.mote({
          ...{
            x: crew.x,
            y: crew.y,
            from: size * 0.8,
            to: size * 2,
            long: 1,
            alpha: 0.4,
            low: true,
          },
        });
    });
  }

  private drawFlights(
    state: State,
    layout: Layout,
    dt: number,
    [bx, by]: readonly [number, number],
  ) {
    const { batch, camera } = this;
    const { r } = hullOf(state);
    const mouth = {
      x: bx + Math.cos(this.angle) * r * 0.8,
      y: by + Math.sin(this.angle) * r * 0.8,
    };
    this.flights = this.flights.filter((flight) => {
      flight.t += dt;
      if (flight.t < 0) return true;
      const raft = flight.to === 'raft';
      const crew = typeof flight.to === 'number' && flight.to >= 0 ? this.crew[flight.to] : null;
      const goal = raft ? layout.raft : (crew ?? mouth);
      const k = Math.min(1, flight.t / flight.long);
      if (k >= 1) {
        if (raft) this.press = 1;
        else if (!crew) {
          this.gulp = Math.min(1, this.gulp + 0.25 + flight.size * 0.12);
          this.swallow(
            flight.size,
            Math.max(-1, Math.min(1, ((goal.x - camera.x) * camera.scale * 2) / camera.w)),
          );
          this.cargo[Math.floor(Math.random() * 12)] = flight.sprite;
          if (flight.size > 1) this.burst(goal.x, goal.y, 4 + flight.size * 3, r * 0.4, FOAM);
        }
        return false;
      }
      const go = raft ? k : k * k;
      const [dx, dy] = [goal.x - flight.x, goal.y - flight.y];
      const bow = Math.sin(go * Math.PI) * flight.bow;
      const lift = raft ? Math.sin(k * Math.PI) * 2.4 : 0;
      const x = flight.x + dx * go - dy * bow;
      const y = flight.y + dy * go + dx * bow - lift;
      const span = flight.sprite.w;
      const small = raft ? Math.min(1, 1.6 / span) : 1 - go * (1 - Math.min(0.6, (r * 0.7) / span));
      batch.put(flight.sprite, x, y, { angle: flight.t * flight.turn, sx: small });
      return true;
    });
  }

  private drawBoat(state: State, bx: number, by: number, dt: number) {
    const { batch, atlas, time } = this;
    const { r } = hullOf(state);
    const { boat } = state;
    const sprite = atlas.boats[state.hull];
    if (!sprite) return;
    const speed = Math.hypot(boat.vx, boat.vy);
    if (speed > 0.6)
      this.angle = turn(this.angle, Math.atan2(boat.vy, boat.vx), dt * (state.hull < 2 ? 7 : 4.2));
    this.gulp = Math.max(0, this.gulp - dt * 4.5);
    // A basket boat rocks as it is rowed.
    const rock = state.hull < 2 ? Math.sin(time * 6) * Math.min(0.16, speed * 0.02) : 0;
    const spin = state.hull < 2 ? this.swirl * Math.sin(time * 12) * 0.3 : 0;
    const angle = this.angle + rock + spin;
    const big = r * (1 + Math.sin(this.gulp * 5) * this.gulp * 0.05 + Math.sin(time * 1.9) * 0.012);
    this.wake -= dt * speed;
    if (this.wake <= 0) {
      this.wake = r * 0.42;
      for (const side of [-1, 1]) {
        const back = r * (state.hull < 2 ? 0.5 : 1.5);
        this.mote({
          x: bx - Math.cos(this.angle) * back - Math.sin(this.angle) * side * r * 0.55,
          y: by - Math.sin(this.angle) * back + Math.cos(this.angle) * side * r * 0.55,
          vx: -Math.sin(this.angle) * side * r * 0.5,
          vy: Math.cos(this.angle) * side * r * 0.5,
          ...{ from: r * 0.6, to: r * 1.9, long: 1.5, alpha: 0.55, low: true },
        });
      }
    }
    batch.put(sprite, bx + r * 0.16, by + r * 0.3, {
      ...{ angle, sx: big, tone: INK, flat: 1, alpha: 0.32 },
    });
    batch.put(sprite, bx, by, { angle, sx: big });
    // The heap of trash on board says how full it is.
    const fill = Math.min(1.25, state.hold / holdOf(state));
    const heap = Math.ceil(fill * 15);
    const [cs, sn] = [Math.cos(angle), Math.sin(angle)];
    for (let i = 0; i < heap; i++) {
      const piece = this.cargo[i % 12] ?? atlas.trash[i % 6]?.[0];
      if (!piece) continue;
      const a = i * 2.4;
      const far = Math.sqrt(i / 15);
      const [ox, oy] =
        state.hull < 2
          ? [(-0.42 + Math.cos(a) * far * 0.3) * r, Math.sin(a) * far * 0.62 * r]
          : [(0.12 + Math.cos(a) * far * 0.62) * r, Math.sin(a) * far * 0.42 * r];
      batch.put(piece, bx + ox * cs - oy * sn, by + ox * sn + oy * cs, {
        ...{ angle: angle + a, sx: (r * 0.44) / piece.w },
      });
    }
    if (state.friend > 0) {
      const friend = atlas.life.rua;
      if (friend) {
        const a = time * 1.3;
        const far = r * 2.4 + 1.4;
        batch.put(friend, bx + Math.cos(a) * far, by + Math.sin(a) * far, {
          ...{ angle: a + Math.PI / 2, sx: r * 1.5 + 0.8, bend: 0.03, phase: time * 5 },
          alpha: Math.min(1, state.friend / 40),
        });
      }
    }
    if (state.work >= 0) {
      const all = (state.work >= NET ? WORK.net : WORK.find) * TICK_RATE;
      const done = Math.round((state.worked / all) * 22);
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * Math.PI * 2 - Math.PI / 2;
        const far = r * 1.5 + 0.8;
        batch.put(atlas.ball, bx + Math.cos(a) * far, by + Math.sin(a) * far, {
          ...{ sx: r * 0.17 + 0.12, tone: i < done ? GOLD : INK, alpha: i < done ? 1 : 0.4 },
        });
      }
    }
    if (this.cheer > 0) {
      this.cheer -= dt;
      if (Math.random() < dt * 40)
        this.burst(
          bx + (Math.random() - 0.5) * this.sight * 1.5,
          by + (Math.random() - 0.5) * this.sight * 0.9,
          ...([7, r * 0.55, Math.random() < 0.5 ? GOLD : FOAM, true] as const),
        );
    }
  }

  private drawMotes(dt: number, low: boolean) {
    const { batch, atlas } = this;
    if (dt)
      this.motes = this.motes.filter((mote) => {
        mote.t += dt;
        mote.x += mote.vx * dt;
        mote.y += mote.vy * dt;
        mote.vx *= 1 - Math.min(1, dt * 2.4);
        mote.vy *= 1 - Math.min(1, dt * 2.4);
        return mote.t < mote.long;
      });
    for (const { x, y, t, long, from, to, tone, alpha, sprite, low: under } of this.motes) {
      if (under !== low || t < 0) continue;
      const k = t / long;
      const ease = 1 - (1 - k) ** 2;
      batch.put(atlas[sprite], x, y, {
        ...{ sx: from + (to - from) * ease, tone, alpha: alpha * (1 - k), angle: t * 2 },
      });
    }
  }

  /** At the edge of the window: the way to the raft when full, to the last pieces, to what is left. */
  private drawArrows(state: State, layout: Layout, clean: number, full: boolean) {
    const sea = seaOf(state);
    const { boat } = state;
    const point = (x: number, y: number, tone?: Tone) => {
      const at = this.at(x, y);
      const edge = edgePoint(this.camera, at.x, at.y);
      if (!edge) return;
      const spot = this.place(edge.x, edge.y);
      const size = (46 + Math.sin(this.time * 6) * 4) / this.camera.scale;
      this.batch.put(this.atlas.arrow, spot.x, spot.y, {
        angle: edge.angle,
        sx: size,
        ...(tone && { tone }),
      });
    };
    if (state.phase === 'yard') return;
    if (state.fuel < tankOf(state) * THIRSTY) {
      const can = [...state.cans].sort(
        (a, b) => Math.hypot(a.x - boat.x, a.y - boat.y) - Math.hypot(b.x - boat.x, b.y - boat.y),
      )[0];
      if (can) point(can.x, can.y, PETROL);
    }
    if (full || isAwaited(state)) point(layout.raft.x, layout.raft.y);
    if (sea.done || clean > 0.8) {
      const nearest = [
        ...layout.nets.filter((_, i) => !((sea.nets >> i) & 1)),
        ...layout.finds.filter((_, i) => !((sea.finds >> i) & 1)),
        ...(layout.letter && !sea.letter ? [layout.letter] : []),
      ].sort(
        (a, b) => Math.hypot(a.x - boat.x, a.y - boat.y) - Math.hypot(b.x - boat.x, b.y - boat.y),
      )[0];
      if (nearest) point(nearest.x, nearest.y, [0.75, 1, 0.85]);
    }
    if (full || sea.done || clean < 0.72) return;
    const last = this.nearest(state, layout, boat.x, boat.y);
    if (last >= 0) point(layout.x[last] ?? 0, layout.y[last] ?? 0);
  }

  private seek = { at: -1, piece: -1 };
  private nearest(state: State, layout: Layout, x: number, y: number): number {
    const sea = seaOf(state);
    if (
      this.seek.at === state.tick - (state.tick % 15) &&
      this.seek.piece >= 0 &&
      !isGone(sea, this.seek.piece)
    )
      return this.seek.piece;
    let best = -1;
    let least = Number.POSITIVE_INFINITY;
    around(state.bay, x, y, layout.r * 2, (i) => {
      if (sizeOf(layout, i) > state.hull || isGone(sea, i)) return;
      const far = Math.hypot((layout.x[i] ?? 0) - x, (layout.y[i] ?? 0) - y);
      if (far < least) {
        least = far;
        best = i;
      }
    });
    this.seek = { at: state.tick - (state.tick % 15), piece: best };
    return best;
  }
}

interface View {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}
const inView = (v: View, x: number, y: number, room: number) =>
  x > v.x0 - room && x < v.x1 + room && y > v.y0 - room && y < v.y1 + room;

function turn(from: number, to: number, most: number): number {
  const gap = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + Math.max(-1, Math.min(1, most)) * gap;
}

/** How far each place is from the nearest land, a byte each (`COAST`). */
function coastOf(layout: Layout): Uint8Array {
  const out = new Uint8Array(COAST_SIDE * COAST_SIDE);
  const half = layout.r * MARGIN;
  const step = (2 * half) / COAST_SIDE;
  for (let row = 0; row < COAST_SIDE; row++)
    for (let column = 0; column < COAST_SIDE; column++) {
      const x = (column + 0.5) * step - half;
      const y = (row + 0.5) * step - half;
      let least = COAST.far;
      for (const rock of layout.rocks)
        least = Math.min(least, Math.hypot(x - rock.x, y - rock.y) - rock.r);
      out[row * COAST_SIDE + column] = Math.round(
        Math.max(0, Math.min(1, (least + COAST.land) / COAST.far)) * 255,
      );
    }
  return out;
}
