/** What moves with the water, each kind one draw call: its surface, marks on it, fish, rods and lines. */
import {
  AddEquation,
  BufferAttribute,
  BufferGeometry,
  Color,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  type Matrix4,
  Mesh,
  MeshBasicMaterial,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  Matrix4 as Transform,
  Vector2,
  Vector3,
} from 'three';
import { FISH_KINDS, type FishKind, POND } from '../server/game/model.js';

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

const OVER = {
  transparent: true,
  depthWrite: false,
  blending: CustomBlending,
  blendEquation: AddEquation,
  blendSrc: OneFactor,
  blendDst: OneMinusSrcAlphaFactor,
} as const;

/** Where the full moon lies on the water. */
export const MOON = new Vector2(2.9, -2.35);

/** The surface: waves of light, the moon broken up by them and the lanterns' long reflections. */
export function waterMaterial(waves: Texture, lamps: Texture, low: boolean) {
  return new ShaderMaterial({
    ...OVER,
    defines: low ? { LOW: 1 } : {},
    uniforms: {
      waves: { value: waves },
      lamps: { value: lamps },
      time: { value: 0 },
      moon: { value: MOON },
    },
    vertexShader: `
      varying vec2 vAt;
      void main() {
        vAt = (modelMatrix * vec4(position, 1.0)).xz;
        gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D waves;
      uniform sampler2D lamps;
      uniform float time;
      uniform vec2 moon;
      varying vec2 vAt;
      void main() {
        vec2 p = vAt;
        float rim = length(p / vec2(${POND.rx.toFixed(2)}, ${POND.rz.toFixed(2)}));
        vec3 a = texture2D(waves, p * 0.19 + vec2(time * 0.011, time * 0.017)).rgb;
        vec3 b = texture2D(waves, p.yx * 0.27 + vec2(-time * 0.016, time * 0.009)).rgb;
        vec2 bend = (a.rg + b.gr) - 1.0;
        // Two webs sliding over each other gather light where they cross.
        float web = min(a.b, b.b);
        vec3 light = vec3(0.2, 0.72, 0.7) * web * web * 0.34 * (0.45 + 0.55 * smoothstep(0.35, 0.95, rim));
        float cover = 0.2 + 0.12 * smoothstep(1.0, -5.0, p.y);
        vec3 body = vec3(0.012, 0.09, 0.16) * cover;

        vec2 m = (p - moon + bend * vec2(0.26, 0.42)) / vec2(1.0, 1.06);
        float r = length(m);
        float disc = smoothstep(1.02, 0.93, r);
        float halo = exp(-r * r * 0.26) * 0.24;
        // The dark seas of the moon, soft and off its middle.
        float seas = r > 1.1 ? 0.0 : smoothstep(0.42, 0.1, length(m - vec2(-0.32, -0.2))) + smoothstep(0.3, 0.08, length(m - vec2(0.3, 0.22))) + smoothstep(0.24, 0.05, length(m - vec2(0.12, -0.5)));
        vec3 cream = vec3(1.0, 0.86, 0.5);
        light += cream * (disc * (0.74 - seas * 0.16 - 0.1 * r) + halo);
        cover += disc * 0.6;
        #ifndef LOW
        // The moon's path towards us, in glints.
        if (abs(p.x - moon.x) < 3.2 && p.y - moon.y > 0.6) {
        float path = exp(-pow((p.x - moon.x) / (0.75 + max(0.0, p.y - moon.y) * 0.16), 2.0)) * smoothstep(0.6, 1.9, p.y - moon.y) * smoothstep(7.5, 1.0, p.y - moon.y);
        vec2 chop = texture2D(waves, p * vec2(0.3, 0.95) + vec2(time * 0.02, -time * 0.045)).rg - 0.5;
        light += cream * path * smoothstep(0.2, 0.3, chop.y + bend.y * 0.35) * 0.55;
        }
        #endif

        // Only the far water holds the lanterns.
        if (p.y < -0.6) {
          float down = smoothstep(-1.4 + bend.y * 2.2, -5.0, p.y);
          vec3 glow = texture2D(lamps, vec2((p.x + bend.x * 0.5) / ${(POND.rx * 2).toFixed(1)} + 0.5, 0.5)).rgb;
          light += glow * down * (0.16 + 0.42 * smoothstep(-0.1, 0.25, bend.y));
        }

        // Light running along the bank.
        float shore = smoothstep(0.03, 0.0, abs(rim - 0.965 + bend.x * 0.02));
        light += vec3(0.6, 0.95, 0.9) * shore * 0.07;

        // Close to sRGB, and far cheaper over so much of the screen.
        gl_FragColor = vec4(sqrt(body + light), cover);
      }`,
  });
}

const SHAPES = { disc: 0, ring: 1, ripple: 2, reach: 3 } as const;
const MOST_MARKS = 160;

export interface Mark {
  shape: keyof typeof SHAPES;
  color: string;
  /** Half its width, in metres. */
  size: number;
  alpha: number;
  /** 0 paints over what is under it, 1 only adds light to it. */
  light?: number;
}

/** Flat marks put down anew each frame; those at the water's height stay on the pond. */
export class Marks {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  private readonly tint = new Float32Array(MOST_MARKS * 3);
  private readonly look = new Float32Array(MOST_MARKS * 3);
  private readonly at = new Transform();
  private n = 0;

  constructor() {
    const geometry = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    for (const [name, array] of [
      ['tint', this.tint],
      ['look', this.look],
    ] as const)
      geometry.setAttribute(
        name,
        new InstancedBufferAttribute(array, 3).setUsage(DynamicDrawUsage),
      );
    const material = new ShaderMaterial({
      ...OVER,
      vertexShader: `
        attribute vec3 tint;
        attribute vec3 look;
        varying vec3 vTint;
        varying vec3 vLook;
        varying vec2 vPlace;
        varying vec3 vAt;
        void main() {
          vTint = tint;
          vLook = look;
          vPlace = position.xz;
          vec4 at = instanceMatrix * vec4(position, 1.0);
          vAt = at.xyz;
          gl_Position = projectionMatrix * viewMatrix * at;
        }`,
      fragmentShader: `
        varying vec3 vTint;
        varying vec3 vLook;
        varying vec2 vPlace;
        varying vec3 vAt;
        void main() {
          if (vAt.y < 0.1 && length(vAt.xz / vec2(${POND.rx.toFixed(2)}, ${POND.rz.toFixed(2)})) > 0.985) discard;
          float r = length(vPlace);
          float a;
          if (vLook.y < 0.5) {
            a = smoothstep(1.0, 0.0, r);
          } else if (vLook.y < 1.5) {
            a = smoothstep(0.72, 0.84, r) * smoothstep(1.0, 0.93, r);
          } else if (vLook.y < 2.5) {
            float outer = smoothstep(0.84, 0.95, r) * smoothstep(1.0, 0.96, r);
            float inner = smoothstep(0.5, 0.64, r) * smoothstep(0.74, 0.66, r);
            a = outer + inner * 0.55 + smoothstep(0.7, 0.9, r) * smoothstep(1.0, 0.9, r) * 0.18;
          } else {
            float dash = smoothstep(0.35, 0.5, abs(fract(atan(vPlace.y, vPlace.x) * 11.0) - 0.5) * 2.0);
            a = smoothstep(0.989, 0.993, r) * smoothstep(1.0, 0.996, r) * dash;
          }
          a *= vLook.x;
          if (a < 0.004) discard;
          gl_FragColor = vec4(vTint, 1.0);
          #include <colorspace_fragment>
          gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vLook.z));
        }`,
    });
    this.mesh = new InstancedMesh(geometry, material, MOST_MARKS);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
  }

  begin() {
    this.n = 0;
  }

  put(x: number, y: number, z: number, mark: Mark) {
    if (this.n >= MOST_MARKS || mark.alpha <= 0.004) return;
    const i = this.n++;
    this.at.makeScale(mark.size, 1, mark.size).setPosition(x, y, z);
    this.mesh.setMatrixAt(i, this.at);
    ink(mark.color).toArray(this.tint, i * 3);
    this.look.set([mark.alpha, SHAPES[mark.shape], mark.light ?? 0], i * 3);
  }

  end() {
    this.mesh.count = this.n;
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const name of ['tint', 'look']) this.mesh.geometry.getAttribute(name).needsUpdate = true;
  }
}

const MOST_FISH = 26;

/** How a fish is swimming when it is drawn. */
export interface Swim {
  /** How far through a stroke of its tail it is (radians), and how wide the stroke is. */
  stroke: number;
  wide: number;
  /** How its body curves into a turn. */
  curl: number;
  /** 1 deep under water, 0 out of it. */
  deep: number;
}

/** All the fish, one draw call per kind; their bodies bend in the vertex shader. */
export class Shoal {
  readonly meshes: InstancedMesh<BufferGeometry, ShaderMaterial>[];
  private readonly swims: Float32Array[] = [];

  constructor(models: Record<FishKind, BufferGeometry>) {
    this.meshes = FISH_KINDS.map((kind) => {
      const swim = new Float32Array(MOST_FISH * 4);
      this.swims.push(swim);
      const geometry = models[kind].clone();
      geometry.setAttribute(
        'swim',
        new InstancedBufferAttribute(swim, 4).setUsage(DynamicDrawUsage),
      );
      const material = new ShaderMaterial({
        side: DoubleSide,
        uniforms: { shine: { value: kind === 'gold' ? 0.3 : 0.06 } },
        vertexShader: `
          attribute vec3 color;
          attribute vec4 swim;
          varying vec3 vColor;
          varying vec3 vFacing;
          varying float vDeep;
          void main() {
            vec3 p = position;
            float back = max(0.0, 0.38 - p.x);
            float sway = back * back * swim.y;
            p.z += sway * sin(swim.x - back * 4.2) + swim.z * back * back;
            p.z += 0.018 * swim.y * sin(swim.x) * step(p.x, 0.5);
            float slant = 2.0 * back * (swim.y * sin(swim.x - back * 4.2) + swim.z);
            vec3 n = normalize(normal + vec3(slant * normal.z, 0.0, 0.0));
            vFacing = normalize(mat3(instanceMatrix) * n);
            vColor = color;
            vDeep = swim.w;
            gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(p, 1.0);
          }`,
        fragmentShader: `
          uniform float shine;
          varying vec3 vColor;
          varying vec3 vFacing;
          varying float vDeep;
          void main() {
            vec3 n = normalize(vFacing);
            float lit = 0.62 + 0.34 * n.y + 0.22 * max(0.0, dot(n, normalize(vec3(-0.4, 0.6, 0.7))));
            float glint = pow(max(0.0, dot(n, normalize(vec3(0.1, 0.86, 0.5)))), 14.0);
            vec3 c = vColor * (lit + shine) + vec3(1.0, 0.95, 0.8) * glint * (0.12 + shine * 0.9);
            c = mix(c, vec3(0.02, 0.17, 0.22), vDeep);
            gl_FragColor = vec4(sqrt(c), 1.0);
          }`,
      });
      const mesh = new InstancedMesh(geometry, material, MOST_FISH);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = false;
      mesh.count = 0;
      return mesh;
    });
  }

  begin() {
    for (const mesh of this.meshes) mesh.count = 0;
  }

  put(kind: FishKind, at: Matrix4, { stroke, wide, curl, deep }: Swim) {
    const k = FISH_KINDS.indexOf(kind);
    const mesh = this.meshes[k];
    if (!mesh || mesh.count >= MOST_FISH) return;
    this.swims[k]?.set([stroke, wide, curl, deep], mesh.count * 4);
    mesh.setMatrixAt(mesh.count++, at);
  }

  end() {
    for (const mesh of this.meshes) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.geometry.getAttribute('swim').needsUpdate = true;
    }
  }
}

const MOST_POINTS = 512;

/** Rods and fishing lines: ribbons that always face the camera, all one draw call. */
export class Strings {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly place = new Float32Array(MOST_POINTS * 6);
  private readonly tint = new Float32Array(MOST_POINTS * 6);
  private readonly index = new Uint16Array(MOST_POINTS * 6);
  private points = 0;
  private faces = 0;
  private readonly along = new Vector3();
  private readonly side = new Vector3();
  private readonly eye = new Vector3();

  constructor() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(this.place, 3).setUsage(DynamicDrawUsage));
    g.setAttribute('color', new BufferAttribute(this.tint, 3).setUsage(DynamicDrawUsage));
    g.setIndex(new BufferAttribute(this.index, 1).setUsage(DynamicDrawUsage));
    this.mesh = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
    this.mesh.frustumCulled = false;
  }

  begin(eye: Vector3) {
    this.points = 0;
    this.faces = 0;
    this.eye.copy(eye);
  }

  /** A ribbon through `path`, from `wide` metres across to `end`, from colour `from` to `to`. */
  put(path: readonly Vector3[], wide: number, end: number, from: string, to: string) {
    const n = path.length;
    if (n < 2 || this.points + n > MOST_POINTS) return;
    const [a, b] = [ink(from), ink(to)];
    for (let i = 0; i < n; i++) {
      const p = path[i] as Vector3;
      const k = i / (n - 1);
      this.along.subVectors(
        path[Math.min(n - 1, i + 1)] as Vector3,
        path[Math.max(0, i - 1)] as Vector3,
      );
      this.side.subVectors(this.eye, p).cross(this.along);
      const long = this.side.length() || 1;
      this.side.multiplyScalar((wide + (end - wide) * k) / 2 / long);
      const at = (this.points + i) * 6;
      this.place.set(
        [
          p.x - this.side.x,
          p.y - this.side.y,
          p.z - this.side.z,
          p.x + this.side.x,
          p.y + this.side.y,
          p.z + this.side.z,
        ],
        at,
      );
      const [r, g, bl] = [a.r + (b.r - a.r) * k, a.g + (b.g - a.g) * k, a.b + (b.b - a.b) * k];
      this.tint.set([r, g, bl, r, g, bl], at);
      if (i + 1 < n) {
        const v = (this.points + i) * 2;
        this.index.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], this.faces);
        this.faces += 6;
      }
    }
    this.points += n;
  }

  end() {
    const g = this.mesh.geometry;
    g.setDrawRange(0, this.faces);
    for (const attribute of [g.getAttribute('position'), g.getAttribute('color'), g.index])
      if (attribute) attribute.needsUpdate = true;
  }
}
