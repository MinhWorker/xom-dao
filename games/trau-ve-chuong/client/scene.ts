/**
 * The field in Three.js. The rules' state is always ahead: each swipe is a `Show` in a queue, played one after
 * another (faster while more wait). What stands still is one mesh, every beast another; a frame is
 * drawn only while something moves, and now and then for a blink.
 */
import * as THREE from 'three';
import { type Dir, type Herd, penned, type Slide, type Swipe } from '../server/game/herd.js';
import type { Level } from '../server/game/levels.js';
import { Beast, Duck, IDLE, type Mood } from './actors.js';
import { Bits } from './bits.js';
import { buildLand, type Land } from './land.js';
import { AIM, across, type Plot, plotOf, type Room, roomOf, type Spot } from './layout.js';
import { LOOKS, type Look } from './looks.js';
import { DUCK_FRIGHT, slideTime, smooth, spell } from './motion.js';

const PITCH = (54 * Math.PI) / 180;
const FOV = 25;
/** While more swipes wait, the one on screen hurries. */
const HURRY = 2.1;
const AWAY: Record<Dir, Dir> = { U: 'D', D: 'U', L: 'R', R: 'L' };

/** What the ear and the words hear about. */
export type Beat =
  | { kind: 'slide'; cells: number }
  | { kind: 'hop' }
  | { kind: 'stuck'; beast: number }
  | { kind: 'land'; beast: number; slide: Slide; cells: number; mood: Mood }
  | { kind: 'rammed'; beast: number }
  | { kind: 'home'; beast: number }
  | { kind: 'ducks'; duck: number }
  | { kind: 'joy' };

type Show =
  | { kind: 'swipe'; dir: Dir; swipe: Swipe }
  | { kind: 'set'; herd: Herd }
  | { kind: 'joy' };

const vector = new THREE.Vector3();

export class FieldView {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(FOV, 1, 1, 90);
  private readonly sun = new THREE.DirectionalLight('#fff', 2.5);
  private readonly sky = new THREE.HemisphereLight('#fff', '#8a7a50', 1.25);
  private readonly skin = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.58 });
  private readonly bits = new Bits();
  private readonly arrow: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private level: Level | null = null;
  private look: Look = LOOKS[0] as Look;
  private place = 0;
  private plot: Plot = plotOf({ width: 1, height: 1 }, false);
  private land: Land | null = null;
  private beasts: Beast[] = [];
  private ducks: Duck[] = [];
  private herd: Herd = { beasts: [], ducks: [], hay: [] };
  private size = { width: 1, height: 1 };
  private shift = { x: 0, y: 0 };
  /** Overrides where the field goes, for the Hub's art. */
  room: Room | null = null;
  private now = 0;
  private shows: Show[] = [];
  private until = 0;
  private due: { at: number; run: () => void }[] = [];
  private shake = 0;
  private hinted: Dir | null = null;
  private rest = 1.5;
  private low = false;
  private dirty = true;

  constructor(
    canvas: HTMLCanvasElement,
    private readonly heard: (beat: Beat) => void,
  ) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.scene.environment = daylight(this.renderer);
    this.scene.environmentIntensity = 0.35;
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0005;
    this.sun.shadow.normalBias = 0.025;
    this.arrow = new THREE.Mesh(
      arrowShape(),
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthTest: false,
        fog: false,
      }),
    );
    this.arrow.renderOrder = 5;
    this.arrow.visible = false;
    this.scene.add(this.sun, this.sun.target, this.sky, this.bits.mesh, this.arrow);
  }

  setGraphics(low: boolean) {
    if (low === this.low) return;
    this.low = low;
    this.bits.low = low;
    this.sun.castShadow = !low;
    this.build();
    this.resize(this.size.width, this.size.height);
  }

  get over() {
    return this.plot.over;
  }

  resize(width: number, height: number) {
    this.size = { width, height };
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, this.low ? 1 : 2));
    this.renderer.setSize(width, height, false);
    if (this.level && plotOf(this.level, height > width).over !== this.plot.over) this.build();
    this.aim();
    this.dirty = true;
  }

  /** Puts a level on screen as `herd` has it, at once. */
  load(level: Level, place: number, herd: Herd) {
    this.level = level;
    this.place = place;
    this.herd = herd;
    this.shows = [];
    this.due = [];
    this.until = 0;
    this.hinted = null;
    this.rest = 1;
    this.bits.clear();
    this.build();
    this.aim();
  }

  private build() {
    const { level } = this;
    if (!level) return;
    if (this.land) {
      this.land.group.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        o.geometry.dispose();
        const skin = o.material as THREE.MeshStandardMaterial;
        skin.map?.dispose();
        skin.dispose();
        if (o instanceof THREE.InstancedMesh) o.dispose();
      });
      this.scene.remove(this.land.group);
    }
    for (const actor of [...this.beasts, ...this.ducks]) this.scene.remove(actor.rig.group);
    this.look = LOOKS[this.place] ?? (LOOKS[0] as Look);
    this.plot = plotOf(level, this.size.height > this.size.width);
    this.land = buildLand(level, this.plot, this.look, this.low);
    this.scene.add(this.land.group);
    this.beasts = level.beasts.map(({ kind }, i) => new Beast(kind, i, this.skin));
    this.ducks = level.ducks.map((_, i) => new Duck(i, this.skin));
    for (const actor of [...this.beasts, ...this.ducks]) this.scene.add(actor.rig.group);
    this.set(this.herd);

    const { sky, haze, sun, from, power, fill, grass } = this.look;
    this.scene.background = new THREE.Color(sky);
    this.scene.fog = new THREE.Fog(haze, 24, 46);
    this.sun.color.set(sun);
    this.sun.intensity = power;
    this.sun.position.set(...from);
    this.sky.color.set(fill);
    this.sky.groundColor.set(grass);
    const reach = Math.max(this.plot.columns, this.plot.rows) / 2 + 5;
    const cam = this.sun.shadow.camera;
    Object.assign(cam, {
      left: -reach,
      right: reach,
      top: reach,
      bottom: -reach,
      near: 1,
      far: 40,
    });
    cam.updateProjectionMatrix();
    this.dirty = true;
  }

  private spot = (cell: number): Spot => this.plot.spots[cell] ?? { x: 0, z: 0 };
  private isDitch = (cell: number) => this.level?.ground[cell] === 'ditch';

  /** Everyone where `herd` says, with no way there. */
  private set(herd: Herd) {
    this.herd = herd;
    this.beasts.forEach((b, i) => {
      const cell = herd.beasts[i] ?? 0;
      b.put(this.spot(cell), this.isDitch(cell));
      b.home = this.level?.beasts[i]?.pen === cell;
    });
    this.ducks.forEach((d, i) => {
      const cell = herd.ducks[i] ?? 0;
      d.put(this.spot(cell), this.isDitch(cell));
    });
    this.showHay(herd);
  }

  private showHay(herd: Herd) {
    for (const [cell, mesh] of this.land?.hay ?? []) mesh.visible = herd.hay.includes(cell);
  }

  play(dir: Dir, swipe: Swipe) {
    this.hint(null);
    this.shows.push({ kind: 'swipe', dir: across(dir, this.plot.over), swipe });
  }

  /** Taken back, or begun again. */
  back(herd: Herd) {
    this.hint(null);
    this.shows.push({ kind: 'set', herd });
  }

  celebrate() {
    this.shows.push({ kind: 'joy' });
  }

  /** Whether all that has happened has been shown. */
  get caught() {
    return !this.shows.length && this.now >= this.until;
  }

  hint(dir: Dir | null) {
    this.hinted = dir && across(dir, this.plot.over);
    this.arrow.visible = dir !== null;
    this.dirty = true;
  }

  private later(at: number, run: () => void) {
    this.due.push({ at, run });
    this.due.sort((a, b) => a.at - b.at);
  }

  private begin(show: Show) {
    const { now } = this;
    if (show.kind === 'set') {
      this.herd = show.herd;
      this.beasts.forEach((b, i) => {
        const cell = show.herd.beasts[i] ?? 0;
        b.back(this.spot(cell), now, this.isDitch(cell));
        b.home = this.level?.beasts[i]?.pen === cell;
      });
      this.ducks.forEach((d, i) => {
        const cell = show.herd.ducks[i] ?? 0;
        d.back(this.spot(cell), now);
        d.water = this.isDitch(cell);
      });
      this.showHay(show.herd);
      this.until = now + 0.2;
      return;
    }
    if (show.kind === 'joy') {
      for (const b of this.beasts) b.feel('joy', now);
      this.level?.beasts.forEach(({ pen }, i) => {
        const { x, z } = this.spot(pen);
        for (let n = 0; n < 3; n++)
          this.later(now + n * 0.35 + i * 0.12, () => this.bits.burst('petal', x, 0.8, z, 16));
      });
      this.heard({ kind: 'joy' });
      this.until = now + 1.25;
      return;
    }
    this.swipe(show.dir, show.swipe);
  }

  private swipe(dir: Dir, { herd, beasts, ducks, eaten, moved }: Swipe) {
    const { now } = this;
    const aim = AIM[dir];
    this.herd = herd;
    if (!moved) {
      this.beasts.forEach((b, i) => {
        if (b.kind !== 'li') b.feel('strain', now);
        // It faces the way it cannot go only with its eyes.
        void i;
      });
      this.heard({ kind: 'stuck', beast: this.beasts.findIndex((b) => b.kind !== 'li') });
      this.until = now + 0.3;
      return;
    }
    let end = now;
    let longest = 0;
    beasts.forEach((slide, i) => {
      const beast = this.beasts[i] as Beast;
      const meal = eaten.some((e) => e.by === i);
      if (slide.from === slide.to && !meal) return;
      const start = now + (slide.after ? slideTime(slide.after) : 0);
      const to = this.spot(slide.to);
      const cells =
        Math.abs(to.x - this.spot(slide.from).x) + Math.abs(to.z - this.spot(slide.from).z);
      longest = Math.max(longest, cells);
      const until = beast.slide(slide, to, aim, start, () => this.landed(i, slide, cells, aim));
      this.later(start, () => {
        beast.home = false;
        beast.ditch = false;
        if (beast.kind !== 'nghe' && cells)
          this.bits.burst('mud', beast.at.x, 0.08, beast.at.z, 5, { x: -aim.x, z: -aim.z });
      });
      end = Math.max(end, until);
    });
    this.heard(
      beasts.every((s, i) => s.from === s.to || this.beasts[i]?.kind === 'nghe')
        ? { kind: 'hop' }
        : { kind: 'slide', cells: longest },
    );
    const off = AWAY[dir];
    const running = ducks.flatMap((s, i) => (s.from === s.to ? [] : [i]));
    if (running.length) {
      const from = end;
      this.later(from, () => {
        for (const i of running) this.ducks[i]?.scare(this.now);
        this.heard({ kind: 'ducks', duck: running[0] ?? 0 });
      });
      for (const i of running) {
        const to = ducks[i]?.to ?? 0;
        const duck = this.ducks[i] as Duck;
        this.later(from + DUCK_FRIGHT, () => {
          duck.water = false;
        });
        end = Math.max(
          end,
          duck.run(this.spot(to), AIM[off], from + DUCK_FRIGHT, () => {
            duck.water = this.isDitch(to);
            const { x, z } = duck.at;
            if (duck.water) this.bits.burst('water', x, 0, z, 6);
            else this.bits.burst('feather', x, 0.35, z, 2);
          }),
        );
      }
    }
    this.until = end + 0.03;
  }

  /** The end of a slide: what it ran into decides how everyone takes it. */
  private landed(i: number, slide: Slide, cells: number, aim: Spot) {
    const beast = this.beasts[i] as Beast;
    const { now } = this;
    const { x, z } = beast.at;
    const power = 0.45 + Math.min(1, cells / 4) * 0.75;
    const front = { x: x + aim.x * 0.42, z: z + aim.z * 0.42 };
    const hard = cells >= 2;
    let mood: Mood = 'blink';
    if (slide.stop !== 'none' || beast.kind !== 'nghe') beast.hit(aim, power);
    switch (slide.stop) {
      case 'edge':
      case 'rice':
        mood = cells >= 3 ? 'dizzy' : 'blink';
        this.bits.burst('mud', front.x, 0.2, front.z, hard ? 9 : 4);
        break;
      case 'stump':
        mood = hard ? 'dizzy' : 'cross';
        this.bits.burst('puff', front.x, 0.45, front.z, 7);
        break;
      case 'ditch':
        mood = 'bliss';
        beast.ditch = true;
        this.bits.burst('water', x, 0.05, z, 26);
        break;
      case 'hay': {
        mood = 'chew';
        for (const [cell, mesh] of this.land?.hay ?? [])
          if (mesh.visible && !this.herd.hay.includes(cell)) {
            const s = this.spot(cell);
            if (Math.hypot(s.x - x - aim.x, s.z - z - aim.z) > 0.1) continue;
            mesh.visible = false;
            this.bits.burst('straw', s.x, 0.35, s.z, 34);
          }
        break;
      }
      case 'beast': {
        if (!cells) break;
        const other = this.beasts[slide.into];
        const ram = other?.kind === 'li' && beast.kind !== 'nghe';
        mood = ram ? (hard ? 'dizzy' : 'oops') : hard ? 'oops' : 'blink';
        this.bits.burst('puff', front.x, 0.45, front.z, 6);
        if (!other || beast.kind === 'nghe') break;
        other.hit(aim, power * 0.8);
        if (!other.moved) other.feel(ram || Math.random() < 0.55 ? 'shock' : 'cross', now);
        if (ram) this.heard({ kind: 'rammed', beast: slide.into });
        break;
      }
      case 'duck': {
        mood = 'oops';
        const duck = this.ducks[slide.into];
        duck?.scare(now);
        this.bits.burst('feather', front.x, 0.4, front.z, 9);
        break;
      }
      default:
        this.bits.burst('mud', x, 0.05, z, 3);
    }
    const cell = this.herd.beasts[i];
    beast.home = this.level?.beasts[i]?.pen === cell;
    if (beast.home) {
      if (mood === 'blink') mood = 'glad';
      this.bounce(i);
      this.heard({ kind: 'home', beast: i });
    }
    beast.feel(mood, now);
    if (hard && slide.stop !== 'ditch') this.shake = Math.max(this.shake, power);
    this.heard({ kind: 'land', beast: i, slide, cells, mood });
  }

  private hops: { i: number; at: number }[] = [];
  private bounce(i: number) {
    this.hops.push({ i, at: this.now });
  }

  /** Moves everything on by `dt` seconds and draws, if there is anything to see. */
  draw(dt: number) {
    if (!this.level) return;
    const rate = this.shows.length ? HURRY : 1;
    this.now += dt * rate;
    while (this.due.length && (this.due[0]?.at ?? 0) <= this.now) this.due.shift()?.run();
    if (this.shows.length && this.now >= this.until) this.begin(this.shows.shift() as Show);

    let busy = this.dirty || this.shows.length > 0 || this.due.length > 0;
    for (const beast of this.beasts) if (beast.step(this.now, dt * rate)) busy = true;
    for (const duck of this.ducks) if (duck.step(this.now, dt * rate)) busy = true;
    if (this.bits.busy) busy = true;
    this.bits.move(dt);
    for (const { i, at } of this.hops) {
      const t = (this.now - at) / 0.4;
      const pen = this.land?.pens[i];
      const k = t < 1 ? Math.sin(t * Math.PI * 3) * (1 - t) : 0;
      pen?.scale.set(1 + k * 0.05, 1 + k * 0.28, 1 + k * 0.05);
      busy = true;
    }
    this.hops = this.hops.filter(({ at }) => this.now - at < 0.4);
    if (this.shake > 0) {
      this.shake = Math.max(0, this.shake - dt * 4);
      this.view(this.shake * Math.sin(this.now * 70) * 3.2);
      busy = true;
    }
    if (this.hinted) {
      const t = (this.now * 1.1) % 1;
      const { x, z } = AIM[this.hinted];
      const go = (smooth(t) - 0.5) * 0.9;
      this.arrow.position.set(x * go, 0.75, z * go);
      this.arrow.scale.setScalar(0.8);
      this.arrow.rotation.set(-0.0, Math.atan2(-z, x), 0);
      this.arrow.material.opacity = 0.35 + spell(t, 1, 0.3) * 0.6;
      busy = true;
    }
    if (!busy) {
      this.idle(dt);
      return;
    }
    this.dirty = false;
    if (this.sun.castShadow) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  private idle(dt: number) {
    this.rest -= dt;
    if (this.rest > 0) return;
    this.rest = (this.low ? 3.5 : 0.9) + Math.random() * 1.6;
    const free = this.beasts.filter((b) => b.idle);
    const one = free[Math.floor(Math.random() * free.length)];
    one?.feel(IDLE[Math.floor(Math.random() * IDLE.length)] ?? 'blink', this.now);
  }

  private aim() {
    if (!this.level) return;
    const { width, height } = this.size;
    const { camera, plot } = this;
    const room = this.room ?? roomOf(width, height);
    camera.aspect = width / height;
    camera.clearViewOffset();
    const [w, d] = [plot.columns / 2 + 0.12, plot.rows / 2 + 0.12];
    const points = [
      [-w, 0.2, -d],
      [w, 0.2, -d],
      [-w, 0.9, -d + 0.4],
      [w, 0.9, -d + 0.4],
      [-w, 0.2, d],
      [w, 0.2, d],
    ].map(([x = 0, y = 0, z = 0]) => new THREE.Vector3(x, y, z));
    let far = 20;
    for (let n = 0; n < 7; n++) {
      camera.position.set(0, Math.sin(PITCH) * far, Math.cos(PITCH) * far);
      camera.lookAt(0, 0, 0);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const box = new THREE.Box2();
      for (const p of points) {
        const q = vector.copy(p).project(camera);
        box.expandByPoint(new THREE.Vector2(((q.x + 1) / 2) * width, ((1 - q.y) / 2) * height));
      }
      const [bw, bh] = [box.max.x - box.min.x, box.max.y - box.min.y];
      const fit = Math.max(bw / (room.right - room.left), bh / (room.bottom - room.top));
      this.shift = {
        x: (room.left + room.right) / 2 - (box.min.x + box.max.x) / 2,
        y: (room.top + room.bottom) / 2 - (box.min.y + box.max.y) / 2,
      };
      // A small field stays a field in the country, not a wall of mud.
      const cell = height / (2 * Math.tan((FOV * Math.PI) / 360) * far);
      far *= Math.max(fit, n > 2 ? cell / Math.min(190, Math.min(width, height) * 0.2) : 0);
    }
    camera.position.set(0, Math.sin(PITCH) * far, Math.cos(PITCH) * far);
    camera.lookAt(0, 0, 0);
    camera.far = far + 60;
    if (this.scene.fog instanceof THREE.Fog) {
      this.scene.fog.near = far + 7;
      this.scene.fog.far = far + 24;
    }
    this.view(0);
  }

  private view(shake: number) {
    const { width, height } = this.size;
    this.camera.setViewOffset(width, height, -this.shift.x + shake, -this.shift.y, width, height);
    this.camera.updateMatrixWorld();
  }

  /** Where a point over the ground is on the screen (CSS px). */
  private onScreen({ x, z }: Spot, y: number) {
    const q = vector.set(x, y, z).project(this.camera);
    return { x: ((q.x + 1) / 2) * this.size.width, y: ((1 - q.y) / 2) * this.size.height };
  }

  headOf(beast: number) {
    return this.onScreen(this.beasts[beast]?.at ?? { x: 0, z: 0 }, 1.38);
  }

  duckAt(duck: number) {
    return this.onScreen(this.ducks[duck]?.at ?? { x: 0, z: 0 }, 0.75);
  }

  cellAt(cell: number) {
    return this.onScreen(this.spot(cell), 0);
  }

  get home() {
    return this.level !== null && penned(this.level, this.herd);
  }

  /** For the Hub's art: everyone as told, in the middle of it. */
  stage(poses: { beast: number; mood: Mood; at?: Spot }[]) {
    for (const { beast, mood, at } of poses) {
      const b = this.beasts[beast];
      if (at) b?.put(at, false);
      b?.feel(mood, this.now);
    }
    this.dirty = true;
  }

  get cost() {
    const { calls, triangles } = this.renderer.info.render;
    return { calls, triangles };
  }
}

/** A sky to be mirrored in wet mud and water. */
function daylight(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  const el = document.createElement('canvas');
  el.width = 32;
  el.height = 64;
  const g = el.getContext('2d') as CanvasRenderingContext2D;
  const fade = g.createLinearGradient(0, 0, 0, 64);
  fade.addColorStop(0, '#ffffff');
  fade.addColorStop(0.45, '#cfe9ff');
  fade.addColorStop(0.55, '#a9c08a');
  fade.addColorStop(1, '#5f5236');
  g.fillStyle = fade;
  g.fillRect(0, 0, 32, 64);
  const map = new THREE.CanvasTexture(el);
  map.colorSpace = THREE.SRGBColorSpace;
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(20, 24, 16),
    new THREE.MeshBasicMaterial({ map, side: THREE.BackSide }),
  );
  scene.add(dome);
  const maker = new THREE.PMREMGenerator(renderer);
  const { texture } = maker.fromScene(scene, 0.03);
  maker.dispose();
  map.dispose();
  return texture;
}

/** A fat arrow lying flat, pointing at +x, with a dark rim. */
function arrowShape(): THREE.BufferGeometry {
  const make = (grow: number, y: number, color: string) => {
    const s = new THREE.Shape();
    const g = grow;
    s.moveTo(-0.62 - g, -0.17 - g);
    s.lineTo(0.12 - g * 0.4, -0.17 - g);
    s.lineTo(0.12 - g * 0.4, -0.46 - g * 2);
    s.lineTo(0.72 + g * 1.7, 0);
    s.lineTo(0.12 - g * 0.4, 0.46 + g * 2);
    s.lineTo(0.12 - g * 0.4, 0.17 + g);
    s.lineTo(-0.62 - g, 0.17 + g);
    const shape = new THREE.ShapeGeometry(s)
      .rotateX(-Math.PI / 2)
      .translate(0, y, 0)
      .toNonIndexed();
    const c = new THREE.Color(color);
    const colors = Array.from({ length: shape.getAttribute('position').count }, () => [
      c.r,
      c.g,
      c.b,
    ]);
    shape.setAttribute('color', new THREE.Float32BufferAttribute(colors.flat(), 3));
    return shape;
  };
  const [rim, face] = [make(0.075, 0, '#4a2411'), make(0, 0.01, '#fff6da')];
  const out = new THREE.BufferGeometry();
  for (const name of ['position', 'color'])
    out.setAttribute(
      name,
      new THREE.Float32BufferAttribute(
        [
          ...(rim.getAttribute(name).array as Float32Array),
          ...(face.getAttribute(name).array as Float32Array),
        ],
        3,
      ),
    );
  return out;
}
