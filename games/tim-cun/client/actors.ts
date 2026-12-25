/** The kid and the puppies as they are on screen: where they are, how they go, and what they feel. */
import type { Material } from 'three';
import { type KidRig, makeKid, makePup, type PupRig } from './figures.js';
import type { Spot } from './layout.js';
import { arch, clamp, Spring, smooth, spell, turnTo } from './motion.js';

export type Mood =
  | 'calm'
  | 'blink'
  | 'look'
  | 'stuck'
  | 'joy'
  | 'bark'
  | 'found'
  | 'wag'
  | 'scratch';

/** How long each lasts (s). */
const LONG: Record<Mood, number> = {
  calm: 0,
  blink: 0.2,
  look: 1.4,
  stuck: 0.75,
  joy: 2.6,
  bark: 0.62,
  found: 1.3,
  wag: 1.1,
  scratch: 1.1,
};

interface Track {
  from: Spot;
  to: Spot;
  start: number;
  long: number;
  how: 'walk' | 'push' | 'bump' | 'back';
}

const yawOf = ({ x, z }: Spot) => Math.atan2(x, z);
const seen = (k: number) => Math.max(0.001, k);

/** What the kid and a puppy have in common. */
abstract class Walker {
  at: Spot = { x: 0, z: 0 };
  /** How far below the floor it stands: on a sunken box. */
  low = 0;
  mood: Mood = 'calm';
  protected moodAt = 0;
  protected track: Track | null = null;
  protected yaw = 0;
  protected yawGoal = 0;
  protected y = 0;
  /** Runs on while it walks, for the legs. */
  protected gait = 0;
  protected readonly squash = new Spring(330, 14);
  protected stirred = true;

  put(at: Spot, low: number) {
    this.at = at;
    this.low = low;
    this.y = -low;
    this.track = null;
    this.stirred = true;
  }

  feel(mood: Mood, now: number) {
    this.mood = mood;
    this.moodAt = now;
    this.stirred = true;
  }

  get idle() {
    return !this.track && this.mood === 'calm';
  }

  face(aim: Spot) {
    this.yawGoal = yawOf(aim);
    this.stirred = true;
  }

  go(to: Spot, start: number, long: number, how: Track['how'] = 'walk') {
    const aim = { x: to.x - this.at.x, z: to.z - this.at.z };
    if (how !== 'back' && (aim.x || aim.z)) this.face(aim);
    this.track = { from: this.at, to, start, long, how };
    if (how !== 'back') this.mood = 'calm';
  }

  /** Moves on; says how far into its step it is and how it is stepping. */
  protected advance(now: number, dt: number) {
    let lift = 0;
    let how: Track['how'] | null = null;
    const { track } = this;
    if (track && now >= track.start) {
      const k = clamp((now - track.start) / track.long);
      const go = track.how === 'bump' ? arch(k) * 0.12 : track.how === 'back' ? smooth(k) : k;
      this.at = {
        x: track.from.x + (track.to.x - track.from.x) * go,
        z: track.from.z + (track.to.z - track.from.z) * go,
      };
      how = track.how;
      if (how === 'back') lift = arch(k) * 0.3;
      else if (how !== 'bump') this.gait += (dt / track.long) * Math.PI;
      if (k >= 1) {
        this.at = track.how === 'bump' ? track.from : track.to;
        this.track = null;
        this.stirred = true;
        if (how === 'back') this.squash.speed = -2.4;
      }
    }
    this.yaw += turnTo(this.yaw, this.yawGoal) * (1 - Math.exp(-dt * 20));
    this.y += (-this.low - this.y) * (1 - Math.exp(-dt * 16));
    this.squash.step(dt);
    const age = now - this.moodAt;
    if (this.mood !== 'calm' && age > LONG[this.mood]) {
      this.mood = 'calm';
      this.stirred = true;
    }
    return { lift, how, age };
  }

  protected busy(): boolean {
    const busy =
      this.track !== null ||
      this.mood !== 'calm' ||
      this.stirred ||
      !this.squash.still ||
      Math.abs(turnTo(this.yaw, this.yawGoal)) > 0.01 ||
      Math.abs(-this.low - this.y) > 0.004;
    this.stirred = false;
    return busy;
  }
}

export class Kid extends Walker {
  readonly rig: KidRig;
  private reach = 0;
  private walk = 0;

  constructor(skin: Material) {
    super();
    this.rig = makeKid(skin);
  }

  step(now: number, dt: number): boolean {
    const { group, spin, joints } = this.rig;
    let { lift, how, age } = this.advance(now, dt);
    const { mood } = this;
    const pushing = how === 'push' || how === 'bump';
    // Hands stay out between one push and the next.
    this.reach += ((pushing ? 1 : 0) - this.reach) * (1 - Math.exp(-dt * (pushing ? 40 : 9)));
    if (this.reach < 0.01) this.reach = 0;
    this.walk +=
      ((how === 'walk' || how === 'push' ? 1 : 0) - this.walk) * (1 - Math.exp(-dt * 18));
    if (this.walk < 0.01) this.walk = 0;
    const joy = mood === 'joy' || mood === 'found' ? 1 : 0;
    if (joy) {
      const beat = (age * 2.3) % 1;
      lift += arch(beat) * 0.26 * smooth((LONG[mood] - age) * 3);
    }
    const shake = mood === 'stuck' ? Math.sin(age * 22) * spell(age, LONG.stuck, 0.15) : 0;
    const s = clamp(this.squash.value, -0.35, 0.35);
    const swing = Math.sin(this.gait) * this.walk;
    group.position.set(this.at.x, this.y + lift + Math.abs(swing) * 0.035, this.at.z);
    spin.rotation.y = this.yaw;
    spin.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5);
    joints.body.rotation.x = this.reach * 0.3 + this.walk * 0.06;
    joints.legL.rotation.x = swing * 0.95 - this.reach * 0.15;
    joints.legR.rotation.x = -swing * 0.95 - this.reach * 0.15;
    const up = joy * smooth(age * 6) * smooth((LONG[mood] - age) * 4);
    joints.armL.rotation.set(-swing * 0.8 * (1 - this.reach) - this.reach * 1.75, 0, -up * 2.5);
    joints.armR.rotation.set(swing * 0.8 * (1 - this.reach) - this.reach * 1.75, 0, up * 2.5);
    joints.head.rotation.set(
      -0.06 - this.reach * 0.22,
      mood === 'look' ? Math.sin((age / LONG.look) * Math.PI * 2) * 0.55 : shake * 0.35,
      0,
    );
    const flap = Math.sin(this.gait * 2) * this.walk * 0.22 + lift * 1.4;
    joints.tailL.rotation.z = -flap;
    joints.tailR.rotation.z = flap;
    const happy = joy ? 1 : 0;
    const strain = pushing ? 1 : 0;
    joints.eyes.scale.set(
      seen(1 - happy),
      seen((1 - happy) * (mood === 'blink' ? Math.abs(1 - age / 0.1) : 1) * (1 - strain * 0.25)),
      seen(1 - happy),
    );
    joints.happy.scale.setScalar(seen(happy));
    joints.mouth.scale.setScalar(seen(joy ? 1.25 : mood === 'stuck' ? 0.55 : 0));
    joints.smile.scale.setScalar(seen(joy || mood === 'stuck' ? 0 : 1));
    joints.brows.position.y = 0.26 + (mood === 'stuck' ? 0.025 : 0) - strain * 0.012;
    return this.busy() || this.reach > 0 || this.walk > 0;
  }
}

export class Pup extends Walker {
  readonly rig: PupRig;
  /** Found, and coming along. */
  found = false;

  constructor(
    readonly index: number,
    skin: Material,
  ) {
    super();
    this.rig = makePup(index, skin);
  }

  step(now: number, dt: number): boolean {
    const { group, spin, joints } = this.rig;
    let { lift, how, age } = this.advance(now, dt);
    const { mood } = this;
    const joy = mood === 'joy' || mood === 'found';
    const bark = mood === 'bark' ? Math.max(arch(age / 0.24), arch((age - 0.3) / 0.24)) : 0;
    if (joy) lift += arch((age * 3 + this.index * 0.3) % 1) * 0.24 * smooth((LONG[mood] - age) * 3);
    lift += bark * 0.07;
    const s = clamp(this.squash.value, -0.35, 0.35);
    const run = how === 'walk' ? 1 : 0;
    const swing = Math.sin(this.gait * 2) * run;
    if (run) lift += Math.abs(Math.sin(this.gait)) * 0.07;
    group.position.set(this.at.x, this.y + lift, this.at.z);
    spin.rotation.y = this.yaw;
    spin.scale.set(1 - s * 0.5, 1 + s, 1 - s * 0.5);
    const sit = this.found || run || joy ? 0 : 1;
    joints.body.rotation.x = -0.3 * sit - bark * 0.12;
    const legs = (front: number, hind: number) => {
      joints.legFL.rotation.x = front + swing * 0.9;
      joints.legFR.rotation.x = front - swing * 0.9;
      joints.legBL.rotation.x = hind - swing * 0.9;
      joints.legBR.rotation.x = hind + swing * 0.9;
    };
    if (lift > 0.09) legs(-0.7, 0.7);
    else legs(0.3 * sit, -0.95 * sit);
    const scratch = mood === 'scratch' ? spell(age, LONG.scratch, 0.2) : 0;
    if (scratch) joints.legBR.rotation.x = -1.7 + Math.sin(age * 40) * 0.35;
    joints.head.rotation.set(
      0.3 * sit - bark * 0.42 - (joy ? 0.2 : 0),
      mood === 'look' ? Math.sin((age / LONG.look) * Math.PI * 2) * 0.5 : 0,
      scratch * 0.35 + (mood === 'wag' ? Math.sin(age * 9) * 0.12 : 0),
    );
    const flap = clamp(lift * 3.2 + bark * 0.5 + this.squash.speed * -0.02, -0.4, 1.2);
    joints.earL.rotation.z = -flap;
    joints.earR.rotation.z = flap;
    const wags = joy || mood === 'wag' || mood === 'bark' || run;
    joints.tail.rotation.z = wags ? Math.sin(now * 26) * 0.75 : 0;
    joints.eyes.scale.set(
      seen(joy ? 0 : 1),
      seen(joy ? 0 : mood === 'blink' ? Math.abs(1 - age / 0.1) : 1),
      seen(joy ? 0 : 1),
    );
    joints.happy.scale.setScalar(seen(joy ? 1 : 0));
    joints.jaw.scale.setScalar(seen(joy ? 1.15 : bark * 1.25));
    joints.tongue.scale.setScalar(seen(joy || run || mood === 'wag' ? 1 : 0));
    return this.busy();
  }
}
