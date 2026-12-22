/** The materials of what moves: cards, chips, and the soft shadows and glows under them. They
 * work in screen colours with one lamp, which is all a flat card needs, and keep a frame cheap. */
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
import { ATLAS, CHIPS } from './art.js';
import { CARD_H, CARD_W } from './layout.js';
import { PEEL_DIR, PEEL_R } from './motion.js';

/** Where the lamp hangs, seen from the table. */
export const LAMP = new Vector3(-0.32, 0.88, -0.35).normalize();

const lamp = `vec3(${LAMP.toArray()
  .map((n) => n.toFixed(4))
  .join(', ')})`;
/** The lamp's pool of light: dimmer towards the table's ends. */
const pool = `
  float poolAt(vec3 at) { return 1.0 - min(0.2, dot(at.xz, at.xz) * 0.0026); }`;

/** `look`: the cell of its face, where it folds, how bright it is, and how gilded its edge. */
export const cardMaterial = (map: Texture) =>
  new ShaderMaterial({
    side: DoubleSide,
    uniforms: { map: { value: map } },
    vertexShader: `
      attribute vec4 look;
      varying vec2 vAt;
      varying vec3 vNormal;
      varying vec4 vLook;
      varying vec3 vWorld;
      void main() {
        vAt = position.xz;
        vLook = look;
        float up = instanceMatrix[1].y < 0.0 ? -1.0 : 1.0;
        vec2 way = vec2(${PEEL_DIR.x.toFixed(3)} * up, ${PEEL_DIR.z.toFixed(3)});
        vec3 at = position;
        vec3 normal = vec3(0.0, 1.0, 0.0);
        float past = dot(position.xz, way) - look.y;
        if (past > 0.0) {
          const float R = ${PEEL_R.toFixed(3)};
          float a = min(past / R, 3.14159265);
          float along = R * sin(a) - max(0.0, past - 3.14159265 * R);
          at.xz += way * (along - past);
          at.y = up * R * (1.0 - cos(a));
          normal = vec3(-way.x * sin(a) * up, cos(a), -way.y * sin(a) * up);
        }
        vec4 world = modelMatrix * instanceMatrix * vec4(at, 1.0);
        vWorld = world.xyz;
        vNormal = normalize(mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform sampler2D map;
      varying vec2 vAt;
      varying vec3 vNormal;
      varying vec4 vLook;
      varying vec3 vWorld;
      ${pool}
      void main() {
        vec2 uv = vAt / vec2(${CARD_W.toFixed(2)}, ${CARD_H.toFixed(2)}) + 0.5;
        float cell = gl_FrontFacing ? floor(vLook.x + 0.5) : ${ATLAS.back.toFixed(1)};
        vec2 from = vec2(mod(cell, ${ATLAS.across.toFixed(1)}), floor(cell / ${ATLAS.across.toFixed(1)}));
        vec3 color = texture2D(map, (from + clamp(uv, 0.004, 0.996)) / vec2(${ATLAS.across.toFixed(1)}, ${ATLAS.down.toFixed(1)})).rgb;
        vec3 n = normalize(gl_FrontFacing ? vNormal : -vNormal);
        float lit = 0.5 + 0.56 * max(0.0, dot(n, ${lamp}));
        vec3 half1 = normalize(${lamp} + normalize(cameraPosition - vWorld));
        float shine = pow(max(0.0, dot(n, half1)), 40.0) * 0.1;
        vec2 rim = vec2(${(CARD_W / 2).toFixed(3)}, ${(CARD_H / 2).toFixed(3)}) - abs(vAt);
        float edge = smoothstep(0.022, 0.006, min(rim.x, rim.y));
        color = mix(color, vec3(0.62, 0.55, 0.45), edge * 0.55);
        color = mix(color, vec3(1.0, 0.82, 0.36), smoothstep(0.05, 0.03, min(rim.x, rim.y)) * vLook.w);
        gl_FragColor = vec4((color * lit * poolAt(vWorld) + shine) * vLook.z, 1.0);
      }`,
  });

const colors = CHIPS.map((c) => {
  const n = Number.parseInt(c.face.slice(1), 16);
  return new Vector3(n >> 16, (n >> 8) & 255, n & 255).divideScalar(255);
});

/** `look`: which chip it is, and how bright. */
export const chipMaterial = (map: Texture) =>
  new ShaderMaterial({
    uniforms: { map: { value: map }, faces: { value: colors } },
    vertexShader: `
      attribute vec2 look;
      varying vec3 vNormal;
      varying vec2 vUv;
      varying vec2 vLook;
      varying vec3 vWorld;
      varying vec3 vAt;
      void main() {
        vUv = uv;
        vLook = look;
        vAt = position;
        vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.0);
        vWorld = world.xyz;
        vNormal = normalize(mat3(instanceMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform sampler2D map;
      uniform vec3 faces[4];
      varying vec3 vNormal;
      varying vec2 vUv;
      varying vec2 vLook;
      varying vec3 vWorld;
      varying vec3 vAt;
      ${pool}
      void main() {
        int cell = int(vLook.x + 0.5);
        vec3 face = cell == 0 ? faces[0] : cell == 1 ? faces[1] : cell == 2 ? faces[2] : faces[3];
        float turn = fract(atan(vAt.x, -vAt.z) / 6.2831853 * 6.0 + 0.5);
        float band = step(abs(turn - 0.5), 0.17) * (cell == 3 ? 0.0 : 1.0);
        vec3 side = mix(face * 0.86, cell == 0 ? vec3(0.72, 0.17, 0.16) : vec3(0.95, 0.9, 0.8), band);
        vec2 from = vec2(cell == 1 || cell == 3 ? 1.0 : 0.0, cell > 1 ? 1.0 : 0.0);
        vec3 top = texture2D(map, (from + clamp(vUv, 0.01, 0.99)) * 0.5).rgb;
        vec3 n = normalize(vNormal);
        vec3 color = mix(side, top, smoothstep(0.6, 0.95, n.y));
        float lit = 0.46 + 0.6 * max(0.0, dot(n, ${lamp}));
        vec3 half1 = normalize(${lamp} + normalize(cameraPosition - vWorld));
        float shine = pow(max(0.0, dot(n, half1)), cell == 3 ? 22.0 : 50.0) * (cell == 3 ? 0.16 : 0.2);
        gl_FragColor = vec4((color * lit * poolAt(vWorld) + shine) * vLook.y, 1.0);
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
