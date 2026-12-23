/** Everything of light laid on the board (glows, rings, landing spots, pillars, arrows) as one
 * instanced draw call, and the still picture that lies behind the moving things. */
import {
  AddEquation,
  CustomBlending,
  DoubleSide,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  PlaneGeometry,
  ShaderMaterial,
  type Texture,
  Vector2,
} from 'three';
import { lightOf } from './colors.js';

const MOST = 160;
const KINDS = { glow: 0, ring: 1, spot: 2, pillar: 3, arrow: 4 } as const;

export interface Mark {
  kind: keyof typeof KINDS;
  x: number;
  y: number;
  z: number;
  /** Half its width and depth (a pillar's height); a ring's or spot's radius is `w`. */
  w: number;
  h?: number;
  /** A glow's rounded corners, or how thick a ring is. */
  round?: number;
  soft?: number;
  turn?: number;
  color: string;
  power: number;
  /** How much of what is under it it hides, 0 to 1. */
  cover?: number;
}

export class Marks {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly place: InstancedBufferAttribute;
  private readonly size: InstancedBufferAttribute;
  private readonly ink: InstancedBufferAttribute;
  private readonly kind: InstancedBufferAttribute;
  private n = 0;

  constructor() {
    const geometry = new InstancedBufferGeometry();
    const plane = new PlaneGeometry(2, 2);
    geometry.setIndex(plane.getIndex());
    geometry.setAttribute('position', plane.getAttribute('position'));
    const add = (name: string, size: number) => {
      const a = new InstancedBufferAttribute(new Float32Array(MOST * size), size);
      a.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, a);
      return a;
    };
    this.place = add('place', 4);
    this.size = add('size', 4);
    this.ink = add('ink', 4);
    this.kind = add('kind', 1);
    geometry.instanceCount = 0;
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        vertexShader: `
          attribute vec4 place;
          attribute vec4 size;
          attribute vec4 ink;
          attribute float kind;
          varying vec2 vAt;
          varying vec4 vSize;
          varying vec4 vInk;
          varying float vKind;
          void main() {
            vSize = size;
            vInk = ink;
            vKind = kind;
            vAt = position.xy * (size.xy + size.w);
            vec3 at = place.xyz;
            if (kind > 2.5) {
              // Upright, facing the camera.
              vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
              vec3 up = kind < 3.5
                ? vec3(0.0, 1.0, 0.0)
                : vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
              at += right * vAt.x + up * (kind < 3.5 ? vAt.y + size.y : vAt.y);
            } else {
              float c = cos(place.w);
              float s = sin(place.w);
              at += vec3(c * vAt.x + s * vAt.y, 0.0, c * vAt.y - s * vAt.x);
            }
            gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
          }`,
        fragmentShader: `
          varying vec2 vAt;
          varying vec4 vSize;
          varying vec4 vInk;
          varying float vKind;
          void main() {
            float a;
            if (vKind < 0.5) {
              vec2 q = abs(vAt) - vSize.xy + vSize.z;
              float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - vSize.z;
              a = smoothstep(vSize.w, -vSize.w, d);
              a *= a;
            } else if (vKind < 2.5) {
              float r = length(vAt);
              float d = abs(r - vSize.x) - vSize.z;
              a = smoothstep(vSize.w, 0.0, d);
              if (vKind > 1.5) {
                // Four arcs round a bright middle.
                float arc = abs(fract(atan(vAt.y, vAt.x) / 1.5707963) - 0.5);
                a *= smoothstep(0.4, 0.34, arc);
                a = max(a, 0.75 * smoothstep(vSize.x * 0.42, vSize.x * 0.3, r));
              }
            } else if (vKind < 3.5) {
              float high = clamp((vAt.y + vSize.y) / (2.0 * vSize.y), 0.0, 1.0);
              float across = 1.0 - smoothstep(0.0, 1.0, abs(vAt.x) / (vSize.x + vSize.w));
              a = across * (0.55 + 0.45 * across) * pow(1.0 - high, 1.3) * smoothstep(0.0, 0.03, high);
            } else {
              // A chevron pointing down.
              vec2 q = vec2(abs(vAt.x), vAt.y);
              float d = abs(q.y - q.x * 0.85 + vSize.x * 0.45) * 0.76 - vSize.z;
              a = smoothstep(vSize.w, 0.0, max(d, q.x - vSize.x));
            }
            if (a < 0.003) discard;
            gl_FragColor = vInk * a;
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 4;
  }

  start() {
    this.n = 0;
  }

  add(m: Mark) {
    if (this.n >= MOST || m.power <= 0.003) return;
    const [r, g, b] = lightOf(m.color);
    const i = this.n++;
    this.place.setXYZW(i, m.x, m.y, m.z, m.turn ?? 0);
    this.size.setXYZW(i, m.w, m.h ?? m.w, m.round ?? 0.06, m.soft ?? 0.05);
    this.ink.setXYZW(i, r * m.power, g * m.power, b * m.power, (m.cover ?? 0) * m.power);
    this.kind.setX(i, KINDS[m.kind]);
  }

  finish() {
    this.mesh.geometry.instanceCount = this.n;
    for (const a of [this.place, this.size, this.ink, this.kind]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * a.itemSize);
      a.needsUpdate = true;
    }
  }
}

/** The picture of all that stands still, behind the rest and moved with the view. */
export const stillMaterial = () =>
  new ShaderMaterial({
    depthWrite: false,
    uniforms: {
      map: { value: null as Texture | null },
      zoom: { value: 1 },
      shift: { value: new Vector2() },
    },
    vertexShader: `
      uniform float zoom;
      uniform vec2 shift;
      varying vec2 vUv;
      void main() {
        vUv = (position.xy - shift) / zoom * 0.5 + 0.5;
        gl_Position = vec4(position.xy, 1.0, 1.0);
      }`,
    fragmentShader: `
      uniform sampler2D map;
      varying vec2 vUv;
      void main() { gl_FragColor = vec4(texture2D(map, vUv).rgb, 1.0); }`,
  });

/** The room's dark corners, over the still picture only. */
export const cornersMaterial = () =>
  new ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying vec2 vAt;
      void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `
      varying vec2 vAt;
      void main() {
        float d = length(vAt * vec2(0.8, 0.86));
        gl_FragColor = vec4(0.06, 0.015, 0.02, smoothstep(0.6, 1.25, d) * 0.7);
      }`,
  });
