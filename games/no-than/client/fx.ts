/** All that flies, burns, flashes and fades: every bit is one square that faces the viewer, in one draw call. */
import {
  type Camera,
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Matrix4,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';

/** How a bit is drawn: a soft spot, a hard one, a puff of smoke, a ring, a spark along its way, a bar of health. */
export const LOOKS = {
  soft: 0,
  hard: 1,
  puff: 2,
  ring: 3,
  streak: 4,
  bar: 5,
  flat: 6,
  flatring: 7,
  line: 8,
} as const;
export type LookId = keyof typeof LOOKS;

export interface Bit {
  look: LookId;
  x: number;
  y: number;
  z: number;
  /** Size at first and at last. */
  from: number;
  to: number;
  color: string;
  /** What it turns into. */
  fade?: string;
  /** 1 adds light, 0 covers. */
  add: number;
  alpha?: number;
  long: number;
  vx?: number;
  vy?: number;
  vz?: number;
  fall?: number;
  drag?: number;
  /** Seconds before it shows. */
  late?: number;
  /** Lies where the ground is instead of falling through. */
  lands?: boolean;
}
interface Live extends Required<Omit<Bit, 'color' | 'fade'>> {
  age: number;
  a: Color;
  b: Color;
}

const colours = new Map<string, Color>();
export const tint = (hex: string): Color => {
  let color = colours.get(hex);
  if (!color) {
    color = new Color(hex);
    colours.set(hex, color);
  }
  return color;
};

const inverse = new Matrix4();
const side = new Vector3();
const up = new Vector3();

export class Fx {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly bits: Live[] = [];
  private count = 0;
  /** How dark it is: smoke and dust are lit by the sky. */
  readonly dark = { value: 0 };
  low = false;

  constructor(private readonly most = 2600) {
    const shape = new InstancedBufferGeometry();
    const plane = new PlaneGeometry(1, 1);
    shape.index = plane.index;
    shape.setAttribute('position', plane.getAttribute('position'));
    // Place and size, colour and alpha, way and look, light and the rest.
    for (let i = 0; i < 4; i++) {
      const part = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
      part.setUsage(DynamicDrawUsage);
      shape.setAttribute(`i${i}`, part);
    }
    shape.instanceCount = 0;
    this.mesh = new Mesh(
      shape,
      new ShaderMaterial({
        ...{ transparent: true, depthWrite: false, premultipliedAlpha: true },
        // Colours come multiplied by their alpha already.
        ...{ blending: 5, blendSrc: 201, blendDst: 205, blendEquation: 100 },
        uniforms: { side: { value: side }, up: { value: up }, dark: this.dark },
        vertexShader: `attribute vec4 i0, i1, i2, i3; uniform vec3 side, up;
          varying vec2 at; varying vec4 color; varying vec4 more;
          void main() {
            at = position.xy * 2.; color = i1; more = vec4(i2.w, i3);
            vec3 a = side, b = up; float look = i2.w;
            vec2 size = vec2(i0.w);
            if ((look > 3.5 && look < 4.5) || look > 7.5) {
              // Along its way, as the viewer sees it.
              vec3 way = i2.xyz; float reach = length(way);
              vec3 dir = way / max(reach, .0001);
              vec3 eye = normalize(cameraPosition - i0.xyz);
              a = dir; b = normalize(cross(eye, dir));
              size = vec2(i0.w + reach, i0.w);
            } else if (look > 5.5) { a = vec3(1., 0., 0.); b = vec3(0., 0., 1.); }
            else if (look > 4.5) size = vec2(i0.w, i0.w * .16);
            vec3 spot = i0.xyz + a * position.x * size.x + b * position.y * size.y;
            // What faces the viewer comes a little nearer, so that the ground does not cut it.
            if (look < 3.5 || (look > 4.5 && look < 5.5)) spot += normalize(cameraPosition - spot) * (look > 4.5 ? 2. : size.x * .55);
            gl_Position = projectionMatrix * viewMatrix * vec4(spot, 1.);
          }`,
        fragmentShader: `varying vec2 at; varying vec4 color; varying vec4 more; uniform float dark;
          void main() {
            float unlit = more.x > 4.5 && more.x < 5.5 ? 0. : 1.;
            float far = length(at); float k; vec3 c = color.rgb; float look = more.x;
            if (look < .5) k = pow(max(0., 1. - far), 1.7);
            else if (look < 1.5) k = smoothstep(1., .82, far);
            else if (look < 2.5) {
              float bump = sin(at.x * 5. + more.z * 9.) * sin(at.y * 5. - more.z * 7.) * .16;
              k = smoothstep(1., .35, far + bump); c *= .8 + .35 * smoothstep(-.6, .8, at.y - at.x * .4 + bump);
            }
            else if (look > 7.5) k = pow(max(0., 1. - abs(at.y)), 1.6);
            else if (look < 3.5 || look > 6.5) k = smoothstep(1., .93, far) * smoothstep(.72, .92, far);
            else if (look < 4.5) k = pow(max(0., 1. - abs(at.y)), 1.4) * smoothstep(-1., .7, at.x) * smoothstep(1., .85, at.x);
            else if (look < 5.5) {
              vec2 edge = abs(at); k = 1.;
              float full = step(at.x * .5 + .5, more.z);
              float rim = max(step(.965, edge.x), step(.72, edge.y));
              c = mix(mix(vec3(.13, .07, .07), c, full), vec3(.05, .03, .03), rim);
            }
            else k = pow(max(0., 1. - far), 1.2);
            float alpha = color.a * k;
            if (alpha < .004) discard;
            if (more.y < .05 || look > 1.5 && look < 2.5) c *= mix(vec3(1.), vec3(.34, .36, .5), dark * unlit);
            gl_FragColor = vec4(linearToOutputTexel(vec4(c, 1.)).rgb * alpha, alpha * (1. - more.y));
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 10;
  }

  clear() {
    this.bits.length = 0;
  }

  /** Something that lives on by itself. */
  spawn(bit: Bit) {
    if (this.bits.length > (this.low ? 500 : 1500)) return;
    this.bits.push({
      ...{ alpha: 1, vx: 0, vy: 0, vz: 0, fall: 0, drag: 0, late: 0, lands: false },
      ...bit,
      age: 0,
      a: tint(bit.color),
      b: tint(bit.fade ?? bit.color),
    });
  }

  begin(camera: Camera) {
    this.count = 0;
    inverse.copy(camera.matrixWorld);
    side.setFromMatrixColumn(inverse, 0).normalize();
    up.setFromMatrixColumn(inverse, 1).normalize();
  }

  /** One square for this frame only. `way` stretches a streak; `extra` is a bar's share. */
  put(
    look: LookId,
    x: number,
    y: number,
    z: number,
    size: number,
    color: Color,
    alpha: number,
    add: number,
    extra = 0,
    way: readonly [number, number, number] = [0, 0, 0],
  ) {
    if (this.count >= this.most) return;
    const i = this.count++;
    const { attributes } = this.mesh.geometry;
    const [i0, i1, i2, i3] = [
      attributes.i0,
      attributes.i1,
      attributes.i2,
      attributes.i3,
    ] as InstancedBufferAttribute[];
    i0?.setXYZW(i, x, y, z, size);
    i1?.setXYZW(i, color.r, color.g, color.b, alpha);
    i2?.setXYZW(i, way[0], way[1], way[2], LOOKS[look]);
    i3?.setXYZW(i, add, extra, 0, 0);
  }

  move(dt: number) {
    let kept = 0;
    for (const bit of this.bits) {
      if (bit.late > 0) {
        bit.late -= dt;
        this.bits[kept++] = bit;
        continue;
      }
      bit.age += dt;
      if (bit.age >= bit.long) continue;
      this.bits[kept++] = bit;
      const slow = Math.exp(-bit.drag * dt);
      bit.vx *= slow;
      bit.vy = bit.vy * slow - bit.fall * dt;
      bit.vz *= slow;
      bit.x += bit.vx * dt;
      bit.y += bit.vy * dt;
      bit.z += bit.vz * dt;
      if (bit.lands && bit.y < 0.05) {
        bit.y = 0.05;
        bit.vx = 0;
        bit.vz = 0;
        bit.vy = 0;
      }
      const k = bit.age / bit.long;
      mixed.lerpColors(bit.a, bit.b, k);
      const size = bit.from + (bit.to - bit.from) * (1 - (1 - k) * (1 - k));
      const alpha = bit.alpha * Math.min(1, k * 12 + 0.3) * (1 - k * k);
      this.put(bit.look, bit.x, bit.y, bit.z, size, mixed, alpha, bit.add, (bit.from * 97) % 1, [
        bit.vx * 0.05,
        bit.vy * 0.05,
        bit.vz * 0.05,
      ]);
    }
    this.bits.length = kept;
  }

  end() {
    const { geometry } = this.mesh;
    geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    for (let i = 0; i < 4; i++) {
      const part = geometry.getAttribute(`i${i}`) as InstancedBufferAttribute;
      part.clearUpdateRanges();
      part.addUpdateRange(0, this.count * 4);
      part.needsUpdate = true;
    }
  }

  // What happens often, in a word.

  sparks(x: number, y: number, z: number, n: number, color: string, speed = 3, size = 0.06) {
    for (let i = 0; i < (this.low ? n / 2 : n); i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.35 + Math.random() * 0.8);
      this.spawn({
        ...{ look: 'streak', x, y, z, from: size, to: size * 0.4, color, fade: '#ff5a1e', add: 1 },
        ...{ long: 0.22 + Math.random() * 0.25, fall: 9, drag: 1.5 },
        ...{ vx: Math.cos(a) * v, vy: v * (0.3 + Math.random() * 0.7), vz: Math.sin(a) * v },
      });
    }
  }

  puff(
    x: number,
    y: number,
    z: number,
    n: number,
    color: string,
    size = 0.4,
    out = 0.8,
    up = 0.6,
    long = 0.7,
  ) {
    for (let i = 0; i < (this.low ? n / 2 : n); i++) {
      const a = Math.random() * Math.PI * 2;
      const v = out * (0.3 + Math.random() * 0.8);
      this.spawn({
        ...{
          look: 'puff',
          x: x + Math.cos(a) * 0.1,
          y,
          z: z + Math.sin(a) * 0.1,
          color,
          add: 0,
          alpha: 0.75,
        },
        ...{
          from: size * (0.4 + Math.random() * 0.3),
          to: size * (1 + Math.random() * 0.7),
          drag: 2.5,
        },
        ...{
          long: long * (0.7 + Math.random() * 0.6),
          vx: Math.cos(a) * v,
          vy: up * (0.3 + Math.random()),
          vz: Math.sin(a) * v,
        },
      });
    }
  }

  /** Lumps of earth, wood or shell that fall back down. */
  lumps(x: number, y: number, z: number, n: number, color: string, speed = 2.5, size = 0.1) {
    for (let i = 0; i < (this.low ? n / 2 : n); i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.3 + Math.random() * 0.8);
      this.spawn({
        ...{
          look: 'hard',
          x,
          y,
          z,
          color,
          add: 0,
          from: size * (0.6 + Math.random() * 0.7),
          to: size * 0.4,
        },
        ...{ long: 0.5 + Math.random() * 0.5, fall: 11, lands: true },
        ...{ vx: Math.cos(a) * v, vy: v * (0.8 + Math.random() * 0.8), vz: Math.sin(a) * v },
      });
    }
  }

  flash(x: number, y: number, z: number, size: number, color: string, long = 0.14) {
    this.spawn({ look: 'soft', x, y, z, from: size, to: size * 1.3, color, add: 1, long });
  }

  ring(x: number, z: number, size: number, color: string, long = 0.4, add = 0.7) {
    this.spawn({ look: 'flatring', x, y: 0.12, z, from: size * 0.3, to: size, color, add, long });
  }

  flame(x: number, y: number, z: number, size: number, up = 1.4, vx = 0, vz = 0) {
    this.spawn({
      ...{
        look: 'soft',
        x,
        y,
        z,
        from: size,
        to: size * 0.35,
        color: '#ffc14a',
        fade: '#e8301a',
        add: 0.85,
      },
      ...{
        long: 0.32 + Math.random() * 0.25,
        vx: vx + (Math.random() - 0.5) * 0.5,
        vy: up,
        vz: vz + (Math.random() - 0.5) * 0.5,
      },
    });
  }

  /** Lightning along places, jagged, for a moment. */
  bolt(path: readonly { x: number; y: number; z: number }[]) {
    for (let i = 0; i + 1 < path.length; i++) {
      const [a, b] = [path[i], path[i + 1]] as [
        { x: number; y: number; z: number },
        { x: number; y: number; z: number },
      ];
      const long = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      const parts = Math.max(2, Math.min(9, Math.ceil(long / 0.55)));
      for (let twin = 0; twin < 2; twin++) {
        let from = a;
        for (let j = 1; j <= parts; j++) {
          const k = j / parts;
          const off = j === parts ? 0 : 0.36;
          const to = {
            x: a.x + (b.x - a.x) * k + (Math.random() - 0.5) * off,
            y: a.y + (b.y - a.y) * k + (Math.random() - 0.5) * off,
            z: a.z + (b.z - a.z) * k + (Math.random() - 0.5) * off,
          };
          this.beam(from, to, twin ? 0.06 : 0.16, twin ? '#ffffff' : '#6fb8ff', 0.16);
          from = to;
        }
      }
    }
  }

  beam(
    a: { x: number; y: number; z: number },
    b: { x: number; y: number; z: number },
    size: number,
    color: string,
    long: number,
  ) {
    this.beams.push({ a, b, size, color: tint(color), long, age: 0 });
  }
  private beams: {
    a: { x: number; y: number; z: number };
    b: { x: number; y: number; z: number };
    size: number;
    color: Color;
    long: number;
    age: number;
  }[] = [];
  drawBeams(dt: number) {
    this.beams = this.beams.filter((beam) => {
      beam.age += dt;
      const k = beam.age / beam.long;
      if (k >= 1) return false;
      const { a, b } = beam;
      const way = [b.x - a.x, b.y - a.y, b.z - a.z] as const;
      const middle = [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2] as const;
      this.put('line', ...middle, beam.size, beam.color, (1 - k) * 0.9, 1, 0, way);
      return true;
    });
  }
}
const mixed = new Color();
