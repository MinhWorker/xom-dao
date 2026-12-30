/** The picture: paper, hills, land, castle, cat and what flies between them. It reads the rules' state and changes nothing. */
import { heightAt, type Level } from '../server/game/levels.js';
import { type Event, PULL, SLING, type State } from '../server/game/model.js';
import type { Body } from '../server/game/physics.js';
import { FORMS, type Form, pieceOf, type Stuff } from '../server/game/pieces.js';
import { isFruit, isRat, launchOf } from '../server/game/rules.js';
import {
  type Camera,
  castleOf,
  type Frame,
  follow,
  framed,
  reach,
  toScreen,
  wholeOf,
} from './camera.js';
import { catBody, catHead, collar, type Look } from './cat.js';
import { Fx, gusts } from './fx.js';
import { DYE, dot, line, oval, type Pen, print, sheet, texture } from './ink.js';
import { PLOT, paintLand } from './land.js';
import { LOOKS, type Place } from './places.js';
import { bride, fat, groom, guard, type Mood, small } from './rats.js';
import { block, crackers, drum, FRUIT_PRINTS, jar } from './wares.js';

/** Where the cat sits. */
const CAT = { x: -2.05, y: 0 };
/** Sprites are painted this much larger than the widest view shows them, for the closer one. */
const CLOSER = 1.35;
const CRIES = ['Chít!', 'Ối!', 'Á!', 'Chí chít!', 'Úi!'];

export interface Pull {
  x: number;
  y: number;
}

interface Sprite {
  canvas: HTMLCanvasElement;
  /** Its middle, in px of its own. */
  half: number;
}

export class View {
  private readonly pen: CanvasRenderingContext2D;
  private width = 1;
  private height = 1;
  private dpr = 1;
  private low = false;
  private level: Level | null = null;
  private place = LOOKS[0] as Place;
  private camera: Camera = { x: 10, y: 5, scale: 30 };
  private whole: Frame = { left: -3, right: 24, low: -2, high: 9 };
  private castle: Frame = this.whole;
  private readonly sprites = new Map<string, Sprite>();
  private spriteScale = 0;
  private sky: HTMLCanvasElement | null = null;
  private strips: { canvas: HTMLCanvasElement; scale: number; foot: number }[] = [];
  private ground: { canvas: HTMLCanvasElement; scale: number } | null = null;
  readonly fx = new Fx();
  private clock = 0;
  private shake = 0;
  /** How far the sling is pulled (m from its rest); `null` when nobody holds it. */
  pull: Pull | null = null;
  /** Where the hint says to pull it, and where to tap. */
  hint: { pull: Pull; tap: { x: number; y: number } | null } | null = null;
  /** The pouch after a shot, swinging back. */
  private snap = 9;
  private snapped: Pull = { x: 0, y: 0 };
  private mood: { look: Look; until: number } = { look: 'wait', until: 0 };
  private trail: { x: number; y: number }[] = [];
  private oldTrail: { x: number; y: number }[] = [];
  private trailId = 0;
  private trickAt: { x: number; y: number } | null = null;
  /** What a fruit was turned by in the air, kept once it tumbles. */
  private readonly turned = new Map<number, number>();
  private readonly shiver = new Map<number, number>();
  /** Looks at the castle when a level opens, before the sling. */
  private intro = 0;
  private held: Camera | null = null;
  private stale = true;
  private idle = 0;

  constructor(private readonly canvas: HTMLCanvasElement) {
    this.pen = canvas.getContext('2d') as CanvasRenderingContext2D;
  }

  load(level: Level, place: number, state: State, fresh: boolean) {
    this.level = level;
    const look = LOOKS[place] as Place;
    const moved = look !== this.place || !this.sky;
    this.place = look;
    this.whole = wholeOf(level.bodies, level.shelves);
    this.castle = castleOf(level.bodies);
    this.fx.clear();
    this.fx.thin = this.low;
    this.trail = [];
    this.oldTrail = [];
    this.trickAt = null;
    this.pull = null;
    this.hint = null;
    this.snap = 9;
    this.turned.clear();
    this.shiver.clear();
    this.mood = { look: 'wait', until: 0 };
    this.paint(moved);
    this.intro = fresh && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 1.5 : 0;
    this.camera = this.intro ? this.near() : this.wide();
    this.stale = true;
    void state;
  }

  /** The same level from the start: the last shot's trail stays to aim by. */
  restart() {
    this.fx.clear();
    this.oldTrail = this.trail.length ? this.trail : this.oldTrail;
    this.trail = [];
    this.turned.clear();
    this.shiver.clear();
    this.mood = { look: 'wait', until: 0 };
    this.intro = 0;
    this.stale = true;
  }

  setGraphics(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    this.fx.thin = low;
    this.resize(this.width, this.height);
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, width);
    this.height = Math.max(1, height);
    this.dpr = Math.min(window.devicePixelRatio || 1, this.low ? 1.25 : 2);
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    if (this.level) {
      this.paint(true);
      this.camera = this.wide();
    }
    this.stale = true;
  }

  /** Looks at one part of the world and stays there, for a staged picture. */
  frame(frame: Frame) {
    this.held = framed(frame, this.width, this.height, 200);
    this.camera = this.held;
  }

  redraw() {
    this.stale = true;
  }

  private wide = () => framed(this.whole, this.width, this.height);
  private near(): Camera {
    const near = framed(this.castle, this.width, this.height);
    const wide = this.wide();
    return { ...near, scale: Math.min(near.scale, wide.scale * CLOSER), y: this.lift(near, wide) };
  }
  /** Keeps the soil at the foot when the closer view may not come as close as it could. */
  private lift(near: Camera, wide: Camera) {
    const scale = Math.min(near.scale, wide.scale * CLOSER);
    return this.castle.low + this.height / scale / 2;
  }

  /** Paints what a level and the window's size settle once. */
  private paint(all: boolean) {
    const { level, place, width, height, dpr } = this;
    if (!level) return;
    const scale = this.wide().scale;
    const wanted = Math.min(130, scale * dpr * CLOSER);
    if (Math.abs(wanted - this.spriteScale) > 1) {
      this.sprites.clear();
      this.spriteScale = wanted;
    }
    const landScale = Math.min(wanted, this.low ? 45 : 85);
    this.ground = { canvas: paintLand(level, place, landScale), scale: landScale };
    if (!all && this.sky) return;
    const [sky, pen] = sheet(width * dpr, height * dpr);
    const fade = pen.createLinearGradient(0, 0, 0, height * dpr);
    fade.addColorStop(0, place.paper[0]);
    fade.addColorStop(0.8, place.paper[1]);
    pen.fillStyle = fade;
    pen.fillRect(0, 0, sky.width, sky.height);
    if (!this.low) texture(pen, dpr);
    this.sky = sky;
    // The strips are drawn for a window 13 m high, whatever the castle's size.
    const unit = height / 13;
    this.strips = ([place.far, place.near] as const).map((draw, i) => {
      const w = width / unit + (i ? 9 : 4);
      const h = 11.5;
      const s = unit * dpr * (this.low ? 0.8 : 1);
      const [canvas, strip] = sheet(w * s, (h + 1) * s);
      strip.scale(s, s);
      strip.translate(0, h);
      draw(strip, w, h);
      // Printed thinner than what stands in front of it.
      strip.setTransform(1, 0, 0, 1, 0, 0);
      strip.globalCompositeOperation = 'source-atop';
      strip.globalAlpha = i ? 0.46 : 0.4;
      strip.fillStyle = place.paper[1];
      strip.fillRect(0, 0, canvas.width, canvas.height);
      return { canvas, scale: unit, foot: h };
    });
  }

  private sprite(key: string, reachOf: number, draw: (pen: Pen) => void): Sprite {
    const known = this.sprites.get(key);
    if (known) return known;
    const half = Math.ceil(reachOf * this.spriteScale) + 2;
    const [canvas, pen] = sheet(half * 2, half * 2);
    pen.translate(half, half);
    pen.scale(this.spriteScale, this.spriteScale);
    draw(pen);
    if (!this.low) texture(pen, Math.max(0.6, this.spriteScale / 60));
    const made = { canvas, half };
    this.sprites.set(key, made);
    return made;
  }

  private spriteOf(body: Body, mood: Mood): Sprite {
    const { what, stuff, size, hp } = pieceOf(body.kind);
    const { kind } = body;
    if (what === 'block') {
      const form = kind[1] as Form;
      const worn = body.hp > hp * 0.75 ? 0 : body.hp > hp * 0.4 ? 1 : 2;
      return this.sprite(`${kind}${worn}`, Math.hypot(...FORMS[form]) / 2 + 0.35, (pen) =>
        block(pen, stuff as Stuff, form, worn),
      );
    }
    if (what === 'rat') {
      const r = size[0] / 2;
      const n = kind === 'm' ? body.id % 12 : 0;
      return this.sprite(`${kind}${mood}${n}`, r * 1.75, (pen) => {
        pen.scale(r, r);
        if (kind === 'm') small(pen, mood, n);
        else if (kind === 'M') fat(pen, mood);
        else if (kind === 'H') guard(pen, mood);
        else if (kind === 'Q') bride(pen, mood);
        else groom(pen, mood);
      });
    }
    const draw = { g: jar, x: crackers, z: drum }[kind] ?? FRUIT_PRINTS[kind];
    return this.sprite(kind, 0.85, (pen) => draw?.(pen));
  }

  /** Something the rules did: what it looks like. */
  happen(event: Event, state: State) {
    this.stale = true;
    this.idle = 0;
    switch (event.kind) {
      case 'shoot':
        this.snap = 0;
        this.oldTrail = this.trail;
        this.trail = [];
        this.trailId = event.id;
        this.trickAt = null;
        this.pull = null;
        this.hint = null;
        this.intro = 0;
        this.mood = { look: 'aim', until: this.clock + 9 };
        break;
      case 'trick':
        this.trickAt = { x: event.x, y: event.y };
        if (event.fruit !== 'mit') this.fx.puff(event.x, event.y, 0.4, 4);
        break;
      case 'hit':
        if (event.force > 3.6) this.fx.puff(event.x, event.y, 0.2, 2);
        if (event.hurt && isRat(event.what)) this.shiver.set(event.id, 0.5);
        break;
      case 'gone':
        this.vanish(event);
        break;
      case 'blast':
        this.fx.blast(event.x, event.y, event.reach);
        this.shake = 0.4;
        break;
      case 'won':
        this.mood = { look: 'joy', until: Number.POSITIVE_INFINITY };
        break;
      case 'lost':
        this.mood = { look: 'sulk', until: Number.POSITIVE_INFINITY };
        break;
      case 'ready':
        this.mood = { look: 'wait', until: 0 };
        break;
      default:
        break;
    }
    void state;
  }

  private vanish(event: Extract<Event, { kind: 'gone' }>) {
    const { x, y, what: kind, why } = event;
    this.turned.delete(event.id);
    if (why === 'away') return;
    const { what, stuff, size } = pieceOf(kind);
    if (why === 'water') {
      this.fx.splash(x, -0.65, size[0]);
      if (what === 'rat') this.fx.word(x, 0.6, 'Ùm!', 0.8, DYE.indigo);
      if (kind === 'g') this.fx.gold(x, 0);
      return;
    }
    if (what === 'fruit') {
      if (kind !== 'mit') this.fx.puff(x, y, 0.3, 4);
      return;
    }
    if (what === 'rat') {
      this.fx.puff(x, y, size[0] * 0.75, 6);
      this.fx.rice(x, y, 8);
      const cry = kind === 'K' ? 'Trời ơi!' : CRIES[event.id % CRIES.length];
      this.fx.word(x, y + 0.5, cry ?? '', kind === 'm' ? 0.75 : 1);
      this.mood = { look: 'joy', until: this.clock + 0.9 };
      return;
    }
    if (kind === 'g') {
      this.fx.gold(x, y);
      this.fx.scraps(event, size[0], size[1], [DYE.yellow, DYE.red]);
      return;
    }
    if (kind === 'x') {
      this.fx.scraps(event, 1, 1, [DYE.red, DYE.brick, DYE.yellow]);
      return;
    }
    const fills = {
      t: [DYE.straw, '#dcc05c', DYE.red],
      s: [DYE.shell, DYE.shell, DYE.indigo],
      d: [DYE.stone, '#c9c4b4'],
    };
    this.fx.scraps(event, size[0], size[1], stuff ? fills[stuff] : [DYE.red]);
  }

  /** Where a point of the world is in the window, in CSS px. */
  at(x: number, y: number) {
    return toScreen(this.camera, x, y, this.width, this.height);
  }
  /** Px to a metre while aiming. */
  get metre() {
    return this.wide().scale;
  }
  /** The camera has come back to the sling. */
  get home() {
    return Math.abs(this.camera.scale - this.wide().scale) < 0.5;
  }

  private look(state: State): Camera {
    if (this.held) return this.held;
    const wide = this.wide();
    if (this.intro > 0) return this.near();
    if (this.pull || state.phase === 'aim' || state.phase === 'lost') return wide;
    const live = state.live && state.bodies.find((b) => b.id === state.live?.id);
    if (live && (state.live?.since ?? 0) < 0) {
      const over = live.x > 6 ? this.near() : wide;
      return reach(over, live.x, live.y, this.width, this.height);
    }
    return this.near();
  }

  draw(state: State, dt: number, alpha: number) {
    const { level } = this;
    if (!level || !this.sky) return;
    this.clock += dt;
    if (this.intro > 0) this.intro -= dt;
    const target = this.look(state);
    const before = this.camera;
    this.camera = follow(
      before,
      target,
      dt,
      this.intro > 0 ? 3 : state.phase === 'fly' ? 4.5 : 3.6,
    );
    const cameraMoves =
      Math.abs(before.x - this.camera.x) + Math.abs(before.y - this.camera.y) > 1e-4 ||
      Math.abs(before.scale - this.camera.scale) > 1e-3;
    const moving =
      this.stale ||
      cameraMoves ||
      this.fx.busy ||
      this.snap < 1 ||
      this.shake > 0 ||
      this.shiver.size > 0 ||
      !!this.pull ||
      !!this.hint ||
      state.bodies.some((b) => !b.asleep);
    this.idle += dt;
    // At rest only the wind and the blinking go on, a few times a second.
    if (!moving && this.idle < (level.wind && !this.low ? 0.05 : 0.12)) return;
    this.idle = 0;
    this.stale = false;
    this.snap += dt * 3.2;
    this.shake = Math.max(0, this.shake - dt);
    for (const [id, left] of this.shiver) {
      if (left > dt) this.shiver.set(id, left - dt);
      else this.shiver.delete(id);
    }
    this.fx.step(dt);
    this.follow(state);
    this.compose(state, level, alpha);
  }

  /** Keeps the dots a fruit leaves behind it. */
  private follow(state: State) {
    const { live } = state;
    if (!live || live.since >= 0 || live.id !== this.trailId) return;
    const body = state.bodies.find((b) => b.id === live.id);
    const last = this.trail[this.trail.length - 1];
    if (body && (!last || Math.hypot(body.x - last.x, body.y - last.y) > 0.62))
      this.trail.push({ x: body.x, y: body.y });
  }

  private compose(state: State, level: Level, alpha: number) {
    const { pen, dpr, camera, width, height, place } = this;
    const shift = this.shake > 0 && !this.low ? Math.sin(this.clock * 70) * this.shake * 14 : 0;
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.drawImage(this.sky as HTMLCanvasElement, 0, 0);
    const horizon = this.at(0, 0).y;
    const wide = this.wide();
    this.strips.forEach(({ canvas, scale, foot }, i) => {
      const drift = i ? 0.42 : 0.14;
      const zoom = 1 + (camera.scale / wide.scale - 1) * drift * 1.4;
      const k = (scale / (canvas.height / (foot + 1))) * zoom;
      const x = -(camera.x - wide.x) * wide.scale * drift - (canvas.width * k - width) / 2;
      const sink = i ? 4 : -8;
      const top = height - (height - horizon) * (i ? 1 : 0.94) - foot * scale * zoom + sink;
      pen.drawImage(canvas, x * dpr, top * dpr, canvas.width * k * dpr, canvas.height * k * dpr);
    });

    if (level.land.length > 1) {
      pen.fillStyle = place.water;
      pen.fillRect(0, horizon * dpr - 1, width * dpr, height * dpr);
    }

    const s = camera.scale * dpr;
    const toWorld = () =>
      pen.setTransform(
        s,
        0,
        0,
        s,
        (width / 2 - camera.x * camera.scale + shift) * dpr,
        (height / 2 + camera.y * camera.scale + shift * 0.6) * dpr,
      );
    toWorld();
    if (level.wind && !this.low)
      gusts(
        pen,
        level.wind,
        this.clock,
        camera.x - width / camera.scale / 2,
        camera.x + width / camera.scale / 2,
        height / camera.scale - 3,
      );
    if (this.ground) {
      const { canvas, scale } = this.ground;
      pen.drawImage(canvas, PLOT.left, -PLOT.high, canvas.width / scale, canvas.height / scale);
    }
    if (level.wind) this.streamer(level.wind);
    this.dots(state, level);
    this.sling(true);
    for (const body of state.bodies) {
      if (isFruit(body.kind)) continue;
      this.put(body, state, alpha);
      toWorld();
    }
    for (const body of state.bodies)
      if (isFruit(body.kind)) {
        this.put(body, state, alpha);
        toWorld();
      }
    this.cat(state, level);
    this.fx.draw(pen);
  }

  private put(body: Body, state: State, alpha: number) {
    const { pen, camera, dpr, width, height } = this;
    const late = body.asleep ? 0 : alpha / 60;
    const x = body.x + body.vx * late;
    const y = body.y + body.vy * late;
    let a = body.a + body.w * late;
    let mood: Mood = 'calm';
    const { what, hp } = pieceOf(body.kind);
    if (what === 'rat') {
      const { live } = state;
      const coming = live && live.since < 0;
      const falling = body.vy < -2;
      if (body.hp < hp * 0.5 || this.shiver.has(body.id)) mood = 'hurt';
      else if (coming || falling) mood = 'fright';
      else if ((this.clock * 0.9 + body.id * 0.37) % 3.1 < 0.13) mood = 'blink';
    }
    if (what === 'fruit') {
      const flying = state.live?.id === body.id && state.live.since < 0;
      if (flying && body.kind !== 'chuoi' && body.kind !== 'cam') {
        a = body.kind === 'sau' && state.live?.spent ? 0 : Math.atan2(body.vy, body.vx);
        if (body.kind === 'nhan' || body.kind === 'sau' || body.kind === 'mit') a *= 0.6;
        this.turned.set(body.id, a - body.a);
      } else if (flying && !state.live?.spent) {
        a = -this.clock * (body.kind === 'chuoi' ? 9 : 5);
        this.turned.set(body.id, a - body.a);
      } else a += this.turned.get(body.id) ?? 0;
    }
    const jolt = this.shiver.get(body.id);
    const sprite = this.spriteOf(body, mood);
    const k = (camera.scale * dpr) / this.spriteScale;
    const at = toScreen(camera, x, y, width, height);
    const off = jolt ? Math.sin(this.clock * 60) * jolt * 4 : 0;
    pen.setTransform(
      Math.cos(a) * k,
      -Math.sin(a) * k,
      Math.sin(a) * k,
      Math.cos(a) * k,
      (at.x + off) * dpr,
      at.y * dpr,
    );
    pen.drawImage(sprite.canvas, -sprite.half, -sprite.half);
  }

  /** Where the pouch is, from its rest. */
  private pouch(): Pull {
    if (this.pull) return this.pull;
    if (this.snap >= 1) return { x: 0, y: 0 };
    const k = Math.cos(this.snap * 21) * (1 - this.snap) ** 2 * (this.snap < 0.05 ? 1 : -0.5);
    return { x: this.snapped.x * k, y: this.snapped.y * k };
  }
  /** Remembers where the pouch was let go. */
  release(pull: Pull) {
    this.snapped = pull;
  }

  /** The fork, and the half of the band that lies behind the fruit. */
  private sling(back: boolean) {
    const { pen } = this;
    const { x, y } = this.pouch();
    const [px, py] = [SLING.x + x, -(SLING.y + y)];
    const band = (fx: number, fy: number) => {
      line(pen, `M${fx} ${fy} L${px} ${py + 0.05}`, 0.19);
      line(pen, `M${fx} ${fy} L${px} ${py + 0.05}`, 0.1, DYE.brick);
    };
    if (back) {
      line(pen, 'M.08 -1.3 C.2 -1.7 .42 -1.9 .44 -2.44', 0.36);
      line(pen, 'M.08 -1.3 C.2 -1.7 .42 -1.9 .44 -2.44', 0.22, '#6d4524');
      band(0.43, -2.34);
    } else {
      band(-0.38, -2.3);
      line(pen, 'M.04 .2 C.02 -.5 .06 -.9 .05 -1.32 C0 -1.75 -.36 -1.9 -.4 -2.42', 0.42);
      line(pen, 'M.04 .2 C.02 -.5 .06 -.9 .05 -1.32 C0 -1.75 -.36 -1.9 -.4 -2.42', 0.27, DYE.brown);
      line(pen, 'M-.02 -.1 C-.04 -.5 0 -.8 -.02 -1.2', 0.04);
      for (const h of [-0.95, -1.08, -1.21]) line(pen, `M-.14 ${h} h.36`, 0.07, DYE.red);
    }
  }

  private cat(state: State, level: Level) {
    const { pen } = this;
    const fruit = level.fruits[state.shot];
    const loaded =
      !!fruit &&
      state.phase !== 'won' &&
      state.phase !== 'lost' &&
      (state.phase === 'aim' || !state.live || this.snap > 1.6);
    const { x, y } = this.pouch();
    const [px, py] = [SLING.x + x, -(SLING.y + y)];
    const { look, until } = this.mood;
    const face: Look = this.pull
      ? 'aim'
      : this.clock < until
        ? look
        : this.clock % 4.3 < 0.14
          ? 'blink'
          : 'wait';
    const lean = this.pull ? Math.max(-0.1, x * 0.09) : 0;
    const hop = face === 'joy' ? Math.abs(Math.sin(this.clock * 9)) * 0.22 : 0;
    pen.save();
    pen.translate(CAT.x, -hop);
    pen.rotate(lean);
    const body = this.sprite('cat', 2.4, (p) => {
      p.translate(0, 1);
      catBody(p);
    });
    const k = 1 / this.spriteScale;
    pen.drawImage(
      body.canvas,
      -body.half * k,
      -body.half * k - 1,
      body.half * 2 * k,
      body.half * 2 * k,
    );
    pen.restore();

    if (loaded && fruit) {
      const draw = this.spriteOf({ kind: fruit, hp: 1 } as Body, 'calm');
      pen.save();
      pen.translate(px, py);
      if (this.pull) pen.rotate(Math.atan2(y, -x) * (fruit === 'cam' ? 1 : 1));
      pen.drawImage(
        draw.canvas,
        -draw.half * k,
        -draw.half * k,
        draw.half * 2 * k,
        draw.half * 2 * k,
      );
      pen.restore();
    }
    this.sling(false);
    // The leather, and the paw that holds it.
    const out = Math.hypot(x, y) > 0.05 ? Math.atan2(-y, x) : Math.PI;
    const leather = loaded ? 0.38 : 0.12;
    pen.save();
    pen.translate(px, py);
    pen.rotate(out);
    line(pen, `M${leather * 0.2} -.24 Q${leather + 0.12} 0 ${leather * 0.2} .24`, 0.19);
    line(pen, `M${leather * 0.2} -.24 Q${leather + 0.12} 0 ${leather * 0.2} .24`, 0.09, DYE.brown);
    pen.restore();
    const holds = loaded && (this.pull !== null || state.phase === 'aim');
    const shoulder = { x: CAT.x + 0.32 + lean, y: -1.42 - hop };
    const paw = holds
      ? { x: px + Math.cos(out) * (leather + 0.1), y: py + Math.sin(out) * (leather + 0.1) }
      : face === 'joy'
        ? { x: CAT.x + 1.15, y: -2.5 - hop }
        : { x: CAT.x + 0.9, y: -0.75 };
    const elbow = { x: (shoulder.x + paw.x) / 2 + 0.05, y: Math.max(shoulder.y, paw.y) + 0.22 };
    const arm = `M${shoulder.x} ${shoulder.y} Q${elbow.x} ${elbow.y} ${paw.x} ${paw.y}`;
    line(pen, arm, 0.4);
    line(pen, arm, 0.25, DYE.yellow);
    print(pen, oval(paw.x, paw.y, 0.19), DYE.shell, 0.07);

    pen.save();
    pen.translate(CAT.x + 0.08 + lean * 2, -2.12 - hop);
    pen.rotate(
      lean * 0.6 + (face === 'aim' && this.pull ? Math.max(-0.35, Math.min(0.2, y * 0.25)) : 0),
    );
    const head = this.sprite(`head-${face}`, 1.15, (p) => catHead(p, face));
    pen.drawImage(
      head.canvas,
      -head.half * k,
      -head.half * k,
      head.half * 2 * k,
      head.half * 2 * k,
    );
    pen.translate(-0.06, 0.52);
    collar(pen);
    pen.restore();
  }

  /** The way of the last shot, the start of the next one, and the hint. */
  private dots(state: State, level: Level) {
    const { pen } = this;
    const flying = state.phase === 'fly' && state.live;
    const trail = this.trail.length ? this.trail : this.oldTrail;
    trail.forEach(({ x, y }, i) => {
      dot(
        pen,
        x,
        -y,
        (i % 3 ? 0.055 : 0.09) + (flying ? 0.02 : 0),
        flying ? DYE.shell : 'rgb(36 28 23 / 0.5)',
      );
    });
    if (this.trickAt) line(pen, oval(this.trickAt.x, -this.trickAt.y, 0.26), 0.07, DYE.red);
    const way = (
      pull: Pull,
      seconds: number,
      see: (x: number, y: number, i: number, n: number) => void,
    ) => {
      const from = launchOf({ x: pull.x * 100, y: pull.y * 100 });
      const n = Math.round(seconds / 0.055);
      let { x, y, vx, vy } = from;
      for (let i = 0; i < n * 3; i++) {
        vx += (level.wind * 0.055) / 3;
        vy -= (10 * 0.055) / 3;
        x += (vx * 0.055) / 3;
        y += (vy * 0.055) / 3;
        if (y < heightAt(level.land, x)) return;
        if (i % 3 === 2) see(x, y, i / 3, n);
      }
    };
    if (this.pull && Math.hypot(this.pull.x, this.pull.y) * 100 >= PULL.least)
      way(this.pull, 0.78, (x, y, i, n) => {
        dot(pen, x, -y, 0.145 * (1 - (i / n) * 0.55), DYE.ink);
        dot(pen, x, -y, 0.085 * (1 - (i / n) * 0.55), DYE.shell);
      });
    const { hint } = this;
    if (!hint || state.phase !== 'aim') return;
    const beat = (this.clock * 0.8) % 1;
    const from = { x: SLING.x, y: SLING.y };
    const to = { x: SLING.x + hint.pull.x, y: SLING.y + hint.pull.y };
    way(hint.pull, 1.5, (x, y) => dot(pen, x, -y, 0.06, DYE.red));
    line(pen, oval(to.x, -to.y, 0.5), 0.09, DYE.red);
    if (!this.pull) {
      const t = Math.min(1, beat * 1.6);
      const ease = t * t * (3 - 2 * t);
      print(
        pen,
        oval(from.x + (to.x - from.x) * ease, -(from.y + (to.y - from.y) * ease), 0.24),
        DYE.red,
        0.08,
      );
    }
    if (hint.tap) {
      line(pen, oval(hint.tap.x, -hint.tap.y, 0.3 + beat * 0.4), 0.08, DYE.red);
      dot(pen, hint.tap.x, -hint.tap.y, 0.16, DYE.red);
    }
  }

  /** A long flag that shows the wind. */
  private streamer(wind: number) {
    const { pen } = this;
    line(pen, 'M4.4 .1 V-3.3', 0.16);
    line(pen, 'M4.4 .1 V-3.3', 0.07, DYE.straw);
    const long = 0.7 + Math.abs(wind) * 0.42;
    const way = Math.sign(wind);
    const wave = (t: number) => Math.sin(t * 5 - this.clock * 7) * 0.13 * t;
    const flag = new Path2D();
    flag.moveTo(4.4, -3.25);
    for (let i = 1; i <= 8; i++)
      flag.lineTo(4.4 + way * long * (i / 8), -3.12 + wave(i / 8) - 0.1 * (1 - i / 8));
    for (let i = 7; i >= 0; i--)
      flag.lineTo(4.4 + way * long * (i / 8), -2.9 + wave(i / 8) + 0.1 * (1 - i / 8));
    flag.closePath();
    print(pen, flag, DYE.red, 0.07);
  }
}
