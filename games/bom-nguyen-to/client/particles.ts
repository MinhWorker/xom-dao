/** Dust, sparks, drops, leaves and petals as one cloud of points: a single draw call however many fly. */
import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DynamicDrawUsage,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Points,
  ShaderMaterial,
  type Vector3,
} from 'three';
import { ink } from './fx.js';

const MOST = 900;
/** The numbers each point sends the GPU besides place and colour: size, opacity, shape and turn. */
const LOOK = 4;
const SHAPES = { dust: 0, scrap: 1, glow: 2, drop: 3, leaf: 4, flake: 5, star: 6 } as const;
/** Shapes that keep their opacity until just before they go. */
const SOLID: number[] = [SHAPES.scrap, SHAPES.leaf, SHAPES.drop, SHAPES.star];

export interface Sprite {
  shape: keyof typeof SHAPES;
  color: string;
  /** Its width in cells. */
  size: number;
  opacity?: number;
}

export interface Particle extends Sprite {
  /** How many times its size it has at the end (1: it keeps it). */
  grow?: number;
  /** How long it lives (ms). */
  ms: number;
  /** Its speed in cells a second. */
  out?: { x: number; y: number; z: number };
  /** How fast it falls, and how fast the air slows it, per second. */
  gravity?: number;
  drag?: number;
  /** Turns a second, either way; leaves and scraps tumble by themselves. */
  spin?: number;
}

interface Live {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  color: ReturnType<typeof ink>;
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
  /** Sprites shown for the frame being drawn only, laid after the live ones. */
  private shown = 0;
  private readonly place = new Float32Array(MOST * 3);
  private readonly tint = new Float32Array(MOST * 3);
  private readonly look = new Float32Array(MOST * LOOK);

  /** `floor` is the height they land on. */
  constructor(private readonly floor: number) {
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
          vec3 tint = vTint;
          float c = cos(vLook.z);
          float s = sin(vLook.z);
          vec2 q = mat2(c, s, -s, c) * p;
          if (vLook.y < 0.5) {
            a = smoothstep(1.0, 0.15, r);
          } else if (vLook.y < 1.5) {
            q.y /= max(0.15, abs(cos(vLook.z * 1.7)));
            vec2 edge = smoothstep(vec2(0.55, 0.8), vec2(0.45, 0.7), abs(q));
            a = edge.x * edge.y;
          } else if (vLook.y < 2.5) {
            float rays = max(0.0, 1.0 - abs(p.x * p.y) * 28.0) * smoothstep(1.0, 0.0, r);
            a = clamp(smoothstep(0.42, 0.0, r) + rays * 0.7, 0.0, 1.0);
            light = 1.0;
          } else if (vLook.y < 3.5) {
            a = smoothstep(0.92, 0.72, r);
            tint = mix(tint, vec3(1.0), smoothstep(0.42, 0.2, length(p - vec2(-0.25, -0.3))) * 0.85);
          } else if (vLook.y < 4.5) {
            q.y /= max(0.3, abs(cos(vLook.z * 1.3)));
            float bow = 0.52 * (1.0 - q.x * q.x);
            a = smoothstep(bow, bow - 0.14, abs(q.y)) * step(abs(q.x), 1.0);
            tint *= 1.0 - 0.28 * smoothstep(0.1, 0.0, abs(q.y));
          } else if (vLook.y < 5.5) {
            float turn = abs(mod(atan(q.y, q.x), 1.0472) - 0.5236);
            float arm = smoothstep(0.16, 0.05, r * sin(0.5236 - turn));
            a = max(arm, smoothstep(0.3, 0.2, r)) * smoothstep(1.0, 0.8, r);
          } else {
            float turn = abs(mod(atan(q.x, -q.y) + 0.6283, 1.2566) - 0.6283);
            float rim = mix(0.96, 0.44, turn / 0.6283);
            a = smoothstep(rim, rim - 0.1, r);
          }
          a *= vLook.x;
          if (a < 0.004) discard;
          gl_FragColor = vec4(tint, 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - light * 0.6));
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
    this.points.renderOrder = 6;
  }

  /** Points are sized in pixels: `scale` is how many a cell takes one cell from the camera. */
  setScale(scale: number) {
    this.points.material.uniforms.scale = { value: scale };
  }

  /** Lets one go from `at`; past the most there can be, it is dropped. */
  add(at: Vector3, p: Particle) {
    if (this.live.length >= MOST) return;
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
      turn: p.shape === 'star' ? 0 : Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * (p.spin === undefined ? 14 : p.spin * Math.PI * 4),
    });
  }

  clear() {
    this.live.length = 0;
    this.points.geometry.setDrawRange(0, 0);
  }

  /** Moves them all on by `dt` seconds; `show` and `end` finish the frame. */
  update(dt: number) {
    let n = 0;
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
      if (p.y < this.floor && p.vy < 0) {
        p.y = this.floor;
        p.vy *= -0.3;
        p.vx *= 0.6;
        p.vz *= 0.6;
        p.spin *= 0.4;
      }
      const fade = SOLID.includes(p.shape) ? Math.min(1, (1 - u) * 4) : 1 - u * u;
      const size = p.size * (1 + (p.grow - 1) * (1 - (1 - u) ** 2));
      this.lay(n, p, p.color, size, p.opacity * fade, p.shape, p.turn);
      this.live[n++] = p;
    }
    this.live.length = n;
    this.shown = n;
  }

  /** Shows a sprite in this frame only; call between `update` and `end`. */
  show(at: Vector3, s: Sprite, turn = 0) {
    if (this.shown >= MOST) return;
    this.lay(this.shown++, at, ink(s.color), s.size, s.opacity ?? 1, SHAPES[s.shape], turn);
  }

  private lay(
    n: number,
    at: { x: number; y: number; z: number },
    color: ReturnType<typeof ink>,
    size: number,
    opacity: number,
    shape: number,
    turn: number,
  ) {
    this.place[n * 3] = at.x;
    this.place[n * 3 + 1] = at.y;
    this.place[n * 3 + 2] = at.z;
    color.toArray(this.tint, n * 3);
    this.look[n * LOOK] = size;
    this.look[n * LOOK + 1] = opacity;
    this.look[n * LOOK + 2] = shape;
    this.look[n * LOOK + 3] = turn;
  }

  /** Hands the frame's points to the GPU. */
  end() {
    const { geometry } = this.points;
    geometry.setDrawRange(0, this.shown);
    this.points.visible = this.shown > 0;
    if (!this.shown) return;
    for (const name of ['position', 'tint', 'look']) {
      const attribute = geometry.getAttribute(name) as BufferAttribute;
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.shown * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }
}
