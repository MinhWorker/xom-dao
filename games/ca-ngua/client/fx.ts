/**
 * Particles and flashes: sparks, dust, embers and fireworks as points, confetti as spinning
 * paper, shock rings and pillars of light. Every effect lives a fixed time and is updated from
 * the scene's frame loop.
 */
import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  Object3D,
  PlaneGeometry,
  Points,
  RingGeometry,
  type Scene,
  ShaderMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';

/** A soft round glow, white at the middle, for sprites. */
export function glowTexture(
  stops: [number, string][] = [
    [0, 'rgba(255,255,255,1)'],
    [0.25, 'rgba(255,255,255,0.55)'],
    [1, 'rgba(255,255,255,0)'],
  ],
) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d') as CanvasRenderingContext2D;
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [at, color] of stops) g.addColorStop(at, color);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

const POINT_VERTEX = /* glsl */ `
  attribute vec3 tint;
  attribute float alpha;
  attribute float size;
  uniform float scale;
  varying vec3 vTint;
  varying float vAlpha;
  void main() {
    vTint = tint;
    vAlpha = alpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * scale / -mv.z;
    gl_Position = projectionMatrix * mv;
  }
`;

const POINT_FRAGMENT = /* glsl */ `
  varying vec3 vTint;
  varying float vAlpha;
  uniform float hard;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = mix(pow(max(0.0, 1.0 - d), 1.6), smoothstep(1.0, 0.7, d), hard);
    if (a <= 0.001) discard;
    gl_FragColor = vec4(vTint, a * vAlpha);
  }
`;

interface Particle {
  life: number;
  age: number;
  drag: number;
  gravity: number;
  size: number;
  grow: number;
  /** Twinkles: alpha flickers. */
  flicker: number;
}

/** A pool of points, each with its own colour, size, speed and life. */
class PointPool {
  readonly points: Points;
  private readonly pos: Float32Array;
  private readonly vel: Float32Array;
  private readonly tint: Float32Array;
  private readonly alpha: Float32Array;
  private readonly size: Float32Array;
  private readonly meta: Particle[];
  private next = 0;
  readonly material: ShaderMaterial;

  constructor(
    readonly capacity: number,
    additive: boolean,
  ) {
    this.pos = new Float32Array(capacity * 3);
    this.vel = new Float32Array(capacity * 3);
    this.tint = new Float32Array(capacity * 3);
    this.alpha = new Float32Array(capacity);
    this.size = new Float32Array(capacity);
    this.meta = Array.from({ length: capacity }, () => ({
      life: 0,
      age: 1,
      drag: 0,
      gravity: 0,
      size: 0,
      grow: 0,
      flicker: 0,
    }));
    const g = new BufferGeometry();
    const attr = (array: Float32Array, n: number) => {
      const a = new BufferAttribute(array, n);
      a.setUsage(DynamicDrawUsage);
      return a;
    };
    g.setAttribute('position', attr(this.pos, 3));
    g.setAttribute('tint', attr(this.tint, 3));
    g.setAttribute('alpha', attr(this.alpha, 1));
    g.setAttribute('size', attr(this.size, 1));
    this.material = new ShaderMaterial({
      vertexShader: POINT_VERTEX,
      fragmentShader: POINT_FRAGMENT,
      uniforms: { scale: { value: 400 }, hard: { value: additive ? 0 : 0.6 } },
      transparent: true,
      depthWrite: false,
      blending: additive ? AdditiveBlending : NormalBlending,
    });
    this.points = new Points(g, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
  }

  emit(
    at: Vector3,
    velocity: Vector3,
    color: Color,
    o: {
      life: number;
      size: number;
      drag?: number;
      gravity?: number;
      grow?: number;
      flicker?: number;
    },
  ) {
    const i = this.next;
    this.next = (this.next + 1) % this.capacity;
    this.pos.set([at.x, at.y, at.z], i * 3);
    this.vel.set([velocity.x, velocity.y, velocity.z], i * 3);
    this.tint.set([color.r, color.g, color.b], i * 3);
    const m = this.meta[i] as Particle;
    m.life = o.life;
    m.age = 0;
    m.drag = o.drag ?? 1.5;
    m.gravity = o.gravity ?? 0;
    m.size = o.size;
    m.grow = o.grow ?? 0;
    m.flicker = o.flicker ?? 0;
  }

  update(dt: number, now: number) {
    for (let i = 0; i < this.capacity; i++) {
      const m = this.meta[i] as Particle;
      if (m.age >= 1) {
        this.alpha[i] = 0;
        this.size[i] = 0;
        continue;
      }
      m.age += dt / m.life;
      const k = Math.min(1, m.age);
      const damp = Math.exp(-m.drag * dt);
      const j = i * 3;
      this.vel[j] = (this.vel[j] as number) * damp;
      this.vel[j + 1] = (this.vel[j + 1] as number) * damp - m.gravity * dt;
      this.vel[j + 2] = (this.vel[j + 2] as number) * damp;
      this.pos[j] = (this.pos[j] as number) + (this.vel[j] as number) * dt;
      this.pos[j + 1] = (this.pos[j + 1] as number) + (this.vel[j + 1] as number) * dt;
      this.pos[j + 2] = (this.pos[j + 2] as number) + (this.vel[j + 2] as number) * dt;
      const fade = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
      const twinkle = m.flicker ? 0.55 + 0.45 * Math.sin(now * 0.02 * m.flicker + i) : 1;
      this.alpha[i] = Math.max(0, fade) * twinkle;
      this.size[i] = m.size * (1 + m.grow * k);
    }
    const g = this.points.geometry;
    for (const name of ['position', 'tint', 'alpha', 'size']) {
      const a = g.getAttribute(name) as BufferAttribute;
      a.needsUpdate = true;
    }
  }
}

interface Paper {
  pos: Vector3;
  vel: Vector3;
  rot: Vector3;
  spin: Vector3;
  age: number;
  life: number;
  tint: Color;
}

interface Timed {
  mesh: Mesh;
  at: number;
  ms: number;
  tick: (k: number, mesh: Mesh) => void;
}

const PILLAR_VERTEX = /* glsl */ `
  varying float vY;
  void main() {
    vY = uv.y;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const PILLAR_FRAGMENT = /* glsl */ `
  uniform vec3 tint;
  uniform float strength;
  varying float vY;
  void main() {
    float a = pow(1.0 - vY, 1.5) * strength;
    gl_FragColor = vec4(tint, a);
  }
`;

const tmp = new Vector3();
const color = new Color();

export class Effects {
  private readonly glow: PointPool;
  private readonly soft: PointPool;
  private readonly papers: Paper[] = [];
  private readonly confetti: InstancedMesh;
  private readonly timed: Timed[] = [];
  private readonly dummy = new Object3D();
  private readonly ringGeometry = new RingGeometry(0.82, 1, 64);
  private readonly pillarGeometry = new CylinderGeometry(0.42, 0.5, 7, 32, 1, true);
  low = false;

  constructor(private readonly scene: Scene) {
    this.glow = new PointPool(1600, true);
    this.soft = new PointPool(500, false);
    scene.add(this.glow.points, this.soft.points);
    const paper = new PlaneGeometry(0.13, 0.2);
    this.confetti = new InstancedMesh(
      paper,
      new MeshBasicMaterial({ side: DoubleSide, toneMapped: false }),
      360,
    );
    this.confetti.instanceMatrix.setUsage(DynamicDrawUsage);
    this.confetti.count = 0;
    this.confetti.frustumCulled = false;
    for (let i = 0; i < 360; i++) this.confetti.setColorAt(i, color.set('#fff'));
    scene.add(this.confetti);
  }

  /** Points are sized in world units: pixels per unit at distance 1. */
  setScale(scale: number) {
    for (const pool of [this.glow, this.soft]) {
      (pool.material.uniforms.scale as { value: number }).value = scale;
    }
  }

  /** Sparks flying out from `at`. */
  sparks(
    at: Vector3,
    tint: string,
    n = 40,
    speed = 4,
    o: { up?: number; gravity?: number; size?: number; life?: number } = {},
  ) {
    const count = this.low ? Math.ceil(n / 3) : n;
    const c = new Color(tint);
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = Math.random() * 0.9 + 0.1;
      const s = speed * (0.4 + Math.random() * 0.8);
      tmp.set(Math.cos(a) * s * e, (o.up ?? 0.7) * s * (0.5 + Math.random()), Math.sin(a) * s * e);
      this.glow.emit(at, tmp, color.copy(c).offsetHSL(0, 0, Math.random() * 0.25), {
        life: (o.life ?? 0.8) * (0.6 + Math.random() * 0.7),
        size: (o.size ?? 0.16) * (0.6 + Math.random() * 0.8),
        drag: 2.2,
        gravity: o.gravity ?? 6,
        flicker: Math.random() < 0.4 ? 1.4 : 0,
      });
    }
  }

  /** A puff of dust at a hoof's landing. */
  dust(at: Vector3, n = 8, strength = 1) {
    const count = this.low ? Math.ceil(n / 2) : n;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = (0.8 + Math.random() * 1.2) * strength;
      tmp.set(Math.cos(a) * s, 0.4 + Math.random() * 0.6, Math.sin(a) * s);
      const p = at.clone().add(new Vector3(Math.cos(a) * 0.25, 0.05, Math.sin(a) * 0.25));
      this.soft.emit(p, tmp, color.set('#c9b08a').offsetHSL(0, 0, Math.random() * 0.1 - 0.05), {
        life: 0.55 + Math.random() * 0.35,
        size: 0.32 * strength,
        drag: 4,
        gravity: -0.3,
        grow: 1.6,
      });
    }
  }

  /** A floating mote of light that drifts up from `at` (lantern embers, fireflies). */
  ember(at: Vector3, tint: string, size = 0.09, life = 5) {
    tmp.set((Math.random() - 0.5) * 0.3, 0.25 + Math.random() * 0.35, (Math.random() - 0.5) * 0.3);
    this.glow.emit(at, tmp, color.set(tint), {
      life,
      size,
      drag: 0.05,
      gravity: 0,
      flicker: 0.6 + Math.random(),
    });
  }

  /** A trail mote left behind a moving thing. */
  trail(at: Vector3, tint: string, size = 0.22) {
    tmp.set((Math.random() - 0.5) * 0.4, Math.random() * 0.3, (Math.random() - 0.5) * 0.4);
    this.glow.emit(at, tmp, color.set(tint), { life: 0.45, size, drag: 3, gravity: 0 });
  }

  /** A ring of light spreading flat over the board from `at`. */
  ring(at: Vector3, tint: string, radius = 2, ms = 650, width = 1) {
    const material = new MeshBasicMaterial({
      color: tint,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      side: DoubleSide,
      toneMapped: false,
    });
    const mesh = new Mesh(this.ringGeometry, material);
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.copy(at).setY(at.y + 0.04);
    mesh.renderOrder = 4;
    this.scene.add(mesh);
    this.timed.push({
      mesh,
      at: performance.now(),
      ms,
      tick: (k, m) => {
        const e = 1 - (1 - k) ** 3;
        m.scale.set(0.2 + e * radius, 0.2 + e * radius, 1);
        material.opacity = (1 - k) ** 1.5 * width;
      },
    });
  }

  /** A column of light rising from `at`. */
  pillar(at: Vector3, tint: string, ms = 1600) {
    const material = new ShaderMaterial({
      vertexShader: PILLAR_VERTEX,
      fragmentShader: PILLAR_FRAGMENT,
      uniforms: { tint: { value: new Color(tint) }, strength: { value: 0 } },
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      side: DoubleSide,
    });
    const mesh = new Mesh(this.pillarGeometry, material);
    mesh.position.copy(at).setY(at.y + 3.5);
    mesh.renderOrder = 6;
    this.scene.add(mesh);
    this.timed.push({
      mesh,
      at: performance.now(),
      ms,
      tick: (k, m) => {
        const rise = Math.min(1, k * 5);
        m.scale.set(1 - k * 0.5, rise, 1 - k * 0.5);
        m.position.y = at.y + 3.5 * rise;
        (material.uniforms.strength as { value: number }).value = (1 - k) ** 1.2 * 1.1;
      },
    });
  }

  /** Paper confetti thrown up from `at`. */
  confettiBurst(at: Vector3, tints: readonly string[], n = 80, power = 1) {
    const count = this.low ? Math.ceil(n / 3) : n;
    for (let i = 0; i < count; i++) {
      if (this.papers.length >= 360) this.papers.shift();
      const a = Math.random() * Math.PI * 2;
      const s = (1.5 + Math.random() * 3) * power;
      const paper: Paper = {
        pos: at.clone(),
        vel: new Vector3(
          Math.cos(a) * s * 0.6,
          (4 + Math.random() * 4) * power,
          Math.sin(a) * s * 0.6,
        ),
        rot: new Vector3(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        spin: new Vector3(Math.random() * 12 - 6, Math.random() * 12 - 6, Math.random() * 12 - 6),
        age: 0,
        life: 2.6 + Math.random() * 1.6,
        tint: new Color(tints[i % tints.length] as string),
      };
      this.papers.push(paper);
    }
  }

  /** One firework shell bursting at `at`. */
  firework(at: Vector3, tint: string) {
    this.sparks(at, tint, 90, 6, { up: 0.6, gravity: 2.2, size: 0.22, life: 1.5 });
    this.sparks(at, '#fff6d8', 20, 3, { up: 0.5, gravity: 1.5, size: 0.12, life: 0.9 });
    this.ring(at, tint, 2.4, 500, 0.6);
  }

  update(dt: number, now: number) {
    this.glow.update(dt, now);
    this.soft.update(dt, now);
    let i = 0;
    for (const p of this.papers) {
      p.age += dt;
      p.vel.y -= 5.5 * dt;
      p.vel.multiplyScalar(Math.exp(-1.6 * dt));
      p.vel.y = Math.max(p.vel.y, -1.2);
      p.pos.addScaledVector(p.vel, dt);
      p.pos.x += Math.sin(now * 0.003 + i) * 0.01;
      p.rot.addScaledVector(p.spin, dt);
      const k = p.age / p.life;
      const s = k > 0.85 ? (1 - k) / 0.15 : 1;
      this.dummy.position.copy(p.pos);
      if (this.dummy.position.y < 0.05) this.dummy.position.y = 0.05;
      this.dummy.rotation.set(p.rot.x, p.rot.y, p.rot.z);
      this.dummy.scale.setScalar(Math.max(0, s));
      this.dummy.updateMatrix();
      this.confetti.setMatrixAt(i, this.dummy.matrix);
      this.confetti.setColorAt(i, p.tint);
      i++;
    }
    for (let j = this.papers.length - 1; j >= 0; j--) {
      if ((this.papers[j] as Paper).age >= (this.papers[j] as Paper).life) {
        this.papers.splice(j, 1);
      }
    }
    this.confetti.count = i;
    this.confetti.instanceMatrix.needsUpdate = true;
    if (this.confetti.instanceColor) this.confetti.instanceColor.needsUpdate = true;
    for (let j = this.timed.length - 1; j >= 0; j--) {
      const t = this.timed[j] as Timed;
      const k = Math.min(1, (now - t.at) / t.ms);
      t.tick(k, t.mesh);
      if (k >= 1) {
        this.scene.remove(t.mesh);
        (t.mesh.material as MeshBasicMaterial).dispose();
        this.timed.splice(j, 1);
      }
    }
  }
}
