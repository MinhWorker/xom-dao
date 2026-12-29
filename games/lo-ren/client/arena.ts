/** Plays a fight the rules have worked out: `at` seconds of `Fight.blows`, on the canvas. */
import { landOf, levelAt, PER_LAND } from '../server/game/content.js';
import type { Blow, Fight, Weapon } from '../server/game/model.js';
import { BEAST_GROUND } from './beasts.js';
import { HAND } from './folk.js';
import { type Fx, shine } from './fx.js';
import { groundAt, paintLand } from './lands.js';
import { ease, nearest, swing } from './motion.js';
import type { Pictures } from './pictures.js';
import { css, drawWeapon, ELEMENT, type Rgb, reach, SIZE } from './steel.js';

type Ctx = CanvasRenderingContext2D;

const FLIES = new Set(['ong', 'ma-troi', 'doi', 'chim-bang', 'ma-ao-trang']);
const BLOOD: Rgb = [255, 90, 70];
const PALE: Rgb = [255, 244, 220];
/** Seconds the one who fell takes to fall. */
const FALL = 1.3;
/** How far apart the two stand, in units. */
const APART = 250;

export class Arena {
  private land: HTMLCanvasElement | null = null;
  private size = { w: 0, h: 0, scale: 1 };
  private level = 0;
  private fight: Fight | null = null;
  private weapon: Weapon | null = null;
  private clock = 0;
  private told = 0;
  private time = 0;
  private hurt = { hero: 9, beast: 9 };
  private left = { hero: 0, beast: 0 };
  private shown = { hero: 0, beast: 0 };
  private snapped = false;
  private jolt = 0;
  private done = true;
  speed = 1;
  low = false;

  constructor(
    private readonly pictures: Pictures,
    private readonly fx: Fx,
    private readonly tell: (blow: Blow | 'fall' | 'done') => void,
  ) {}

  resize(w: number, h: number, scale: number) {
    this.size = { w, h, scale };
    this.land = null;
  }

  start(level: number, fight: Fight, weapon: Weapon, over: boolean) {
    this.level = level;
    this.fight = fight;
    this.weapon = weapon;
    this.clock = over ? fight.seconds + FALL : -0.7;
    this.told = over ? fight.blows.length : 0;
    this.left = { hero: fight.hero, beast: fight.beast };
    this.snapped = false;
    if (over)
      for (const b of fight.blows) {
        this.left[b.by === 'hero' ? 'beast' : 'hero'] = b.left;
        if (b.kind === 'snap') this.snapped = true;
      }
    this.shown = { ...this.left };
    this.hurt = { hero: 9, beast: 9 };
    this.done = false;
    this.land = null;
    this.fx.clear();
  }

  /** To the end at once. */
  skip() {
    if (this.fight && !this.done) this.start(this.level, this.fight, this.weapon as Weapon, true);
  }

  draw(ctx: Ctx, dt: number) {
    const { fight, weapon } = this;
    const { w, h, scale } = this.size;
    if (!fight || !weapon) return;
    if (!this.land) {
      this.land = document.createElement('canvas');
      this.land.width = Math.round(w * scale);
      this.land.height = Math.round(h * scale);
      const pen = this.land.getContext('2d') as Ctx;
      pen.scale(scale, scale);
      paintLand(pen, w, h, landOf(this.level));
    }
    const u = Math.min(h / 390, w / 430);
    const floor = h * groundAt(w, h);
    const mid = w / 2;
    const hx = mid - (APART / 2) * u;
    const bx = mid + (APART / 2 - 10) * u;
    this.time += dt;
    this.clock += dt * this.speed;
    this.hurt.hero += dt;
    this.hurt.beast += dt;
    this.jolt = Math.max(0, this.jolt - dt * 5);
    while (this.told < fight.blows.length && (fight.blows[this.told] as Blow).at <= this.clock) {
      this.strikes(fight.blows[this.told] as Blow, hx, bx, floor, u);
      this.told++;
    }
    const past = this.clock - fight.seconds;
    if (past >= 0.25 && past - dt * this.speed < 0.25) {
      this.tell('fall');
      const x = fight.won ? bx : hx;
      this.fx.puff(x, floor - 30 * u, 12, 34 * u, [235, 225, 210], 0.6, 50 * u);
    }
    if (past >= FALL && !this.done) {
      this.done = true;
      this.tell('done');
    }
    const shake = this.low ? 0 : this.jolt * 6 * u;
    ctx.save();
    ctx.translate(Math.sin(this.time * 88) * shake, Math.cos(this.time * 73) * shake * 0.6);
    ctx.drawImage(this.land, 0, 0, w, h);
    const fell = ease((past - 0.05) / 0.55);
    this.beast(ctx, bx, floor, u, fight.won ? fell : 0);
    this.hero(ctx, hx, floor, u, fight.won ? 0 : fell, weapon, fight.won && past > 0.5);
    ctx.restore();
    this.bars(ctx, w, u, fight, dt);
  }

  private strikes(blow: Blow, hx: number, bx: number, floor: number, u: number) {
    const mine = blow.by === 'hero';
    const x = mine ? bx - 34 * u : hx + 14 * u;
    const y = floor - (mine ? 92 : 104) * u;
    this.left[mine ? 'beast' : 'hero'] = blow.left;
    this.tell(blow);
    if (blow.kind === 'miss') {
      this.fx.text(x, y - 34 * u, 'Trượt', 19 * u, [200, 214, 230], 0.8);
      return;
    }
    this.hurt[mine ? 'beast' : 'hero'] = 0;
    const element = mine && this.weapon?.stats.element;
    const colour = element ? ELEMENT[element] : mine ? PALE : BLOOD;
    this.jolt = blow.kind === 'soak' ? 0.3 : mine ? 0.7 : 0.55;
    if (mine) {
      if (blow.kind !== 'soak') this.fx.slash(x - 6 * u, y, 58 * u, -0.5, colour);
      this.fx.sparks(
        x,
        y,
        blow.kind === 'soak' ? 14 : 9,
        420 * u,
        blow.kind === 'soak' ? Math.PI : -0.3,
        1.1,
        colour,
        2 * u,
      );
      if (element)
        for (let i = 0; i < 9; i++) this.fx.embers(x, y + 20 * u, 40 * u, colour, 90 * u);
    } else this.fx.chips(x, y, 6, 260 * u, BLOOD, 5 * u);
    this.fx.ring(x, y, 12 * u, 220 * u, colour, 0.26);
    const size = Math.min(40, 21 + blow.hurt * 0.12) * u;
    this.fx.text(
      x + (mine ? 12 : -12) * u,
      y - 40 * u,
      String(blow.hurt),
      size,
      mine ? (blow.kind === 'soak' ? [176, 186, 200] : colour) : [255, 130, 110],
    );
    if (blow.kind === 'snap') {
      this.snapped = true;
      this.fx.chips(x - 40 * u, y, 16, 420 * u, [190, 204, 220], 7 * u);
      this.fx.text(hx, floor - 210 * u, 'Gãy rồi!', 28 * u, [255, 120, 90], 1.4);
      this.jolt = 1.2;
    }
  }

  private beast(ctx: Ctx, x: number, y: number, u: number, fell: number) {
    const { beast } = levelAt(this.level);
    const picture = this.pictures.get(`beast:${beast}`);
    const blow = nearest(
      (this.fight as Fight).blows.filter((b) => b.by === 'beast'),
      this.clock,
    );
    const { back, lunge } = blow ? swing(this.clock, blow.at) : { back: 0, lunge: 0 };
    const boss = this.level % PER_LAND === PER_LAND - 1;
    const size = (boss ? 1.22 : 0.98) * u;
    const float = FLIES.has(beast) ? (22 + Math.sin(this.time * 3.2) * 9) * u : 0;
    const breath = Math.sin(this.time * 3.1) * 0.018;
    const shock = Math.max(0, 1 - this.hurt.beast / 0.24);
    const hop = Math.max(0, lunge) * (1 - Math.max(0, lunge)) * 60 * u;
    ctx.save();
    ctx.translate(x, y + 4 * u);
    ctx.fillStyle = 'rgb(14 6 20 / 0.36)';
    ctx.beginPath();
    ctx.ellipse(6 * u, 4 * u, 92 * size * (1 - fell * 0.5), 11 * size, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(-lunge * 66 * u + shock * 16 * u, -float * (1 - fell) - hop);
    ctx.rotate(back * 0.1 - Math.max(0, lunge) * 0.12 + shock * 0.08 + fell * 1.35);
    ctx.scale(1 + breath + shock * 0.07 - back * 0.05, 1 - breath - shock * 0.08 + back * 0.06);
    ctx.globalAlpha = 1 - Math.max(0, fell - 0.6) * 2.5;
    if (picture)
      this.flash(
        ctx,
        picture,
        -138 * size,
        -236 * BEAST_GROUND * size,
        276 * size,
        236 * size,
        shock,
      );
    ctx.restore();
  }

  /** A picture, whitened for a moment when hit. */
  private flash(
    ctx: Ctx,
    picture: HTMLCanvasElement,
    x: number,
    y: number,
    w: number,
    h: number,
    shock: number,
  ) {
    ctx.drawImage(picture, x, y, w, h);
    if (shock > 0.35) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha *= shock * 0.75;
      ctx.drawImage(picture, x, y, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
  }

  private hero(
    ctx: Ctx,
    x: number,
    y: number,
    u: number,
    fell: number,
    weapon: Weapon,
    glad: boolean,
  ) {
    const { hero } = levelAt(this.level);
    const body = this.pictures.get(`folk:${hero}`);
    const arm = this.pictures.get(`arm:${hero}`);
    const blow = nearest(
      (this.fight as Fight).blows.filter((b) => b.by === 'hero'),
      this.clock,
    );
    const { back, through, lunge } = blow
      ? swing(this.clock, blow.at)
      : { back: 0, through: 0, lunge: 0 };
    const shock = Math.max(0, 1 - this.hurt.hero / 0.24);
    const breath = Math.sin(this.time * 3.4) * 0.013;
    const thrust = weapon.kind === 'giao';
    const near = APART - 60 - Math.min(reach(weapon.kind).ahead, 110);
    const size = 0.86 * u;
    const jump = glad ? Math.abs(Math.sin(this.time * 7)) * 20 * u : 0;
    ctx.save();
    ctx.translate(x, y + 6 * u);
    ctx.fillStyle = 'rgb(14 6 20 / 0.36)';
    ctx.beginPath();
    ctx.ellipse(0, 2 * u, 46 * u, 9 * u, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.translate(lunge * near * 0.62 * u - shock * 13 * u, -jump);
    ctx.rotate(-back * 0.1 + through * 0.1 - shock * 0.09 - fell * 1.45);
    ctx.scale(size * (1 - breath), size * (1 + breath));
    const pose = glad
      ? -1.5 + Math.sin(this.time * 7) * 0.2
      : thrust
        ? -0.32 + 0.3 * through - back * 0.1
        : -0.72 - back * 1.5 + through * 1.35;
    const push = thrust ? through * 26 - back * 20 : 0;
    // The weapon is behind the hand and before the body.
    if (body) this.flash(ctx, body, -72, -192, 140, 200, shock);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.translate(-12 + push, -88);
    ctx.rotate(pose);
    ctx.save();
    ctx.translate(HAND.x - 20, HAND.y - 20);
    ctx.rotate(thrust ? 0.05 : -0.55 + through * 0.5);
    if (this.snapped) {
      const { metal, shaft } = SIZE[weapon.kind];
      const short = weapon.kind === 'dao' || weapon.kind === 'kiem';
      const front = shaft * (short ? 0.5 : 0.58);
      ctx.beginPath();
      ctx.moveTo(-200, -200);
      const cut =
        short || weapon.kind === 'giao' || weapon.kind === 'dai-dao'
          ? front + metal * 0.3
          : front - metal * 0.3;
      ctx.lineTo(cut + 4, -200);
      ctx.lineTo(cut + 4, -6);
      ctx.lineTo(cut - 4, -1);
      ctx.lineTo(cut + 5, 4);
      ctx.lineTo(cut - 2, 200);
      ctx.lineTo(-200, 200);
      ctx.clip();
    }
    const { element } = weapon.stats;
    drawWeapon(ctx, weapon, 1, this.low ? null : element);
    if (element && !this.snapped)
      shine(
        ctx,
        reach(weapon.kind).ahead - 26,
        0,
        54,
        34,
        ELEMENT[element],
        0.4 + 0.15 * Math.sin(this.time * 9),
      );
    ctx.restore();
    if (arm) ctx.drawImage(arm, -20, -20, 100, 60);
    ctx.restore();
  }

  private bars(ctx: Ctx, w: number, u: number, fight: Fight, dt: number) {
    const wide = Math.min(w * 0.36, 260 * u);
    const y = 66;
    for (const who of ['hero', 'beast'] as const) {
      this.shown[who] += (this.left[who] - this.shown[who]) * Math.min(1, dt * 7);
      const x = who === 'hero' ? w / 2 - wide - 16 * u : w / 2 + 16 * u;
      const most = fight[who];
      const h = 17 * u;
      ctx.fillStyle = '#160c18';
      ctx.beginPath();
      ctx.roundRect(x - 4 * u, y - 4 * u, wide + 8 * u, h + 8 * u, 7 * u);
      ctx.fill();
      const fill = (n: number, colour: string) => {
        const part = Math.max(0, Math.min(1, n / most)) * wide;
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.roundRect(who === 'hero' ? x + wide - part : x, y, part, h, 4 * u);
        ctx.fill();
      };
      fill(this.shown[who], '#fff0c8');
      fill(this.left[who], who === 'hero' ? '#4fb87a' : '#e0503a');
      ctx.font = `700 ${13 * u}px Signika, sans-serif`;
      ctx.textAlign = who === 'hero' ? 'right' : 'left';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = css(PALE);
      ctx.strokeStyle = '#160c18';
      ctx.lineWidth = 3 * u;
      const tx = who === 'hero' ? x + wide - 7 * u : x + 7 * u;
      const label = `${this.left[who]}`;
      ctx.strokeText(label, tx, y + h / 2 + 1);
      ctx.fillText(label, tx, y + h / 2 + 1);
      ctx.textBaseline = 'alphabetic';
    }
  }
}
