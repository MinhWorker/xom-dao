/** The arena's effects, each kind one draw call however many there are: marks on the floor, fire, debris. */
import {
  AddEquation,
  BoxGeometry,
  Color,
  CustomBlending,
  DynamicDrawUsage,
  Euler,
  IcosahedronGeometry,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  MeshLambertMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from 'three';
import { COLS, ROWS } from '../server/game/model.js';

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

const SHAPES = { tile: 0, disc: 1, ring: 2 } as const;
const MOST_MARKS = 420;

export interface Mark {
  shape: keyof typeof SHAPES;
  color: string;
  /** Half its width, in cells. */
  size: number;
  alpha: number;
  /** 0 paints over the floor, 1 only adds light to it. */
  light?: number;
}

/** Everything flat on the floor and nothing beyond it, put down anew each frame; later ones lie on top. */
export class Marks {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  private readonly tint = new Float32Array(MOST_MARKS * 3);
  private readonly look = new Float32Array(MOST_MARKS * 3);
  private readonly at = new Matrix4();
  private n = 0;

  constructor() {
    const geometry = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    geometry.setAttribute(
      'tint',
      new InstancedBufferAttribute(this.tint, 3).setUsage(DynamicDrawUsage),
    );
    geometry.setAttribute(
      'look',
      new InstancedBufferAttribute(this.look, 3).setUsage(DynamicDrawUsage),
    );
    const material = new ShaderMaterial({
      vertexShader: `
        attribute vec3 tint;
        attribute vec3 look;
        varying vec3 vTint;
        varying vec3 vLook;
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
        varying vec3 vLook;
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
          } else {
            a = smoothstep(0.7, 0.86, r) * smoothstep(1.0, 0.92, r);
          }
          a *= vLook.x;
          if (a < 0.004) discard;
          gl_FragColor = vec4(vTint, 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vLook.z));
        }`,
      transparent: true,
      depthWrite: false,
      blending: CustomBlending,
      blendEquation: AddEquation,
      blendSrc: OneFactor,
      blendDst: OneMinusSrcAlphaFactor,
    });
    this.mesh = new InstancedMesh(geometry, material, MOST_MARKS);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  begin() {
    this.n = 0;
  }

  put(x: number, z: number, mark: Mark) {
    if (this.n >= MOST_MARKS || mark.alpha <= 0.004) return;
    const i = this.n++;
    this.at.makeScale(mark.size, 1, mark.size).setPosition(x, 0.012, z);
    this.mesh.setMatrixAt(i, this.at);
    ink(mark.color).toArray(this.tint, i * 3);
    this.look.set([mark.alpha, SHAPES[mark.shape], mark.light ?? 0], i * 3);
  }

  end() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const name of ['tint', 'look']) {
      const attribute = this.mesh.geometry.getAttribute(name);
      attribute.needsUpdate = true;
    }
  }
}

const MOST_PUFFS = 400;

/** The fire: balls of flame, white in the middle and darker at the rim, from white hot to smoke. */
export class Flames {
  readonly mesh: InstancedMesh<IcosahedronGeometry, ShaderMaterial>;
  private readonly heat = new Float32Array(MOST_PUFFS);
  private readonly at = new Matrix4();
  private n = 0;

  constructor() {
    const geometry = new IcosahedronGeometry(1, 1);
    geometry.setAttribute(
      'heat',
      new InstancedBufferAttribute(this.heat, 1).setUsage(DynamicDrawUsage),
    );
    const material = new ShaderMaterial({
      uniforms: {
        white: { value: ink('#fff6cf') },
        yellow: { value: ink('#ffc93c') },
        orange: { value: ink('#ff7a1c') },
        red: { value: ink('#b32d12') },
        smoke: { value: ink('#2c2027') },
      },
      vertexShader: `
        attribute float heat;
        varying float vHeat;
        varying float vFacing;
        void main() {
          vHeat = heat;
          vec4 seen = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          vec3 out_ = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * position);
          vFacing = max(0.0, dot(out_, normalize(-seen.xyz)));
          gl_Position = projectionMatrix * seen;
        }`,
      fragmentShader: `
        uniform vec3 white, yellow, orange, red, smoke;
        varying float vHeat;
        varying float vFacing;
        void main() {
          float t = vHeat - (1.0 - vFacing) * 0.42;
          vec3 c = mix(smoke, red, smoothstep(-0.05, 0.16, t));
          c = mix(c, orange, smoothstep(0.14, 0.26, t));
          c = mix(c, yellow, smoothstep(0.4, 0.5, t));
          c = mix(c, white, smoothstep(0.68, 0.8, t));
          gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }`,
    });
    this.mesh = new InstancedMesh(geometry, material, MOST_PUFFS);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
  }

  begin() {
    this.n = 0;
  }

  put(x: number, y: number, z: number, size: number, heat: number) {
    if (this.n >= MOST_PUFFS || size <= 0.01) return;
    const i = this.n++;
    this.at.makeScale(size, size, size).setPosition(x, y, z);
    this.mesh.setMatrixAt(i, this.at);
    this.heat[i] = heat;
  }

  end() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    const heat = this.mesh.geometry.getAttribute('heat');
    heat.needsUpdate = true;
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

const MOST_CHIPS = 150;
const GRAVITY = 15;

/** Splinters and shards that fly, tumble, bounce and lie still before they shrink away. */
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
    this.mesh.setColorAt(0, ink('#ffffff'));
  }

  clear() {
    this.chips = [];
    this.mesh.count = 0;
  }

  /** Throws `count` pieces up from the floor at `x`, `z`; `long` ones are planks, others lumps. */
  burst(
    x: number,
    z: number,
    {
      colors,
      count,
      speed,
      long,
    }: { colors: string[]; count: number; speed: number; long?: boolean },
  ) {
    for (let i = 0; i < count && this.chips.length < MOST_CHIPS; i++) {
      const angle = Math.random() * Math.PI * 2;
      const push = speed * (0.35 + Math.random() * 0.65);
      const thick = 0.05 + Math.random() * 0.04;
      this.chips.push({
        at: new Vector3(
          x + (Math.random() - 0.5) * 0.6,
          0.2 + Math.random() * 0.5,
          z + (Math.random() - 0.5) * 0.6,
        ),
        speed: new Vector3(Math.cos(angle) * push, 2.4 + Math.random() * 4, Math.sin(angle) * push),
        turn: new Euler(Math.random() * 6, Math.random() * 6, 0),
        spin: new Vector3(
          Math.random() - 0.5,
          Math.random() - 0.5,
          Math.random() - 0.5,
        ).multiplyScalar(26),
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
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }
}
