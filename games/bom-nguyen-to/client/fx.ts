/** The garden's effects, each kind one draw call however many there are. */
import {
  AddEquation,
  AdditiveBlending,
  BoxGeometry,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  CylinderGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Matrix4,
  MeshBasicMaterial,
  MeshLambertMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { COLS, ROWS } from '../server/game/model.js';
import { crystalModel } from './pieces.js';

/** `#rrggbb` as linear colours, made once each. */
const known = new Map<string, Color>();
export const ink = (color: string) => {
  let made = known.get(color);
  if (!made) {
    made = new Color(color);
    known.set(color, made);
  }
  return made;
};

/** Colours are laid over what is there; how much of it still shows is up to each shader. */
const LAID = {
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
} as const;

/** Instances put down anew each frame, with extra numbers for the shader. */
class Layer<M extends Material> {
  readonly mesh: InstancedMesh<BufferGeometry, M>;
  protected n = 0;
  protected readonly at = new Matrix4();
  protected readonly quat = new Quaternion();
  protected readonly turn = new Euler();
  protected readonly spot = new Vector3();
  protected readonly bulk = new Vector3();
  private readonly extras: InstancedBufferAttribute[] = [];

  constructor(
    geometry: BufferGeometry,
    material: M,
    protected readonly most: number,
    extras: Record<string, Float32Array> = {},
  ) {
    for (const [name, array] of Object.entries(extras)) {
      const attribute = new InstancedBufferAttribute(array, array.length / most);
      geometry.setAttribute(name, attribute.setUsage(DynamicDrawUsage));
      this.extras.push(attribute);
    }
    this.mesh = new InstancedMesh(geometry, material, most);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  begin() {
    this.n = 0;
  }

  end() {
    this.mesh.count = this.n;
    this.mesh.visible = this.n > 0;
    if (!this.n) return;
    for (const attribute of [this.mesh.instanceMatrix, ...this.extras]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.n * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }
}

const SHAPES = { tile: 0, disc: 1, ring: 2, arc: 3, frame: 4, flake: 5, ripple: 6 } as const;
const MOST_MARKS = 460;

export interface Mark {
  shape: keyof typeof SHAPES;
  color: string;
  /** Half its width, in cells. */
  size: number;
  alpha: number;
  /** 0 paints over the grass, 1 only adds light to it. */
  light?: number;
  /** An arc's share of the full circle, a ripple's phase, a flake's turn. */
  extra?: number;
}

/** Everything flat on the lawn and nothing beyond it; later marks lie on top. */
export class Marks extends Layer<ShaderMaterial> {
  private readonly tint: Float32Array;
  private readonly look: Float32Array;

  constructor() {
    const tint = new Float32Array(MOST_MARKS * 3);
    const look = new Float32Array(MOST_MARKS * 4);
    super(
      new PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
      new ShaderMaterial({
        vertexShader: `
          attribute vec3 tint;
          attribute vec4 look;
          varying vec3 vTint;
          varying vec4 vLook;
          varying vec2 vPlace;
          varying vec2 vFloor;
          void main() {
            vTint = tint;
            vLook = look;
            vPlace = position.xz;
            vFloor = (instanceMatrix * vec4(position, 1.0)).xz;
            gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          varying vec3 vTint;
          varying vec4 vLook;
          varying vec2 vPlace;
          varying vec2 vFloor;
          void main() {
            if (abs(vFloor.x) > ${(COLS / 2).toFixed(1)} || abs(vFloor.y) > ${(ROWS / 2).toFixed(1)}) discard;
            float r = length(vPlace);
            float a;
            if (vLook.y < 0.5) {
              float edge = length(max(abs(vPlace) - 0.72, 0.0)) / 0.28;
              a = 1.0 - smoothstep(0.45, 1.0, edge);
            } else if (vLook.y < 1.5) {
              a = smoothstep(1.0, 0.0, r);
            } else if (vLook.y < 2.5) {
              a = smoothstep(0.7, 0.86, r) * smoothstep(1.0, 0.92, r);
            } else if (vLook.y < 3.5) {
              float turn = fract(atan(vPlace.x, -vPlace.y) / 6.28319 + 1.0);
              a = smoothstep(0.78, 0.84, r) * smoothstep(1.0, 0.94, r) * step(turn, vLook.w);
            } else if (vLook.y < 4.5) {
              float edge = length(max(abs(vPlace) - 0.7, 0.0)) + min(max(abs(vPlace.x), abs(vPlace.y)) - 0.7, 0.0);
              a = smoothstep(0.28, 0.24, edge) * (0.34 + 0.66 * smoothstep(0.1, 0.17, edge));
            } else if (vLook.y < 5.5) {
              float t = atan(vPlace.y, vPlace.x) + vLook.w;
              float near = abs(mod(t, 1.0472) - 0.5236);
              float arm = smoothstep(0.09, 0.03, r * sin(0.5236 - near)) * step(r, 0.92);
              float barb = smoothstep(0.07, 0.02, abs(fract(r * 3.2 - (0.5236 - near) * 2.2) - 0.5) * 0.4) * step(0.32, r) * step(r, 0.86) * smoothstep(0.26, 0.2, r * sin(0.5236 - near));
              a = max(max(arm, barb * 0.8), smoothstep(1.0, 0.2, r) * 0.4);
            } else {
              float waves = 0.5 + 0.5 * sin(r * 17.0 - vLook.w);
              a = (0.35 + 0.65 * smoothstep(0.55, 0.95, waves)) * smoothstep(1.0, 0.7, r);
            }
            a *= vLook.x;
            if (a < 0.004) discard;
            gl_FragColor = vec4(vTint, 1.0);
            #include <colorspace_fragment>
            gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vLook.z));
          }`,
        ...LAID,
      }),
      MOST_MARKS,
      { tint, look },
    );
    this.tint = tint;
    this.look = look;
    this.mesh.renderOrder = 1;
  }

  put(x: number, z: number, mark: Mark) {
    if (this.n >= MOST_MARKS || mark.alpha <= 0.004) return;
    const i = this.n++;
    this.at.makeScale(mark.size, 1, mark.size).setPosition(x, 0.014, z);
    this.mesh.setMatrixAt(i, this.at);
    ink(mark.color).toArray(this.tint, i * 3);
    this.look[i * 4] = mark.alpha;
    this.look[i * 4 + 1] = SHAPES[mark.shape];
    this.look[i * 4 + 2] = mark.light ?? 0;
    this.look[i * 4 + 3] = mark.extra ?? 0;
  }
}

/** Each palette from its hottest to what is left of it as it goes. */
const RAMPS = {
  plain: ['#fff6cf', '#ffd048', '#ff8a24', '#c24116', '#4a3a3a'],
  fire: ['#fff0b0', '#ffb02e', '#ff4d1a', '#a8150f', '#3a2028'],
  water: ['#ffffff', '#b9ecff', '#4db4f7', '#1f78d6', '#8fcdf0'],
  lightning: ['#ffffff', '#fff7b0', '#ffe03a', '#f0a81c', '#8a7fd0'],
  wind: ['#ffffff', '#e4ffe2', '#a4eda0', '#54c27c', '#c4ecc8'],
} as const;
export type Ramp = keyof typeof RAMPS;
const RAMP_ORDER = Object.keys(RAMPS) as Ramp[];
const MOST_PUFFS = 560;

/** The body of an explosion: lumpy balls, pale in the middle and deeper at the rim, in its element's colours. */
export class Flames extends Layer<ShaderMaterial> {
  private readonly look: Float32Array;

  constructor() {
    const look = new Float32Array(MOST_PUFFS * 2);
    super(
      new IcosahedronGeometry(1, 1),
      new ShaderMaterial({
        uniforms: {
          time: { value: 0 },
          ramp: { value: RAMP_ORDER.flatMap((name) => RAMPS[name].map(ink)) },
        },
        vertexShader: `
          attribute vec2 look;
          uniform float time;
          varying float vHeat;
          varying float vFacing;
          varying float vRamp;
          void main() {
            vHeat = look.x;
            vRamp = look.y;
            vec3 centre = instanceMatrix[3].xyz;
            float lump = sin(position.x * 4.1 + centre.x * 9.0 + time) * sin(position.y * 3.7 + centre.z * 7.0 - time * 1.3);
            vec4 seen = modelViewMatrix * instanceMatrix * vec4(position * (1.0 + lump * 0.16), 1.0);
            vec3 out_ = normalize(mat3(modelViewMatrix) * position);
            vFacing = max(0.0, dot(out_, normalize(-seen.xyz)));
            gl_Position = projectionMatrix * seen;
          }`,
        fragmentShader: `
          uniform vec3 ramp[${RAMP_ORDER.length * 5}];
          varying float vHeat;
          varying float vFacing;
          varying float vRamp;
          void main() {
            float t = vHeat - (1.0 - vFacing) * 0.42;
            int i = int(vRamp + 0.5) * 5;
            vec3 c = mix(ramp[i + 4], ramp[i + 3], smoothstep(-0.05, 0.16, t));
            c = mix(c, ramp[i + 2], smoothstep(0.14, 0.26, t));
            c = mix(c, ramp[i + 1], smoothstep(0.4, 0.5, t));
            c = mix(c, ramp[i], smoothstep(0.68, 0.8, t));
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
      MOST_PUFFS,
      { look },
    );
    this.look = look;
  }

  setTime(ms: number) {
    this.mesh.material.uniforms.time = { value: (ms % 100_000) * 0.012 };
  }

  put(x: number, y: number, z: number, size: number, heat: number, ramp: Ramp, tall = 1) {
    if (this.n >= MOST_PUFFS || size <= 0.01) return;
    const i = this.n++;
    this.at.makeScale(size, size * tall, size).setPosition(x, y, z);
    this.mesh.setMatrixAt(i, this.at);
    this.look[i * 2] = heat;
    this.look[i * 2 + 1] = RAMP_ORDER.indexOf(ramp);
  }
}

const MOST_CRYSTALS = 260;

/** Spikes of ice: a frost's, and round what is frozen. */
export class Crystals extends Layer<MeshLambertMaterial> {
  constructor() {
    super(
      crystalModel(),
      new MeshLambertMaterial({
        vertexColors: true,
        emissive: '#3f7ea8',
        emissiveIntensity: 0.42,
        transparent: true,
        opacity: 0.84,
      }),
      MOST_CRYSTALS,
    );
    this.mesh.renderOrder = 4;
  }

  /** A spike `tall` high and `size` thick, leaning by `lean` radians towards `side`. */
  put(x: number, y: number, z: number, size: number, tall: number, lean: number, side: number) {
    if (this.n >= MOST_CRYSTALS || tall <= 0.01) return;
    this.quat.setFromEuler(
      this.turn.set(lean * Math.cos(side), side * 2.3, -lean * Math.sin(side), 'ZXY'),
    );
    this.at.compose(this.spot.set(x, y, z), this.quat, this.bulk.set(size, tall, size));
    this.mesh.setMatrixAt(this.n++, this.at);
  }
}

const RIBBON_STEPS = 18;
const MOST_RIBBONS = 150;

export interface Ribbon {
  color: string;
  alpha: number;
  /** Half its width across, in cells. */
  size: number;
  /** Which way it points or how far it has turned, radians. */
  turn: number;
  /** 0 a curl round its middle, 1 a straight streak. */
  straight?: number;
  /** Its thickness, 1 for a curl's usual. */
  thick?: number;
}

/** Wind made visible: curls that spin round a point and streaks that run along it. */
export class Ribbons extends Layer<ShaderMaterial> {
  private readonly tint: Float32Array;
  private readonly look: Float32Array;

  constructor() {
    const geometry = new BufferGeometry();
    const place: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= RIBBON_STEPS; i++) {
      for (const side of [-1, 1]) place.push(i / RIBBON_STEPS, side, 0);
      if (i < RIBBON_STEPS)
        index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(place), 3));
    geometry.setIndex(index);
    const tint = new Float32Array(MOST_RIBBONS * 3);
    const look = new Float32Array(MOST_RIBBONS * 3);
    super(
      geometry,
      new ShaderMaterial({
        vertexShader: `
          attribute vec3 tint;
          attribute vec3 look;
          varying vec3 vTint;
          varying float vAlpha;
          varying float vSide;
          void main() {
            float along = position.x;
            float body = sin(along * 3.14159) * (0.4 + 0.6 * along);
            float width = 0.15 * look.z * body;
            float angle = along * 4.6;
            float r = 0.86 + position.y * width;
            vec3 curl = vec3(cos(angle) * r, position.y * width * 0.7, sin(angle) * r);
            vec3 streak = vec3(along * 2.0 - 1.0, 0.0, position.y * width * 0.8);
            vTint = tint;
            vAlpha = look.x;
            vSide = position.y;
            gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(mix(curl, streak, look.y), 1.0);
          }`,
        fragmentShader: `
          varying vec3 vTint;
          varying float vAlpha;
          varying float vSide;
          void main() {
            float a = vAlpha * smoothstep(1.0, 0.45, abs(vSide));
            gl_FragColor = vec4(vTint, 1.0);
            #include <colorspace_fragment>
            gl_FragColor = vec4(gl_FragColor.rgb * a, a * 0.85);
          }`,
        side: DoubleSide,
        ...LAID,
      }),
      MOST_RIBBONS,
      { tint, look },
    );
    this.tint = tint;
    this.look = look;
    this.mesh.renderOrder = 5;
  }

  put(x: number, y: number, z: number, r: Ribbon) {
    if (this.n >= MOST_RIBBONS || r.alpha <= 0.01) return;
    const i = this.n++;
    this.quat.setFromEuler(this.turn.set(0, -r.turn, 0, 'YXZ'));
    this.at.compose(this.spot.set(x, y, z), this.quat, this.bulk.setScalar(r.size));
    this.mesh.setMatrixAt(i, this.at);
    ink(r.color).toArray(this.tint, i * 3);
    this.look[i * 3] = r.alpha;
    this.look[i * 3 + 1] = r.straight ?? 0;
    this.look[i * 3 + 2] = r.thick ?? 1;
  }
}

const MOST_RODS = 260;
const UP = new Vector3(0, 1, 0);

/** Lightning: jagged lines that jump to a new path many times a second, white in a yellow glow. */
export class Bolts {
  private readonly glow: Layer<MeshBasicMaterial>;
  private readonly core: Layer<MeshBasicMaterial>;
  private readonly rods: { a: Vector3; b: Vector3; thick: number }[] = [];

  constructor() {
    const rod = new CylinderGeometry(1, 1, 1, 5, 1, true);
    const shared = { transparent: true, depthWrite: false } as const;
    this.glow = new Layer(
      rod,
      new MeshBasicMaterial({
        ...shared,
        color: '#ffc21a',
        opacity: 0.55,
        blending: AdditiveBlending,
      }),
      MOST_RODS,
    );
    this.core = new Layer(rod.clone(), new MeshBasicMaterial({ color: '#fffbe0' }), MOST_RODS);
    this.glow.mesh.renderOrder = 5;
    this.core.mesh.renderOrder = 5;
  }

  get meshes() {
    return [this.glow.mesh, this.core.mesh];
  }

  begin() {
    this.rods.length = 0;
  }

  /** A bolt from `a` to `b` in `parts` pieces; the same `seed` gives the same path. */
  put(a: Vector3, b: Vector3, parts: number, spread: number, thick: number, seed: number) {
    let last = a.clone();
    for (let i = 1; i <= parts; i++) {
      const next = a.clone().lerp(b, i / parts);
      if (i < parts) {
        const shift = (lane: number) => {
          const s = Math.sin(seed * 12.9898 + i * 78.233 + lane * 37.719) * 43758.5453;
          return (s - Math.floor(s) - 0.5) * 2 * spread;
        };
        next.add(new Vector3(shift(0), Math.abs(shift(1)) * 0.8, shift(2)));
      }
      this.rods.push({ a: last, b: next, thick });
      last = next;
    }
  }

  end() {
    const at = new Matrix4();
    const quat = new Quaternion();
    const along = new Vector3();
    for (const [layer, wide] of [
      [this.glow, 2.6],
      [this.core, 1],
    ] as const) {
      const n = Math.min(MOST_RODS, this.rods.length);
      for (let i = 0; i < n; i++) {
        const { a, b, thick } = this.rods[i] as { a: Vector3; b: Vector3; thick: number };
        along.subVectors(b, a);
        const long = along.length();
        quat.setFromUnitVectors(UP, along.divideScalar(long || 1));
        at.compose(
          new Vector3().addVectors(a, b).multiplyScalar(0.5),
          quat,
          new Vector3(thick * wide, long * 1.04, thick * wide),
        );
        layer.mesh.setMatrixAt(i, at);
      }
      layer.mesh.count = n;
      layer.mesh.visible = n > 0;
      layer.mesh.instanceMatrix.needsUpdate = n > 0;
    }
  }
}

const MOST_BARS = 8;

/** HP bars that face the camera: what is left in the seat's colour, what was just lost in white. */
export class Bars extends Layer<ShaderMaterial> {
  private readonly tint: Float32Array;
  private readonly look: Float32Array;

  constructor() {
    const tint = new Float32Array(MOST_BARS * 3);
    const look = new Float32Array(MOST_BARS * 3);
    super(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        vertexShader: `
          attribute vec3 tint;
          attribute vec3 look;
          varying vec3 vTint;
          varying vec3 vLook;
          varying vec2 vPlace;
          void main() {
            vTint = tint;
            vLook = look;
            vPlace = position.xy * vec2(0.45, 0.085);
            vec4 seen = modelViewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
            seen.xy += vPlace * instanceMatrix[0].x;
            gl_Position = projectionMatrix * seen;
          }`,
        fragmentShader: `
          varying vec3 vTint;
          varying vec3 vLook;
          varying vec2 vPlace;
          float pill(vec2 p, vec2 half_) {
            vec2 d = abs(p) - (half_ - half_.y);
            return length(max(d, 0.0)) - half_.y;
          }
          void main() {
            float outer = pill(vPlace, vec2(0.45, 0.085));
            float a = smoothstep(0.012, -0.004, outer);
            float inner = pill(vPlace, vec2(0.42, 0.054));
            float along = (vPlace.x + 0.42) / 0.84;
            vec3 c = vec3(0.24, 0.25, 0.22);
            if (along < vLook.y) c = vec3(1.0);
            if (along < vLook.x) c = mix(vTint, vec3(1.0), 0.35 * smoothstep(0.0, 0.03, vPlace.y));
            c = mix(vec3(0.03, 0.05, 0.03), c, smoothstep(0.006, -0.006, inner));
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
            gl_FragColor = vec4(gl_FragColor.rgb * a, a) * vLook.z;
          }`,
        ...LAID,
        depthTest: false,
      }),
      MOST_BARS,
      { tint, look },
    );
    this.tint = tint;
    this.look = look;
    this.mesh.renderOrder = 8;
  }

  put(at: Vector3, color: string, left: number, before: number, size: number, alpha = 1) {
    if (this.n >= MOST_BARS) return;
    const i = this.n++;
    this.at.makeScale(size, size, size).setPosition(at);
    this.mesh.setMatrixAt(i, this.at);
    ink(color).toArray(this.tint, i * 3);
    this.look[i * 3] = left;
    this.look[i * 3 + 1] = before;
    this.look[i * 3 + 2] = alpha;
  }
}

interface Chip {
  at: Vector3;
  speed: Vector3;
  turn: Euler;
  spin: Vector3;
  size: Vector3;
  color: Color;
  life: number;
}

const MOST_CHIPS = 190;
const GRAVITY = 15;

/** Splinters, fruit and shards that fly, tumble, bounce and lie still before they shrink away. */
export class Debris {
  readonly mesh = new InstancedMesh(
    new BoxGeometry(1, 1, 1),
    new MeshLambertMaterial(),
    MOST_CHIPS,
  );
  private chips: Chip[] = [];
  private readonly at = new Matrix4();
  private readonly quat = new Quaternion();
  private readonly bulk = new Vector3();

  constructor() {
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    this.mesh.visible = false;
    this.mesh.setColorAt(0, ink('#ffffff'));
  }

  clear() {
    this.chips = [];
    this.mesh.count = 0;
  }

  /** Throws `count` pieces up from the lawn at `x`, `z`; `long` ones are planks, others lumps. */
  burst(
    x: number,
    z: number,
    {
      colors,
      count,
      speed,
      long,
      size = 1,
    }: { colors: readonly string[]; count: number; speed: number; long?: boolean; size?: number },
  ) {
    for (let i = 0; i < count && this.chips.length < MOST_CHIPS; i++) {
      const angle = Math.random() * Math.PI * 2;
      const push = speed * (0.35 + Math.random() * 0.65);
      const thick = (0.05 + Math.random() * 0.04) * size;
      const spin = new Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
      this.chips.push({
        at: new Vector3(
          x + (Math.random() - 0.5) * 0.6,
          0.2 + Math.random() * 0.5,
          z + (Math.random() - 0.5) * 0.6,
        ),
        speed: new Vector3(Math.cos(angle) * push, 2.4 + Math.random() * 4, Math.sin(angle) * push),
        turn: new Euler(Math.random() * 6, Math.random() * 6, 0),
        spin: spin.multiplyScalar(26),
        size: long
          ? new Vector3(0.2 + Math.random() * 0.3, thick, thick * 1.8)
          : new Vector3(thick * 1.7, thick * 1.7, thick * 1.7),
        color: ink(colors[Math.floor(Math.random() * colors.length)] as string),
        life: 0.9 + Math.random() * 0.7,
      });
    }
  }

  update(dt: number) {
    if (!this.chips.length && this.mesh.count === 0) return;
    this.chips = this.chips.filter((c) => {
      c.life -= dt;
      return c.life > 0;
    });
    this.chips.forEach((c, i) => {
      c.speed.y -= GRAVITY * dt;
      c.at.addScaledVector(c.speed, dt);
      if (c.at.y < 0.05) {
        c.at.y = 0.05;
        c.speed.set(c.speed.x * 0.5, Math.abs(c.speed.y) * 0.32, c.speed.z * 0.5);
        c.spin.multiplyScalar(0.45);
      }
      c.turn.set(c.turn.x + c.spin.x * dt, c.turn.y + c.spin.y * dt, c.turn.z + c.spin.z * dt);
      const left = Math.min(1, c.life * 4);
      this.at.compose(
        c.at,
        this.quat.setFromEuler(c.turn),
        this.bulk.copy(c.size).multiplyScalar(left),
      );
      this.mesh.setMatrixAt(i, this.at);
      this.mesh.setColorAt(i, c.color);
    });
    this.mesh.count = this.chips.length;
    this.mesh.visible = this.mesh.count > 0;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
