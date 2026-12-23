/** Every egg on screen: one mesh, drawn in one call, each turned and painted on its own. */
import {
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Quaternion,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
} from 'three';
import { SHEET } from './skins.js';

/** Radius of the egg `t` of the way (0–1) from its tip to its blunt end, and its height there. */
function profile(t: number): Vector2 {
  const a = t * Math.PI;
  return new Vector2(0.475 * Math.sin(a) * (1 - 0.13 * Math.cos(a)), 0.525 * Math.cos(a) - 0.015);
}

export function eggGeometry(rings = 18, sides = 26): LatheGeometry {
  // LatheGeometry wants its points from the bottom up for faces that look outward.
  const points = Array.from({ length: rings + 1 }, (_, i) => profile(1 - i / rings));
  return new LatheGeometry(points, sides);
}

const vertex = /* glsl */ `
attribute float skin;
attribute vec2 glow;
varying vec2 vUv;
varying vec3 vNormal2;
varying vec2 vGlow;
void main() {
  float col = mod(skin, ${SHEET.cols}.0);
  float row = floor(skin / ${SHEET.cols}.0);
  vec2 inset = vec2(clamp(uv.x, 0.004, 0.996), clamp(uv.y, 0.01, 0.99));
  vUv = vec2((col + inset.x) / ${SHEET.cols}.0, 1.0 - (row + 1.0 - inset.y) / ${SHEET.rows}.0);
  vNormal2 = normalize(mat3(instanceMatrix) * normal);
  vGlow = glow;
  gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.0);
}`;

const fragment = /* glsl */ `
uniform sampler2D map;
varying vec2 vUv;
varying vec3 vNormal2;
varying vec2 vGlow;
void main() {
  vec3 n = normalize(vNormal2);
  vec3 base = texture2D(map, vUv).rgb;
  vec3 light = normalize(vec3(-0.5, 0.72, 0.62));
  float lit = smoothstep(-0.35, 1.0, dot(n, light));
  float bounce = max(0.0, -n.y) * 0.16;
  float edge = 1.0 - max(n.z, 0.0);
  vec3 color = base * (0.3 + 0.92 * lit) + base * vec3(0.85, 1.0, 0.95) * bounce;
  color *= 1.0 - 0.35 * edge * edge;
  vec3 halfway = normalize(light + vec3(0.0, 0.0, 1.0));
  float shine = pow(max(dot(n, halfway), 0.0), 38.0);
  color += vec3(1.0, 0.96, 0.88) * shine * 0.42;
  color += vec3(0.75, 0.95, 1.0) * pow(edge, 3.0) * max(0.0, n.y + 0.35) * 0.2;
  color = mix(color, vec3(1.0, 0.95, 0.82), vGlow.x);
  color = mix(color, vec3(dot(color, vec3(0.3, 0.59, 0.11))) * 0.8, vGlow.y);
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}`;

const matrix = new Matrix4();
const place = new Vector3();
const scale = new Vector3();

export class EggMesh {
  readonly mesh: InstancedMesh;
  private readonly skins: InstancedBufferAttribute;
  private readonly glows: InstancedBufferAttribute;
  private count = 0;

  constructor(map: Texture, low: boolean, most = 420) {
    const geometry = low ? eggGeometry(12, 18) : eggGeometry();
    this.skins = new InstancedBufferAttribute(new Float32Array(most), 1);
    this.glows = new InstancedBufferAttribute(new Float32Array(most * 2), 2);
    this.skins.setUsage(DynamicDrawUsage);
    this.glows.setUsage(DynamicDrawUsage);
    geometry.setAttribute('skin', this.skins);
    geometry.setAttribute('glow', this.glows);
    const material = new ShaderMaterial({
      uniforms: { map: { value: map } },
      vertexShader: vertex,
      fragmentShader: fragment,
    });
    this.mesh = new InstancedMesh(geometry, material, most);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.frustumCulled = false;
  }

  begin() {
    this.count = 0;
  }

  /** `flash` whitens it and `fade` greys it, 0 to 1. */
  add(
    kind: number,
    x: number,
    y: number,
    z: number,
    turn: Quaternion,
    { sx = 1, sy = 1, flash = 0, fade = 0 } = {},
  ) {
    if (this.count >= this.skins.count) return;
    const i = this.count++;
    // Squash along the screen's axes, whichever way the egg is turned.
    matrix.compose(place.set(0, 0, 0), turn, scale.set(1, 1, 1));
    const e = matrix.elements;
    for (const k of [0, 4, 8]) {
      e[k] = (e[k] as number) * sx;
      e[k + 1] = (e[k + 1] as number) * sy;
    }
    matrix.setPosition(x, -y, z);
    this.mesh.setMatrixAt(i, matrix);
    this.skins.setX(i, kind);
    this.glows.setXY(i, flash, fade);
  }

  end() {
    this.mesh.count = this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
    this.skins.needsUpdate = true;
    this.glows.needsUpdate = true;
  }
}
