/**
 * Everything flat on the water or facing the camera (foam, rings, oil, life rings, aims, radar,
 * letters, flames) as instanced quads: one draw call under the ships and one over them.
 */
import {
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
} from 'three';
import { GLYPHS } from './art.js';
import { LIGHT, linear, shared } from './light.js';

const MOST = 420;
const KINDS = {
  ring: 0,
  hull: 1,
  glow: 2,
  oil: 3,
  buoy: 4,
  aim: 5,
  dash: 6,
  sweep: 7,
  glyph: 8,
  disc: 9,
  flame: 10,
} as const;

export interface Mark {
  kind: keyof typeof KINDS;
  x: number;
  y?: number;
  z: number;
  /** Half its width, and half its depth (the same when left out). */
  w: number;
  h?: number;
  turn?: number;
  /** A ring's thickness, a glyph's place in the sheet, an aim's opening, a flame's own beat. */
  extra?: number;
  color: string;
  power: number;
  /** How much of what is under it it hides: 0 for light, 1 for paint. */
  cover?: number;
}

const colors = new Map<string, [number, number, number]>();
const inked = (hex: string) => {
  const known = colors.get(hex);
  if (known) return known;
  const made = linear(hex);
  colors.set(hex, made);
  return made;
};

export class Marks {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly place: InstancedBufferAttribute;
  private readonly size: InstancedBufferAttribute;
  private readonly ink: InstancedBufferAttribute;
  private n = 0;

  constructor(glyphs: Texture, order: number) {
    const geometry = new InstancedBufferGeometry();
    const plane = new PlaneGeometry(2, 2);
    geometry.setIndex(plane.getIndex());
    geometry.setAttribute('position', plane.getAttribute('position'));
    const add = (name: string) => {
      const a = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
      a.setUsage(DynamicDrawUsage);
      geometry.setAttribute(name, a);
      return a;
    };
    this.place = add('place');
    this.size = add('size');
    this.ink = add('ink');
    geometry.instanceCount = 0;
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        side: DoubleSide,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        uniforms: { ...shared, uGlyphs: { value: glyphs } },
        vertexShader: /* glsl */ `
          attribute vec4 place;
          attribute vec4 size;
          attribute vec4 ink;
          varying vec2 vOn;
          varying vec3 vAt;
          varying vec4 vSize;
          varying vec4 vInk;
          void main() {
            vSize = size;
            vInk = ink;
            vOn = position.xy * size.xy * (size.w < 1.5 ? 1.25 : 1.0);
            vec3 at = place.xyz;
            if (size.w > 9.5) {
              vec3 right = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
              vec3 up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
              at += right * vOn.x + up * (vOn.y + size.y * 0.8);
            } else {
              float c = cos(place.w);
              float s = sin(place.w);
              at += vec3(c * vOn.x - s * vOn.y, 0.0, -s * vOn.x - c * vOn.y);
            }
            vAt = at;
            gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${LIGHT}
          uniform sampler2D uGlyphs;
          varying vec2 vOn;
          varying vec3 vAt;
          varying vec4 vSize;
          varying vec4 vInk;
          float box(vec2 p, vec2 half_, float round_) {
            vec2 q = abs(p) - half_ + round_;
            return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - round_;
          }
          void main() {
            float kind = vSize.w;
            vec2 p = vOn;
            float r = length(p);
            float px = fwidth(r) + 1e-4;
            vec4 col = vInk;
            float a = 0.0;
            if (kind < 0.5) {
              // A ring of foam, torn by the noise.
              float torn = texture2D(uNoise, vAt.xz * 0.45 + uTime * 0.03).b;
              float d = abs(r - vSize.x + (torn - 0.5) * 0.12) - vSize.z;
              a = smoothstep(vSize.z * 0.9 + px, 0.0, d) * (0.45 + torn * 0.8);
            } else if (kind < 1.5) {
              // White water along a hull, that slides aft.
              float torn = texture2D(uNoise, vec2(p.x * 0.35 + uTime * 0.045, p.y * 0.8)).b;
              float pinch = smoothstep(0.35, 1.0, p.x / vSize.x);
              float d = box(p, vec2(vSize.x, vSize.y * (1.0 - pinch * 0.62)), vSize.y * 0.5);
              a = smoothstep(0.17, 0.0, d + torn * 0.13) * smoothstep(-0.2, -0.02, d) * (0.3 + torn);
            } else if (kind < 2.5) {
              a = pow(max(0.0, 1.0 - r / vSize.x), 1.8);
            } else if (kind < 3.5) {
              float torn = texture2D(uNoise, vAt.xz * 0.31).b;
              a = smoothstep(vSize.x, vSize.x * 0.35, r + (torn - 0.5) * vSize.x * 1.1);
            } else if (kind < 4.5) {
              // A life ring: white, four red bands, lit from the upper left, with its own shadow.
              float tube = vSize.x * 0.27;
              float mid = vSize.x * 0.62;
              float d = abs(r - mid) - tube;
              float across = clamp((r - mid) / tube, -1.0, 1.0);
              vec2 out_ = p / max(r, 0.001);
              vec3 n = vec3(out_.x * across, sqrt(1.0 - across * across), -out_.y * across);
              float band = smoothstep(0.46, 0.4, abs(fract(atan(p.y, p.x) / 1.5707963 + 0.5) - 0.5) * 2.0);
              vec3 body = mix(vec3(0.95, 0.94, 0.88), vec3(0.8, 0.07, 0.045), band);
              float ringed = smoothstep(px, 0.0, d);
              float fall = abs(length(p - vec2(0.05, -0.05)) - mid) - tube;
              float shade = smoothstep(0.05, -0.02, fall) * 0.4;
              col = vec4(body * (0.35 + 0.85 * max(dot(n, uSun), 0.0)) * ringed, max(ringed, shade)) * vInk.a;
              a = 1.0;
            } else if (kind < 5.5) {
              // Four corners closing round a cell, with a dot.
              float s = vSize.x * (0.86 + vSize.z * 0.5);
              float d = abs(box(p, vec2(s), 0.12 * vSize.x)) - 0.034;
              vec2 q = abs(p);
              float open_ = smoothstep(s * 0.42, s * 0.42 + px, min(q.x, q.y));
              a = max(smoothstep(px, 0.0, d) * open_, smoothstep(px, 0.0, r - 0.05));
            } else if (kind < 6.5) {
              float d = abs(box(p, vSize.xy * 0.955, 0.16)) - 0.028;
              float along = abs(p.x) / vSize.x > abs(p.y) / vSize.y ? p.y : p.x;
              float gap = abs(fract(along * 2.2) - 0.5) * 2.0;
              a = smoothstep(px, 0.0, d) * smoothstep(0.34, 0.42, gap);
            } else if (kind < 7.5) {
              // A radar's beam with its afterglow, and its range rings.
              float turn = atan(p.y, p.x) + vSize.z;
              float tail = pow(1.0 - fract(turn / 6.2831853), 5.0);
              float rings = smoothstep(px * 1.5, 0.0, abs(fract(r * 1.5) - 0.5) / 1.5 - 0.005);
              a = (tail * 0.7 + rings * 0.4 + 0.1) * smoothstep(vSize.x, vSize.x - 0.05, r);
            } else if (kind < 8.5) {
              vec2 at = p / vSize.xy * vec2(0.5, 0.5) + 0.5;
              vec2 sheet = vec2(${GLYPHS.cols}.0, ${GLYPHS.rows}.0);
              float at_ = floor(vSize.z + 0.5);
              vec2 cell = vec2(mod(at_, sheet.x), sheet.y - 1.0 - floor(at_ / sheet.x + 0.01));
              a = texture2D(uGlyphs, (cell + clamp(at, 0.02, 0.98)) / sheet).a;
            } else if (kind < 9.5) {
              a = smoothstep(px, 0.0, r - vSize.x + px);
            } else {
              // A flame: a drop of light licked upwards by the noise.
              float high = p.y / vSize.y * 0.5 + 0.5;
              float beat = uTime * 1.5 + vSize.z * 7.3;
              float lick = texture2D(uNoise, vec2(p.x * 0.5 + vSize.z * 0.37, high * 0.32 - beat * 0.42)).b - 0.5;
              float side = abs(p.x / vSize.x + lick * 1.7 * high);
              float body = 1.0 - smoothstep(0.0, 1.0, side / max(0.02, pow(1.0 - high, 0.8) * 1.05 * sqrt(clamp(high * 3.4 + 0.05, 0.0, 1.0))));
              float hot = smoothstep(0.0, 0.9, body * (1.35 - high) + lick * 0.4);
              vec3 fire = mix(vec3(0.72, 0.07, 0.01), vec3(1.0, 0.44, 0.05), smoothstep(0.1, 0.45, hot));
              fire = mix(fire, vec3(1.0, 0.92, 0.55), smoothstep(0.5, 0.95, hot));
              float seen = smoothstep(0.03, 0.3, hot) * vInk.a;
              col = vec4(fire * seen, seen * 0.75);
              a = 1.0;
            }
            if (a < 0.003) discard;
            col *= a;
            if (kind < 1.5 || (kind > 2.5 && kind < 4.5)) col.rgb = mooded(col.rgb, vAt);
            else col.rgb *= 1.0 - uDim * 0.25;
            float whole = max(col.a, 0.001);
            if (col.a > 0.02) {
              gl_FragColor = vec4(col.rgb / whole, 1.0);
              #include <colorspace_fragment>
              gl_FragColor = vec4(gl_FragColor.rgb * whole, col.a);
            } else {
              gl_FragColor = vec4(col.rgb, 0.0);
              #include <colorspace_fragment>
              gl_FragColor.a = 0.0;
            }
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = order;
  }

  start() {
    this.n = 0;
  }

  add(m: Mark) {
    if (this.n >= MOST || m.power <= 0.003) return;
    const [r, g, b] = inked(m.color);
    const i = this.n++;
    this.place.setXYZW(i, m.x, m.y ?? 0, m.z, m.turn ?? 0);
    this.size.setXYZW(i, m.w, m.h ?? m.w, m.extra ?? 0.06, KINDS[m.kind]);
    this.ink.setXYZW(i, r * m.power, g * m.power, b * m.power, (m.cover ?? 1) * m.power);
  }

  finish() {
    this.mesh.geometry.instanceCount = this.n;
    for (const a of [this.place, this.size, this.ink]) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, this.n * 4);
      a.needsUpdate = true;
    }
  }
}
