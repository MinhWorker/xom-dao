/** Many of one model, each walking, biting and flashing on its own, in one draw call. */
import {
  type BufferGeometry,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  type IUniform,
  Matrix4,
  MeshStandardMaterial,
} from 'three';

/** Turns joints, and gives shine and a rim of light against the dark. `lit` is shared by all. */
export function jointed(lit: { rim: IUniform<number> }, instanced = true): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rim = lit.rim;
    shader.uniforms.one = { value: [0, 0, 0, 0] };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec3 aPivot; attribute vec4 aSwing; attribute vec2 aExtra;
        ${instanced ? 'attribute vec4 iMove; attribute vec4 iLook;' : 'const vec4 iMove = vec4(0.); const vec4 iLook = vec4(0.);'}
        varying float vGlow; varying vec4 vLook;
        // iMove: walk phase, stride, bite, idle phase. iLook: flash, burn, chill, fade.
        float swingOf() {
          float beat = aSwing.w < .5 ? sin(iMove.x + aSwing.z) * iMove.y
            : aSwing.w < 1.5 ? sin(iMove.w + aSwing.z) : iMove.z;
          return beat * aSwing.y;
        }
        vec3 swung(vec3 p, float a) {
          float c = cos(a), s = sin(a);
          return aSwing.x < .5 ? vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z)
            : aSwing.x < 1.5 ? vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x)
            : vec3(c * p.x - s * p.y, s * p.x + c * p.y, p.z);
        }`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `float swing = swingOf();
        vec3 objectNormal = swung(normal, swing);`,
      )
      .replace(
        '#include <begin_vertex>',
        `vec3 transformed = swung(position - aPivot, swing) + aPivot;
        transformed.z += aExtra.y * sin(iMove.x * .8 + iMove.w * .5 + position.x * 5.) * smoothstep(.35, -.6, position.x);
        vGlow = aExtra.x; vLook = iLook;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying float vGlow; varying vec4 vLook; uniform float rim;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.45, .7, 1.) * (.3 + diffuseColor.g), vLook.z * .3);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.16, .08, .05), vLook.y * .45);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float edge = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.5);
        totalEmissiveRadiance += vColor.rgb * vGlow * 1.3
          + (vec3(.42, .62, .95) * edge * .8 + diffuseColor.rgb * .3) * rim
          + vec3(1., .38, .06) * vLook.y * (.25 + edge)
          + vec3(1., .93, .8) * vLook.x * .8;`,
      );
  };
  // The two kinds of program must not be taken for one another.
  material.customProgramCacheKey = () => (instanced ? 'crowd' : 'one');
  return material;
}

export interface Pose {
  walk: number;
  stride: number;
  bite: number;
  idle: number;
  flash?: number;
  burn?: number;
  chill?: number;
}

const place = new Matrix4();

export class Crowd {
  readonly mesh: InstancedMesh;
  private readonly moves: InstancedBufferAttribute;
  private readonly looks: InstancedBufferAttribute;
  private count = 0;

  constructor(
    shape: BufferGeometry,
    material: MeshStandardMaterial,
    private readonly most: number,
  ) {
    this.mesh = new InstancedMesh(shape, material, most);
    this.moves = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
    this.looks = new InstancedBufferAttribute(new Float32Array(most * 4), 4);
    for (const list of [this.moves, this.looks, this.mesh.instanceMatrix])
      list.setUsage(DynamicDrawUsage);
    shape.setAttribute('iMove', this.moves);
    shape.setAttribute('iLook', this.looks);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
  }

  begin() {
    this.count = 0;
  }

  /** `heading` 0 looks along +x. `lean` tips it forward. */
  put(
    x: number,
    y: number,
    z: number,
    heading: number,
    size: number,
    pose: Pose,
    lean = 0,
    tall = size,
  ) {
    if (this.count >= this.most) return;
    const i = this.count++;
    const c = Math.cos(heading);
    const s = Math.sin(heading);
    const lc = Math.cos(lean);
    const ls = Math.sin(lean);
    place.set(
      ...[c * lc * size, c * ls * tall, s * size, x],
      ...[-ls * size, lc * tall, 0, y],
      ...[-s * lc * size, -s * ls * tall, c * size, z],
      ...([0, 0, 0, 1] as const),
    );
    this.mesh.setMatrixAt(i, place);
    this.moves.setXYZW(i, pose.walk, pose.stride, pose.bite, pose.idle);
    this.looks.setXYZW(i, pose.flash ?? 0, pose.burn ?? 0, pose.chill ?? 0, 0);
  }

  end() {
    this.mesh.count = this.count;
    this.mesh.visible = this.count > 0;
    if (!this.count) return;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.moves.needsUpdate = true;
    this.looks.needsUpdate = true;
  }
}
