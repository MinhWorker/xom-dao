/**
 * The table in Three.js. The camera never turns, so all that stands still (the table, the board,
 * the drum) is drawn once into a picture (`bake`), and each frame lays it behind one draw call each
 * of horses, die, marks and particles. Nothing is drawn while nothing moves. Every animation
 * returns a promise that settles when it has played (at once while the tab is hidden).
 */
import {
  AmbientLight,
  type BufferAttribute,
  type BufferGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  FramebufferTexture,
  type Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  NeutralToneMapping,
  NoColorSpace,
  type Object3D,
  PCFShadowMap,
  PerspectiveCamera,
  PlaneGeometry,
  PMREMGenerator,
  Quaternion,
  Scene,
  type ShaderMaterial,
  ShadowMaterial,
  SRGBColorSpace,
  Vector3,
  WebGLRenderer,
} from 'three';
import { GATE, type Move, PACE, STABLE } from '../server/game/model.js';
import { seeded, woodTexture } from './art.js';
import { GOLD, glowOf, lacquerOf } from './colors.js';
import { horseGeometry, horseMaterials, withPoses } from './horse.js';
import {
  cameraOf,
  cellOf,
  DRUM_TOP,
  FRAME,
  homeCells,
  type Lens,
  lensFor,
  splashLens,
  spotOf,
  TOP,
  yardCentre,
} from './layout.js';
import { cornersMaterial, type Mark, Marks, stillMaterial } from './marks.js';
import {
  bump,
  DROP_MS,
  dropAt,
  ease,
  type Ground,
  HOME_MS,
  headingOf,
  kickedAt,
  kickerAt,
  leapAt,
  lerp,
  NUDGE_EVERY,
  NUDGE_MS,
  type Pose,
  part,
  prance,
  rearAt,
  runAt,
  STRIKE_MS,
  smooth,
  standAt,
  standing,
  sulk,
  tremble,
  turnTo,
} from './motion.js';
import { Particles } from './particles.js';
import {
  buildBlossom,
  buildBoard,
  buildDie,
  buildDrum,
  buildEnvelopes,
  buildLantern,
} from './pieces.js';
import { DIE, DRUM_R, faceUp, throwDie } from './throw.js';

const MOST = 16;
const SCALE = 1.14;
/** The board's shadows are drawn only on the squares they fall on, of so many a side. */
const SHADED = 24;
const LIFT_MS = 150;
const HOLD = 2.5;
/** Where the lamp hangs, seen from the table. */
const LAMP = new Vector3(-0.42, 0.82, 0.4).normalize();
const CONFETTI = ['#ffd45e', '#ff8fa6', '#fff3d6'];
const KICK = '#ff4a30';

/** What the player hears, with how hard and where in time it falls (ms from now). */
export type Cue = (
  name: 'hoof' | 'leap' | 'die' | 'kick' | 'home' | 'finish' | 'drop' | 'rocket',
  power: number,
  delay: number,
) => void;

interface Tween {
  start: number;
  ms: number;
  step: (k: number, ms: number) => void;
  done: () => void;
}

interface HorseView {
  seat: number;
  index: number;
  color: number;
  position: number;
  pose: Pose;
  /** Playing a move: nothing else moves it. */
  busy: boolean;
  glow: number;
  gild: number;
  hidden: boolean;
}

/** A passing light: drawn by `at` until its time is up. */
interface Passing {
  start: number;
  ms: number;
  at: (k: number) => Mark;
}

export class BoardView {
  readonly renderer: WebGLRenderer;
  /** What moves, and what is drawn once. */
  private readonly scene = new Scene();
  private readonly still = new Scene();
  private readonly camera = new PerspectiveCamera();
  private readonly herd: InstancedMesh<BufferGeometry, ShaderMaterial>;
  private readonly poses: ReturnType<typeof withPoses>;
  private readonly die = buildDie();
  private readonly marks = new Marks();
  private readonly particles = new Particles();
  private readonly picture = stillMaterial();
  private readonly corners = new Mesh(new PlaneGeometry(2, 2), cornersMaterial());
  private readonly sun: DirectionalLight;
  private readonly drum = buildDrum();
  private readonly lantern = buildLantern();
  private readonly envelopes = buildEnvelopes();
  private readonly blossom = buildBlossom(seeded(12));
  private readonly boardShade: Mesh;
  private readonly dishShade: Mesh;
  /** The squares of `boardShade` a shadow may fall on in this frame. */
  private readonly shaded = new Uint8Array(SHADED * SHADED);
  private board: Group | null = null;
  private readonly tweens = new Set<Tween>();
  private readonly passing = new Set<Passing>();
  private readonly calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  private horses: HorseView[][] = [];
  private colors: number[] = [];
  private viewer = 0;
  private lens: Lens = lensFor(16, 9);
  private readonly flat = new Matrix4();
  private view = { zoom: 1, x: 0, y: 0 };
  private shake = { from: 0, ms: 1, power: 0 };
  private width = 1;
  private height = 1;
  private cell = 20;
  private stale = true;
  private painted = '';
  private hidden = false;
  private low = false;
  private raf = 0;
  private nap = 0;
  private ticked = 0;
  private nudged = 0;

  private active = -1;
  private yards = [0, 0, 0, 0];
  private canRoll = false;
  private hover = false;
  private holding = false;
  private rolling = false;
  private value = 1;
  private moves: { seat: number; move: Move }[] = [];
  private pointed: number | null = null;
  /** Splash art: closer, off to the right. */
  splash = false;
  private time = () => performance.now();
  cue: Cue = () => {};
  /** Called as the hooves strike. */
  onKick = () => {};

  private readonly m = new Matrix4();
  private readonly m2 = new Matrix4();
  private readonly q = new Quaternion();
  private readonly e = new Euler();
  private readonly v = new Vector3();
  private readonly s = new Vector3();

  constructor(canvas: HTMLCanvasElement) {
    const r = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.outputColorSpace = SRGBColorSpace;
    r.toneMapping = NeutralToneMapping;
    r.shadowMap.enabled = true;
    r.shadowMap.type = PCFShadowMap;
    r.setClearColor('#1c0b0c');
    this.renderer = r;
    canvas.addEventListener('webglcontextrestored', () => {
      this.stale = true;
      this.invalidate();
    });

    const room = this.room();
    this.scene.environment = this.still.environment = room;
    this.sun = this.light(this.scene, 1024);
    const lamp = this.light(this.still, 2048);
    lamp.shadow.radius = 5;

    const small = Math.min(screen.width, screen.height) < 700;
    const geometry = horseGeometry(!small);
    this.poses = withPoses(geometry, MOST);
    for (const a of Object.values(this.poses)) a.setUsage(DynamicDrawUsage);
    const { look, shadow } = horseMaterials(LAMP);
    this.herd = new InstancedMesh(geometry, look, MOST);
    this.herd.instanceMatrix.setUsage(DynamicDrawUsage);
    this.herd.customDepthMaterial = shadow;
    this.herd.castShadow = true;
    this.herd.frustumCulled = false;
    this.herd.count = 0;
    // The colours must be there before the shader is first compiled.
    this.herd.setColorAt(0, new Color());

    const shade = () => new ShadowMaterial({ color: '#1c0202', opacity: 0.55, depthWrite: false });
    this.boardShade = new Mesh(new PlaneGeometry(FRAME * 2, FRAME * 2, SHADED, SHADED), shade());
    this.boardShade.geometry.getIndex()?.setUsage(DynamicDrawUsage);
    this.dishShade = new Mesh(new CircleGeometry(DRUM_R, 48), shade());
    this.boardShade.position.y = TOP + 0.004;
    this.dishShade.position.y = DRUM_TOP + 0.004;
    for (const plane of [this.boardShade, this.dishShade]) {
      plane.rotation.x = -Math.PI / 2;
      plane.receiveShadow = true;
      plane.renderOrder = 3;
    }
    const behind = new Mesh(new PlaneGeometry(2, 2), this.picture);
    behind.frustumCulled = false;
    behind.renderOrder = 2;
    this.scene.add(
      this.herd,
      this.die,
      behind,
      this.boardShade,
      this.dishShade,
      this.marks.mesh,
      this.particles.points,
    );

    const wood = woodTexture();
    wood.repeat.set(9, 9);
    const table = new Mesh(
      new PlaneGeometry(150, 150),
      new MeshStandardMaterial({
        map: wood,
        color: '#8f7768',
        roughness: 0.6,
        envMapIntensity: 0.4,
      }),
    );
    table.rotation.x = -Math.PI / 2;
    table.receiveShadow = true;
    this.still.add(table, this.drum, this.lantern, this.envelopes, this.blossom);
    this.corners.frustumCulled = false;
    void document.fonts?.load('900 40px "Be Vietnam Pro"', '123456').then(() => {
      this.painted = '';
      this.stale = true;
      this.invalidate();
    });
  }

  /** The warm room the lacquer, the gold and the bronze reflect. */
  private room() {
    const room = new Scene();
    room.background = new Color('#5a3a2c');
    const panel = (color: string, power: number, w: number, h: number, at: Vector3) => {
      const mesh = new Mesh(
        new PlaneGeometry(w, h),
        new MeshBasicMaterial({
          color: new Color(color).multiplyScalar(power),
          side: DoubleSide,
        }),
      );
      mesh.position.copy(at);
      mesh.lookAt(0, 0, 0);
      room.add(mesh);
    };
    panel('#ffe2b4', 7, 5, 2.6, new Vector3(-4, 8, 3));
    panel('#ffb27a', 3.2, 9, 1.6, new Vector3(6, 6, -4));
    panel('#ffd8a8', 2.4, 3, 5, new Vector3(-8, 3, -3));
    panel('#9fc4ff', 1.4, 6, 2, new Vector3(5, 4, 8));
    const maker = new PMREMGenerator(this.renderer);
    const { texture } = maker.fromScene(room, 0.03);
    maker.dispose();
    return texture;
  }

  private light(scene: Scene, size: number) {
    const sun = new DirectionalLight('#ffe9c8', 2.5);
    sun.position.copy(LAMP).multiplyScalar(40);
    sun.castShadow = true;
    sun.shadow.mapSize.set(size, size);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.03;
    sun.shadow.radius = 3;
    scene.add(
      sun,
      sun.target,
      new HemisphereLight('#fff0dc', '#7a4030', 0.7),
      new AmbientLight('#ffe0c8', 0.25),
    );
    return sun;
  }

  /** Turns a light's shadow map on what `lens` shows. */
  private cover(sun: DirectionalLight, tall: boolean) {
    const [w, h] = tall ? [11, 14.5] : [15, 11];
    sun.target.position.set(tall ? 0 : 3, 0, tall ? 2.6 : 0);
    sun.position.copy(LAMP).multiplyScalar(40).add(sun.target.position);
    Object.assign(sun.shadow.camera, { left: -w, right: w, top: h, bottom: -h, near: 10, far: 70 });
    sun.shadow.camera.updateProjectionMatrix();
  }

  // ------------------------------------------------------------------------------ What stands still

  /** Draws all that stands still into one picture the size of the window. */
  private bake() {
    this.stale = false;
    const small = Math.min(screen.width, screen.height) < 700;
    const key = `${this.viewer}`;
    if (key !== this.painted) {
      this.painted = key;
      if (this.board) {
        this.still.remove(this.board);
        this.board.traverse((o: Object3D) => {
          if (!(o instanceof Mesh)) return;
          o.geometry.dispose();
          const material = o.material as MeshStandardMaterial;
          material.map?.dispose();
          material.dispose();
        });
      }
      this.board = buildBoard(this.viewer, small && !this.splash ? 1536 : 2048);
      this.still.add(this.board);
    }
    const { tall, drum } = this.lens;
    this.drum.position.set(drum.x, 0, drum.z);
    if (tall) {
      this.envelopes.position.set(-6, 0, drum.z + 0.4);
      this.envelopes.rotation.y = 0.5;
      this.lantern.position.set(-6.4, 0, -FRAME - 3.4);
      this.blossom.position.set(5.6, 0, drum.z + 0.1);
      this.blossom.rotation.y = 0.9;
    } else {
      this.envelopes.position.set(drum.x + 0.2, 0, 7.2);
      this.envelopes.rotation.y = 1.15;
      this.lantern.position.set(drum.x + 1.2, 0, -5.6);
      this.blossom.position.set(-FRAME - 3.7, 0, 0.4);
      this.blossom.rotation.y = 1.35;
    }
    this.still.traverse((o) => {
      if (o instanceof DirectionalLight) this.cover(o, tall);
    });
    const r = this.renderer;
    this.camera.projectionMatrix.copy(this.flat);
    this.camera.projectionMatrixInverse.copy(this.flat).invert();
    const shadows = r.shadowMap.enabled;
    r.shadowMap.enabled = true;
    r.render(this.still, this.camera);
    r.autoClear = false;
    r.render(this.corners, this.camera);
    r.autoClear = true;
    r.shadowMap.enabled = shadows;
    const { width, height } = r.domElement;
    let map = this.picture.uniforms.map?.value as FramebufferTexture | null;
    if (!map || map.image.width !== width || map.image.height !== height) {
      map?.dispose();
      map = new FramebufferTexture(width, height);
      map.colorSpace = NoColorSpace;
      (this.picture.uniforms.map as { value: unknown }).value = map;
    }
    r.copyFramebufferToTexture(map);
  }

  // ------------------------------------------------------------------------------------ The horses

  /** Turns the board so `color`'s yard is at the near left. */
  setViewer(color: number) {
    if (color === this.viewer) return;
    this.viewer = color;
    this.stale = true;
    for (const h of this.horses.flat()) this.place(h, h.position);
    this.invalidate();
  }

  private spot(color: number, position: number, horse: number): Ground {
    return spotOf(cellOf(color, position, horse), this.viewer);
  }

  /** The heading of a horse at rest: along the track, or toward the middle. */
  private heading(color: number, position: number, horse: number) {
    const here = this.spot(color, position, horse);
    const middle = spotOf({ x: 7, y: 7 }, this.viewer);
    if (position === STABLE || position > GATE + 5) return headingOf(here, middle) || 0;
    return headingOf(here, this.spot(color, position + 1, horse));
  }

  private place(h: HorseView, position: number) {
    h.position = position;
    h.pose = standing(
      this.spot(h.color, position, h.index),
      this.heading(h.color, position, h.index),
    );
  }

  /** Puts every horse where `horses` says, at once. */
  setHorses(colors: number[], horses: number[][]) {
    if (colors.join() !== this.colors.join()) {
      this.colors = [...colors];
      this.horses = colors.map((color, seat) =>
        Array.from({ length: 4 }, (_, index) => ({
          seat,
          index,
          color,
          position: STABLE,
          pose: standing({ x: 0, z: 0 }, 0),
          busy: false,
          glow: 0,
          gild: 0,
          hidden: false,
        })),
      );
    }
    for (const h of this.horses.flat()) {
      const team = horses[h.seat] ?? [];
      h.busy = h.hidden = false;
      h.glow = 0;
      this.place(h, team[h.index] ?? STABLE);
      let done = 0;
      while (done < 4 && team.includes(GATE + 6 - done)) done++;
      h.gild = h.position > GATE + 6 - done ? 1 : 0;
    }
    this.invalidate();
  }

  /** Sets the horses out at the start of a Match, one after another round the board. */
  async open() {
    const all = this.horses.flat();
    const gap = (PACE.open - DROP_MS - 60) / Math.max(1, all.length);
    const order = [...all].sort((a, b) => a.index - b.index || a.color - b.color);
    for (const h of order) h.hidden = h.busy = true;
    await Promise.all(
      order.map(async (h, i) => {
        await this.tween(i * gap, () => {});
        h.hidden = false;
        const rest = { ...h.pose };
        this.cue('drop', 0.5 + (i % 4) * 0.12, DROP_MS * 0.62);
        let down = false;
        await this.tween(DROP_MS, (k) => {
          h.pose = dropAt({ ...rest }, k);
          if (down || k < 0.62) return;
          down = true;
          this.dust(rest, 5, 0.8);
        });
        h.pose = rest;
        h.busy = false;
      }),
    );
  }

  /** Whose turn it is: their yard glows. */
  setActive(color: number) {
    if (color === this.active) return;
    this.active = color;
    const from = [...this.yards];
    void this.tween(320, (k) => {
      this.yards = from.map((v, i) => lerp(v, i === this.active ? 1 : 0, smooth(k)));
    });
  }

  /** Lights the horses that may go and where each would land. */
  setMoves(seat: number, moves: Move[]) {
    if (!moves.length && !this.moves.length) return;
    this.moves = moves.map((move) => ({ seat, move }));
    this.pointed = null;
    this.restless();
  }

  /** Shows the way of the horse pointed at; null shows none. */
  setPointed(horse: number | null) {
    if (horse === this.pointed) return;
    this.pointed = horse;
    this.invalidate();
  }

  /** The horse that may go at (or that would land on) a point of the screen. */
  moveAt(x: number, y: number): number | null {
    let best: number | null = null;
    let near = Math.max(24, this.cell * 0.85);
    for (const { seat, move } of this.moves) {
      const h = this.horses[seat]?.[move.horse];
      if (!h) continue;
      const to = this.spot(h.color, move.to, h.index);
      for (const p of [this.screen(h.pose.x, TOP + 0.6, h.pose.z), this.screen(to.x, TOP, to.z)]) {
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < near) [near, best] = [d, move.horse];
      }
    }
    return best;
  }

  /** Whether one of `seat`'s horses is under a point of the screen. */
  horseAt(seat: number, x: number, y: number): number | null {
    for (const h of this.horses[seat] ?? []) {
      const p = this.screen(h.pose.x, TOP + 0.6, h.pose.z);
      if (Math.hypot(p.x - x, p.y - y) < Math.max(18, this.cell * 0.6)) return h.index;
    }
    return null;
  }

  /** Where a horse is on the screen (px). */
  horseScreen(seat: number, horse: number) {
    const h = this.horses[seat]?.[horse];
    return h ? this.screen(h.pose.x, TOP + 0.6, h.pose.z) : null;
  }

  /** A horse that may not go shakes its head. */
  refuse(seat: number, horse: number) {
    const h = this.horses[seat]?.[horse];
    if (!h || h.busy) return;
    const rest = { ...h.pose };
    h.busy = true;
    void this.tween(420, (k) => {
      h.pose = sulk({ ...rest }, k);
    }).then(() => {
      if (h.busy) Object.assign(h, { busy: false, pose: rest });
    });
  }

  /** Nothing can go with the roll: the team hang their heads. */
  async stuck(seat: number) {
    const team = (this.horses[seat] ?? []).filter((h) => h.gild === 0);
    const rest = team.map((h) => ({ ...h.pose }));
    await this.tween(PACE.stuck, (k) => {
      for (const [i, h] of team.entries())
        h.pose = sulk({ ...(rest[i] as Pose) }, part(k, i * 0.06, 0.82 + i * 0.06));
    });
    for (const [i, h] of team.entries()) h.pose = rest[i] as Pose;
  }

  /** Plays a move from start to end, in `moveMs(move)`. */
  async move(seat: number, move: Move) {
    const h = this.horses[seat]?.[move.horse];
    if (!h) return;
    const { color } = h;
    const tint = glowOf(color);
    const victim = move.kick && this.horses[move.kick.seat]?.[move.kick.horse];
    const to = this.spot(color, move.to, h.index);
    h.busy = true;
    h.gild = 0;
    this.setMoves(seat, []);
    if (move.from === STABLE) await this.leave(h, to, victim ?? null);
    else {
      const path = [move.from, ...move.path].map((p) => this.spot(color, p, h.index));
      const run = victim ? path.slice(0, -1) : path;
      if (run.length > 1) await this.run(h, run, tint);
      if (victim) {
        const yaw = this.heading(color, move.to, h.index);
        await this.kick(h, run[run.length - 1] as Ground, to, yaw, victim);
      }
    }
    if (!victim) {
      const from = h.pose.yaw;
      const yaw = this.heading(color, move.to, h.index);
      await this.tween(PACE.stand, (k) => {
        h.pose = standAt(to, from, yaw, k);
      });
    }
    this.place(h, move.to);
    if (move.to === GATE) this.lightHome(color);
    if (move.finish) await this.arrive(h);
    h.busy = false;
  }

  private async run(h: HorseView, path: Ground[], tint: string) {
    const yaw = h.pose.yaw;
    const steps = path.length - 1;
    let done = 0;
    for (let i = 0; i < steps; i++) this.cue('hoof', 0.75 + (i % 2) * 0.25, (i + 1) * PACE.step);
    await this.tween(steps * PACE.step, (_, ms) => {
      h.pose = runAt(path, yaw, ms);
      while (done < Math.floor(ms / PACE.step + 0.001) && done < steps) {
        const at = path[++done] as Ground;
        this.lit(at, tint);
        this.dust(at, 4, 0.7);
      }
    });
  }

  /** Lights a square as a horse passes, and lets it fade. */
  private lit(at: Ground, tint: string, power = 0.7, ms = 750, wait = 0) {
    const until = ms + wait;
    this.pass(until, (k) => {
      const t = k * until;
      return {
        kind: 'glow',
        x: at.x,
        y: TOP + 0.012,
        z: at.z,
        w: 0.4,
        round: 0.16,
        soft: 0.13,
        color: tint,
        power: t < wait ? 0 : power * (1 - part(t, wait, until)) ** 1.5,
        cover: 0.4,
      };
    });
  }

  /** Out of the stable: a leap onto the start square, on top of whoever stands there. */
  private async leave(h: HorseView, to: Ground, victim: HorseView | null) {
    const from = { x: h.pose.x, z: h.pose.z };
    const yaw = h.pose.yaw;
    const tint = glowOf(h.color);
    this.ring(from, tint, 1.1, 420);
    this.cue('leap', 1, 60);
    let mote = 0;
    await this.tween(PACE.leave, (k, ms) => {
      h.pose = leapAt(from, to, yaw, k, 2.1);
      if (ms > mote && k > 0.2) {
        mote = ms + 34;
        this.mote(h.pose, tint);
      }
    });
    this.cue('hoof', 1.3, 0);
    this.ring(to, tint, 1.5, 520);
    this.lit(to, tint, 0.9);
    this.dust(to, 12, 1.2);
    this.jolt(0.35, 200);
    if (!victim) return;
    const away = this.fling(victim, to);
    const back = h.pose.yaw;
    const ahead = this.heading(h.color, 0, h.index);
    await this.tween(420, (k) => {
      h.pose = rearAt(standing(to, lerp(back, turnTo(back, ahead), smooth(k * 2))), k, 0.8);
    });
    h.pose = standing(to, ahead);
    await away;
    await this.tween(PACE.kick - HOME_MS + STRIKE_MS, () => {});
  }

  /** The horse turns its back on the one in its way, kicks it home and takes the square, looking
   * along `yaw`. */
  private async kick(h: HorseView, at: Ground, to: Ground, yaw: number, victim: HorseView) {
    const ahead = headingOf(at, to);
    const from = h.pose.yaw;
    const fear = { ...victim.pose };
    let struck: Promise<void> | null = null;
    victim.busy = true;
    this.focus(to, 0.16, PACE.kick);
    await this.tween(PACE.kick, (_, ms) => {
      h.pose = kickerAt(at, to, ms);
      h.pose.yaw +=
        (turnTo(ahead, from) - ahead) * (1 - part(ms, 0, 120)) +
        (turnTo(ahead, yaw) - ahead) * smooth(part(ms, 780, 980));
      if (ms < STRIKE_MS) victim.pose = tremble({ ...fear }, 0.2 + (0.6 * ms) / STRIKE_MS);
      else struck ??= this.fling(victim, to);
    });
    await struck;
    this.lit(to, glowOf(h.color), 0.8);
  }

  /** The hooves have struck: the horse flies home over the board. */
  private async fling(victim: HorseView, at: Ground) {
    const hurt = glowOf(victim.color);
    victim.busy = true;
    victim.gild = 0;
    this.cue('kick', 1, 0);
    this.onKick();
    this.jolt(1, 380);
    this.ring(at, '#fff2d0', 2.6, 460);
    this.ring(at, hurt, 1.7, 640);
    this.sparks(at, TOP + 0.5, ['#fff6d8', hurt, GOLD], 46, 7);
    this.dust(at, 14, 1.6);
    const yaw = victim.pose.yaw;
    const home = this.spot(victim.color, STABLE, victim.index);
    const back = this.heading(victim.color, STABLE, victim.index);
    const flight = HOME_MS - STRIKE_MS;
    let mote = 0;
    let down = false;
    this.cue('home', 1, flight);
    await this.tween(flight + 480, (_, ms) => {
      victim.pose = kickedAt(at, home, yaw, back, ms);
      if (ms < flight && ms > mote) {
        mote = ms + 26;
        this.mote(victim.pose, hurt);
      }
      if (down || ms < flight) return;
      down = true;
      this.dust(home, 12, 1.2);
      this.ring(home, hurt, 1.2, 420);
      this.jolt(0.3, 180);
    });
    this.place(victim, STABLE);
    victim.busy = false;
  }

  /** The way home lights up, square by square, once a horse stands at its gate. */
  private lightHome(color: number) {
    for (const [i, cell] of homeCells(color).entries())
      this.lit(spotOf(cell, this.viewer), glowOf(color), 0.8, 620, i * 80);
  }

  /** Home for good: the horse rears in a pillar of light and turns to gold. */
  private async arrive(h: HorseView) {
    const at = { x: h.pose.x, z: h.pose.z };
    const tint = glowOf(h.color);
    this.cue('finish', 1, 0);
    this.focus(at, 0.1, PACE.finish + 200);
    this.pass(1500, (k) => ({
      kind: 'pillar',
      x: at.x,
      y: TOP,
      z: at.z,
      w: 0.5 + 0.25 * k,
      h: 3.4 * ease(k * 4),
      soft: 0.25,
      color: '#ffdf8e',
      power: 0.95 * (1 - k) ** 1.2,
    }));
    this.ring(at, GOLD, 2.4, 760);
    this.sparks(at, TOP + 0.4, [GOLD, tint, '#fff6d8'], 44, 4.6);
    this.confetti(at, [lacquerOf(h.color), ...CONFETTI], 34, 0.75);
    const rest = { ...h.pose };
    await this.tween(PACE.finish, (k) => {
      h.pose = rearAt({ ...rest }, k);
      h.gild = smooth(k * 1.4);
      h.glow = bump(k) * 0.7;
    });
    h.pose = rest;
    h.glow = 0;
    h.gild = 1;
  }

  /** A team is home: it rears in turn under fireworks. `big` for the end of the Match. */
  async celebrate(seat: number, big: boolean) {
    const team = this.horses[seat] ?? [];
    const color = team[0]?.color ?? 0;
    const tints = [lacquerOf(color), glowOf(color), ...CONFETTI];
    const shells = big ? 8 : 3;
    const { tall } = this.lens;
    for (let i = 0; i < shells; i++) {
      const [x, z] = [(((i * 0.618) % 1) - 0.5) * (tall ? 11 : 17), -3.5 + ((i * 0.37) % 1) * 5];
      this.cue('rocket', 0.6 + ((i * 0.41) % 0.4), i * 270);
      void this.tween(i * 270, () => {}).then(() =>
        this.burst(x, 4.5 + (i % 3), z, tints[i % tints.length] as string),
      );
    }
    this.confetti({ x: 0, z: 0 }, tints, big ? 150 : 60, big ? 1.5 : 1.1);
    const rest = team.map((h) => ({ ...h.pose }));
    for (const h of team) h.busy = true;
    await this.tween(big ? 2500 : 1300, (k, ms) => {
      for (const [i, h] of team.entries()) {
        const t = ms / 620 - i * 0.22;
        h.pose =
          t <= 0 || k >= 1
            ? { ...(rest[i] as Pose) }
            : rearAt({ ...(rest[i] as Pose) }, t % 1, 0.9);
        h.glow = 0.45 * bump(k);
      }
    });
    for (const [i, h] of team.entries())
      Object.assign(h, { pose: rest[i] as Pose, glow: 0, busy: false });
  }

  // --------------------------------------------------------------------------------------- The die

  /** The die waits for the viewer's throw. */
  setCanRoll(on: boolean) {
    if (on === this.canRoll) return;
    this.canRoll = on;
    this.restless();
  }

  /** Lifts the die a little under the pointer. */
  setDieUp(on: boolean) {
    if (on === this.hover) return;
    this.hover = on;
    this.invalidate();
  }

  /** Shows `value` on the die at once. */
  setDie(value: number) {
    if (this.rolling || value === this.value) return;
    this.value = value;
    this.die.quaternion.copy(faceUp(value, 0.5));
    this.invalidate();
  }

  /** Picks the die up over the side `color` throws from, shaking it until the throw. */
  async hold(color: number) {
    if (this.holding) return;
    this.holding = true;
    this.canRoll = false;
    const from = this.die.position.clone();
    const to = this.launch(color);
    const turn = this.die.quaternion.clone();
    await this.tween(LIFT_MS, (k) => {
      this.die.position.lerpVectors(from, to, ease(k));
      this.die.quaternion.copy(turn).multiply(this.q.setFromEuler(this.e.set(k * 2, k, k * 1.4)));
    });
    if (this.holding) void this.rattle(to);
  }

  /** Still no answer from the server: the die goes on being shaken. */
  private async rattle(at: Vector3) {
    while (this.holding && !this.hidden) {
      const turn = this.die.quaternion.clone();
      await this.tween(260, (k) => {
        if (!this.holding) return;
        const s = Math.sin(k * Math.PI * 2);
        this.die.position.set(at.x + s * 0.12, at.y + Math.abs(s) * 0.16, at.z - s * 0.1);
        this.die.quaternion
          .copy(turn)
          .multiply(this.q.setFromEuler(this.e.set(k * 3.1, k * 1.7, k * 2.3)));
      });
    }
  }

  /** The roll was refused: the die goes back down. */
  letGo() {
    if (!this.holding) return;
    this.holding = false;
    this.restDie();
    this.invalidate();
  }

  /** Over the drum's edge, on `color`'s side. */
  private launch(color: number) {
    const { drum } = this.lens;
    const yard = spotOf(yardCentre(color), this.viewer);
    const far = Math.hypot(yard.x - drum.x, yard.z - drum.z);
    const k = (DRUM_R * 0.75) / far;
    return new Vector3(
      drum.x + (yard.x - drum.x) * k,
      DRUM_TOP + HOLD,
      drum.z + (yard.z - drum.z) * k,
    );
  }

  private restDie() {
    const { drum } = this.lens;
    this.die.position.set(drum.x, DRUM_TOP + DIE / 2, drum.z);
    this.die.quaternion.copy(faceUp(this.value, 0.5));
  }

  /** Throws the die from `color`'s side: it falls, bounces and tumbles to rest on `value`. */
  async roll(color: number, value: number) {
    this.rolling = true;
    if (!this.holding) await this.hold(color);
    this.holding = false;
    const { drum } = this.lens;
    const middle = this.v.set(drum.x, DRUM_TOP, drum.z).clone();
    const thrown = throwDie(value, this.die.position.clone().sub(middle), Math.random);
    for (const hit of thrown.hits) this.cue('die', hit.power, hit.ms);
    const start = this.die.quaternion.clone();
    let struck = 0;
    await this.tween(thrown.ms, (_, ms) => {
      thrown.at(ms, this.die.position, this.die.quaternion);
      this.die.position.add(middle);
      // Out of the hand's turn into the throw's.
      if (ms < 110) this.die.quaternion.copy(start.clone().slerp(this.die.quaternion, ms / 110));
      while (struck < thrown.hits.length && ms >= (thrown.hits[struck]?.ms ?? 0)) {
        const hit = thrown.hits[struck++] as (typeof thrown.hits)[number];
        const at = { x: drum.x + hit.x, z: drum.z + hit.z };
        this.ring(at, '#ffcf7a', 0.5 + hit.power * 1.1, 380, 0.7 * hit.power, DRUM_TOP);
        if (hit.power > 0.3) this.dust(at, Math.round(hit.power * 7), 0.7, DRUM_TOP);
      }
    });
    this.value = value;
    this.rolling = false;
    if (value !== 6) return;
    const at = { x: this.die.position.x, z: this.die.position.z };
    this.ring(at, GOLD, 2.6, 700, 1, DRUM_TOP);
    this.sparks(at, DRUM_TOP + 0.5, [GOLD, '#fff6d8'], 34, 4.4);
    void this.tween(900, (k) => {
      this.die.material.emissiveIntensity = bump(k) * 0.8;
    });
  }

  /** The die under the pointer: anywhere on the drum. */
  dieAt(x: number, y: number) {
    const { drum } = this.lens;
    const p = this.screen(drum.x, DRUM_TOP, drum.z);
    const side = this.screen(drum.x + DRUM_R + 0.3, DRUM_TOP, drum.z);
    return Math.hypot(p.x - x, p.y - y) < side.x - p.x;
  }

  /** Where words go over the board (px): beyond its middle, clear of the viewer's way home. */
  wordScreen() {
    return this.screen(0, TOP, -3.4);
  }

  /** The near edge of the drum on the screen (px), for the button. */
  dieScreen() {
    const { drum } = this.lens;
    return this.screen(drum.x, DRUM_TOP, drum.z + DRUM_R);
  }

  private screen(x: number, y: number, z: number) {
    const p = this.v.set(x, y, z).applyMatrix4(this.camera.matrixWorldInverse);
    p.applyMatrix4(this.flat);
    return { x: ((p.x + 1) / 2) * this.width, y: ((1 - p.y) / 2) * this.height };
  }

  // --------------------------------------------------------------------------- Lights and particles

  private pass(ms: number, at: Passing['at']) {
    if (this.hidden) return;
    this.passing.add({ start: this.time(), ms, at });
    this.invalidate();
  }

  private ring(at: Ground, color: string, radius: number, ms: number, power = 1, y = TOP) {
    this.pass(ms, (k) => ({
      kind: 'ring',
      x: at.x,
      y: y + 0.03,
      z: at.z,
      w: 0.15 + ease(k) * radius,
      round: 0.05 * (1 - k),
      soft: 0.06 + 0.12 * k,
      color,
      power: power * (1 - k) ** 1.4,
    }));
  }

  private few(n: number) {
    return this.hidden ? 0 : this.low ? Math.ceil(n / 3) : n;
  }

  private dust(at: Ground, n: number, power: number, y = TOP) {
    for (let i = this.few(n); i > 0; i--) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.7 + Math.random()) * power;
      this.particles.add(at.x + Math.cos(a) * 0.25, y + 0.08, at.z + Math.sin(a) * 0.25, {
        shape: 'dust',
        color: '#e8cfa4',
        size: 0.26 * (0.7 + Math.random() * 0.6),
        grow: 2,
        ms: 380 + Math.random() * 260,
        opacity: 0.42,
        out: [Math.cos(a) * s, 0.5 + Math.random() * 0.6, Math.sin(a) * s],
        drag: 4,
      });
    }
    this.invalidate();
  }

  private mote(at: Pose, color: string) {
    if (this.hidden || this.low) return;
    this.particles.add(at.x, TOP + at.y + 0.45, at.z, {
      shape: 'spark',
      color,
      size: 0.42,
      grow: 0.3,
      ms: 380,
      opacity: 0.8,
      out: [(Math.random() - 0.5) * 0.6, 0.2, (Math.random() - 0.5) * 0.6],
      drag: 2,
    });
  }

  private sparks(at: Ground, y: number, colors: string[], n: number, speed: number) {
    for (let i = this.few(n); i > 0; i--) {
      const a = Math.random() * Math.PI * 2;
      const s = speed * (0.25 + Math.random() * 0.75);
      this.particles.add(at.x, y, at.z, {
        shape: 'spark',
        color: colors[i % colors.length] as string,
        size: 0.16 + Math.random() * 0.2,
        grow: 0.3,
        ms: 420 + Math.random() * 420,
        out: [Math.cos(a) * s, speed * (0.3 + Math.random() * 0.8), Math.sin(a) * s],
        gravity: 9,
        drag: 1.8,
        floor: TOP + 0.03,
      });
    }
    this.invalidate();
  }

  private confetti(at: Ground, colors: string[], n: number, power: number) {
    for (let i = this.few(n); i > 0; i--) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.6 + Math.random() * 3) * power;
      this.particles.add(at.x, TOP + 0.4, at.z, {
        shape: 'scrap',
        color: colors[i % colors.length] as string,
        size: 0.26 + Math.random() * 0.12,
        ms: 1700 + Math.random() * 1100,
        out: [Math.cos(a) * s, (6 + Math.random() * 6) * power, Math.sin(a) * s],
        gravity: 9,
        drag: 1.5,
        floor: TOP + 0.04,
      });
    }
    this.invalidate();
  }

  private burst(x: number, y: number, z: number, color: string) {
    for (let i = this.few(54); i > 0; i--) {
      // Evenly over a ball.
      const up = 1 - (2 * i) / 54;
      const r = Math.sqrt(Math.max(0, 1 - up * up));
      const a = i * 2.39996;
      const s = 5.4 * (0.85 + Math.random() * 0.3);
      this.particles.add(x, y, z, {
        shape: 'spark',
        color: i % 5 ? color : '#fff6d8',
        size: 0.32,
        grow: 0.25,
        ms: 760 + Math.random() * 420,
        out: [Math.cos(a) * r * s, up * s, Math.sin(a) * r * s],
        gravity: 3.4,
        drag: 2.4,
      });
    }
    this.invalidate();
  }

  /** Knocks the view about. */
  private jolt(power: number, ms: number) {
    if (this.calm) return;
    this.shake = { from: this.time(), ms, power };
  }

  /** Leans the view in on a place and back out. */
  private focus(at: Ground, amount: number, ms: number) {
    if (this.calm) return;
    const p = this.screen(at.x, TOP, at.z);
    const [x, y] = [(p.x / this.width) * 2 - 1, 1 - (p.y / this.height) * 2];
    void this.tween(ms, (k) => {
      const zoom = 1 + amount * smooth(part(k, 0, 0.22)) * (1 - smooth(part(k, 0.55, 1)));
      this.view = { zoom, x: x * (1 - zoom), y: y * (1 - zoom) };
    });
  }

  // -------------------------------------------------------------------------------------- The clock

  private tween(ms: number, step: Tween['step']) {
    return new Promise<void>((done) => {
      if (this.hidden || ms <= 0) {
        step(1, ms);
        done();
        return;
      }
      this.tweens.add({ start: this.time(), ms, step, done });
      this.invalidate();
    });
  }

  /** Ends every animation at once, where it was going. */
  cancel() {
    this.holding = this.rolling = false;
    // Ending one can start the next.
    const hidden = this.hidden;
    this.hidden = true;
    for (const t of [...this.tweens]) {
      this.tweens.delete(t);
      t.step(1, t.ms);
      t.done();
    }
    this.hidden = hidden;
    this.passing.clear();
    this.particles.clear();
    this.view = { zoom: 1, x: 0, y: 0 };
    this.shake.power = 0;
    this.die.material.emissiveIntensity = 0;
    this.restDie();
    this.invalidate();
  }

  /** Fewer particles, no shadows and a coarser picture on the Hub's low graphics. */
  setGraphics(low: boolean) {
    this.low = low;
    this.sun.castShadow = !low;
    this.resize(this.width, this.height);
  }

  private ratio() {
    return this.low ? 1 : Math.min(window.devicePixelRatio || 1, 2);
  }

  /** Stops drawing while the tab is hidden; animations then finish at once. */
  pause(hidden: boolean) {
    if (hidden === this.hidden) return;
    if (hidden) {
      cancelAnimationFrame(this.raf);
      clearTimeout(this.nap);
      this.raf = 0;
      this.cancel();
    }
    this.hidden = hidden;
    if (!hidden) this.invalidate();
  }

  resize(w: number, h: number) {
    this.width = Math.max(1, w);
    this.height = Math.max(1, h);
    const r = this.renderer;
    r.setPixelRatio(this.ratio());
    r.setSize(this.width, this.height, false);
    this.lens = (this.splash ? splashLens : lensFor)(this.width, this.height);
    cameraOf(this.lens, this.width, this.height, this.camera);
    this.flat
      .makeTranslation(
        (this.lens.shift.x / this.width) * 2,
        (-this.lens.shift.y / this.height) * 2,
        0,
      )
      .multiply(this.camera.projectionMatrix);
    this.cell = this.screen(0.5, TOP, 0).x - this.screen(-0.5, TOP, 0).x;
    this.particles.setScale(
      (this.height * r.getPixelRatio()) / (2 * Math.tan((this.lens.fov * Math.PI) / 360)),
    );
    this.cover(this.sun, this.lens.tall);
    const { drum } = this.lens;
    this.dishShade.position.set(drum.x, this.dishShade.position.y, drum.z);
    if (!this.rolling && !this.holding) this.restDie();
    this.stale = true;
    this.invalidate();
  }

  /** Whatever may be tapped next stirs now, and again every little while. */
  private restless() {
    this.nudged = this.time();
    this.invalidate();
  }

  private waiting() {
    return (this.canRoll || this.moves.length > 0) && !this.rolling && !this.holding;
  }

  /** Asks for a frame; frames go on by themselves while something moves. */
  invalidate() {
    if (!this.raf && !this.hidden) this.raf = requestAnimationFrame((now) => this.frame(now));
  }

  /** Moves everything on to `now`; returns the seconds since the last time. */
  private advance(now: number) {
    const dt = Math.min(0.05, Math.max(0, (now - this.ticked) / 1000));
    this.ticked = now;
    for (const t of [...this.tweens]) {
      const ms = Math.min(t.ms, Math.max(0, now - t.start));
      t.step(ms / t.ms, ms);
      if (ms >= t.ms) {
        this.tweens.delete(t);
        t.done();
      }
    }
    if (this.particles.busy) this.particles.update(dt);
    for (const p of this.passing) if (now - p.start >= p.ms) this.passing.delete(p);
    if (this.shake.power && now - this.shake.from > this.shake.ms) this.shake.power = 0;
    return dt;
  }

  private frame(now: number) {
    this.raf = 0;
    const dt = this.advance(now);
    let moving =
      this.tweens.size > 0 || this.passing.size > 0 || this.particles.busy || this.shake.power > 0;
    let nudge = 0;
    if (this.waiting() && !this.calm) {
      const at = Math.max(0, now - this.nudged) % NUDGE_EVERY;
      if (at < NUDGE_MS) {
        nudge = at / NUDGE_MS;
        moving = true;
      } else {
        clearTimeout(this.nap);
        this.nap = window.setTimeout(() => this.invalidate(), NUDGE_EVERY - at + 4);
      }
    }
    if (!this.rolling && !this.holding) {
      const rest = DRUM_TOP + DIE / 2;
      const hop = 0.42 * Math.abs(Math.sin(nudge * Math.PI * 2)) * (1 - nudge);
      const up = this.canRoll ? (this.hover ? 0.55 : hop) : 0;
      const p = this.die.position;
      const goal = rest + up;
      p.y = this.hover || nudge === 0 ? lerp(p.y, goal, 1 - Math.exp(-14 * dt)) : goal;
      if (Math.abs(p.y - goal) > 0.004) moving = true;
      else p.y = goal;
    }
    this.render(now, nudge);
    if (moving) this.invalidate();
  }

  private render(now: number, nudge: number) {
    if (this.stale) this.bake();
    this.aim(now);
    this.write(now, nudge);
    this.renderer.render(this.scene, this.camera);
  }

  /** Draws only the moment `ms` from now, and stays there (splash art). */
  async freeze(ms: number) {
    let now = performance.now();
    this.time = () => now;
    for (let left = ms; left > 0; left -= 16) {
      now += 16;
      this.advance(now);
      // What waited for a move to end goes on before the next step.
      for (let i = 0; i < 5; i++) await null;
    }
    cancelAnimationFrame(this.raf);
    this.hidden = true;
    this.render(now, 0);
  }

  /** Moves the finished picture, the still part and the moving part alike. */
  private aim(now: number) {
    let { zoom, x, y } = this.view;
    if (this.shake.power) {
      const u = (now - this.shake.from) / this.shake.ms;
      const swing = this.shake.power * 0.012 * (1 - u) ** 2;
      // A little closer, so no edge of the picture shows.
      const nearer = 1 + 2 * swing;
      zoom *= nearer;
      x = x * nearer + Math.sin(u * 31) * swing;
      y = y * nearer + Math.cos(u * 25) * swing;
    }
    const { uniforms } = this.picture;
    (uniforms.zoom as { value: number }).value = zoom;
    uniforms.shift?.value.set(x, y);
    this.m.makeScale(zoom, zoom, 1).setPosition(x, y, 0);
    this.camera.projectionMatrix.multiplyMatrices(this.m, this.flat);
    this.camera.projectionMatrixInverse.copy(this.camera.projectionMatrix).invert();
  }

  /** Fills the instances with where everything is now. */
  private write(now: number, nudge: number) {
    const { marks } = this;
    marks.start();
    for (const [color, power] of this.yards.entries()) {
      if (power <= 0.01) continue;
      const at = spotOf(yardCentre(color), this.viewer);
      const glow = { x: at.x, y: TOP + 0.01, z: at.z, w: 2.86, round: 0.55, color: glowOf(color) };
      marks.add({ ...glow, kind: 'glow', soft: 0.6, power: 0.3 * power });
    }
    this.writeMoves(nudge);
    if (this.canRoll && !this.rolling && !this.holding) {
      const { drum } = this.lens;
      const glow = { x: drum.x, y: DRUM_TOP + 0.012, z: drum.z, color: glowOf(this.viewer) };
      marks.add({ ...glow, kind: 'ring', w: DRUM_R - 0.22, round: 0.05, soft: 0.16, power: 0.85 });
      marks.add({ ...glow, kind: 'glow', w: 0.9, round: 0.9, soft: 0.7, power: 0.4 });
    }
    for (const p of this.passing) marks.add(p.at(Math.min(1, Math.max(0, (now - p.start) / p.ms))));

    let n = 0;
    const paint = new Color();
    const dread = new Set(
      this.moves
        .filter(({ move }) => this.pointed === null || move.horse === this.pointed)
        .map(({ move }) => move.kick && this.horses[move.kick.seat]?.[move.kick.horse]),
    );
    const ready = new Set(this.moves.map(({ seat, move }) => this.horses[seat]?.[move.horse]));
    for (const h of this.horses.flat()) {
      if (h.hidden) continue;
      let { pose, glow } = h;
      if (!h.busy && ready.has(h)) {
        glow = 0.22 + 0.2 * bump(nudge) + (this.pointed === h.index ? 0.35 : 0);
        pose = prance({ ...pose }, nudge);
      } else if (!h.busy && dread.has(h)) pose = tremble({ ...pose }, nudge);
      this.shadeUnder(pose);
      this.herd.setMatrixAt(n, this.compose(pose));
      this.herd.setColorAt(n, paint.set(lacquerOf(h.color)));
      this.poses.limbs.setXYZW(n, pose.front, pose.hind, pose.nod, pose.shake);
      this.poses.look.setXYZW(n, glow, h.gild * 0.42, pose.tail, 1);
      n++;
      // Where it touches the board, and all of its shadow when there are no real ones.
      const near = Math.max(0, 1 - pose.y * (this.low ? 0.25 : 0.9));
      marks.add({
        kind: 'glow',
        x: pose.x + (this.low ? 0.1 + pose.y * 0.4 : 0),
        y: TOP + 0.006,
        z: pose.z - (this.low ? pose.y * 0.4 : 0),
        w: 0.4,
        h: 0.16,
        round: 0.16,
        soft: 0.22,
        turn: pose.yaw,
        color: '#000000',
        power: (this.low ? 0.62 : 0.42) * near,
        cover: 1,
      });
    }
    this.herd.count = n;
    this.herd.instanceMatrix.needsUpdate = true;
    if (this.herd.instanceColor) this.herd.instanceColor.needsUpdate = true;
    this.poses.limbs.needsUpdate = this.poses.look.needsUpdate = true;
    if (!this.low) this.writeShade();
    const die = this.die.position;
    const high = Math.max(0, die.y - DRUM_TOP - DIE / 2);
    marks.add({
      kind: 'glow',
      x: die.x + (this.low ? high * 0.5 : 0),
      y: DRUM_TOP + 0.006,
      z: die.z - (this.low ? high * 0.5 : 0),
      w: 0.36,
      round: 0.2,
      soft: 0.26 + high * 0.1,
      color: '#000000',
      power: 0.6 / (1 + high * 1.4),
      cover: 1,
    });
    marks.finish();
  }

  /** Notes the squares a horse's shadow falls on. */
  private shadeUnder(pose: Pose) {
    const high = pose.y + 0.6;
    const size = (FRAME * 2) / SHADED;
    const at = (v: number) => Math.min(SHADED - 1, Math.max(0, Math.floor((v + FRAME) / size)));
    const x = pose.x - (LAMP.x / LAMP.y) * high;
    const z = pose.z - (LAMP.z / LAMP.y) * high;
    for (let j = at(z - 1.15); j <= at(z + 1.15); j++)
      this.shaded.fill(1, j * SHADED + at(x - 1.15), j * SHADED + at(x + 1.15) + 1);
  }

  private writeShade() {
    const { geometry } = this.boardShade;
    const index = geometry.getIndex() as BufferAttribute;
    let n = 0;
    for (let i = 0; i < this.shaded.length; i++) {
      if (!this.shaded[i]) continue;
      const a = Math.floor(i / SHADED) * (SHADED + 1) + (i % SHADED);
      const c = a + SHADED + 1;
      for (const v of [a, c, a + 1, c, c + 1, a + 1]) index.setX(n++, v);
    }
    this.shaded.fill(0);
    geometry.setDrawRange(0, n);
    index.needsUpdate = true;
  }

  /** The horses that may go, where they would land and the way of the one pointed at. */
  private writeMoves(nudge: number) {
    const { marks } = this;
    const only = this.moves.length === 1 ? this.moves[0]?.move.horse : null;
    const shown = this.pointed ?? only;
    for (const { seat, move } of this.moves) {
      const h = this.horses[seat]?.[move.horse];
      if (!h) continue;
      // On a square of the team's own colour, its glow would not show.
      const own = move.to === 0 || move.to > GATE;
      const tint = move.kick ? KICK : own ? '#fff0c0' : lacquerOf(h.color);
      const lit = shown === null || shown === move.horse;
      marks.add({
        kind: 'ring',
        x: h.pose.x,
        y: TOP + 0.02,
        z: h.pose.z,
        w: 0.62 + 0.07 * bump(nudge),
        round: 0.045,
        soft: 0.07,
        color: '#fff0c0',
        power: lit ? 1 : 0.45,
        cover: 0.6,
      });
      const arrow = {
        kind: 'arrow',
        x: h.pose.x,
        y: TOP + 1.95 + 0.22 * Math.abs(Math.sin(nudge * Math.PI * 2)),
        z: h.pose.z,
        w: 0.27,
        soft: 0.03,
        power: lit ? 1 : 0.35,
        cover: 1,
      } as const;
      marks.add({ ...arrow, w: 0.33, round: 0.115, color: '#4a0f08' });
      marks.add({ ...arrow, round: 0.06, color: '#fff0c0' });
      const to = this.spot(h.color, move.to, h.index);
      marks.add({
        kind: 'spot',
        x: to.x,
        y: TOP + 0.02,
        z: to.z,
        w: 0.4 + 0.05 * bump(nudge),
        round: 0.05,
        soft: 0.04,
        turn: nudge * Math.PI * 0.5,
        color: tint,
        power: lit ? 1 : 0.4,
        cover: 1,
      });
      if (shown !== move.horse) continue;
      for (const [i, p] of move.path.slice(0, -1).entries()) {
        const at = this.spot(h.color, p, h.index);
        marks.add({
          kind: 'glow',
          x: at.x,
          y: TOP + 0.02,
          z: at.z,
          w: 0.13 + 0.05 * bump(nudge * 2 - i * 0.16),
          round: 0.13,
          soft: 0.04,
          color: tint,
          power: 1,
          cover: 1,
        });
      }
    }
  }

  /** A pose as a matrix: about its hooves when it rears or bucks, about its middle in the air. */
  private compose(p: Pose) {
    const wide = 1 / Math.sqrt(p.squash);
    this.m.compose(
      this.v.set(p.x, TOP + p.y, p.z),
      this.q.setFromEuler(this.e.set(0, p.yaw, 0)),
      this.s.setScalar(SCALE),
    );
    const about = (x: number, y: number, turn: Euler) => {
      this.m.multiply(this.m2.makeTranslation(x, y, 0));
      this.m.multiply(this.m2.makeRotationFromEuler(turn));
      this.m.multiply(this.m2.makeTranslation(-x, -y, 0));
    };
    if (p.tumble || p.roll) about(0, 0.55, this.e.set(p.roll, 0, p.tumble, 'XYZ'));
    if (p.pitch) about(p.y > 0.02 ? 0 : p.pitch > 0 ? -0.24 : 0.22, 0, this.e.set(0, 0, p.pitch));
    return this.m.scale(this.s.set(wide, p.squash, wide));
  }
}
