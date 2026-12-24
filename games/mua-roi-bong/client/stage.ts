/**
 * Draws the shadows on the screen and the things in the room. The state of the level is in `goals` and `target`;
 * what is shown eases after it, and a scene (`acts.ts`) moves the things once the picture is whole.
 */
import * as THREE from 'three';
import type { Level } from '../server/game/model.js';
import { cast, type Hold, holdOf, type Pose, placeOf, turnOf } from '../server/game/shadow.js';
import type { ThingId } from '../server/game/things.js';
import { meshOf } from '../server/game/things.js';
import { type Act, Show } from './acts.js';
import { LOOKS as CHAPTER_LOOKS, paintRoom, SECOND, weave } from './backdrop.js';
import {
  FRAME,
  fromWall,
  type Layout,
  layoutOf,
  project,
  SLANT,
  toWall,
  viewOf,
} from './layout.js';
import {
  CAST_FRAGMENT,
  CAST_VERTEX,
  FLAME_FRAGMENT,
  FLAME_VERTEX,
  GLASS_FRAGMENT,
  PICTURE_FRAGMENT,
  QUAD_VERTEX,
  SCREEN_FRAGMENT,
  SOLID_FRAGMENT,
  SOLID_VERTEX,
} from './shaders.js';
import { LOOKS, lampBody, lampGlass, rod, solidOf } from './solids.js';

const TAU = Math.PI * 2;
/** Where the lamps stand, from the screen (the rules' lamp is further off, which only the shadows show). */
const LAMP_Z = 8.9;
/** How fast the shown pose follows the held one: the part of the way left after a second. */
const FOLLOW = 0.0000001;
const ENTER = 0.42;
/** The flame flickers this often (ms) while nothing else moves. */
const FLICKER_MS = 70;

interface Item {
  thing: ThingId;
  target: Hold;
  shown: Hold;
  /** What is drawn this frame: `shown`, moved by the scene. */
  drawn: Hold;
  solid: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  stick: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  /** Seconds since it came in. */
  age: number;
  turned: THREE.Matrix3;
  place: THREE.Vector3;
}

const near = (a: number, b: number) => Math.abs(a - b) < 0.0004;
/** `to`, a whole number of turns away so that it is nearest to `from`. */
const unwind = (from: number, to: number) => to + Math.round((from - to) / TAU) * TAU;

export class StageView {
  layout: Layout;
  private readonly renderer: THREE.WebGLRenderer;
  /** The wall of the room with the screen on it, and all that stands before it. */
  private readonly flat = new THREE.Scene();
  private readonly scene = new THREE.Scene();
  private readonly shadows = new THREE.Scene();
  private readonly camera = new THREE.Camera();
  private readonly caster: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly now: THREE.WebGLRenderTarget;
  private readonly goal: THREE.WebGLRenderTarget;
  private readonly screen: THREE.ShaderMaterial;
  private readonly back: THREE.ShaderMaterial;
  private readonly show = new Show();
  private readonly extra: THREE.CanvasTexture;
  private readonly lit = {
    view: { value: new THREE.Matrix4() },
    lampAt: { value: [new THREE.Vector3(0, 0, LAMP_Z), new THREE.Vector3(0, 0, LAMP_Z)] },
    lampColour: { value: [new THREE.Color(), new THREE.Color()] },
    ambient: { value: new THREE.Color('#3a3040') },
    eye: { value: new THREE.Vector3() },
    dim: { value: 1 },
  };
  private readonly flames: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>[] = [];
  private readonly lamps: THREE.Group[] = [];
  private view: number[] = [];
  private ratio = 1;
  private bar: number | undefined;
  private width = 1;
  private height = 1;
  private items: Item[] = [];
  private level: Level | null = null;
  private chapter = -1;
  private act: Act | null = null;
  private slots: number[] = [];
  private actTime = 0;
  private alive = 0;
  private chosen = -1;
  private flash = 0;
  private dirty = true;
  private low = false;
  private sinceFlicker = 0;
  private clock = 0;
  private flicker = 1;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.autoClear = false;
    this.camera.matrixAutoUpdate = false;
    this.layout = layoutOf(innerWidth, innerHeight);

    const size = { width: 1080, height: 900 };
    const options = { samples: 4, depthBuffer: false, generateMipmaps: false };
    this.now = new THREE.WebGLRenderTarget(size.width, size.height, options);
    this.goal = new THREE.WebGLRenderTarget(size.width, size.height, options);
    this.caster = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.ShaderMaterial({
        vertexShader: CAST_VERTEX,
        fragmentShader: CAST_FRAGMENT,
        side: THREE.DoubleSide,
        depthTest: false,
        blending: THREE.CustomBlending,
        blendEquation: THREE.MaxEquation,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
        transparent: true,
        uniforms: {
          turned: { value: new THREE.Matrix3() },
          place: { value: new THREE.Vector3() },
          lamp: { value: 0 },
          channel: { value: new THREE.Vector3() },
        },
      }),
    );
    this.caster.frustumCulled = false;
    this.shadows.add(this.caster);

    this.extra = new THREE.CanvasTexture(this.show.canvas);
    this.extra.generateMipmaps = false;
    this.extra.minFilter = THREE.LinearFilter;
    this.back = new THREE.ShaderMaterial({
      vertexShader: QUAD_VERTEX,
      fragmentShader: PICTURE_FRAGMENT,
      depthTest: false,
      depthWrite: false,
      uniforms: { map: { value: null }, rect: { value: new THREE.Vector4(-1, -1, 1, 1) } },
    });
    this.screen = new THREE.ShaderMaterial({
      vertexShader: QUAD_VERTEX,
      fragmentShader: SCREEN_FRAGMENT,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        rect: { value: new THREE.Vector4() },
        now: { value: this.now.texture },
        goal: { value: this.goal.texture },
        extra: { value: this.extra },
        cloth: { value: null },
        lampColour: this.lit.lampColour,
        lampX: { value: new THREE.Vector2() },
        lamps: { value: 1 },
        chalk: { value: 1 },
        alive: { value: 0 },
        chosen: { value: 0 },
        flash: { value: 0 },
        flicker: { value: 1 },
      },
    });
    const quad = new THREE.PlaneGeometry(2, 2);
    [this.back, this.screen].forEach((material, i) => {
      const mesh = new THREE.Mesh(quad, material);
      mesh.frustumCulled = false;
      mesh.renderOrder = i;
      this.flat.add(mesh);
    });
    this.buildLamps(quad);
  }

  private solidMaterial(gloss: number) {
    return new THREE.ShaderMaterial({
      vertexShader: SOLID_VERTEX,
      fragmentShader: SOLID_FRAGMENT,
      vertexColors: true,
      side: THREE.DoubleSide,
      uniforms: {
        ...this.lit,
        turned: { value: new THREE.Matrix3() },
        place: { value: new THREE.Vector3() },
        shrink: { value: 1 },
        gloss: { value: gloss },
        chosen: { value: 0 },
      },
    });
  }

  private buildLamps(quad: THREE.BufferGeometry) {
    const [body, glass] = [lampBody(), lampGlass()];
    for (let i = 0; i < 2; i++) {
      const group = new THREE.Group();
      const brass = new THREE.Mesh(body, this.solidMaterial(0.8));
      const chimney = new THREE.Mesh(
        glass,
        new THREE.ShaderMaterial({
          vertexShader: SOLID_VERTEX,
          fragmentShader: GLASS_FRAGMENT,
          vertexColors: true,
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
          uniforms: {
            ...this.lit,
            turned: { value: new THREE.Matrix3() },
            place: brass.material.uniforms.place as THREE.IUniform,
            shrink: { value: 1 },
            tint: { value: this.lit.lampColour.value[i] },
          },
        }),
      );
      const flame = new THREE.Mesh(
        quad,
        new THREE.ShaderMaterial({
          vertexShader: FLAME_VERTEX,
          fragmentShader: FLAME_FRAGMENT,
          transparent: true,
          depthTest: false,
          depthWrite: false,
          blending: THREE.CustomBlending,
          blendSrc: THREE.OneFactor,
          blendDst: THREE.OneMinusSrcAlphaFactor,
          uniforms: {
            view: this.lit.view,
            place: brass.material.uniforms.place as THREE.IUniform,
            size: { value: new THREE.Vector2() },
            tint: { value: this.lit.lampColour.value[i] },
            flicker: { value: 1 },
          },
        }),
      );
      chimney.renderOrder = 20;
      flame.renderOrder = 21;
      for (const mesh of [brass, chimney, flame]) {
        mesh.frustumCulled = false;
        group.add(mesh);
      }
      this.flames.push(flame);
      this.lamps.push(group);
      this.scene.add(group);
    }
  }

  setGraphics(low: boolean) {
    this.low = low;
    this.resize(this.width, this.height);
  }

  resize(width: number, height: number, bar?: number) {
    const ratio = Math.min(devicePixelRatio, this.low ? 1.5 : 2);
    this.bar = bar ?? this.bar;
    this.place(layoutOf(width, height, this.bar), width, height, ratio);
  }

  /** Lays all out in a window of this size, drawn with `ratio` pixels to its px. */
  place(layout: Layout, width: number, height: number, ratio: number) {
    this.width = width;
    this.height = height;
    this.layout = layout;
    this.ratio = ratio;
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.view = viewOf(this.layout, width, height);
    this.lit.view.value.fromArray(this.view);
    const [c, s] = [Math.cos(SLANT), Math.sin(SLANT)];
    this.lit.eye.value.set(this.layout.tall ? 0 : s, this.layout.tall ? s : 0.2, c);
    const { wall } = this.layout;
    this.screen.uniforms.rect?.value.set(
      (wall.left / width) * 2 - 1,
      1 - ((wall.top + wall.height) / height) * 2,
      ((wall.left + wall.width) / width) * 2 - 1,
      1 - (wall.top / height) * 2,
    );
    for (const flame of this.flames) {
      const r = this.layout.zoom * 2.1;
      flame.material.uniforms.size?.value.set((2 * r) / width, (2 * r) / height);
    }
    this.paintBack();
    this.dirty = true;
  }

  private paintBack() {
    const look = CHAPTER_LOOKS[this.chapter];
    if (!look) return;
    const { map } = this.back.uniforms as { map: THREE.IUniform<THREE.Texture | null> };
    map.value?.dispose();
    const sharp = Math.min(this.ratio, 1.5);
    map.value = new THREE.CanvasTexture(
      paintRoom(look, this.layout, this.width, this.height, sharp, this.lampSpot(0)),
    );
  }

  private lampSpot(i: number) {
    const at = this.lit.lampAt.value[i] as THREE.Vector3;
    return project(this.view, this.width, this.height, at.toArray());
  }

  /** Puts a level on the stage: what it asks for and how its things are held. */
  load(level: Level, poses: readonly Pose[]) {
    this.level = level;
    for (const item of this.items) {
      this.scene.remove(item.solid, item.stick);
      item.solid.material.dispose();
      item.stick.material.dispose();
    }
    const stick = rod();
    this.items = level.goals.map(({ thing }, i) => {
      const hold = holdOf(poses[i] as Pose);
      const solid = new THREE.Mesh(solidOf(thing), this.solidMaterial(LOOKS[thing].gloss));
      const pole = new THREE.Mesh(stick, this.solidMaterial(0.2));
      solid.frustumCulled = false;
      pole.frustumCulled = false;
      this.scene.add(solid, pole);
      return {
        thing,
        target: { ...hold },
        shown: { ...hold },
        drawn: { ...hold },
        solid,
        stick: pole,
        age: -0.07 * i,
        turned: solid.material.uniforms.turned?.value as THREE.Matrix3,
        place: solid.material.uniforms.place?.value as THREE.Vector3,
      };
    });
    if (level.chapter !== this.chapter) {
      this.chapter = level.chapter;
      const look = CHAPTER_LOOKS[this.chapter];
      if (look) {
        const cloth = new THREE.CanvasTexture(weave(look));
        cloth.colorSpace = THREE.SRGBColorSpace;
        cloth.anisotropy = 4;
        const uniform = this.screen.uniforms.cloth as THREE.IUniform<THREE.Texture | null>;
        uniform.value?.dispose();
        uniform.value = cloth;
      }
    }
    this.setLamps(level);
    this.paintBack();
    this.act = null;
    this.alive = 0;
    this.chosen = -1;
    this.flash = 0;
    this.show.clear();
    this.extra.needsUpdate = true;
    this.renderGoal(level);
    this.dirty = true;
  }

  private setLamps({ lamps, chapter }: Level) {
    const two = lamps.length > 1;
    const [a, b] = this.lit.lampColour.value as [THREE.Color, THREE.Color];
    a.set(CHAPTER_LOOKS[chapter]?.lamp ?? '#ffb765').multiplyScalar(two ? 0.82 : 1.12);
    if (two) b.set(SECOND).multiplyScalar(0.62);
    else b.setRGB(0, 0, 0);
    lamps.forEach((x, i) => {
      // Set further apart than they are, so that both can be told in the room.
      const apart = this.layout.tall ? 1.5 : 0.95;
      this.lit.lampAt.value[i]?.set(two ? Math.sign(x) * apart : 0, two && i ? -0.55 : 0, LAMP_Z);
    });
    this.lamps.forEach((group, i) => {
      group.visible = i < lamps.length;
      const brass = group.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
      brass.material.uniforms.place?.value.copy(this.lit.lampAt.value[i]);
    });
    this.screen.uniforms.lampX?.value.set(lamps[0] ?? 0, lamps[1] ?? 0);
  }

  private castOne(thing: ThingId, hold: Hold, lamps: readonly number[], alsoChosen: boolean) {
    const { turned, place, lamp, channel } = this.caster.material.uniforms as Record<
      string,
      THREE.IUniform
    >;
    this.caster.geometry = solidOf(thing);
    turned?.value.set(...(turnOf(thing, hold) as Parameters<THREE.Matrix3['set']>));
    const at = placeOf(hold);
    place?.value.set(at.x, at.y, at.z);
    lamps.forEach((x, i) => {
      if (lamp) lamp.value = x;
      channel?.value.set(i === 0 ? 1 : 0, i === 1 ? 1 : 0, alsoChosen ? 1 : 0);
      this.renderer.render(this.shadows, this.camera);
    });
  }

  private renderGoal({ goals, lamps }: Level) {
    this.renderer.setRenderTarget(this.goal);
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.clear();
    for (const { thing, pose } of goals) this.castOne(thing, holdOf(pose), lamps, false);
    this.renderer.setRenderTarget(null);
  }

  /** Holds a thing so, now or by and by. */
  hold(i: number, hold: Hold, at = false) {
    const item = this.items[i];
    if (!item) return;
    item.target = {
      ...hold,
      roll: unwind(item.shown.roll, hold.roll),
      turn: unwind(item.shown.turn, hold.turn),
    };
    if (at) {
      item.shown.x = hold.x;
      item.shown.y = hold.y;
    }
    this.dirty = true;
  }

  choose(i: number) {
    if (this.chosen === i) return;
    this.chosen = i;
    this.dirty = true;
  }

  /** The chalk line glows: a thing is in its place. */
  glow() {
    this.flash = 1;
    this.dirty = true;
  }

  /** The picture comes to life. Each thing is held as its goal says; `slots` tells which goal that is. */
  play(act: Act, poses: readonly Hold[], slots: readonly number[]) {
    this.act = act;
    this.slots = [...slots];
    this.actTime = 0;
    poses.forEach((hold, i) => {
      this.hold(i, hold);
    });
    this.chosen = -1;
    this.dirty = true;
  }
  /** Begins the scene again. */
  again() {
    if (this.act) this.actTime = 0.5;
  }

  /**
   * Which thing is under a point of the window: `shadow` says whether its shadow was meant. The chosen one
   * goes before the others, or is left out with `besides`.
   */
  pick(
    px: number,
    py: number,
    reach: number,
    besides = false,
  ): { item: number; shadow: boolean } | null {
    const { wall, unit } = this.layout;
    const onWall =
      px > wall.left && px < wall.left + wall.width && py > wall.top && py < wall.top + wall.height;
    const { left, below } = this.edge;
    const inRoom = px < left && this.height - py < below;
    let best: { item: number; shadow: boolean } | null = null;
    let least = reach;
    this.items.forEach((item, i) => {
      if (besides && i === this.chosen) return;
      const own = i === this.chosen ? 0.7 : 1;
      const { faces, at } = meshOf(item.thing);
      const thing = this.corners(item, at);
      const far = distance(thing, faces, px, py) * own;
      if (inRoom && far < least) {
        least = far;
        best = { item: i, shadow: false };
      }
      if (!onWall) return;
      const p = toWall(this.layout, px, py);
      for (const lamp of this.level?.lamps ?? []) {
        const spots = cast(item.thing, item.shown, lamp);
        // Of two shadows over each other the smaller is meant.
        const far = distance(spots, faces, p.x, p.y) * unit * own;
        const d = far + (i === this.chosen ? 0.1 : spread(spots) * 0.4);
        if (d < least) {
          least = d;
          best = { item: i, shadow: true };
        }
      }
    });
    return best;
  }

  private corners(item: Item, at: readonly number[]): Float64Array {
    const [a, b, c, d, e, f, g, h, k] = turnOf(item.thing, item.shown) as [
      ...[number, number, number],
      ...[number, number, number],
      ...[number, number, number],
    ];
    const place = placeOf(item.shown);
    const out = new Float64Array((at.length / 3) * 2);
    for (let n = 0, o = 0; n < at.length; n += 3, o += 2) {
      const [x, y, z] = [at[n], at[n + 1], at[n + 2]].map((v) => (v as number) / 2.5) as [
        number,
        number,
        number,
      ];
      const spot = project(this.view, this.width, this.height, [
        place.x + a * x + b * y + c * z,
        place.y + d * x + e * y + f * z,
        place.z + g * x + h * y + k * z,
      ]);
      out[o] = spot.x;
      out[o + 1] = spot.y;
    }
    return out;
  }

  /** How far a shadow goes when its thing in the room is dragged by one px, across and down. */
  gain(i: number): { x: number; y: number } {
    const item = this.items[i];
    if (!item) return { x: 0, y: 0 };
    const at = (x: number, y: number) => {
      const p = placeOf({ ...item.shown, x, y });
      return project(this.view, this.width, this.height, [p.x, p.y, p.z]);
    };
    const { x, y } = item.shown;
    return {
      x: 1 / (at(x + 1, y).x - at(x, y).x),
      y: 1 / (at(x, y + 1).y - at(x, y).y),
    };
  }

  /** Where a thing and its shadow are in the window. */
  spotOf(i: number) {
    const item = this.items[i];
    if (!item) return null;
    const p = placeOf(item.shown);
    return {
      thing: project(this.view, this.width, this.height, [p.x, p.y, p.z]),
      shadow: fromWall(this.layout, item.shown.x, item.shown.y),
    };
  }

  /** Moves on by `dt` seconds and draws if anything changed. */
  draw(dt: number) {
    this.clock += dt;
    if (this.step(dt)) this.dirty = true;
    this.sinceFlicker += dt * 1000;
    if (!this.low && this.sinceFlicker > FLICKER_MS) {
      this.sinceFlicker = 0;
      const t = this.clock;
      this.flicker =
        1 + 0.016 * Math.sin(t * 7.3) + 0.012 * Math.sin(t * 13.1 + 2) + 0.01 * Math.sin(t * 23);
      this.dirty = true;
    }
    if (!this.dirty || !this.level) return;
    this.dirty = false;
    this.render(this.level);
  }

  private step(dt: number): boolean {
    let moving = false;
    const part = 1 - FOLLOW ** dt;
    for (const item of this.items) {
      if (item.age < ENTER) {
        item.age += dt;
        moving = true;
      }
      const { shown, target } = item;
      for (const key of ['x', 'y', 'roll', 'turn', 'scale'] as const) {
        if (near(shown[key], target[key])) shown[key] = target[key];
        else {
          shown[key] += (target[key] - shown[key]) * part;
          moving = true;
        }
      }
    }
    if (this.flash > 0) {
      this.flash = Math.max(0, this.flash - dt * 1.7);
      moving = true;
    }
    if (this.act) {
      this.actTime += dt;
      this.alive = Math.min(1, this.alive + dt * 1.6);
      moving = true;
    }
    return moving;
  }

  private render(level: Level) {
    if (this.act) {
      this.show.begin(level, Math.min(1, Math.max(0, (this.actTime - 0.35) / 0.7)));
      this.act(this.show, Math.max(0, this.actTime - 0.35));
      this.show.end();
      this.extra.needsUpdate = true;
    }
    this.renderer.setRenderTarget(this.now);
    this.renderer.setClearColor(0x000000, 1);
    this.renderer.clear();
    this.items.forEach((item, i) => {
      item.drawn = this.act ? this.show.moved(this.slots[i] ?? i, item.shown) : item.shown;
      this.castOne(item.thing, item.drawn, level.lamps, i === this.chosen);
    });
    this.renderer.setRenderTarget(null);

    const { chalk, alive, chosen, flash, flicker } = this.screen.uniforms as Record<
      string,
      THREE.IUniform<number>
    >;
    if (chalk) chalk.value = 1 - this.alive;
    if (alive) alive.value = this.alive;
    if (chosen) chosen.value = this.chosen < 0 ? 0 : 1;
    if (flash) flash.value = this.flash;
    if (flicker) flicker.value = this.flicker;
    this.flames.forEach((flame, i) => {
      const uniform = flame.material.uniforms.flicker as THREE.IUniform<number>;
      uniform.value = i ? 2 - this.flicker : this.flicker;
    });
    this.items.forEach((item, i) => {
      const { drawn, thing, solid, stick, turned, place } = item;
      turned.set(...(turnOf(thing, drawn) as Parameters<THREE.Matrix3['set']>));
      const at = placeOf(drawn);
      place.set(at.x, at.y, at.z);
      const t = Math.min(1, Math.max(0, item.age / ENTER));
      const back = 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2;
      const uniforms = solid.material.uniforms as Record<string, THREE.IUniform>;
      if (uniforms.shrink) uniforms.shrink.value = back / 2.5;
      if (uniforms.chosen) uniforms.chosen.value = i === this.chosen ? 1 : 0;
      stick.material.uniforms.place?.value.set(at.x, at.y, at.z);
      if (stick.material.uniforms.shrink) stick.material.uniforms.shrink.value = t;
    });
    this.renderer.clear();
    this.renderer.render(this.flat, this.camera);
    // A thing far up goes behind the screen, not over the shadows.
    const { left, below } = this.edge;
    this.renderer.setScissor(0, 0, left, below);
    this.renderer.setScissorTest(true);
    this.renderer.render(this.scene, this.camera);
    this.renderer.setScissorTest(false);
  }

  /** How far the room is open to the right, and up from the window's bottom (px). */
  private get edge() {
    const { tall, wall } = this.layout;
    return tall
      ? { left: this.width, below: this.height - wall.top - wall.height - FRAME }
      : { left: wall.left - FRAME, below: this.height };
  }

  get cost() {
    return {
      calls: this.renderer.info.render.calls,
      triangles: this.renderer.info.render.triangles,
    };
  }
  wallAt(x: number, y: number) {
    return fromWall(this.layout, x, y);
  }
}

/** From a point to the nearest triangle, or 0 inside one (its corners stand for its edges). */
function distance(at: Float64Array, faces: readonly number[], x: number, y: number): number {
  let least = Number.POSITIVE_INFINITY;
  for (let i = 0; i < at.length; i += 2) {
    least = Math.min(least, Math.hypot((at[i] as number) - x, (at[i + 1] as number) - y));
  }
  for (let f = 0; f < faces.length; f += 3) {
    const [a, b, c] = [faces[f], faces[f + 1], faces[f + 2]].map((n) => (n as number) * 2) as [
      number,
      number,
      number,
    ];
    const side = (p: number, q: number) =>
      ((at[q] as number) - (at[p] as number)) * (y - (at[p + 1] as number)) -
      ((at[q + 1] as number) - (at[p + 1] as number)) * (x - (at[p] as number));
    const [u, v, w] = [side(a, b), side(b, c), side(c, a)];
    if ((u >= 0 && v >= 0 && w >= 0) || (u <= 0 && v <= 0 && w <= 0)) return 0;
  }
  return least;
}

/** How large a shadow is, across. */
function spread(at: Float64Array): number {
  let [left, right, low, high] = [99, -99, 99, -99];
  for (let i = 0; i < at.length; i += 2) {
    left = Math.min(left, at[i] as number);
    right = Math.max(right, at[i] as number);
    low = Math.min(low, at[i + 1] as number);
    high = Math.max(high, at[i + 1] as number);
  }
  return right - left + high - low;
}
