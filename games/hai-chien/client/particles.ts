/** Smoke, fire, spray, sparks and wreckage as one cloud of points: a single draw call. */
import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DynamicDrawUsage,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Points,
  ShaderMaterial,
} from 'three';
import { LIGHT, linear, shared } from './light.js';

const MOST = 1100;
/** Floats kept of each: place 3, speed 3, age, life, size, growth, opacity, gravity, drag, shape,
 * turn, spin, two colours 6. */
const STRIDE = 22;
const SHAPES = { smoke: 0, fire: 1, drop: 2, scrap: 3 } as const;

export interface Particle {
  shape: keyof typeof SHAPES;
  color: string;
  /** What it fades to (fire to embers). */
  to?: string;
  /** Half its width in cells, and how many times that at the end. */
  size: number;
  grow?: number;
  /** Seconds it lives. */
  life: number;
  opacity?: number;
  /** Cells a second. */
  out: readonly [number, number, number];
  gravity?: number;
  /** How fast the air slows it, per second. */
  drag?: number;
}

const shades = new Map<string, [number, number, number]>();
const shade = (hex: string) => {
  const known = shades.get(hex);
  if (known) return known;
  const made = linear(hex);
  shades.set(hex, made);
  return made;
};

export class Particles {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private readonly live = new Float32Array(MOST * STRIDE);
  private n = 0;
  private readonly place = new Float32Array(MOST * 3);
  private readonly tint = new Float32Array(MOST * 4);
  private readonly look = new Float32Array(MOST * 3);
  private readonly scale = { value: 400 };

  constructor() {
    const geometry = new BufferGeometry();
    for (const [name, array, size] of [
      ['position', this.place, 3],
      ['tint', this.tint, 4],
      ['look', this.look, 3],
    ] as const)
      geometry.setAttribute(name, new BufferAttribute(array, size).setUsage(DynamicDrawUsage));
    geometry.setDrawRange(0, 0);
    this.points = new Points(
      geometry,
      new ShaderMaterial({
        uniforms: { ...shared, uScale: this.scale },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        vertexShader: /* glsl */ `
          attribute vec4 tint;
          attribute vec3 look;
          uniform float uScale;
          varying vec4 vTint;
          varying vec2 vLook;
          varying vec3 vAt;
          void main() {
            vTint = tint;
            vLook = look.yz;
            vAt = position;
            gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
            gl_PointSize = max(2.0, 2.0 * look.x * uScale / gl_Position.w);
          }`,
        fragmentShader: /* glsl */ `
          ${LIGHT}
          varying vec4 vTint;
          varying vec2 vLook;
          varying vec3 vAt;
          void main() {
            vec2 p = gl_PointCoord * 2.0 - 1.0;
            float r = length(p);
            if (r > 1.0) discard;
            float c = cos(vLook.y);
            float s = sin(vLook.y);
            vec2 q = vec2(c * p.x - s * p.y, s * p.x + c * p.y);
            float a;
            float cover = 1.0;
            vec3 col = vTint.rgb;
            if (vLook.x < 0.5) {
              float torn = texture2D(uNoise, q * 0.16 + vLook.y * 0.19).b;
              a = smoothstep(1.0, 0.25, r + (torn - 0.5) * 1.1);
              col *= 0.72 + 0.62 * clamp(0.5 - p.x * 0.35 - p.y * 0.5 + (torn - 0.5) * 0.8, 0.0, 1.0);
              col = mooded(col, vAt);
            } else if (vLook.x < 1.5) {
              float torn = texture2D(uNoise, q * 0.2 + vLook.y * 0.23).b;
              a = smoothstep(1.0, 0.1, r + (torn - 0.5) * 0.9);
              col = mix(col, vec3(1.0, 0.86, 0.45), a * a * 0.5);
              cover = 0.35;
            } else if (vLook.x < 2.5) {
              a = smoothstep(1.0, 0.45, r);
              cover = 0.85;
            } else {
              q.y /= max(0.2, abs(cos(vLook.y * 1.3)));
              vec2 edge = smoothstep(vec2(0.62, 0.42), vec2(0.5, 0.3), abs(q));
              a = edge.x * edge.y;
            }
            a *= vTint.a;
            if (a < 0.004) discard;
            gl_FragColor = vec4(col, 1.0);
            #include <colorspace_fragment>
            gl_FragColor = vec4(gl_FragColor.rgb * a, a * cover);
          }`,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 7;
  }

  get busy() {
    return this.n > 0;
  }

  /** Points are sized in pixels: `scale` is how many a cell takes one cell from the camera. */
  setScale(scale: number) {
    this.scale.value = scale;
  }

  /** Lets one go; past the most there can be, it is dropped. */
  add(x: number, y: number, z: number, p: Particle) {
    if (this.n >= MOST) return;
    const from = shade(p.color);
    const to = p.to ? shade(p.to) : from;
    this.live.set(
      [
        x,
        y,
        z,
        ...p.out,
        0,
        p.life,
        p.size,
        p.grow ?? 1,
        p.opacity ?? 1,
        p.gravity ?? 0,
        p.drag ?? 0,
        SHAPES[p.shape],
        Math.random() * 6.28,
        (Math.random() - 0.5) * (p.shape === 'scrap' ? 16 : 1.6),
        ...from,
        ...to,
      ],
      this.n++ * STRIDE,
    );
  }

  clear() {
    this.n = 0;
    this.points.geometry.setDrawRange(0, 0);
  }

  /** Moves them all on by `dt` seconds. */
  update(dt: number) {
    const d = this.live;
    let n = 0;
    for (let i = 0; i < this.n; i++) {
      const o = i * STRIDE;
      const age = (d[o + 6] as number) + dt;
      const life = d[o + 7] as number;
      const y = d[o + 1] as number;
      const heavy = (d[o + 11] as number) > 0;
      if (age >= life || (heavy && y < -0.02)) continue;
      const u = age / life;
      const slow = Math.exp(-(d[o + 12] as number) * dt);
      const t = n * STRIDE;
      if (t !== o) d.copyWithin(t, o, o + STRIDE);
      d[t + 6] = age;
      for (let k = 0; k < 3; k++) {
        let speed = (d[t + 3 + k] as number) * slow;
        if (k === 1) speed -= (d[t + 11] as number) * dt;
        d[t + 3 + k] = speed;
        d[t + k] = (d[t + k] as number) + speed * dt;
        this.place[n * 3 + k] = d[t + k] as number;
        const from = d[t + 16 + k] as number;
        this.tint[n * 4 + k] = from + ((d[t + 19 + k] as number) - from) * u;
      }
      d[t + 14] = (d[t + 14] as number) + (d[t + 15] as number) * dt;
      const shape = d[t + 13] as number;
      const fade = shape < 0.5 ? Math.min(1, u * 9) * (1 - u) ** 1.2 : 1 - u * u;
      this.tint[n * 4 + 3] = (d[t + 10] as number) * fade;
      this.look[n * 3] =
        (d[t + 8] as number) * (1 + ((d[t + 9] as number) - 1) * (1 - (1 - u) ** 2));
      this.look[n * 3 + 1] = shape;
      this.look[n * 3 + 2] = d[t + 14] as number;
      n++;
    }
    this.n = n;
    const { geometry } = this.points;
    geometry.setDrawRange(0, n);
    for (const name of ['position', 'tint', 'look']) {
      const a = geometry.getAttribute(name) as BufferAttribute;
      a.clearUpdateRanges();
      a.addUpdateRange(0, n * a.itemSize);
      a.needsUpdate = true;
    }
  }
}
