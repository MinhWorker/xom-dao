/** The materials of what moves: the cards, and the soft shadows and glows under them. They work
 * in screen colours with one lamp, which is all a flat card needs, and keep a frame cheap. */
import {
  AddEquation,
  CustomBlending,
  DoubleSide,
  OneFactor,
  OneMinusSrcAlphaFactor,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
} from 'three';
import { ATLAS } from './art.js';
import { CARD_H, CARD_W } from './layout.js';

/** Where the lamp hangs, seen from the table. */
export const LAMP = new Vector3(-0.3, 0.9, -0.32).normalize();

const lamp = `vec3(${LAMP.toArray()
  .map((n) => n.toFixed(4))
  .join(', ')})`;
const across = ATLAS.across.toFixed(1);

/** `look`: the cell of its face, how far its sides bend up, how bright it is, and how gilded its
 * edge. `made`: how much it stands out as part of what its row makes. */
export const cardMaterial = (map: Texture) =>
  new ShaderMaterial({
    side: DoubleSide,
    uniforms: { map: { value: map } },
    vertexShader: `
      attribute vec4 look;
      attribute float made;
      varying vec2 vAt;
      varying vec3 vNormal;
      varying vec4 vLook;
      varying vec3 vWorld;
      varying float vMade;
      void main() {
        vAt = position.xz;
        vLook = look;
        vMade = made;
        vec3 at = position;
        float slope = look.y * 8.0 * position.x;
        at.y += look.y * (4.0 * position.x * position.x - 0.5);
        vec4 world = modelMatrix * instanceMatrix * vec4(at, 1.0);
        vWorld = world.xyz;
        vNormal = normalize(mat3(instanceMatrix) * vec3(-slope, 1.0, 0.0));
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform sampler2D map;
      varying vec2 vAt;
      varying vec3 vNormal;
      varying vec4 vLook;
      varying vec3 vWorld;
      varying float vMade;
      void main() {
        vec2 uv = vAt / vec2(${CARD_W.toFixed(2)}, ${CARD_H.toFixed(2)}) + 0.5;
        float cell = gl_FrontFacing ? floor(vLook.x + 0.5) : ${ATLAS.back.toFixed(1)};
        vec2 from = vec2(mod(cell, ${across}), floor(cell / ${across}));
        vec3 color = texture2D(map, (from + clamp(uv, 0.004, 0.996)) / vec2(${across}, ${ATLAS.down.toFixed(1)})).rgb;
        vec2 rim = vec2(${(CARD_W / 2).toFixed(3)}, ${(CARD_H / 2).toFixed(3)}) - abs(vAt);
        float side = min(rim.x, rim.y);
        if (gl_FrontFacing) {
          color *= mix(vec3(1.0), vec3(1.0, 0.93, 0.72), vMade * 0.8);
          color = mix(color, vec3(0.87, 0.6, 0.16), vMade * 0.85 * smoothstep(0.045, 0.034, side));
        }
        color = mix(color, vec3(0.6, 0.53, 0.45), smoothstep(0.022, 0.006, side) * 0.6);
        color = mix(color, vec3(1.0, 0.82, 0.36), smoothstep(0.062, 0.042, side) * vLook.w);
        vec3 n = normalize(gl_FrontFacing ? vNormal : -vNormal);
        float lit = 0.46 + 0.58 * max(0.0, dot(n, ${lamp}));
        vec3 half1 = normalize(${lamp} + normalize(cameraPosition - vWorld));
        float shine = pow(max(0.0, dot(n, half1)), 40.0) * 0.1;
        float pool = 1.0 - min(0.16, dot(vWorld.xz, vWorld.xz) * 0.0018);
        gl_FragColor = vec4((color * lit * pool + shine) * vLook.z, 1.0);
      }`,
  });

/** Rounded boxes lying flat, soft at the edge. `place`: x, y, z and turn. `size`: half its width
 * and depth, its corners and how soft it is. `ink`: its light, and how much it covers. */
export const softMaterial = () =>
  new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendEquation: AddEquation,
    blendSrc: OneFactor,
    blendDst: OneMinusSrcAlphaFactor,
    vertexShader: `
      attribute vec4 place;
      attribute vec4 size;
      attribute vec4 ink;
      varying vec2 vAt;
      varying vec4 vSize;
      varying vec4 vInk;
      void main() {
        vSize = size;
        vInk = ink;
        vAt = position.xy * (size.xy + size.w);
        float c = cos(place.w);
        float s = sin(place.w);
        vec3 at = vec3(place.x + c * vAt.x + s * vAt.y, place.y, place.z - s * vAt.x + c * vAt.y);
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: `
      varying vec2 vAt;
      varying vec4 vSize;
      varying vec4 vInk;
      void main() {
        vec2 q = abs(vAt) - vSize.xy + vSize.z;
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - vSize.z;
        float k = smoothstep(vSize.w, -vSize.w, d);
        gl_FragColor = vInk * k * k;
      }`,
  });

/** The picture of everything that stands still, laid behind the rest and moved with the view. */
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
export const vignetteMaterial = () =>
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
        float d = length(vAt * vec2(0.82, 0.9));
        gl_FragColor = vec4(0.03, 0.02, 0.015, smoothstep(0.55, 1.35, d) * 0.72);
      }`,
  });
