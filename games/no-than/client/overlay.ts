/** What lies over the ground while the player builds: the cells that are free, those about to be built on, a reach. */
import {
  Color,
  DataTexture,
  type IUniform,
  Mesh,
  NearestFilter,
  PlaneGeometry,
  RGBAFormat,
  ShaderMaterial,
  Vector4,
} from 'three';
import { H, W } from '../server/game/model.js';

export class Overlay {
  readonly mesh: Mesh<PlaneGeometry, ShaderMaterial>;
  private readonly data = new Uint8Array(W * H * 4);
  private readonly texture = new DataTexture(this.data, W, H, RGBAFormat);
  private readonly on: IUniform<number> = { value: 0 };
  private readonly reach: IUniform<Vector4> = { value: new Vector4() };
  shown = 0;

  constructor() {
    this.texture.magFilter = NearestFilter;
    this.texture.minFilter = NearestFilter;
    this.mesh = new Mesh(
      new PlaneGeometry(W, H).rotateX(-Math.PI / 2).translate(W / 2, 0.1, H / 2),
      new ShaderMaterial({
        ...{ transparent: true, depthWrite: false, depthTest: false },
        uniforms: {
          ...{ cells: { value: this.texture }, on: this.on, reach: this.reach },
          line: { value: new Color('#fff3cf') },
        },
        vertexShader: `varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `varying vec2 at; uniform sampler2D cells; uniform float on; uniform vec4 reach; uniform vec3 line;
          void main() {
            vec4 cell = texture2D(cells, at / vec2(${W}., ${H}.));
            vec2 f = abs(fract(at) - .5);
            float edge = max(f.x, f.y);
            float square = smoothstep(.47, .43, edge);
            float rim = square * smoothstep(.36, .42, edge);
            vec3 c = line; float a = cell.r * on * (rim * .3 + square * .05);
            // About to be built, or not to be.
            c = mix(c, vec3(1., .82, .3), cell.g); a = max(a, cell.g * (square * .45 + rim * .5));
            c = mix(c, vec3(1., .25, .16), cell.b); a = max(a, cell.b * (square * .4 + rim * .4));
            // What was picked.
            c = mix(c, vec3(1.), cell.a); a = max(a, cell.a * rim * .95);
            if (reach.w > 0.) {
              float far = length(at - reach.xy);
              float ring = smoothstep(.09, .03, abs(far - reach.z));
              float inside = step(far, reach.z) * .1;
              a = max(a, (ring * .85 + inside) * reach.w); c = mix(c, vec3(1., .92, .66), max(ring, inside * 4.) * reach.w);
            }
            if (a < .004) discard;
            gl_FragColor = vec4(c, a);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.mesh.renderOrder = 6;
  }

  /** `free`, `wanted`, `refused` and `picked` say which cells look how. */
  set(cells: {
    free: (at: number) => boolean;
    wanted: ReadonlySet<number>;
    refused: ReadonlySet<number>;
    picked: number | null;
  }) {
    for (let at = 0; at < W * H; at++) {
      this.data[at * 4] = cells.free(at) ? 255 : 0;
      this.data[at * 4 + 1] = cells.wanted.has(at) ? 255 : 0;
      this.data[at * 4 + 2] = cells.refused.has(at) ? 255 : 0;
      this.data[at * 4 + 3] = cells.picked === at ? 255 : 0;
    }
    this.texture.needsUpdate = true;
  }

  ring(x: number, y: number, r: number) {
    this.reach.value.set(x, y, r, r > 0 ? 1 : 0);
  }

  move(goal: number, dt: number) {
    this.shown += (goal - this.shown) * (1 - Math.exp(-dt * 10));
    this.on.value = this.shown;
  }
}
