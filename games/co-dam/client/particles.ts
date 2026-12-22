/** Dust, sparks, glints and confetti as one cloud of points: a single draw call. */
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
} from 'three';

const MOST = 420;
const SHAPES = { dust: 0, scrap: 1, spark: 2 } as const;

export interface Particle {
  shape: keyof typeof SHAPES;
  color: string;
  /** Its width in squares, and how many times that it has at the end (1: it keeps it). */
  size: number;
  grow?: number;
  /** How long it lives (ms). */
  ms: number;
  opacity?: number;
  /** Its speed in squares a second. */
  out: readonly [number, number, number];
  /** How fast it falls, and how fast the air slows it, per second. */
  gravity?: number;
  drag?: number;
  /** Where it comes to rest. */
  floor?: number;
}

interface Live {
  p: Particle;
  at: [number, number, number];
  speed: [number, number, number];
  color: Color;
  age: number;
  turn: number;
  spin: number;
}

export class Particles {
  readonly points: Points<BufferGeometry, ShaderMaterial>;
  private readonly live: Live[] = [];
  private readonly place = new Float32Array(MOST * 3);
  private readonly tint = new Float32Array(MOST * 3);
  private readonly look = new Float32Array(MOST * 4);

  constructor() {
    const geometry = new BufferGeometry();
    for (const [name, array, size] of [
      ['position', this.place, 3],
      ['tint', this.tint, 3],
      ['look', this.look, 4],
    ] as const)
      geometry.setAttribute(name, new BufferAttribute(array, size).setUsage(DynamicDrawUsage));
    geometry.setDrawRange(0, 0);
    this.points = new Points(
      geometry,
      new ShaderMaterial({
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
              a = smoothstep(1.0, 0.1, r);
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
            gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - light));
          }`,
        transparent: true,
        depthWrite: false,
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  get busy() {
    return this.live.length > 0;
  }

  /** Points are sized in pixels: `scale` is how many a square takes one square from the camera. */
  setScale(scale: number) {
    this.points.material.uniforms.scale = { value: scale };
  }

  /** Lets one go; past the most there can be, it is dropped. */
  add(x: number, y: number, z: number, p: Particle) {
    if (this.live.length >= MOST) return;
    this.live.push({
      p,
      at: [x, y, z],
      speed: [...p.out],
      color: new Color(p.color),
      age: 0,
      turn: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 16,
    });
  }

  clear() {
    this.live.length = 0;
    this.points.geometry.setDrawRange(0, 0);
  }

  /** Moves them all on by `dt` seconds. */
  update(dt: number) {
    let n = 0;
    for (const one of this.live) {
      const { p, at, speed } = one;
      one.age += dt * 1000;
      if (one.age >= p.ms) continue;
      const u = one.age / p.ms;
      const slow = Math.exp(-(p.drag ?? 0) * dt);
      for (let i = 0; i < 3; i++) (speed[i] as number) *= slow;
      speed[1] -= (p.gravity ?? 0) * dt;
      for (let i = 0; i < 3; i++) (at[i] as number) += (speed[i] as number) * dt;
      one.turn += one.spin * dt;
      const floor = p.floor ?? 0.03;
      if (at[1] < floor && speed[1] < 0) {
        at[1] = floor;
        speed[1] = 0;
        speed[0] *= 0.8;
        speed[2] *= 0.8;
        one.spin *= 0.8;
      }
      this.place.set(at, n * 3);
      this.tint.set([one.color.r, one.color.g, one.color.b], n * 3);
      const fade = p.shape === 'scrap' ? Math.min(1, (1 - u) * 4) : 1 - u * u;
      const size = p.size * (1 + ((p.grow ?? 1) - 1) * (1 - (1 - u) ** 2));
      this.look.set([size, (p.opacity ?? 1) * fade, SHAPES[p.shape], one.turn], n * 4);
      this.live[n++] = one;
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
