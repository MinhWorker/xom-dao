/** The pictures and materials of light under water. */
import * as THREE from 'three';
import { hash } from './build.js';

function canvas(size: number, paint: (g: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas');
  el.width = size;
  el.height = size;
  const g = el.getContext('2d');
  if (g) paint(g);
  return el;
}

/** The net of light that waves throw on the floor; its edges join. */
function causticTexture(): THREE.Texture {
  const size = 256;
  const cells = 7;
  const points: [number, number][] = [];
  for (let y = 0; y < cells; y++)
    for (let x = 0; x < cells; x++)
      points.push([
        (x + 0.1 + hash(x, y, 1) * 0.8) / cells,
        (y + 0.1 + hash(x, y, 2) * 0.8) / cells,
      ]);
  const el = canvas(size, (g) => {
    const image = g.createImageData(size, size);
    for (let py = 0; py < size; py++) {
      for (let px = 0; px < size; px++) {
        let first = 9;
        let second = 9;
        const [u, v] = [px / size, py / size];
        for (const [x, y] of points) {
          const dx = Math.abs(u - x);
          const dy = Math.abs(v - y);
          const d = Math.hypot(Math.min(dx, 1 - dx), Math.min(dy, 1 - dy));
          if (d < first) {
            second = first;
            first = d;
          } else if (d < second) second = d;
        }
        const line = Math.max(0, 1 - (second - first) * cells * 1.7) ** 3;
        const i = (py * size + px) * 4;
        image.data[i] = image.data[i + 1] = image.data[i + 2] = line * 255;
        image.data[i + 3] = 255;
      }
    }
    g.putImageData(image, 0, 0);
  });
  const texture = new THREE.CanvasTexture(el);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Sand combed by the waves, in greys that the water's own sand tints. */
export function sandTexture(): THREE.Texture {
  const size = 512;
  const el = canvas(size, (g) => {
    const image = g.createImageData(size, size);
    const turn = (Math.PI * 2) / size;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const bend = Math.sin(x * turn * 2) * 1.1 + Math.sin(x * turn * 3 + y * turn * 2) * 0.7;
        const ripple = Math.sin(y * turn * 9 + bend) * 0.5 + 0.5;
        const patch = Math.sin(x * turn + 1) * Math.sin(y * turn * 2 + 2);
        const s = 196 + ripple ** 2 * 34 + patch * 9 + (hash(x, y) - 0.5) * 26;
        const i = (y * size + x) * 4;
        image.data[i] = image.data[i + 1] = image.data[i + 2] = s;
        image.data[i + 3] = 255;
      }
    }
    g.putImageData(image, 0, 0);
  });
  const texture = new THREE.CanvasTexture(el);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** A bubble: a thin rim and a spot of light. */
export function bubbleTexture(): THREE.Texture {
  return new THREE.CanvasTexture(
    canvas(64, (g) => {
      const rim = g.createRadialGradient(32, 32, 16, 32, 32, 30);
      rim.addColorStop(0, 'rgba(255,255,255,0.05)');
      rim.addColorStop(0.75, 'rgba(255,255,255,0.3)');
      rim.addColorStop(0.92, 'rgba(255,255,255,0.95)');
      rim.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rim;
      g.fillRect(0, 0, 64, 64);
      g.fillStyle = 'rgba(255,255,255,0.95)';
      g.beginPath();
      g.ellipse(23, 21, 6, 4, -0.7, 0, Math.PI * 2);
      g.fill();
    }),
  );
}

/** Shared by all that is under water. */
export const sea = {
  time: { value: 0 },
  net: { value: causticTexture() },
  strength: { value: 0.5 },
  rim: { value: new THREE.Color('#9fe8f0') },
};

/**
 * A matte material with the net of light on it and a soft edge. `sway`: how far a point one unit up goes with
 * the current; `glow`: shared, how much it shines by itself.
 */
export function wet(
  options: THREE.MeshLambertMaterialParameters,
  { sway = 0, glow = { value: 0 }, rim = 0.35 } = {},
): THREE.MeshLambertMaterial {
  const material = new THREE.MeshLambertMaterial(options);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, {
      uTime: sea.time,
      uNet: sea.net,
      uStrength: sea.strength,
      uRim: sea.rim,
      uGlow: glow,
    });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nvarying vec3 vPlace;')
      .replace(
        '#include <project_vertex>',
        `vec4 place = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          place = instanceMatrix * place;
        #endif
        place = modelMatrix * place;
        ${
          sway
            ? `float high = max(0.0, transformed.y);
        place.x += sin(uTime * 1.3 + place.x * 0.9 + place.z * 0.6) * high * high * ${sway.toFixed(3)};
        place.z += cos(uTime * 1.05 + place.z * 0.8) * high * high * ${(sway * 0.5).toFixed(3)};`
            : ''
        }
        vPlace = place.xyz;
        vec4 mvPosition = viewMatrix * place;
        gl_Position = projectionMatrix * mvPosition;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform sampler2D uNet;
        uniform float uStrength;
        uniform vec3 uRim;
        uniform float uGlow;
        varying vec3 vPlace;`,
      )
      .replace(
        '#include <opaque_fragment>',
        `vec2 at = vPlace.xz * 0.115 + vPlace.y * 0.05;
        float net = min(texture2D(uNet, at + uTime * vec2(0.013, 0.009)).r,
          texture2D(uNet, at * 0.83 + 0.37 - uTime * vec2(0.011, 0.014)).r);
        vec3 facing = normalize(vViewPosition);
        float edge = pow(1.0 - saturate(dot(normal, facing)), 3.0);
        outgoingLight += diffuseColor.rgb * (net * uStrength * 2.6 + uGlow) + uRim * edge * ${rim.toFixed(2)};
        #include <opaque_fragment>`,
      );
  };
  material.customProgramCacheKey = () => `wet${sway}/${rim}`;
  return material;
}

const GLYPHS = 20;
const ACROSS = 5;

/** Numbers that always face the window, one instance each: its place and size are its matrix. */
export function numberMesh(most: number) {
  const size = 128;
  const el = document.createElement('canvas');
  el.width = size * ACROSS;
  el.height = size * Math.ceil(GLYPHS / ACROSS);
  const g = el.getContext('2d') as CanvasRenderingContext2D;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  for (let n = 0; n < GLYPHS; n++) {
    const x = ((n % ACROSS) + 0.5) * size;
    const y = (Math.floor(n / ACROSS) + 0.79) * size;
    g.font = `${n > 9 ? 82 : 104}px "Paytone One"`;
    // The outline goes to the red of the picture, the figure to its green.
    g.lineWidth = 17;
    g.strokeStyle = '#ff0000';
    g.strokeText(String(n), x, y - (n > 9 ? 8 : 0));
    g.fillStyle = '#ffff00';
    g.fillText(String(n), x, y - (n > 9 ? 8 : 0));
  }
  const map = new THREE.CanvasTexture(el);
  map.anisotropy = 4;
  const plane = new THREE.PlaneGeometry(1, 1);
  const looks = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2);
  plane.setAttribute('aLook', looks);
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthTest: false,
    depthWrite: false,
    uniforms: { map: { value: map } },
    vertexShader: `attribute vec2 aLook;
      varying vec2 vUv;
      varying float vStrong;
      void main() {
        vec2 cell = vec2(mod(aLook.x, ${ACROSS}.0), floor(aLook.x / ${ACROSS}.0));
        vUv = vec2((cell.x + uv.x) / ${ACROSS}.0, 1.0 - (cell.y + 1.0 - uv.y) / ${Math.ceil(GLYPHS / ACROSS)}.0);
        vStrong = aLook.y;
        vec4 middle = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        middle.xy += position.xy * length(instanceMatrix[0].xyz);
        gl_Position = projectionMatrix * middle;
      }`,
    fragmentShader: `uniform sampler2D map;
      varying vec2 vUv;
      varying float vStrong;
      void main() {
        vec4 ink = texture2D(map, vUv);
        float shape = ink.a;
        if (shape < 0.02) discard;
        vec3 colour = mix(vec3(0.02, 0.07, 0.13), vec3(1.0), smoothstep(0.2, 0.8, ink.g));
        gl_FragColor = vec4(colour, shape * mix(0.4, 1.0, vStrong));
      }`,
  });
  const mesh = new THREE.InstancedMesh(plane, material, most);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return { mesh, looks };
}
