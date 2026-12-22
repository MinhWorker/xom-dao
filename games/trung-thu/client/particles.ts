/**
 * Splashes, sparks, confetti and every soft glow as one cloud of points: a single draw call
 * however many there are.
 */
import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  type Color,
  CustomBlending,
  DynamicDrawUsage,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Points,
  ShaderMaterial,
  type Vector3,
} from 'three';
import { ink } from './fx.js';

const MOST = 700;
const MOST_GLOWS = 60;
/** The numbers each point sends the GPU: place, colour, then size, opacity, shape and turn. */
const LOOK = 4;
const SHAPES = { mist: 0, scrap: 1, spark: 2, drop: 3, glow: 4 } as const;

export interface Particle {
  shape: keyof typeof SHAPES;
  color: string;
  /** Its width in metres, and how many times that it has at the end (1: it keeps it). */
  size: number;
  grow?: number;
  /** How long it lives (ms). */
  ms: number;
  opacity?: number;
  /** Its speed in metres a second. */
  out?: { x: number; y: number; z: number };
  /** How fast it falls, and how fast the air slows it, per second. */
  gravity?: number;
  drag?: number;
}

interface Live {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: Color;
  shape: number;
  size: number;
  grow: number;
  age: number;
  life: number;
  opacity: number;
  gravity: number;
  drag: number;
  turn: number;
  spin: number;
}

export class Particles {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private readonly live: Live[] = [];
  private readonly place = new Float32Array(MOST * 3);
  private readonly tint = new Float32Array(MOST * 3);
  private readonly look = new Float32Array(MOST * LOOK);

  private steady = 0;

  constructor() {
    const geometry = new BufferGeometry();
    for (const [name, array, size] of [
      ['position', this.place, 3],
      ['tint', this.tint, 3],
      ['look', this.look, LOOK],
    ] as const)
      geometry.setAttribute(name, new BufferAttribute(array, size).setUsage(DynamicDrawUsage));
    geometry.setDrawRange(0, 0);
    const material = new ShaderMaterial({
      uniforms: { scale: { value: 400 } },
      vertexShader: `
        attribute vec3 tint;
        attribute vec4 look;
        uniform float scale;
        varying vec3 vTint;
        varying vec3 vLook;
        void main() {
          vTint = tint;
          vLook = look.yzw;
          vec4 seen = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * seen;
          gl_PointSize = look.x * scale / -seen.z;
        }`,
      fragmentShader: `
        varying vec3 vTint;
        varying vec3 vLook;
        void main() {
          vec2 p = gl_PointCoord * 2.0 - 1.0;
          float r = length(p);
          float a;
          float light = 0.0;
          if (vLook.y < 0.5) {
            a = smoothstep(1.0, 0.15, r);
          } else if (vLook.y < 1.5) {
            float c = cos(vLook.z);
            float s = sin(vLook.z);
            vec2 q = mat2(c, s, -s, c) * p;
            q.y /= max(0.15, abs(cos(vLook.z * 1.7)));
            vec2 edge = smoothstep(vec2(0.55, 0.8), vec2(0.45, 0.7), abs(q));
            a = edge.x * edge.y;
          } else if (vLook.y > 3.5) {
            a = pow(smoothstep(1.0, 0.0, r), 2.2);
            light = 1.0;
          } else if (vLook.y > 2.5) {
            a = smoothstep(1.0, 0.7, r) * (0.55 + 0.45 * smoothstep(0.0, 0.9, r));
            light = 0.4;
          } else {
            float rays = max(0.0, 1.0 - abs(p.x * p.y) * 28.0) * smoothstep(1.0, 0.0, r);
            a = clamp(smoothstep(0.42, 0.0, r) + rays * 0.7, 0.0, 1.0);
            light = 1.0;
          }
          a *= vLook.x;
          if (a < 0.004) discard;
          gl_FragColor = vec4(vTint, 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - light));
        }`,
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    });
    this.points = new Points(geometry, material);
    this.points.frustumCulled = false;
  }

  /** Points are sized in pixels: `scale` is how many a metre takes one metre from the camera. */
  setScale(scale: number) {
    this.points.material.uniforms.scale = { value: scale };
  }

  /** Lets one go from `at`; past the most there can be, it is dropped. */
  add(at: Vector3, p: Particle) {
    if (this.live.length >= MOST - MOST_GLOWS) return;
    this.live.push({
      x: at.x,
      y: at.y,
      z: at.z,
      vx: p.out?.x ?? 0,
      vy: p.out?.y ?? 0,
      vz: p.out?.z ?? 0,
      color: ink(p.color),
      shape: SHAPES[p.shape],
      size: p.size,
      grow: p.grow ?? 1,
      age: 0,
      life: Math.max(1, p.ms) / 1000,
      opacity: p.opacity ?? 1,
      gravity: p.gravity ?? 0,
      drag: p.drag ?? 0,
      turn: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 18,
    });
  }

  clear() {
    this.live.length = 0;
  }

  /** A soft light for this frame only, `size` metres across. */
  glow(x: number, y: number, z: number, color: string, size: number, opacity: number) {
    if (this.steady >= MOST_GLOWS) return;
    const n = this.steady++;
    this.place.set([x, y, z], n * 3);
    ink(color).toArray(this.tint, n * 3);
    this.look.set([size, opacity, SHAPES.glow, 0], n * LOOK);
  }

  /** Moves them all on by `dt` seconds and draws them after this frame's glows. */
  update(dt: number) {
    let n = this.steady;
    let kept = 0;
    this.steady = 0;
    for (const p of this.live) {
      p.age += dt;
      if (p.age >= p.life) continue;
      const u = p.age / p.life;
      const slow = Math.exp(-p.drag * dt);
      p.vx *= slow;
      p.vz *= slow;
      p.vy = p.vy * slow - p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      p.turn += p.spin * dt;
      if (p.y < 0 && p.vy < 0) {
        // Drops fall back into the pond; paper floats on it.
        if (p.shape === SHAPES.drop) continue;
        p.y = 0;
        p.vy = 0;
        p.vx *= 0.8;
        p.vz *= 0.8;
        p.spin *= 0.8;
      }
      this.place.set([p.x, p.y, p.z], n * 3);
      this.tint.set([p.color.r, p.color.g, p.color.b], n * 3);
      const fade =
        p.shape === SHAPES.scrap || p.shape === SHAPES.drop ? Math.min(1, (1 - u) * 4) : 1 - u * u;
      this.look.set(
        [p.size * (1 + (p.grow - 1) * (1 - (1 - u) ** 2)), p.opacity * fade, p.shape, p.turn],
        n * LOOK,
      );
      this.live[kept++] = p;
      n++;
    }
    this.live.length = kept;
    const { geometry } = this.points;
    geometry.setDrawRange(0, n);
    for (const name of ['position', 'tint', 'look']) {
      const attribute = geometry.getAttribute(name) as BufferAttribute;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, n * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }
}
