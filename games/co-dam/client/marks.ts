/** What is drawn on the board for the player, flat under the pieces: one instanced draw call. */
import {
  Color,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedMesh,
  Matrix4,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';

const MOST = 72;

/** `tint` fills a square, `ring` goes round a piece, `goal` is where a tap lands, `dot` a landing
 * on the way, `prey` circles a piece that would be taken, `beam` flashes round a new king. */
const KINDS = { tint: 0, ring: 1, goal: 2, dot: 3, prey: 4, beam: 5 } as const;

export interface Mark {
  kind: keyof typeof KINDS;
  x: number;
  z: number;
  y?: number;
  color: string;
  /** How far it has appeared, 0 to 1. */
  shown: number;
  opacity?: number;
  size?: number;
}

export class MarkSheet {
  readonly mesh: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  private readonly look: InstancedBufferAttribute;
  private readonly m = new Matrix4();
  private readonly c = new Color();

  constructor() {
    const plane = new PlaneGeometry(1, 1);
    plane.rotateX(-Math.PI / 2);
    this.look = new InstancedBufferAttribute(new Float32Array(MOST * 3), 3);
    this.look.setUsage(DynamicDrawUsage);
    plane.setAttribute('look', this.look);
    this.mesh = new InstancedMesh(
      plane,
      new ShaderMaterial({
        uniforms: { time: { value: 0 } },
        vertexShader: `
          attribute vec3 look;
          varying vec2 vAt;
          varying vec3 vLook;
          varying vec3 vInk;
          void main() {
            vAt = uv * 2.0 - 1.0;
            vLook = look;
            vInk = instanceColor;
            gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
          }`,
        fragmentShader: `
          uniform float time;
          varying vec2 vAt;
          varying vec3 vLook;
          varying vec3 vInk;
          float band(float r, float at, float wide) {
            float soft = fwidth(r) * 1.2;
            return smoothstep(wide + soft, wide, abs(r - at));
          }
          void main() {
            float r = length(vAt);
            float soft = fwidth(r) * 1.2;
            float kind = vLook.x;
            float shown = vLook.y;
            float a = 0.0;
            if (kind < 0.5) {
              vec2 q = abs(vAt);
              float edge = max(q.x, q.y);
              a = (0.55 + 0.45 * smoothstep(0.55, 1.0, edge)) * shown;
            } else if (kind < 1.5) {
              float beat = 0.5 + 0.5 * sin(time * 4.5);
              a = band(r, 0.9, 0.045) + 0.45 * smoothstep(1.0, 0.8, r) * (0.55 + 0.45 * beat);
              a *= shown;
            } else if (kind < 2.5) {
              float beat = 0.5 + 0.5 * sin(time * 3.6);
              float ring = band(r, (0.68 + 0.06 * beat) * shown, 0.05);
              float core = smoothstep(0.3 * shown + soft, 0.3 * shown, r);
              a = max(ring * 0.9, core) + 0.22 * smoothstep(1.0, 0.0, r) * shown;
            } else if (kind < 3.5) {
              a = smoothstep(0.24 * shown + soft, 0.24 * shown, r);
            } else if (kind < 4.5) {
              float turn = atan(vAt.y, vAt.x) + time * 0.9;
              float dash = smoothstep(-0.25, -0.05, sin(turn * 6.0));
              a = (band(r, 0.9, 0.055) * dash + 0.3 * smoothstep(1.0, 0.75, r)) * shown;
            } else {
              float at = shown;
              a = band(r, at * 0.95, 0.09 * (1.0 - at) + 0.01) * (1.0 - at);
              a += smoothstep(1.0, 0.0, r) * (1.0 - at) * 0.6;
            }
            a *= vLook.z;
            if (a < 0.004) discard;
            gl_FragColor = vec4(vInk, min(a, 1.0));
            #include <colorspace_fragment>
          }`,
        transparent: true,
        depthWrite: false,
      }),
      MOST,
    );
    this.mesh.setColorAt(0, this.c);
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  draw(marks: readonly Mark[], seconds: number) {
    const { mesh } = this;
    let n = 0;
    for (const mark of marks) {
      if (n >= MOST) break;
      const size = mark.size ?? 1;
      this.m
        .makeScale(size, 1, size)
        .setPosition(mark.x, (mark.y ?? 0) + 0.008 + n * 0.00008, mark.z);
      mesh.setMatrixAt(n, this.m);
      mesh.setColorAt(n, this.c.set(mark.color));
      this.look.setXYZ(n, KINDS[mark.kind], mark.shown, mark.opacity ?? 1);
      n++;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.look.needsUpdate = true;
    mesh.material.uniforms.time = { value: seconds };
  }
}
