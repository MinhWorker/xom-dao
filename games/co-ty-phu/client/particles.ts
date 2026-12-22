/**
 * Every particle on the board (dust, scraps of confetti, glowing sparks) as one cloud of points: a
 * single draw call however many fly, where a mesh and a material each stalled weak GPUs.
 */
import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DynamicDrawUsage,
  OneFactor,
  OneMinusSrcAlphaFactor,
  Points,
  ShaderMaterial,
  type Vector3,
} from 'three';

const MOST = 700;
/** The numbers each point sends the GPU: place, colour, then size, opacity, shape and turn. */
const LOOK = 4;
const SHAPES = { dust: 0, scrap: 1, glow: 2 } as const;

export interface Particle {
  shape: keyof typeof SHAPES;
  color: string;
  /** Its width in board units, and how many times that it has at the end (1: it keeps it). */
  size: number;
  grow?: number;
  /** How long it lives (ms). */
  ms: number;
  opacity?: number;
  /** Its speed in board units a second. */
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
  private readonly colors = new Map<string, Color>();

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
          if (vLook.y < 0.5) {
            a = smoothstep(1.0, 0.15, r);
          } else if (vLook.y < 1.5) {
            float c = cos(vLook.z);
            float s = sin(vLook.z);
            vec2 q = mat2(c, s, -s, c) * p;
            q.y /= max(0.15, abs(cos(vLook.z * 1.7)));
            vec2 edge = smoothstep(vec2(0.55, 0.8), vec2(0.45, 0.7), abs(q));
            a = edge.x * edge.y;
          } else {
            float rays = max(0.0, 1.0 - abs(p.x * p.y) * 28.0) * smoothstep(1.0, 0.0, r);
            a = clamp(smoothstep(0.42, 0.0, r) + rays * 0.7, 0.0, 1.0);
            light = 1.0;
          }
          a *= vLook.x;
          if (a < 0.004) discard;
          gl_FragColor = vec4(vTint, 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - light * 0.75));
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

  get busy() {
    return this.live.length > 0;
  }

  /** Points are sized in pixels: `scale` is how many a board unit takes one unit from the camera. */
  setScale(scale: number) {
    this.points.material.uniforms.scale = { value: scale };
  }

  /** Lets one go from `at`; past the most there can be, it is dropped. */
  add(at: Vector3, p: Particle) {
    if (this.live.length >= MOST) return;
    let color = this.colors.get(p.color);
    if (!color) {
      color = new Color(p.color);
      this.colors.set(p.color, color);
    }
    this.live.push({
      x: at.x,
      y: at.y,
      z: at.z,
      vx: p.out?.x ?? 0,
      vy: p.out?.y ?? 0,
      vz: p.out?.z ?? 0,
      color,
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
    this.points.geometry.setDrawRange(0, 0);
  }

  /** Moves them all on by `dt` seconds. */
  update(dt: number) {
    if (this.live.length === 0) return;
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
        p.vy *= -0.35;
        p.vx *= 0.6;
        p.vz *= 0.6;
        p.spin *= 0.5;
      }
      this.place.set([p.x, p.y, p.z], n * 3);
      this.tint.set([p.color.r, p.color.g, p.color.b], n * 3);
      const fade = p.shape === SHAPES.scrap ? Math.min(1, (1 - u) * 4) : 1 - u * u;
      this.look.set(
        [p.size * (1 + (p.grow - 1) * (1 - (1 - u) ** 2)), p.opacity * fade, p.shape, p.turn],
        n * LOOK,
      );
      this.live[n++] = p;
    }
    this.live.length = n;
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
