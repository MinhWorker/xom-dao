/**
 * Both seas' charts as one draw call: the grid, its frame, the lit cells and the fog over water
 * nobody has looked at yet. What each cell shows is one texel, so a change uploads 800 bytes.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CustomBlending,
  DataTexture,
  LinearFilter,
  Mesh,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  Vector3,
  Vector4,
} from 'three';
import { SIZE } from '../server/game/model.js';
import { glsl, LIGHT, shared } from './light.js';

/** World units round the grid for the letters and numbers, and a sea's side with them. */
export const MARGIN = 0.8;
export const SPAN = SIZE + MARGIN * 2;
/** How far the drawn frame reaches out of the grid. */
const RIM = 0.24;

/** The four things a cell can show, each 0 to 1. */
const LAYERS = { fog: 0, good: 1, bad: 2, clear: 3 } as const;
export type Layer = keyof typeof LAYERS;

export class Charts {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  /** The cell aimed at: column, row, sea (0 home, 1 enemy) and how strongly its lines light. */
  readonly aim = new Vector4(-1, -1, 0, 0);
  /** The colour of each sea's frame. */
  readonly rims = [new Vector3(), new Vector3()] as const;
  /** Whether any fog is left over each sea: a clear one costs far less to draw. */
  readonly foggy = [0, 0];
  private readonly data = new Uint8Array(SIZE * 2 * SIZE * 4);
  private readonly texture = new DataTexture(this.data, SIZE * 2, SIZE);

  /** `centres`: the middle of each sea (x), home first. */
  constructor(centres: readonly [number, number]) {
    this.texture.magFilter = LinearFilter;
    this.texture.minFilter = LinearFilter;
    const place: number[] = [];
    const cell: number[] = [];
    const index: number[] = [];
    for (const [side, x] of centres.entries()) {
      const h = SIZE / 2 + RIM;
      for (const [i, j] of [
        [-h, -h],
        [h, -h],
        [h, h],
        [-h, h],
      ] as const) {
        place.push(x + i, 0, j);
        cell.push(i + SIZE / 2, j + SIZE / 2, side);
      }
      const o = side * 4;
      index.push(o, o + 2, o + 1, o, o + 3, o + 2);
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(place), 3));
    geometry.setAttribute('cell', new BufferAttribute(new Float32Array(cell), 3));
    geometry.setIndex(index);
    this.mesh = new Mesh(
      geometry,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: CustomBlending,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
        uniforms: {
          ...shared,
          uCells: { value: this.texture },
          uAim: { value: this.aim },
          uRims: { value: this.rims },
          uFoggy: { value: this.foggy },
        },
        vertexShader: /* glsl */ `
          attribute vec3 cell;
          varying vec3 vCell;
          varying vec3 vAt;
          void main() {
            vCell = cell;
            vAt = position;
            gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          ${LIGHT}
          uniform sampler2D uCells;
          uniform vec4 uAim;
          uniform vec3 uRims[2];
          uniform float uFoggy[2];
          varying vec3 vCell;
          varying vec3 vAt;
          vec4 cellAt(vec2 c) {
            c = clamp(c, 0.5, ${SIZE.toFixed(1)} - 0.5);
            return texture2D(uCells, (c + vec2(vCell.z * ${SIZE.toFixed(1)}, 0.0)) / vec2(${(SIZE * 2).toFixed(1)}, ${SIZE.toFixed(1)}));
          }
          void lay(inout vec4 under, vec3 c, float a) {
            under = vec4(mix(under.rgb, c, a), 1.0 - (1.0 - under.a) * (1.0 - a));
          }
          void main() {
            vec2 c = vCell.xy;
            vec2 px = fwidth(c);
            float out_ = max(max(-c.x, c.x - ${SIZE.toFixed(1)}), max(-c.y, c.y - ${SIZE.toFixed(1)}));
            float inside = 1.0 - smoothstep(0.0, px.x, out_);
            vec4 sum = vec4(0.0);
            vec2 tile = floor(clamp(c, 0.0, 9.999));
            vec4 cell = cellAt(tile + 0.5);
            vec3 rim = vCell.z < 0.5 ? uRims[0] : uRims[1];
            lay(sum, ${glsl('#062a45')}, inside * (0.16 + 0.07 * mod(tile.x + tile.y, 2.0)));

            // Fog hangs over the cells nobody has seen into, with ragged edges, and shades its lee.
            float fog = 0.0;
            if ((vCell.z < 0.5 ? uFoggy[0] : uFoggy[1]) > 0.5) {
              vec2 drift = c * vec2(0.052, 0.066) + uTime * vec2(0.004, -0.0026) + vCell.z * 0.37;
              float n = texture2D(uNoise, drift).b;
              float m = texture2D(uNoise, c * 0.19 - uTime * vec2(0.0052, 0.003)).b;
              vec2 ragged = c + (vec2(n, m) - 0.5) * 0.55;
              fog = smoothstep(0.3, 0.72, cellAt(ragged).r);
              float lee = smoothstep(0.3, 0.72, cellAt(ragged - vec2(0.24, 0.2)).r);
              lay(sum, ${glsl('#041b30')}, inside * max(lee - fog, 0.0) * 0.42);
              float lift = texture2D(uNoise, drift + vec2(0.035, 0.03)).b - n;
              float puff = n * 0.62 + m * 0.38;
              vec3 mist = mix(${glsl('#7390a6')}, ${glsl('#d3e0e4')}, clamp(0.2 + puff * 0.55 - lift * 1.3, 0.0, 1.0));
              lay(sum, mist, inside * fog * clamp(0.7 + puff * 0.32, 0.0, 0.95));
            }

            lay(sum, ${glsl('#a8f4ff')}, inside * cell.g * 0.34);
            lay(sum, ${glsl('#ff4a30')}, inside * cell.b * 0.5);
            vec2 q = fract(c) - 0.5;
            lay(sum, ${glsl('#d8f4f8')}, inside * cell.a * (0.05 + 0.6 * (1.0 - smoothstep(0.05, 0.05 + px.x * 1.5, length(q)))));

            vec2 grid = abs(fract(c - 0.5) - 0.5);
            vec2 edge = 1.0 - smoothstep(px * 0.35, px * 1.35, grid);
            lay(sum, ${glsl('#eaf6fa')}, inside * max(edge.x, edge.y) * mix(0.3, 0.42, fog));

            float seat = 1.0 - step(0.5, abs(uAim.z - vCell.z));
            float cross_ = step(abs(tile.x - uAim.x), 0.1) + step(abs(tile.y - uAim.y), 0.1);
            lay(sum, rim, inside * seat * uAim.w * min(cross_, 1.0) * 0.26);

            float band = smoothstep(0.03, 0.03 + px.x, out_) * (1.0 - smoothstep(0.12, 0.12 + px.x, out_));
            float hair = smoothstep(0.19, 0.19 + px.x, out_) * (1.0 - smoothstep(0.21, 0.21 + px.x, out_));
            lay(sum, rim, max(band * 0.95, hair * 0.6));

            sum.rgb = mooded(sum.rgb, vAt);
            gl_FragColor = vec4(sum.rgb / max(sum.a, 0.001), sum.a);
            #include <colorspace_fragment>
            gl_FragColor.rgb *= sum.a;
          }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  /** Sets one layer of a cell (0 to 1); `side` 0 is home, 1 the enemy. */
  set(side: number, cell: number, layer: Layer, value: number) {
    const at = (Math.floor(cell / SIZE) * SIZE * 2 + side * SIZE + (cell % SIZE)) * 4;
    const byte = Math.round(Math.max(0, Math.min(1, value)) * 255);
    if (this.data[at + LAYERS[layer]] === byte) return;
    this.data[at + LAYERS[layer]] = byte;
    this.texture.needsUpdate = true;
  }
}
