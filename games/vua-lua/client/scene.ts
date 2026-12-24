/**
 * The farm on screen. What stands still (land, buildings, crops by kind and age) is painted once per
 * window size into pictures; a frame lays them down in depth order, sways the rows of rice, and
 * adds the people, the weather and what has just happened.
 */
import { type Item, STATION_IDS, type StationId, type Weather } from '../server/game/content.js';
import { blocked, droneDoes, jobOf, workOf } from '../server/game/farm.js';
import { seasonOf, up } from '../server/game/house.js';
import type { Event, Job, Plot, State } from '../server/game/model.js';
import { enough } from '../server/game/trade.js';
import { buildCost, isOpen, landCost } from '../server/game/tree.js';
import { FIELD } from '../server/game/tuning.js';
import { haltOf, paceOf, tierOf } from '../server/game/works.js';
import { type BuildingId, paintBuilding, paintLot } from './buildings.js';
import { AGES, ageOf, type Bed, paintBed, paintRow, ROWS, rowAt } from './crops.js';
import { money, number } from './format.js';
import { CROP_ICON, type IconId, INK, iconUrl } from './icons.js';
import type { Ctx } from './iso.js';
import { paintBanyan, paintLand, RIVER_Y } from './land.js';
import {
  FRAMES,
  type Pose,
  paintBoat,
  paintBuffalo,
  paintDrone,
  paintDuck,
  paintEgret,
  paintFarmer,
  paintMat,
  paintTractor,
  SHIRTS,
} from './people.js';
import {
  BANYAN,
  BUILDING_IDS,
  buildingAt,
  type Camera,
  CORNER,
  cameraOf,
  GUESTS,
  hit,
  matAt,
  PLOT_D,
  PLOT_W,
  plotAt,
  restAt,
  type Target,
  type View,
  WORLD,
} from './places.js';

interface Sprite {
  image: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Bit {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  age: number;
  size: number;
  color: string;
  kind: 'chip' | 'drop' | 'puff' | 'petal';
}
interface Note {
  x: number;
  y: number;
  text: string;
  icon: IconId | null;
  color: string;
  age: number;
}
interface Walker {
  x: number;
  y: number;
  left: boolean;
  moving: boolean;
}

interface Flyer {
  x: number;
  y: number;
  /** Height over the ground, and how far it leans into its flight. */
  z: number;
  lean: number;
  /** Set to 1 by each tap, and falls. */
  dip: number;
}

const PAPER = '#fbf1d9';
const TINT: Record<Weather, string | null> = {
  nang: null,
  may: 'rgba(70,84,96,.07)',
  mua: 'rgba(52,76,98,.17)',
  bao: 'rgba(34,48,66,.34)',
  han: 'rgba(232,140,40,.13)',
  ret: 'rgba(206,226,238,.26)',
};
const POSES: Record<Job, Pose> = {
  cay: 'hoe',
  gieo: 'bend',
  tuoi: 'pour',
  sau: 'hoe',
  gat: 'bend',
};
const JOB_ICON: Record<Exclude<Job, 'gieo'>, IconId> = {
  cay: 'ui:cuoc',
  tuoi: 'ui:nuoc',
  sau: 'ui:sau',
  gat: 'do:liem',
};
const CHIPS: Record<Job, readonly string[]> = {
  cay: ['#80552f', '#a87a4a', '#5c3a20'],
  gieo: ['#f0cf72', '#e3a62c'],
  tuoi: ['#6fb0c4', '#cfe3e6'],
  sau: ['#7a9a3a', '#3f6b3a'],
  gat: ['#ecc766', '#e3a62c', '#d5ba52'],
};
const WASTE = { sau: 'Sâu ăn', rung: 'Rụng', bao: 'Bão' } as const;
/** Where smoke or steam rises from a working house, from the middle of its lot. */
const SMOKE: Partial<Record<StationId, readonly [number, number]>> = {
  bep: [-46, -14],
  'lo-banh': [-56, -20],
  'lo-ruou': [-42, -38],
};

export class FarmView {
  private readonly c: Ctx;
  private w = 1;
  private h = 1;
  private dpr = 1;
  private view: View = 'ruong';
  private free = { left: 0, right: 1, top: 0, bottom: 1 };
  private focus: BuildingId | null = null;
  private from: Camera | null = null;
  private to: Camera = { scale: 1, x: 0, y: 0 };
  private turn = 1;
  /** Pixels per world px of the painted pictures. */
  private fine = 1;
  private land: { image: HTMLCanvasElement; season: number; fine: number } | null = null;
  private readonly sprites = new Map<string, Sprite>();
  private readonly icons = new Map<IconId, HTMLImageElement>();
  private bits: Bit[] = [];
  private notes: Note[] = [];
  private readonly walkers: Walker[] = [];
  private readonly flyers: Flyer[] = [];
  private readonly nudges = new Map<string, number>();
  /** Crop lost on each plot, told of every so often. */
  private readonly wastes = new Map<string, { count: number; item: Item; wait: number }>();
  /** The plots that drones have tapped since the last frame. */
  private readonly taps = new Set<number>();
  private boat = -1;
  private flock = 6;
  private time = 0;
  private low = false;
  private skipped = 0;
  private dt = 0;
  chosen: Target = null;
  /** Draws the farm alone, with none of the marks over it. */
  bare = false;

  constructor(private readonly canvas: HTMLCanvasElement) {
    const c = canvas.getContext('2d', { alpha: false });
    if (!c) throw new Error('No 2D canvas');
    this.c = c;
  }

  setGraphics(low: boolean) {
    if (this.low === low) return;
    this.low = low;
    this.resize(this.w, this.h);
  }

  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.dpr = Math.min(this.low ? 1.25 : 2, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.look(this.view, this.free, false, this.focus);
  }

  /** Turns to a view, shown in the free part of the window. */
  look(view: View, free: typeof this.free, glide = true, focus: BuildingId | null = null) {
    const now = this.camera();
    this.view = view;
    this.free = free;
    this.focus = focus;
    this.to = cameraOf(view, free, focus && buildingAt(focus));
    this.from = glide ? now : null;
    this.turn = glide ? 0 : 1;
    this.sharpen();
  }

  /** Holds the camera where a staged picture wants it. */
  aim(camera: Camera) {
    this.to = camera;
    this.from = null;
    this.turn = 1;
    this.sharpen();
  }

  /** Draws the sprites again, finer or coarser, when the camera's scale asks for it. */
  private sharpen() {
    const fine = Math.min(2.2, Math.max(1, Math.ceil(this.to.scale * this.dpr * 5) / 5));
    if (fine > this.fine || fine < this.fine * 0.6) {
      this.fine = fine;
      this.sprites.clear();
    }
  }

  private camera(): Camera {
    if (!this.from || this.turn >= 1) return this.to;
    const t = this.turn;
    const e = t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
    const mix = (a: number, b: number) => a + (b - a) * e;
    return {
      scale: mix(this.from.scale, this.to.scale),
      x: mix(this.from.x, this.to.x),
      y: mix(this.from.y, this.to.y),
    };
  }

  /** What is at a point of the window. */
  at(px: number, py: number, plots: number): Target {
    const { x, y, scale } = this.camera();
    return hit(x + px / scale, y + py / scale, plots);
  }

  /** Where a plot or building is in the window. */
  screenOf(target: Exclude<Target, null>) {
    const at = 'plot' in target ? plotAt(target.plot) : buildingAt(target.building);
    const { x, y, scale } = this.camera();
    return { x: (at.x - x) * scale, y: (at.y - y) * scale };
  }

  reset() {
    this.bits = [];
    this.notes = [];
    this.wastes.clear();
    this.walkers.length = 0;
    this.flyers.length = 0;
    this.boat = -1;
  }

  /** Shows what has just happened. */
  happen(event: Event) {
    switch (event.kind) {
      case 'work': {
        const at = plotAt(event.plot);
        this.nudge(`p${event.plot}`);
        if (event.by === 'drone') {
          this.taps.add(event.plot);
          if (event.job === 'cham') this.burst(at.x, at.y - 10, ['#8fb35a', '#f0cf72'], 2, false);
          else this.burst(at.x, at.y - 6, CHIPS[event.job], 3, event.job === 'tuoi');
        } else if (event.job !== 'cham')
          this.burst(at.x, at.y - 6, CHIPS[event.job], 5, event.job === 'tuoi');
        break;
      }
      case 'done': {
        const at = plotAt(event.plot);
        this.nudge(`p${event.plot}`);
        this.burst(at.x, at.y - 6, CHIPS[event.job], 9, event.job === 'tuoi');
        break;
      }
      case 'reap': {
        const at = plotAt(event.plot);
        this.note(at.x, at.y - 34, `+${number(event.count)}`, event.item);
        break;
      }
      case 'feed': {
        const at = plotAt(event.plot);
        this.burst(at.x, at.y - 6, ['#ecc766', '#80552f'], 10, false);
        break;
      }
      case 'made': {
        const at = buildingAt(event.station);
        const [item, n] = Object.entries(event.makes)[0] as [Item, number];
        this.note(at.x, at.y - 62, `+${number(n)}`, item, event.lucky ? '#b93c28' : INK);
        break;
      }
      case 'waste': {
        const key = `${event.plot}:${event.why}`;
        const held = this.wastes.get(key);
        if (held) held.count += event.count;
        else this.wastes.set(key, { count: event.count, item: event.item, wait: 0 });
        break;
      }
      case 'poke': {
        this.nudge(event.station);
        const at = buildingAt(event.station);
        this.burst(at.x - 16, at.y + 10, ['#fffdf4', '#ecc766'], 3, false);
        break;
      }
      case 'built': {
        this.nudge(event.station);
        const at = buildingAt(event.station);
        for (let i = 0; i < (this.low ? 8 : 20); i++) {
          const a = Math.random() * Math.PI * 2;
          this.bits.push({
            x: at.x + Math.cos(a) * 46,
            y: at.y + Math.sin(a) * 24,
            vx: Math.cos(a) * 34,
            vy: Math.sin(a) * 16 - 14,
            life: 0.7 + Math.random() * 0.4,
            age: 0,
            size: 7 + Math.random() * 6,
            color: '#efe0bd',
            kind: 'puff',
          });
        }
        break;
      }
      case 'sold':
        if (!event.auto) this.nudge('cho');
        break;
      case 'delivered':
        if (this.boat < 0) this.boat = 0;
        break;
    }
  }

  private nudge(key: string) {
    this.nudges.set(key, 1);
  }

  private burst(x: number, y: number, colors: readonly string[], n: number, wet: boolean) {
    if (this.bits.length > 160) return;
    for (let i = 0; i < (this.low ? Math.ceil(n / 2) : n); i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 24 + Math.random() * 60;
      this.bits.push({
        x: x + Math.cos(a) * 46 * Math.random(),
        y: y + Math.sin(a) * 18 * Math.random(),
        vx: Math.cos(a) * speed,
        vy: -50 - Math.random() * 60,
        life: 0.45 + Math.random() * 0.25,
        age: 0,
        size: 2.4 + Math.random() * 2.4,
        color: colors[i % colors.length] as string,
        kind: wet ? 'drop' : 'chip',
      });
    }
  }

  private note(x: number, y: number, text: string, icon: IconId | null, color = INK) {
    if (this.notes.length > 24) this.notes.shift();
    const near = this.notes.filter((n) => Math.abs(n.x - x) < 30 && n.age < 0.4).length;
    this.notes.push({ x, y: y - near * 17, text, icon, color, age: 0 });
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

  /** A picture painted once: `paint` draws around (0, 0), within `box`. */
  private sprite(
    key: string,
    [left, top, right, bottom]: readonly [number, number, number, number],
    paint: (c: Ctx) => void,
  ): Sprite {
    let sprite = this.sprites.get(key);
    if (!sprite) {
      const image = document.createElement('canvas');
      image.width = Math.ceil((right - left) * this.fine);
      image.height = Math.ceil((bottom - top) * this.fine);
      const c = image.getContext('2d') as Ctx;
      c.scale(this.fine, this.fine);
      c.translate(-left, -top);
      paint(c);
      sprite = { image, x: left, y: top, w: image.width / this.fine, h: image.height / this.fine };
      this.sprites.set(key, sprite);
    }
    return sprite;
  }

  private put(sprite: Sprite, x: number, y: number) {
    this.c.drawImage(sprite.image, x + sprite.x, y + sprite.y, sprite.w, sprite.h);
  }

  draw(state: State, dt: number) {
    this.time += dt;
    this.dt += dt;
    if (this.turn < 1) this.turn = Math.min(1, this.turn + dt / 0.65);
    // On low graphics every other frame is left out, but for the glide.
    if (this.low && this.turn >= 1 && ++this.skipped % 2) return;
    this.move(this.low ? dt * 2 : dt, state);
    const { c } = this;
    const { x, y, scale } = this.camera();
    const k = scale * this.dpr;
    c.setTransform(k, 0, 0, k, -x * k, -y * k);
    this.drawLand(state);
    this.drawSky(state);
    const items: { y: number; draw(): void }[] = [];
    const seen = {
      left: x - 120,
      right: x + this.w / scale + 120,
    };
    const shown = (at: { x: number }) => at.x > seen.left && at.x < seen.right;
    for (let i = 0; i < FIELD.plots; i++) {
      const at = plotAt(i);
      if (!shown(at)) continue;
      this.drawBed(state, i, at);
      const plot = state.plots[i];
      if (plot && (plot.stage === 'grow' || plot.stage === 'ripe'))
        this.cropItems(plot, i, at, items);
    }
    this.handItems(state, items, shown);
    this.duckItems(state, items, shown);
    if (shown(GUESTS)) this.guestItems(state, items);
    for (const id of BUILDING_IDS) {
      const at = buildingAt(id);
      if (shown(at)) items.push({ y: at.y + 6, draw: () => this.drawBuilding(state, id, at) });
    }
    if (shown(BANYAN)) items.push({ y: BANYAN.y, draw: () => this.drawBanyan() });
    items.sort((a, b) => a.y - b.y);
    for (const item of items) item.draw();
    this.drawDrones(state);
    this.dt = 0;
    this.drawBoat();
    this.drawFlock();
    this.drawBits();
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.drawWeather(state.weather);
    c.setTransform(k, 0, 0, k, -x * k, -y * k);
    for (let i = 0; !this.bare && i <= Math.min(state.plots.length, FIELD.plots - 1); i++) {
      const at = plotAt(i);
      if (shown(at)) this.drawPlotMarks(state, i, at);
    }
    for (const id of STATION_IDS) {
      const at = buildingAt(id);
      if (shown(at) && !this.bare) this.drawStationMark(state, id, at);
    }
    this.drawNotes();
  }

  private move(dt: number, state: State) {
    for (const [key, n] of this.nudges) {
      if (n <= dt * 5) this.nudges.delete(key);
      else this.nudges.set(key, n - dt * 5);
    }
    for (const bit of this.bits) {
      bit.age += dt;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      if (bit.kind === 'chip' || bit.kind === 'drop') bit.vy += 330 * dt;
    }
    this.bits = this.bits.filter((b) => b.age < b.life);
    for (const [key, held] of this.wastes) {
      held.wait -= dt;
      if (held.wait > 0) continue;
      if (!held.count) {
        this.wastes.delete(key);
        continue;
      }
      const [plot, why] = key.split(':');
      const at = plotAt(Number(plot));
      const word = WASTE[why as keyof typeof WASTE];
      this.note(at.x, at.y - 26, `${word} −${held.count}`, held.item, '#b93c28');
      held.count = 0;
      held.wait = 2.6;
    }
    for (const note of this.notes) note.age += dt;
    this.notes = this.notes.filter((n) => n.age < 1.5);
    if (this.boat >= 0) {
      this.boat += dt / 9;
      if (this.boat >= 1) this.boat = -1;
    }
    this.flock -= dt;
    if (this.flock < -14) this.flock = 18 + Math.random() * 30;
    if (this.low) return;
    for (const id of STATION_IDS) {
      const from = SMOKE[id];
      const works = state.works[id];
      if (!from || !works || works.done < 0 || paceOf(state, id) <= 0) continue;
      if (Math.random() > dt * 2.4) continue;
      const at = buildingAt(id);
      this.bits.push({
        x: at.x + from[0],
        y: at.y + from[1],
        vx: 5 + Math.random() * 6,
        vy: -20 - Math.random() * 8,
        life: 1.9,
        age: 0,
        size: 4.5 + Math.random() * 2.5,
        color: '#fbf4e4',
        kind: 'puff',
      });
    }
    if (seasonOf(state) === 0 && Math.random() < dt * 1.6) {
      const { x, y, scale } = this.camera();
      this.bits.push({
        x: x + (Math.random() * this.w) / scale,
        y: y + 30,
        vx: 16 + Math.random() * 14,
        vy: 24 + Math.random() * 12,
        life: 7,
        age: 0,
        size: 2.6,
        color: Math.random() < 0.5 ? '#df6f78' : '#f0cf72',
        kind: 'petal',
      });
    }
  }

  private drawLand(state: State) {
    const season = seasonOf(state);
    const fine = Math.min(2, this.fine);
    if (this.land?.season !== season || this.land.fine !== fine) {
      const image = this.land?.image ?? document.createElement('canvas');
      image.width = Math.ceil((WORLD.right - WORLD.left) * fine);
      image.height = Math.ceil((WORLD.bottom - WORLD.top) * fine);
      const c = image.getContext('2d', { alpha: false }) as Ctx;
      c.scale(fine, fine);
      c.translate(-WORLD.left, -WORLD.top);
      paintLand(c, season);
      this.land = { image, season, fine };
    }
    const { c } = this;
    const { x, y, scale } = this.camera();
    const [right, bottom] = [x + this.w / scale, y + this.h / scale];
    if (y < WORLD.top || x < WORLD.left || right > WORLD.right || bottom > WORLD.bottom) {
      // Beyond the picture its edges go on.
      c.fillStyle = '#6fa39a';
      c.fillRect(x, WORLD.bottom - 4, right - x, Math.max(0, bottom - WORLD.bottom) + 8);
      const { image } = this.land;
      const edge = image.width - 2;
      const tall = WORLD.bottom - WORLD.top;
      if (x < WORLD.left)
        c.drawImage(image, 1, 0, 1, image.height, x, WORLD.top, WORLD.left - x + 2, tall);
      if (right > WORLD.right)
        c.drawImage(
          image,
          edge,
          0,
          1,
          image.height,
          WORLD.right - 2,
          WORLD.top,
          right - WORLD.right + 4,
          tall,
        );
      if (y < WORLD.top)
        c.drawImage(
          image,
          0,
          1,
          image.width,
          1,
          Math.min(x, WORLD.left),
          y,
          WORLD.right - WORLD.left + 2000,
          WORLD.top - y + 2,
        );
    }
    c.drawImage(
      this.land.image,
      WORLD.left,
      WORLD.top,
      WORLD.right - WORLD.left,
      WORLD.bottom - WORLD.top,
    );
  }

  private drawSky(state: State) {
    const id: IconId | null =
      state.weather === 'nang' || state.weather === 'han' ? `troi:${state.weather}` : null;
    if (!id) return;
    const image = this.image(id === 'troi:han' ? 'troi:han' : 'troi:nang');
    if (!image) return;
    for (const x of [90, 900]) {
      const bob = Math.sin(this.time * 0.5) * 2;
      this.c.drawImage(image, x - 32, -292 + bob, 64, 64);
    }
  }

  private drawBed(state: State, index: number, at: { x: number; y: number }) {
    const plot = state.plots[index];
    const bed: Bed = !plot
      ? index === state.plots.length
        ? 'sale'
        : 'wild'
      : plot.stage === 'bare'
        ? plot.crop
          ? 'stubble'
          : 'dry'
        : plot.stage === 'ready'
          ? 'ploughed'
          : plot.water > 0 && plot.stage === 'grow'
            ? 'wet'
            : 'dry';
    const soil = !plot ? 0 : plot.soil < 40 ? 0 : plot.soil < 75 ? 1 : 2;
    const sprite = this.sprite(`bed:${bed}:${soil}`, [-70, -33, 70, 33], (c) =>
      paintBed(c, bed, soil),
    );
    this.put(sprite, at.x, at.y);
  }

  private cropItems(
    plot: Plot,
    index: number,
    at: { x: number; y: number },
    items: { y: number; draw(): void }[],
  ) {
    const crop = plot.crop;
    if (!crop) return;
    const age = ageOf(plot.grown, plot.stage === 'ripe');
    const [low, high] = [
      [0, 0.16],
      [0.16, 0.42],
      [0.42, 0.7],
      [0.7, 1],
      [0, 1],
    ][age] as [number, number];
    const rise = age === AGES - 1 ? 1 : 0.78 + (0.28 * (plot.grown - low)) / (high - low);
    const nudge = this.nudges.get(`p${index}`) ?? 0;
    const { c } = this;
    for (let row = 0; row < ROWS; row++) {
      const [x, y] = [at.x, at.y + rowAt(row)];
      const sprite = this.sprite(`crop:${crop}:${age}:${row}`, [-82, -48, 82, 12], (ctx) =>
        paintRow(ctx, crop, age, row),
      );
      const wind = this.low
        ? 0
        : Math.sin(this.time * 1.5 - (x - y) * 0.012) * 0.05 +
          Math.sin(this.time * 3.1 + x * 0.03) * 0.018;
      const lean = wind * (age + 1) * 0.45 + plot.eaten * 0.9 + nudge * Math.sin(nudge * 12) * 0.12;
      items.push({
        y,
        draw: () => {
          c.save();
          c.transform(1, 0, -lean, rise, x, y);
          this.put(sprite, 0, 0);
          c.restore();
        },
      });
    }
  }

  private person(pose: Pose, frame: number, shirt: number, left: boolean) {
    return this.sprite(`p:${pose}:${frame}:${shirt}:${left}`, [-34, -50, 34, 8], (c) => {
      if (left) c.scale(-1, 1);
      paintFarmer(c, pose, frame, SHIRTS[shirt] as string);
    });
  }

  private handItems(
    state: State,
    items: { y: number; draw(): void }[],
    shown: (at: { x: number }) => boolean,
  ) {
    const machine = up(state, 'trau');
    for (const [i, hand] of state.hands.entries()) {
      const plot = state.plots[hand.plot];
      const home = restAt(i);
      const at = plot && plotAt(hand.plot);
      const goal = at ? { x: at.x - 22, y: at.y + PLOT_D / 2 - 3 } : home;
      this.walkers[i] ??= { ...home, left: false, moving: false };
      const walker = this.walkers[i];
      const [dx, dy] = [goal.x - walker.x, goal.y - walker.y];
      const far = Math.hypot(dx, dy);
      const stride = (far > 260 ? 420 : 170) * this.dt;
      walker.moving = far > stride + 1;
      if (walker.moving) {
        walker.x += (dx / far) * stride;
        walker.y += (dy / far) * stride;
        if (Math.abs(dx) > 4) walker.left = dx < 0;
      } else Object.assign(walker, goal);
      if (!shown(walker)) continue;
      const job = plot && !walker.moving && !hand.walk ? jobOf(plot) : null;
      if (job) walker.left = false;
      const frame = Math.floor(this.time * (walker.moving ? 8 : 5) + i) % FRAMES;
      const pose: Pose = walker.moving ? 'walk' : job ? POSES[job] : 'stand';
      const sprite = this.person(
        pose,
        job || walker.moving ? frame : 0,
        i % SHIRTS.length,
        walker.left,
      );
      items.push({
        y: walker.y + 4,
        draw: () => {
          if (job === 'cay' && machine) {
            const beast = this.sprite(`beast:${machine > 2}:${frame}`, [-44, -56, 60, 10], (c) =>
              machine > 2 ? paintTractor(c, frame) : paintBuffalo(c, frame),
            );
            this.put(beast, walker.x + 26, walker.y + 4);
          }
          this.put(sprite, walker.x, walker.y);
        },
      });
    }
    this.walkers.length = state.hands.length;
  }

  private drawDrones(state: State) {
    const { c } = this;
    for (const i of state.drones.keys()) {
      const mat = this.sprite('mat', [-20, -8, 20, 8], paintMat);
      const at = matAt(i);
      this.put(mat, at.x, at.y);
    }
    for (const [i, drone] of state.drones.entries()) {
      const plot = state.plots[drone.plot];
      const home = matAt(i);
      const at = plot ? plotAt(drone.plot) : home;
      this.flyers[i] ??= { ...home, z: 0, lean: 0, dip: 0 };
      const flyer = this.flyers[i];
      const [dx, dy] = [at.x - flyer.x, at.y - flyer.y];
      const far = Math.hypot(dx, dy);
      const stride = (far > 300 ? 620 : 340) * this.dt;
      const flying = far > stride + 1;
      if (flying) {
        flyer.x += (dx / far) * stride;
        flyer.y += (dy / far) * stride;
      } else Object.assign(flyer, at);
      const ease = Math.min(1, this.dt * 7);
      flyer.lean += ((flying ? Math.max(-0.22, Math.min(0.22, dx / 160)) : 0) - flyer.lean) * ease;
      flyer.z += ((flying ? 46 : plot ? 34 : 5) - flyer.z) * ease;
      flyer.dip = plot && this.taps.has(drone.plot) ? 1 : Math.max(0, flyer.dip - this.dt * 7);
      const job = plot && !flying ? jobOf(plot) : null;
      const still = !plot && !flying && flyer.z < 8;
      const bob = still || this.low ? 0 : Math.sin(this.time * 3.4 + i * 2) * 1.8;
      const frame = still ? 0 : Math.floor(this.time * 18 + i) % FRAMES;
      if (!still) {
        c.beginPath();
        c.ellipse(flyer.x, flyer.y + 6, 19, 6, 0, 0, Math.PI * 2);
        c.fillStyle = 'rgba(43,28,20,.24)';
        c.fill();
      }
      const sprite = this.sprite(`drone:${frame}:${job}`, [-36, -28, 36, 20], (ctx) =>
        paintDrone(ctx, frame, job),
      );
      c.save();
      c.translate(flyer.x, flyer.y - flyer.z + bob + Math.sin(flyer.dip * Math.PI) * 7);
      c.rotate(flyer.lean);
      this.put(sprite, 0, 0);
      c.restore();
    }
    this.flyers.length = state.drones.length;
    this.taps.clear();
  }

  /** Whoever has an order waits by the market stall. */
  private guestItems(state: State, items: { y: number; draw(): void }[]) {
    for (const [i, order] of state.orders.entries()) {
      const at = { x: GUESTS.x + (i % 4) * 27, y: GUESTS.y + (i % 4) * 9 + Math.floor(i / 4) * 24 };
      const sprite = this.person('stand', 0, order.id % SHIRTS.length, i % 4 > 1);
      const ready = enough(state, order);
      const hop = ready && !this.low ? Math.abs(Math.sin(this.time * 4 + i)) * 3 : 0;
      items.push({ y: at.y, draw: () => this.put(sprite, at.x, at.y - hop) });
    }
  }

  private duckItems(
    state: State,
    items: { y: number; draw(): void }[],
    shown: (at: { x: number }) => boolean,
  ) {
    const level = state.works['chuong-vit']?.level ?? 0;
    if (!level) return;
    const pond = buildingAt('chuong-vit');
    const wet = state.plots.flatMap((p, i) => (p.stage === 'grow' && p.water > 0 ? [i] : []));
    for (let i = 0; i < Math.min(8, level + 2); i++) {
      const t = this.time * 0.35 + i * 2.1;
      const out = i % 2 === 1 && wet.length > 0;
      const base = out ? plotAt(wet[i % wet.length] as number) : { x: pond.x - 42, y: pond.y + 14 };
      const [rx, ry] = out ? [PLOT_W * 0.38, PLOT_D * 0.3] : [38, 12];
      const at = { x: base.x + Math.sin(t) * rx, y: base.y + Math.sin(t * 1.7 + i) * ry };
      if (!shown(at)) continue;
      const left = Math.cos(t) < 0;
      const frame = Math.floor(this.time * 3 + i) % FRAMES;
      const sprite = this.sprite(`duck:${frame}:${left}`, [-16, -20, 16, 6], (c) => {
        if (left) c.scale(-1, 1);
        paintDuck(c, frame);
      });
      // In the pond the ducks are over the water, which is part of the house's picture.
      items.push({ y: out ? at.y : pond.y + 7, draw: () => this.put(sprite, at.x, at.y) });
    }
  }

  private tier(state: State, id: BuildingId): number {
    if (id === 'cho') return 0;
    if (id === 'nha') return state.level >= 12 ? 2 : state.level >= 6 ? 1 : 0;
    if (id === 'kho') return up(state, 'kho') >= 7 ? 2 : up(state, 'kho') >= 3 ? 1 : 0;
    return tierOf(state.works[id]?.level ?? 1);
  }

  private drawBuilding(state: State, id: BuildingId, at: { x: number; y: number }) {
    const station = id === 'nha' || id === 'kho' || id === 'cho' ? null : id;
    if (station && !state.works[station]) {
      if (isOpen(state, station)) {
        this.put(
          this.sprite('lot', [-76, -48, 76, 44], (c) => paintLot(c, true)),
          at.x,
          at.y,
        );
      }
      return;
    }
    const tier = this.tier(state, id);
    const sprite = this.sprite(`b:${id}:${tier}`, [-104, -112, 104, 64], (c) =>
      paintBuilding(c, id, tier),
    );
    const { c } = this;
    const nudge = this.nudges.get(id) ?? 0;
    if (nudge) {
      const s = Math.sin(nudge * Math.PI) * 0.045;
      c.save();
      c.translate(at.x, at.y + 30);
      c.scale(1 + s, 1 - s);
      this.put(sprite, 0, -30);
      c.restore();
    } else this.put(sprite, at.x, at.y);
    const works = station && state.works[station];
    if (!works) return;
    const busy = works.done >= 0 && paceOf(state, station) > 0;
    for (let i = 0; i < works.crew; i++) {
      const frame = busy ? Math.floor(this.time * 4.5 + i * 1.7) % FRAMES : 0;
      const pose: Pose = busy ? 'work' : 'stand';
      this.put(
        this.person(pose, frame, (i + STATION_IDS.indexOf(station)) % SHIRTS.length, false),
        at.x - 66 + i * 27,
        at.y + 38 + i * 13,
      );
    }
  }

  private drawBanyan() {
    const season = this.land?.season ?? 0;
    const tree = this.sprite(`banyan ${season}`, [-68, -116, 74, 14], (c) =>
      paintBanyan(c, season),
    );
    this.put(tree, BANYAN.x, BANYAN.y);
  }

  private drawBoat() {
    if (this.boat < 0) return;
    const sprite = this.sprite('boat', [-76, -48, 80, 36], paintBoat);
    const t = this.boat;
    const x = CORNER.x - 150 + (t * t * 0.7 + t * 0.3) * 900;
    this.put(sprite, x, RIVER_Y + 34 + Math.sin(this.time * 2) * 1.6);
  }

  private drawFlock() {
    if (this.flock > 0) return;
    const t = -this.flock / 14;
    for (let i = 0; i < 4; i++) {
      const frame = Math.floor(this.time * 7 + i * 1.3) % FRAMES;
      const sprite = this.sprite(`egret:${frame}`, [-22, -18, 24, 14], (c) => paintEgret(c, frame));
      this.put(sprite, -700 + t * 2300 - i * 34, 40 - t * 130 + (i % 2) * 22 + i * 8);
    }
  }

  private drawBits() {
    const { c } = this;
    c.lineWidth = 1.1;
    c.strokeStyle = INK;
    for (const b of this.bits) {
      const t = b.age / b.life;
      const size = b.kind === 'puff' ? b.size * (0.6 + t * 1.3) : b.size;
      c.globalAlpha = b.kind === 'puff' ? 1 - t : Math.min(1, (1 - t) * 3);
      c.fillStyle = b.color;
      c.beginPath();
      if (b.kind === 'petal')
        c.ellipse(b.x + Math.sin(b.age * 3) * 7, b.y, size, size * 0.55, b.age * 2, 0, 7);
      else if (b.kind === 'chip') c.rect(b.x - size / 2, b.y - size / 2, size, size * 0.8);
      else c.arc(b.x, b.y, size, 0, 7);
      c.fill();
      if (b.kind !== 'petal') c.stroke();
    }
    c.globalAlpha = 1;
  }

  /** A paper tag hanging over something; its size does not follow the zoom. */
  private tag(x: number, y: number, icon: IconId | null, text: string) {
    const { c } = this;
    const s = Math.max(0.9, 1 / this.camera().scale);
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.font = '800 13px "Alegreya Sans", sans-serif';
    const w = (icon ? 22 : 8) + (text ? c.measureText(text).width + 8 : 2);
    c.beginPath();
    c.roundRect(-w / 2, -12, w, 24, 5);
    c.fillStyle = PAPER;
    c.fill();
    c.lineWidth = 1.6;
    c.strokeStyle = INK;
    c.stroke();
    const image = icon && this.image(icon);
    if (image) c.drawImage(image, -w / 2 + 3, -9, 18, 18);
    if (text) {
      c.fillStyle = INK;
      c.textBaseline = 'middle';
      c.fillText(text, -w / 2 + (icon ? 24 : 6), 1);
    }
    c.restore();
  }

  private bubble(
    x: number,
    y: number,
    icon: IconId,
    share: number,
    dim: boolean,
    size = 1,
    ring = '#d9992a',
  ) {
    const { c } = this;
    const s = Math.max(0.82, 0.92 / this.camera().scale) * size;
    c.save();
    c.translate(x, y);
    c.scale(s, s);
    c.globalAlpha = dim ? 0.8 : 1;
    c.beginPath();
    c.arc(0, 0, 14, 0, Math.PI * 2);
    c.fillStyle = dim ? '#e2d3ae' : PAPER;
    c.fill();
    c.lineWidth = 1.7;
    c.strokeStyle = INK;
    c.stroke();
    if (share > 0) {
      c.beginPath();
      c.arc(0, 0, 14, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, share));
      c.lineWidth = 4.6;
      c.stroke();
      c.lineWidth = 2.6;
      c.strokeStyle = ring;
      c.stroke();
    }
    const image = this.image(icon);
    if (image) c.drawImage(image, -10, -10, 20, 20);
    c.restore();
  }

  private ring(x: number, y: number, half: number) {
    const { c } = this;
    c.beginPath();
    c.moveTo(x, y - half / 2);
    c.lineTo(x + half, y);
    c.lineTo(x, y + half / 2);
    c.lineTo(x - half, y);
    c.closePath();
    c.lineWidth = 4.4;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 2.2;
    c.strokeStyle = '#fbf1d9';
    c.stroke();
  }

  /** The mark around the chosen plot. */
  private frame(x: number, y: number) {
    const { c } = this;
    c.beginPath();
    c.roundRect(x - PLOT_W / 2 - 3, y - PLOT_D / 2 - 3, PLOT_W + 6, PLOT_D + 6, 5);
    c.lineWidth = 6;
    c.strokeStyle = INK;
    c.stroke();
    c.lineWidth = 3;
    c.strokeStyle = PAPER;
    c.stroke();
  }

  private bar(x: number, y: number, w: number, share: number, color: string) {
    const { c } = this;
    c.fillStyle = INK;
    c.fillRect(x - w / 2 - 1.2, y - 1.2, w + 2.4, 5.8);
    c.fillStyle = '#f3e6c6';
    c.fillRect(x - w / 2, y, w, 3.4);
    c.fillStyle = color;
    c.fillRect(x - w / 2, y, w * Math.max(0, Math.min(1, share)), 3.4);
  }

  private drawPlotMarks(state: State, index: number, at: { x: number; y: number }) {
    const plot = state.plots[index];
    if (!plot) {
      const cost = landCost(state);
      if (state.cash >= cost) this.tag(at.x, at.y, 'ui:dat', money(cost));
      return;
    }
    const job = jobOf(plot);
    if (this.chosen && 'plot' in this.chosen && this.chosen.plot === index) {
      this.frame(at.x, at.y);
      if (plot.stage === 'grow') this.bar(at.x, at.y + 9, 64, plot.grown, '#6d8f3c');
      this.bar(at.x, at.y + 15, 64, plot.water / 100, '#4f8fa8');
      this.bar(at.x, at.y + 21, 64, plot.soil / 100, '#80552f');
    }
    if (job === 'gat' && blocked(state, plot, job)) {
      this.bubble(at.x, at.y - 16, 'do:kho', 1, false, 1, '#b93c28');
      return;
    }
    // What the crew or the drones see to by themselves needs no sign.
    if (!job || (state.hands.length > 0 && state.duties[job]) || droneDoes(state, job)) return;
    const icon = job === 'gieo' ? CROP_ICON[plot.plan] : JOB_ICON[job];
    const share = plot.work / workOf(state, job);
    const bob = this.low ? 0 : Math.sin(this.time * 3 + index) * 1.6;
    const high = plot.stage === 'bare' || plot.stage === 'ready' ? 0 : 16;
    const nudge = this.nudges.get(`p${index}`) ?? 0;
    this.bubble(at.x, at.y - high + bob, icon, share, false, 1 + nudge * 0.16);
  }

  private drawStationMark(state: State, id: StationId, at: { x: number; y: number }) {
    if (this.chosen && 'building' in this.chosen && this.chosen.building === id)
      this.ring(at.x, at.y + 4, 82);
    const works = state.works[id];
    if (!works) {
      const cost = buildCost(state, id);
      if (isOpen(state, id) && state.cash >= cost)
        this.tag(at.x, at.y - 4, `xuong:${id}`, money(cost));
      return;
    }
    // Only a house that waits for the player says so; the rest are seen working.
    const halt = haltOf(state, id);
    const full = halt === 'full' && !works.stop;
    if (halt !== 'crew' && halt !== 'cash' && !full) return;
    const top = id === 'san-phoi' ? 20 : 78 + this.tier(state, id) * 9;
    if (full) this.bubble(at.x, at.y - top, 'do:kho', 1, false, 1, '#b93c28');
    else this.bubble(at.x, at.y - top, halt === 'crew' ? 'ui:nguoi' : 'ui:tien', 0, true);
  }

  private drawNotes() {
    const { c } = this;
    const s = Math.max(0.9, 1 / this.camera().scale);
    for (const n of this.notes) {
      const t = n.age / 1.5;
      const rise = 34 * (1 - (1 - t) ** 3);
      c.save();
      c.translate(n.x, n.y - rise);
      const pop = t < 0.12 ? 0.6 + (t / 0.12) * 0.5 : t < 0.2 ? 1.1 - ((t - 0.12) / 0.08) * 0.1 : 1;
      c.scale(s * pop, s * pop);
      c.globalAlpha = Math.min(1, (1 - t) * 3.5);
      c.font = '800 17px "Alegreya Sans", sans-serif';
      c.textBaseline = 'middle';
      const w = c.measureText(n.text).width;
      const left = -(w + (n.icon ? 23 : 0)) / 2;
      c.lineWidth = 4;
      c.lineJoin = 'round';
      c.strokeStyle = PAPER;
      c.strokeText(n.text, left, 0);
      c.fillStyle = n.color;
      c.fillText(n.text, left, 0);
      const image = n.icon && this.image(n.icon);
      if (image) c.drawImage(image, left + w + 3, -10, 20, 20);
      c.restore();
    }
  }

  private drawWeather(weather: Weather) {
    const { c, w, h } = this;
    const tint = TINT[weather];
    if (tint) {
      c.fillStyle = tint;
      c.fillRect(0, 0, w, h);
    }
    if (weather !== 'mua' && weather !== 'bao') return;
    const storm = weather === 'bao';
    const n = Math.round(((w * h) / 9000) * (storm ? 1.7 : 1) * (this.low ? 0.4 : 1));
    const slant = storm ? 0.75 : 0.22;
    const speed = storm ? 1150 : 780;
    c.beginPath();
    for (let i = 0; i < n; i++) {
      const a = (i * 0.618034) % 1;
      const b = (i * 0.754877) % 1;
      const y = ((b * h + this.time * speed * (0.8 + a * 0.4)) % (h + 60)) - 30;
      const x = (((a * (w + h) - y * slant) % (w + 60)) + w + 60) % (w + 60);
      const long = 13 + a * 12;
      c.moveTo(x, y);
      c.lineTo(x - long * slant, y + long);
    }
    c.lineWidth = 1.5;
    c.strokeStyle = storm ? 'rgba(232,240,238,.72)' : 'rgba(240,246,240,.66)';
    c.stroke();
  }
}
