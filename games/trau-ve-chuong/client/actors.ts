/** The beasts and ducks as they are on screen: where they are, how they sit, and what they feel. */
import type { Material } from 'three';
import type { Kind, Slide } from '../server/game/herd.js';
import { CALM, type DuckRig, type Face, makeBeast, makeDuck, type Rig, wear } from './beasts.js';
import type { Spot } from './layout.js';
import {
  arch,
  clamp,
  DUCK_CELL,
  HOP_HIGH,
  HOP_TIME,
  Spring,
  slideAt,
  slideTime,
  smooth,
  spell,
  turnTo,
} from './motion.js';

export type Mood =
  | 'calm'
  | 'dizzy'
  | 'shock'
  | 'cross'
  | 'oops'
  | 'chew'
  | 'bliss'
  | 'strain'
  | 'glad'
  | 'joy'
  | 'blink'
  | 'look'
  | 'ear'
  | 'yawn'
  | 'tail';

/** How long each lasts (s). */
const LONG: Record<Mood, number> = {
  calm: 0,
  dizzy: 1.5,
  shock: 0.8,
  cross: 1.1,
  oops: 1,
  chew: 1.7,
  bliss: 1.2,
  strain: 0.42,
  glad: 0.9,
  joy: 2.4,
  blink: 0.2,
  look: 1.1,
  ear: 0.4,
  yawn: 1.3,
  tail: 0.7,
};
export const IDLE: readonly Mood[] = ['blink', 'blink', 'look', 'ear', 'yawn', 'tail'];
const QUIET: ReadonlySet<Mood> = new Set(['calm', 'strain', ...IDLE]);

interface Track {
  from: Spot;
  to: Spot;
  aim: Spot;
  cells: number;
  start: number;
  long: number;
  how: 'slide' | 'hop' | 'back';
  whirl: number;
  landed: () => void;
}

const DEEP = -0.2;
const yawOf = ({ x, z }: Spot) => Math.atan2(x, z);

export class Beast {
  readonly rig: Rig;
  at: Spot = { x: 0, z: 0 };
  home = false;
  ditch = false;
  mood: Mood = 'calm';
  private moodAt = 0;
  private track: Track | null = null;
  private aim: Spot = { x: 0, z: 1 };
  private yaw = 0;
  private yawGoal = 0;
  private turnAt = 0;
  private y = 0;
  private readonly squash = new Spring(330, 13);
  private readonly shove = new Spring(240, 16);
  private readonly tip = new Spring(170, 11);
  private shoveAim: Spot = { x: 0, z: 1 };
  private face: Face = { ...CALM };
  private stirred = true;

  constructor(
    readonly kind: Kind,
    readonly index: number,
    skin: Material,
  ) {
    this.rig = makeBeast(kind, index, skin);
    this.yaw = this.yawGoal = (index % 2 ? 1 : -1) * 0.22;
  }

  put(at: Spot, ditch: boolean) {
    this.at = at;
    this.ditch = ditch;
    this.y = ditch ? DEEP : 0;
    this.track = null;
    this.stirred = true;
  }

  feel(mood: Mood, now: number) {
    this.mood = mood;
    this.moodAt = now;
    this.stirred = true;
  }

  /** Free for a small idle gesture. */
  get idle() {
    return !this.track && (this.mood === 'calm' || IDLE.includes(this.mood));
  }

  slide(slide: Slide, to: Spot, aim: Spot, start: number, landed: () => void): number {
    const cells = Math.abs(to.x - this.at.x) + Math.abs(to.z - this.at.z);
    const hop = this.kind === 'nghe';
    const long = hop ? HOP_TIME : slideTime(cells);
    this.track = {
      from: this.at,
      to,
      aim,
      cells,
      start,
      long,
      how: hop ? 'hop' : 'slide',
      whirl: !hop && cells >= 3 && Math.random() < 0.4 ? (Math.random() < 0.5 ? 1 : -1) : 0,
      landed,
    };
    if (slide.after === 0) this.mood = 'calm';
    return start + long;
  }

  /** Taken back to where it was. */
  back(to: Spot, start: number, ditch: boolean) {
    const cells = Math.hypot(to.x - this.at.x, to.z - this.at.z);
    this.mood = 'calm';
    if (cells < 0.01) return this.put(to, ditch);
    this.track = {
      from: this.at,
      to,
      aim: { x: 0, z: 1 },
      cells,
      start,
      long: 0.2,
      how: 'back',
      whirl: 0,
      landed: () => {
        this.squash.speed = -2.2;
      },
    };
    this.ditch = ditch;
  }

  /** A blow from behind along `aim`, or its own stop. */
  hit(aim: Spot, power: number) {
    this.shoveAim = aim;
    this.shove.speed += power * 2.1;
    this.squash.speed -= power * 3.4;
    this.tip.speed += power * 4;
    this.stirred = true;
  }

  step(now: number, dt: number): boolean {
    const { group, spin, joints } = this.rig;
    let lift = 0;
    let sliding = 0;
    let whirl = 0;
    const { track } = this;
    if (track && now >= track.start) {
      const t = now - track.start;
      const share = track.cells ? clamp(t / track.long) : 1;
      const k =
        track.how === 'slide'
          ? track.cells
            ? slideAt(t, track.cells) / track.cells
            : 1
          : smooth(share);
      this.at = {
        x: track.from.x + (track.to.x - track.from.x) * k,
        z: track.from.z + (track.to.z - track.from.z) * k,
      };
      if (track.how === 'slide') {
        sliding = 1;
        whirl = track.whirl * smooth(share) * Math.PI * 2;
      } else lift = arch(share) * (track.how === 'hop' ? HOP_HIGH : 0.3);
      this.aim = track.aim;
      this.yaw += turnTo(this.yaw, yawOf(track.aim)) * (1 - Math.exp(-dt * 26));
      if (share >= 1) {
        this.at = track.to;
        this.track = null;
        this.turnAt = now + (track.how === 'back' ? 0 : track.aim.z < 0 ? 0.12 : 0.35);
        const { x, z } = track.aim;
        this.yawGoal = x ? x * 0.6 : z > 0 ? 0.12 : this.index % 2 ? 0.4 : -0.4;
        this.yaw += track.whirl * Math.PI * 2;
        track.landed();
      }
    } else if (!track && now > this.turnAt) {
      this.yaw += turnTo(this.yaw, this.yawGoal) * (1 - Math.exp(-dt * 9));
    }

    const deep = this.ditch && !this.track ? DEEP : 0;
    this.y += (deep - this.y) * (1 - Math.exp(-dt * 14));
    for (const spring of [this.squash, this.shove, this.tip]) spring.step(dt);

    const age = now - this.moodAt;
    if (this.mood !== 'calm' && age > LONG[this.mood]) {
      this.mood = 'calm';
      this.stirred = true;
    }
    const { mood } = this;
    if (mood === 'joy') {
      const beat = (age * 2.6 + this.index * 0.3) % 1;
      lift += arch(beat) * 0.34 * smooth((LONG.joy - age) * 3);
      if (beat < 0.12) this.squash.speed -= dt * 34;
    }
    const strain = mood === 'strain' ? spell(age, LONG.strain, 0.08) : 0;
    const dizzy = mood === 'dizzy' ? spell(age, LONG.dizzy, 0.15) : 0;
    const wade = this.ditch && mood === 'bliss' ? Math.sin(age * 6) * 0.025 : 0;

    const s = clamp(this.squash.value, -0.42, 0.42);
    const shove = clamp(this.shove.value, -0.3, 0.3);
    group.position.set(
      this.at.x + this.shoveAim.x * shove + this.aim.x * strain * 0.07,
      this.y + lift + wade,
      this.at.z + this.shoveAim.z * shove + this.aim.z * strain * 0.07,
    );
    spin.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5);
    const sit = this.kind === 'li' && !sliding ? 1 : 0;
    spin.position.y = -0.09 * sliding - 0.05 * sit;
    spin.rotation.set(
      0,
      this.yaw + whirl + Math.sin(now * 50) * strain * 0.09,
      Math.sin(now * 31) * sliding * 0.05 + Math.sin(age * 9) * dizzy * 0.09,
    );
    const tip = clamp(this.tip.value, -0.5, 0.5);
    joints.body.rotation.x = -0.2 * sliding - 0.16 * sit + tip * 0.5;

    // Legs out in front and behind on a slide, tucked in a hop, hind ones forward to sit.
    const legs = (front: number, hind: number, wide: number) => {
      for (const [leg, side, bend] of [
        ['legFL', -1, front],
        ['legFR', 1, front],
        ['legBL', -1, hind],
        ['legBR', 1, hind],
      ] as const) {
        const joint = joints[leg];
        joint.rotation.x += (bend - joint.rotation.x) * (1 - Math.exp(-dt * 30));
        joint.rotation.z += (side * wide - joint.rotation.z) * (1 - Math.exp(-dt * 30));
      }
    };
    if (sliding) legs(-1.25, 0.95, 0.5);
    else if (lift > 0.03) legs(-0.7, 0.6, 0.15);
    else if (sit) legs(-0.1, -1.15, 0.35);
    else legs(0, 0, 0);

    const yawn = mood === 'yawn' ? spell(age, LONG.yawn, 0.3) : 0;
    joints.head.rotation.set(
      -0.12 -
        yawn * 0.28 -
        tip * 0.4 +
        strain * 0.15 +
        (mood === 'chew' ? Math.sin(age * 16) * 0.05 : 0),
      mood === 'look'
        ? Math.sin((age / LONG.look) * Math.PI * 2) * 0.4
        : mood === 'cross'
          ? Math.sin(age * 22) * 0.2 * smooth((0.6 - age) * 5)
          : 0,
      Math.cos(age * 9) * dizzy * 0.16 + (mood === 'chew' ? Math.sin(age * 8) * 0.05 : 0),
    );
    const flick = mood === 'ear' ? Math.sin(age * 40) * spell(age, LONG.ear) : 0;
    const flap = sliding * 0.7 + arch(lift * 2) * 0.4 + tip * 0.8;
    joints.earL.rotation.z = -flap - flick * 0.4;
    joints.earR.rotation.z = flap + (this.index % 2 ? flick * 0.4 : 0);
    joints.tail.rotation.set(
      sliding * 0.9,
      0,
      mood === 'tail' || mood === 'joy' || mood === 'glad' ? Math.sin(age * 18) * 0.7 : 0,
    );

    const want = this.want(age, sliding, strain, dizzy, yawn);
    const ease = 1 - Math.exp(-dt * (mood === 'blink' ? 40 : 20));
    let settling = false;
    for (const key of Object.keys(want) as (keyof Face)[]) {
      const gap = want[key] - this.face[key];
      if (Math.abs(gap) > 0.01) settling = true;
      this.face[key] += Math.abs(gap) < 0.01 ? gap : gap * ease;
    }
    wear(this.rig, this.face, now);

    const busy =
      this.track !== null ||
      mood !== 'calm' ||
      settling ||
      this.stirred ||
      !this.squash.still ||
      !this.shove.still ||
      !this.tip.still ||
      Math.abs(turnTo(this.yaw, this.yawGoal)) > 0.01 ||
      Math.abs(deep - this.y) > 0.004;
    this.stirred = false;
    return busy;
  }

  private want(age: number, sliding: number, strain: number, dizzy: number, yawn: number): Face {
    const { mood, kind } = this;
    const rest: Face = {
      ...CALM,
      lids: kind === 'li' ? 0.5 : 0,
      brow: kind === 'li' ? -0.35 : 0.25,
      wide: kind === 'nghe' ? 0.12 : 0,
      lookY: 0.15,
      smile: 0.8,
    };
    if (kind === 'li') rest.smile = 0;
    if (this.home) Object.assign(rest, { smile: 1, lids: 0.3, brow: 0.5 });
    if (this.ditch) Object.assign(rest, { smile: 1, lids: 0.72, brow: 0.4 });
    if (sliding)
      return { ...rest, lids: 0, wide: 0.9, brow: 0.6, mouth: 1, tongue: 0.5, smile: 0, lookY: 0 };
    const on = mood === 'calm' ? 0 : spell(age, LONG[mood], 0.1);
    switch (mood) {
      case 'dizzy':
        return {
          ...rest,
          dizzy: dizzy > 0.3 ? 1 : 0,
          tongue: dizzy,
          mouth: dizzy * 0.8,
          brow: 0.6,
        };
      case 'shock':
        return { ...rest, lids: 0, wide: on, brow: on, mouth: on, smile: 0 };
      case 'cross':
        return { ...rest, lids: 0.35, brow: -1, smile: 0, lookX: 0, sweat: 0 };
      case 'oops':
        return {
          ...rest,
          lids: 0,
          brow: 0.8,
          tongue: on,
          smile: 1,
          lookX: Math.sin(age * 7) * 0.8,
        };
      case 'chew':
        return {
          ...rest,
          lids: 0.45,
          straw: smooth((LONG.chew - age) * 4),
          mouth: 0.25 + 0.25 * Math.sin(age * 16),
          smile: 1,
        };
      case 'strain':
        return { ...rest, lids: strain, brow: -1, sweat: strain, smile: 0 };
      case 'glad':
        return { ...rest, lids: 0, happy: 1, smile: 1, brow: 1 };
      case 'joy':
        return { ...rest, lids: 0, happy: 1, smile: 0, mouth: 0.9, tongue: 0.6, brow: 1 };
      case 'blink':
        return { ...rest, lids: age < 0.1 ? 1 : rest.lids };
      case 'look':
        return { ...rest, lookX: Math.sin((age / LONG.look) * Math.PI * 2) };
      case 'yawn':
        return {
          ...rest,
          lids: Math.max(rest.lids, yawn),
          mouth: yawn * 1.35,
          smile: 0,
          brow: yawn,
        };
      default:
        return rest;
    }
  }

  /** Whether it is too taken up with something to be told what to feel. */
  get moved() {
    return !QUIET.has(this.mood);
  }
}

export class Duck {
  readonly rig: DuckRig;
  at: Spot = { x: 0, z: 0 };
  private track: (Omit<Track, 'whirl' | 'how'> & { high: number }) | null = null;
  private fright = -9;
  private yaw = 0.3;
  private yawGoal = 0.3;
  private readonly squash = new Spring(330, 14);
  private stirred = true;
  water = false;

  constructor(
    readonly index: number,
    skin: Material,
  ) {
    this.rig = makeDuck(skin);
    this.yaw = this.yawGoal = index % 2 ? -0.5 : 0.5;
  }

  put(at: Spot, water: boolean) {
    this.at = at;
    this.track = null;
    this.water = water;
    this.stirred = true;
  }

  /** Jumps with its wings out. */
  scare(now: number) {
    this.fright = now;
    this.squash.speed += 3;
    this.stirred = true;
  }

  run(to: Spot, aim: Spot, start: number, landed: () => void): number {
    const cells = Math.abs(to.x - this.at.x) + Math.abs(to.z - this.at.z);
    const long = cells * DUCK_CELL + 0.06;
    this.track = { from: this.at, to, aim, cells, start, long, high: 0.05, landed };
    return start + long;
  }

  back(to: Spot, start: number) {
    const cells = Math.hypot(to.x - this.at.x, to.z - this.at.z);
    if (cells < 0.01) return;
    const aim = { x: 0, z: 1 };
    this.track = { from: this.at, to, aim, cells, start, long: 0.2, high: 0.4, landed: () => {} };
  }

  step(now: number, dt: number): boolean {
    const { group, spin, joints } = this.rig;
    const { track } = this;
    let lift = 0;
    let run = 0;
    if (track && now >= track.start) {
      const k = clamp((now - track.start) / track.long);
      this.at = {
        x: track.from.x + (track.to.x - track.from.x) * k,
        z: track.from.z + (track.to.z - track.from.z) * k,
      };
      run = 1;
      lift = track.high > 0.1 ? arch(k) * track.high : Math.abs(Math.sin(now * 32)) * track.high;
      this.yaw += turnTo(this.yaw, yawOf(track.aim)) * (1 - Math.exp(-dt * 30));
      if (k >= 1) {
        this.at = track.to;
        this.track = null;
        this.yawGoal = track.aim.x ? track.aim.x * 0.8 : this.index % 2 ? -0.5 : 0.5;
        this.squash.speed -= 3;
        track.landed();
      }
    } else if (!track) this.yaw += turnTo(this.yaw, this.yawGoal) * (1 - Math.exp(-dt * 8));
    this.squash.step(dt);
    const age = now - this.fright;
    const afraid = age < 0.45 ? arch(age / 0.45) : 0;
    const s = clamp(this.squash.value, -0.35, 0.35);
    group.position.set(this.at.x, lift + afraid * 0.32 - (this.water ? 0.14 : 0), this.at.z);
    spin.rotation.set(run * 0.18, this.yaw, Math.sin(now * 32) * run * 0.16);
    spin.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5);
    const beat = afraid || run ? 0.5 + Math.sin(now * 55) * 0.6 : 0;
    joints.wingL.rotation.z = -beat * 1.5;
    joints.wingR.rotation.z = beat * 1.5;
    joints.beak.rotation.x = afraid || run ? 0.35 + Math.sin(now * 38) * 0.3 : 0;
    joints.footL.rotation.x = Math.sin(now * 32) * run * 0.9;
    joints.footR.rotation.x = -Math.sin(now * 32) * run * 0.9;
    const busy =
      this.track !== null ||
      age < 0.5 ||
      this.stirred ||
      !this.squash.still ||
      Math.abs(turnTo(this.yaw, this.yawGoal)) > 0.01;
    this.stirred = false;
    return busy;
  }
}
