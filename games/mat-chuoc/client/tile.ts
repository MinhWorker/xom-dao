/** The tile's shape and its material: one rounded block, ivory over bamboo, its face from a sheet. */
import {
  BoxGeometry,
  type BufferGeometry,
  MeshStandardMaterial,
  type Texture,
  Vector3,
} from 'three';
import { ATLAS } from './art.js';
import { TILE_D, TILE_H } from './layout.js';

const ROUND = 0.095;
const BEVEL = 2;

/** A block `w` by `h` by `d` with rounded edges, facing +z. */
export function roundedBlock(w: number, h: number, d: number, r: number, bevel = BEVEL) {
  const n = 2 * bevel + 1;
  const g: BufferGeometry = new BoxGeometry(2, 2, 2, n, n, n);
  const p = g.getAttribute('position');
  const normal = g.getAttribute('normal');
  const half = new Vector3(w / 2 - r, h / 2 - r, d / 2 - r);
  const out = new Vector3();
  const axis = (v: number, inner: number, i: 'x' | 'y' | 'z', at: Vector3) => {
    const step = Math.round(((v + 1) / 2) * n);
    const low = step <= bevel;
    const turn = low ? 1 - step / bevel : (step - bevel - 1) / bevel;
    out[i] = (low ? -1 : 1) * Math.tan((turn * Math.PI) / 4);
    at[i] = low ? -inner : inner;
  };
  const at = new Vector3();
  for (let i = 0; i < p.count; i++) {
    axis(p.getX(i), half.x, 'x', at);
    axis(p.getY(i), half.y, 'y', at);
    axis(p.getZ(i), half.z, 'z', at);
    out.normalize();
    normal.setXYZ(i, out.x, out.y, out.z);
    p.setXYZ(i, at.x + out.x * r, at.y + out.y * r, at.z + out.z * r);
  }
  g.deleteAttribute('uv');
  return g;
}

export const tileGeometry = () => roundedBlock(1, TILE_H, TILE_D, ROUND);

/** `look` of an instance: its face's cell (−1: blank) and how gilded its rim is. */
export function tileMaterial(faces: Texture) {
  const material = new MeshStandardMaterial({ roughness: 0.3, envMapIntensity: 0.75 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.faces = { value: faces };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        attribute vec2 look;
        varying vec2 vLook;
        varying vec3 vBlock;
        varying float vFront;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vLook = look;
        vBlock = position;
        vFront = normal.z;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform sampler2D faces;
        varying vec2 vLook;
        varying vec3 vBlock;
        varying float vFront;`,
      )
      .replace(
        '#include <color_fragment>',
        `float seam = smoothstep(-0.135, -0.115, vBlock.z);
        vec3 back = mix(vec3(0.72, 0.31, 0.055), vec3(0.83, 0.42, 0.09), smoothstep(-0.44, -0.2, vBlock.z));
        float grain = sin(vBlock.x * 46.0 + sin(vBlock.y * 3.0) * 1.4) * 0.5 + 0.5;
        back *= 0.9 + 0.12 * grain;
        vec3 ivory = vec3(0.956, 0.905, 0.775);
        vec2 uv = vec2(vBlock.x + 0.5, vBlock.y / ${TILE_H.toFixed(3)} + 0.5);
        float cell = floor(vLook.x + 0.5);
        vec2 grid = vec2(${ATLAS.columns}.0, ${ATLAS.rows}.0);
        vec2 at = vec2(mod(cell, grid.x), grid.y - 1.0 - floor(cell / grid.x));
        vec2 sheet = (at + clamp(uv, 0.01, 0.99)) / grid;
        vec3 painted = texture2D(faces, sheet).rgb;
        float front = smoothstep(0.75, 0.95, vFront) * step(-0.5, vLook.x);
        diffuseColor.rgb = mix(back, mix(ivory, painted, front), seam);
        vec2 rim = abs(vec2(vBlock.x * 2.0, vBlock.y * ${(2 / TILE_H).toFixed(4)}));
        float gilt = vLook.y * smoothstep(0.7, 0.86, max(rim.x, rim.y)) * smoothstep(0.1, 0.3, vBlock.z);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.5, 0.03), gilt);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `totalEmissiveRadiance += vec3(1.0, 0.42, 0.03) * gilt * 0.45;`,
      );
  };
  return material;
}
