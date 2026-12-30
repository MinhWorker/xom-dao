/**
 * The ground: a skin of little squares that rises into ramparts and mounds and sinks into trenches where the player
 * digs, with one sheet of water below it that shows wherever it is deep enough.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  DataTexture,
  type IUniform,
  LinearFilter,
  Mesh,
  MeshLambertMaterial,
  PlaneGeometry,
  RepeatWrapping,
  RGBAFormat,
  ShaderMaterial,
  Vector4,
} from 'three';
import type { LandId } from '../server/game/content.js';
import { H, W } from '../server/game/model.js';
import type { Look } from './looks.js';
import { hash } from './model.js';
import { ease } from './motion.js';

/** Where the lines of the skin run: close together where the player builds. */
function lines(from: number, to: number, inner: number, outer: number): number[] {
  const all: number[] = [];
  for (let v = from - 13; v < from; v += 1.3) all.push(v);
  for (let v = from; v < to; v += 0.25) all.push(v);
  for (let v = to; v <= to + 13; v += 1.3) all.push(v);
  return all.filter((v) => v >= inner && v <= outer);
}
const XS = lines(3, 23, -12, 38);
const ZS = lines(-1, H + 1, -14, 26);

export const WATER_Y = -0.2;
const RISE = { luy: 0.62, go: 0.62, hao: -0.62, dau: -0.15, chong: -0.05 } as const;
/** The most lights that shine on the ground at once. */
export const LAMPS = 10;

const smooth = (t: number) => t * t * (3 - 2 * t);

export function noiseTexture(): DataTexture {
  const side = 128;
  const data = new Uint8Array(side * side * 4);
  const wave = (x: number, y: number, cells: number, seed: number) => {
    const [fx, fy] = [(x / side) * cells, (y / side) * cells];
    const [ix, iy] = [Math.floor(fx), Math.floor(fy)];
    const [u, v] = [smooth(fx - ix), smooth(fy - iy)];
    const at = (a: number, b: number) => hash((ix + a) % cells, (iy + b) % cells, seed);
    return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
  };
  for (let y = 0; y < side; y++)
    for (let x = 0; x < side; x++)
      for (let c = 0; c < 4; c++) {
        const cells = [4, 8, 16, 32][c] as number;
        const v =
          wave(x, y, cells, c) * 0.55 +
          wave(x, y, cells * 2, c + 9) * 0.3 +
          wave(x, y, Math.min(128, cells * 4), c + 5) * 0.15;
        data[(y * side + x) * 4 + c] = v * 255;
      }
  const texture = new DataTexture(data, side, side, RGBAFormat);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}

export interface Shine {
  /** x, z, how far and how strong, for each lamp. */
  lamps: IUniform<Vector4[]>;
  time: IUniform<number>;
  dark: IUniform<number>;
}

export class Ground {
  readonly mesh: Mesh<BufferGeometry, MeshLambertMaterial>;
  readonly water: Mesh<PlaneGeometry, ShaderMaterial>;
  /** How far each cell has risen or sunk so far, by kind, and what it should come to. */
  private now: Record<LandId, Float32Array>;
  private goal: Record<LandId, Uint8Array>;
  /** Cells still moving. */
  private moving = new Set<number>();
  private readonly tints: Record<string, IUniform<Color | number>> = {};
  /** Whether the shadows need drawing again. */
  changed = true;

  constructor(noise: DataTexture, shine: Shine) {
    const cells = () => new Float32Array((W + 2) * (H + 2));
    this.now = { luy: cells(), go: cells(), hao: cells(), dau: cells(), chong: cells() };
    const goals = () => new Uint8Array((W + 2) * (H + 2));
    this.goal = { luy: goals(), go: goals(), hao: goals(), dau: goals(), chong: goals() };
    const shape = new BufferGeometry();
    const n = XS.length * ZS.length;
    shape.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3));
    shape.setAttribute('normal', new BufferAttribute(new Float32Array(n * 3), 3));
    shape.setAttribute('aSoil', new BufferAttribute(new Float32Array(n * 3), 3));
    const faces: number[] = [];
    for (let j = 0; j + 1 < ZS.length; j++)
      for (let i = 0; i + 1 < XS.length; i++) {
        const a = j * XS.length + i;
        faces.push(a, a + XS.length, a + 1, a + 1, a + XS.length, a + XS.length + 1);
      }
    shape.setIndex(faces);
    for (const name of ['light', 'deep', 'bare', 'earth', 'dug'])
      this.tints[name] = { value: new Color() };
    this.tints.rows = { value: 0 };
    const material = new MeshLambertMaterial();
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.tints, shine, { noise: { value: noise } });
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          '#include <common>\nattribute vec3 aSoil; varying vec3 vSoil; varying vec3 vSpot;',
        )
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nvSoil = aSoil; vSpot = position;',
        );
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          varying vec3 vSoil; varying vec3 vSpot; uniform sampler2D noise; uniform float rows; uniform float dark;
          uniform vec3 light, deep, bare, earth, dug; uniform vec4 lamps[${LAMPS}];`,
        )
        .replace(
          '#include <color_fragment>',
          `vec4 big = texture2D(noise, vSpot.xz * .031); vec4 fine = texture2D(noise, vSpot.xz * .27);
          vec3 turf = mix(light, deep, smoothstep(.36, .62, big.r * .7 + fine.g * .3));
          turf = mix(turf, bare, smoothstep(.55, .72, big.b * .72 + fine.b * .28));
          turf *= .86 + fine.a * .3;
          float line = sin(vSpot.z * 12.566 + fine.r * 2.) * .5 + .5;
          turf = mix(turf, mix(turf * .8, bare, line), rows * .3 * smoothstep(.4, .55, big.g));
          vec3 clay = earth * (.74 + fine.b * .5) * (1. - .14 * smoothstep(.45, .55, fract(vSpot.y * 5. + fine.r * .6)));
          vec3 pit = dug * (.7 + fine.g * .6);
          vec3 soil = mix(turf, clay, smoothstep(.12, .5, vSoil.x + (fine.a - .5) * .5));
          soil = mix(soil, pit, smoothstep(.12, .45, vSoil.y + (fine.r - .5) * .4));
          soil = mix(soil, vec3(.05, .035, .05) + fine.g * .05, smoothstep(.42, .8, vSoil.z));
          diffuseColor.rgb = mix(soil, vec3(.3, .42, .62) * dot(soil, vec3(.4, .5, .3)), dark * .38);`,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `float warm = 0.;
          for (int i = 0; i < ${LAMPS}; i++) {
            float far = length(vSpot.xz - lamps[i].xy) / max(lamps[i].z, .01);
            warm += lamps[i].w * pow(max(0., 1. - far), 2.);
          }
          totalEmissiveRadiance += diffuseColor.rgb * vec3(1.25, .72, .32) * warm * (.25 + dark);`,
        );
    };
    this.mesh = new Mesh(shape, material);
    this.mesh.receiveShadow = true;
    this.mesh.castShadow = true;
    this.mesh.frustumCulled = false;
    this.water = new Mesh(
      new PlaneGeometry(W + 6, H + 28).rotateX(-Math.PI / 2).translate(W / 2 + 3, WATER_Y, H / 2),
      new ShaderMaterial({
        uniforms: {
          ...{
            tone: { value: new Color() },
            noise: { value: noise },
            sheen: { value: new Color() },
          },
          ...shine,
        },
        vertexShader: `varying vec3 spot; void main() { spot = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `varying vec3 spot; uniform sampler2D noise; uniform float time, dark; uniform vec3 tone, sheen;
          uniform vec4 lamps[${LAMPS}];
          void main() {
            vec2 p = spot.xz;
            float a = texture2D(noise, p * .11 + vec2(time * .012, time * .02)).g;
            float b = texture2D(noise, p * .16 - vec2(time * .02, time * .009)).b;
            float crest = smoothstep(.045, .0, abs(a - b)) * smoothstep(.35, .6, texture2D(noise, p * .05 + time * .004).r);
            vec3 c = tone * mix(.62 + a * .5, .2 + a * .16, dark);
            c += sheen * crest * mix(.3, .22, dark);
            float warm = 0.;
            for (int i = 0; i < ${LAMPS}; i++) warm += lamps[i].w * pow(max(0., 1. - length(p - lamps[i].xy) / max(lamps[i].z, .01)), 2.);
            c += vec3(1., .55, .2) * warm * (.08 + crest * .5) * dark;
            gl_FragColor = vec4(c, 1.);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.water.frustumCulled = false;
  }

  dress(look: Look) {
    const { light, deep, bare, earth, dug, rows } = this.tints as Record<string, IUniform<Color>>;
    light?.value.set(look.grass[0]);
    deep?.value.set(look.grass[1]);
    bare?.value.set(look.grass[2]);
    earth?.value.set(look.earth);
    dug?.value.set(look.dug);
    (rows as unknown as IUniform<number>).value = look.rows;
    (this.water.material.uniforms.tone as IUniform<Color>).value.set(look.water);
    (this.water.material.uniforms.sheen as IUniform<Color>).value.set(look.moon);
  }

  /** What each cell should be. `at once`: with no digging to be seen. */
  set(kinds: ReadonlyMap<number, LandId>, water: ReadonlySet<number>, atOnce: boolean) {
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) {
        const at = y * W + x;
        const slot = (y + 1) * (W + 2) + x + 1;
        for (const kind of Object.keys(this.goal) as LandId[]) {
          const on = kinds.get(at) === kind || (kind === 'hao' && water.has(at)) ? 1 : 0;
          if (this.goal[kind][slot] === on && !atOnce) continue;
          this.goal[kind][slot] = on;
          if (atOnce) this.now[kind][slot] = on;
          else this.moving.add(slot);
        }
      }
    if (!atOnce) return;
    // Water goes on past the edge of the field.
    for (const slot of [0, H + 1])
      for (let x = 0; x < W + 2; x++)
        for (const list of [this.now.hao, this.goal.hao])
          list[slot * (W + 2) + x] = list[(slot ? H : 1) * (W + 2) + x] as number;
    this.moving.clear();
    this.sculpt(0, XS.length, 0, ZS.length);
  }

  /** Digs on; false once all is as it should be. */
  step(dt: number): boolean {
    if (!this.moving.size) return false;
    let [left, right, top, bottom] = [W, 0, H, 0];
    for (const slot of this.moving) {
      const x = (slot % (W + 2)) - 1;
      const y = Math.floor(slot / (W + 2)) - 1;
      [left, right, top, bottom] = [
        Math.min(left, x),
        Math.max(right, x),
        Math.min(top, y),
        Math.max(bottom, y),
      ];
      let still = true;
      for (const kind of Object.keys(this.goal) as LandId[]) {
        const goal = this.goal[kind][slot] as number;
        const next = ease(this.now[kind][slot] as number, goal, dt, 9);
        this.now[kind][slot] = Math.abs(next - goal) < 0.01 ? goal : next;
        if (this.now[kind][slot] !== goal) still = false;
      }
      if (still) this.moving.delete(slot);
    }
    const index = (list: number[], v: number) => {
      const i = list.findIndex((it) => it >= v);
      return i < 0 ? list.length : i;
    };
    this.sculpt(
      index(XS, left - 1),
      index(XS, right + 2.3),
      index(ZS, top - 1),
      index(ZS, bottom + 2.3),
    );
    return true;
  }

  private cover(kind: LandId, x: number, z: number): number {
    // Between the middles of four cells; 1 on a cell of its own, and one body where they touch.
    const fx = Math.max(0, Math.min(W + 0.999, x + 0.5));
    const fz = Math.max(0, Math.min(H + 0.999, z + 0.5));
    const [ix, iz] = [Math.floor(fx), Math.floor(fz)];
    const [u, v] = [fx - ix, fz - iz];
    const list = this.now[kind];
    const at = (a: number, b: number) => list[(iz + b) * (W + 2) + ix + a] ?? 0;
    const k =
      (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
    const t = Math.max(0, Math.min(1, (k - 0.24) / 0.42));
    return smooth(t);
  }

  heightAt(x: number, z: number): number {
    const out = Math.max(0, x - W + 0.5, -z - 0.5, z - H - 0.5);
    let y =
      (hash(Math.round(x * 4), Math.round(z * 4)) - 0.5) * 0.045 + Math.min(1.4, out * out * 0.035);
    for (const kind of ['luy', 'go', 'hao', 'dau', 'chong'] as const) {
      const c = this.cover(kind, x, z);
      if (c)
        y =
          y * (1 - c) +
          (RISE[kind] +
            (kind === 'luy' ? (hash(Math.round(x * 4), Math.round(z * 4), 3) - 0.5) * 0.09 : 0)) *
            c;
    }
    return y;
  }

  private sculpt(i0: number, i1: number, j0: number, j1: number) {
    const { geometry } = this.mesh;
    const place = geometry.getAttribute('position') as BufferAttribute;
    const facing = geometry.getAttribute('normal') as BufferAttribute;
    const soil = geometry.getAttribute('aSoil') as BufferAttribute;
    for (let j = j0; j < j1; j++)
      for (let i = i0; i < i1; i++) {
        const n = j * XS.length + i;
        const [x, z] = [XS[i] as number, ZS[j] as number];
        place.setXYZ(n, x, this.heightAt(x, z), z);
        const oil = this.cover('dau', x, z);
        soil.setXYZ(
          n,
          Math.max(
            this.cover('luy', x, z),
            this.cover('go', x, z) * 0.85,
            this.cover('chong', x, z) * 0.3,
          ),
          Math.max(this.cover('hao', x, z), oil, this.cover('chong', x, z) * 0.32),
          oil,
        );
      }
    for (let j = Math.max(0, j0 - 1); j < Math.min(ZS.length, j1 + 1); j++)
      for (let i = Math.max(0, i0 - 1); i < Math.min(XS.length, i1 + 1); i++) {
        const [l, r] = [Math.max(0, i - 1), Math.min(XS.length - 1, i + 1)];
        const [t, b] = [Math.max(0, j - 1), Math.min(ZS.length - 1, j + 1)];
        const dx =
          (place.getY(j * XS.length + r) - place.getY(j * XS.length + l)) /
          ((XS[r] as number) - (XS[l] as number));
        const dz =
          (place.getY(b * XS.length + i) - place.getY(t * XS.length + i)) /
          ((ZS[b] as number) - (ZS[t] as number));
        const long = Math.hypot(dx, 1, dz);
        facing.setXYZ(j * XS.length + i, -dx / long, 1 / long, -dz / long);
      }
    for (const list of [place, facing, soil]) list.needsUpdate = true;
    this.changed = true;
  }
}
