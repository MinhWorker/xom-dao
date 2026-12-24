/** How foul the water is at each place: what still floats there clouds it, and it clears as that goes. */
import { layoutOf } from '../server/game/bays.js';
import { SPAN } from '../server/game/content.js';
import type { Sea } from '../server/game/model.js';
import { isGone, sizeOf } from '../server/game/sea.js';
import { MARGIN } from './shaders.js';

const SIDE = 176;

export class Murk {
  readonly side = SIDE;
  readonly picture = new Uint8Array(SIDE * SIDE);
  /** What clouds each cell, and what is shown of it: the water takes a moment to clear. */
  private readonly weight = new Float32Array(SIDE * SIDE);
  private readonly shown = new Float32Array(SIDE * SIDE);
  private bay = 0;
  private cell = 1;
  private half = 1;
  private busy = 0;
  private haze = 0;

  enter(bay: number, sea: Sea) {
    this.bay = bay;
    this.half = layoutOf(bay).r * MARGIN;
    this.cell = (2 * this.half) / SIDE;
    this.weight.fill(0);
    const { n } = layoutOf(bay);
    for (let i = 0; i < n; i++) if (!isGone(sea, i)) this.splat(i, 1);
    this.busy = 1;
    this.tick(99, this.haze);
  }

  take(i: number) {
    this.splat(i, -1);
    this.busy = 2;
  }

  private splat(i: number, sign: number) {
    const layout = layoutOf(this.bay);
    const span = SPAN[sizeOf(layout, i)] ?? 1;
    const { cell, half, weight } = this;
    const reach = Math.max(cell * 1.6, 1.3 + span * 0.62);
    const cx = ((layout.x[i] ?? 0) + half) / cell - 0.5;
    const cy = ((layout.y[i] ?? 0) + half) / cell - 0.5;
    const far = reach / cell;
    for (let y = Math.max(0, Math.ceil(cy - far)); y <= Math.min(SIDE - 1, cy + far); y++)
      for (let x = Math.max(0, Math.ceil(cx - far)); x <= Math.min(SIDE - 1, cx + far); x++) {
        const d = ((x - cx) ** 2 + (y - cy) ** 2) / (far * far);
        if (d < 1) weight[y * SIDE + x] = (weight[y * SIDE + x] ?? 0) + sign * 0.72 * (1 - d) ** 2;
      }
  }

  /** Clears a little further; returns whether the picture changed. `haze` lies over all of the bay. */
  tick(dt: number, haze: number): boolean {
    if (Math.abs(haze - this.haze) > 0.004) this.busy = Math.max(this.busy, 0.2);
    if (this.busy <= 0) return false;
    this.busy -= dt;
    this.haze = haze;
    const ease = 1 - Math.exp(-dt * 4.5);
    const { weight, shown, picture } = this;
    for (let i = 0; i < weight.length; i++) {
      const goal = 1 - (1 - haze) * Math.exp(-Math.max(0, weight[i] ?? 0) * 1.25);
      const now = (shown[i] ?? 0) + (goal - (shown[i] ?? 0)) * ease;
      shown[i] = now;
      picture[i] = now * 255;
    }
    return true;
  }

  /** How foul it is at a place, 0 to 1. */
  at(x: number, y: number): number {
    const cx = Math.round((x + this.half) / this.cell - 0.5);
    const cy = Math.round((y + this.half) / this.cell - 0.5);
    if (cx < 0 || cy < 0 || cx >= SIDE || cy >= SIDE) return 1;
    return this.shown[cy * SIDE + cx] ?? 1;
  }
}
