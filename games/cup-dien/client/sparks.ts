/** Sparks of a short circuit: one draw call of points that fly, fall and go out. */
import * as THREE from 'three';

const MOST = 180;
const FALL = 7;

export class Sparks {
  readonly points: THREE.Points;
  private readonly place = new Float32Array(MOST * 3);
  private readonly paint = new Float32Array(MOST * 3);
  private readonly speed = new Float32Array(MOST * 3);
  private readonly life = new Float32Array(MOST);
  private next = 0;
  busy = false;

  constructor(map: THREE.Texture) {
    const shape = new THREE.BufferGeometry();
    shape.setAttribute('position', new THREE.BufferAttribute(this.place, 3));
    shape.setAttribute('color', new THREE.BufferAttribute(this.paint, 3));
    this.points = new THREE.Points(
      shape,
      new THREE.PointsMaterial({
        map,
        size: 0.2,
        vertexColors: true,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        fog: false,
      }),
    );
    this.points.frustumCulled = false;
    this.points.visible = false;
  }

  burst(x: number, y: number, z: number, count: number, power = 1) {
    for (let n = 0; n < count; n++) {
      const i = this.next;
      this.next = (this.next + 1) % MOST;
      const a = Math.random() * Math.PI * 2;
      const out = (0.6 + Math.random() * 2.4) * power;
      this.place.set([x, y, z], i * 3);
      this.speed.set(
        [Math.cos(a) * out, (1.2 + Math.random() * 2.8) * power, Math.sin(a) * out],
        i * 3,
      );
      this.life[i] = 0.35 + Math.random() * 0.55;
    }
    this.busy = true;
    this.points.visible = true;
  }

  clear() {
    this.life.fill(0);
    this.busy = false;
    this.points.visible = false;
  }

  move(dt: number) {
    if (!this.busy) return;
    let alive = false;
    for (let i = 0; i < MOST; i++) {
      const left = Math.max(0, (this.life[i] as number) - dt);
      this.life[i] = left;
      const k = Math.min(1, left * 3);
      this.paint.set([1.6 * k, 1.25 * k * k + 0.1 * k, 0.8 * k ** 4], i * 3);
      if (left === 0) continue;
      alive = true;
      const at = i * 3;
      this.speed[at + 1] = (this.speed[at + 1] as number) - FALL * dt;
      for (let d = 0; d < 3; d++) {
        this.place[at + d] = (this.place[at + d] as number) + (this.speed[at + d] as number) * dt;
      }
      if ((this.place[at + 1] as number) < 0.22) {
        this.place[at + 1] = 0.22;
        this.speed[at + 1] = Math.abs(this.speed[at + 1] as number) * 0.35;
      }
    }
    this.busy = alive;
    this.points.visible = alive;
    for (const name of ['position', 'color']) {
      (this.points.geometry.attributes[name] as THREE.BufferAttribute).needsUpdate = true;
    }
  }
}
