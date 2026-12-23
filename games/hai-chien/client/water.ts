/**
 * The open sea: one flat sheet whose waves, light and depth come from the noise texture. It is soft
 * and fills the whole window, so it is painted small, once a frame, and stretched behind the rest.
 */
import {
  type Camera,
  Mesh,
  PlaneGeometry,
  Scene,
  ShaderMaterial,
  type Texture,
  type WebGLRenderer,
  WebGLRenderTarget,
} from 'three';
import { glsl, LIGHT, shared } from './light.js';

export class Water {
  /** The stretched picture: a part of the scene it lies behind. */
  readonly mesh: Mesh;
  private readonly scene = new Scene();
  private readonly shown = { value: null as Texture | null };
  private readonly pictures = {
    main: new WebGLRenderTarget(1, 1, { depthBuffer: false }),
    map: new WebGLRenderTarget(1, 1, { depthBuffer: false }),
  };

  constructor() {
    this.scene.add(buildSheet());
    this.mesh = new Mesh(
      new PlaneGeometry(2, 2),
      new ShaderMaterial({
        depthTest: false,
        depthWrite: false,
        uniforms: { uPicture: this.shown },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = vec4(position.xy, 1.0, 1.0);
          }`,
        fragmentShader: /* glsl */ `
          uniform sampler2D uPicture;
          varying vec2 vUv;
          void main() { gl_FragColor = vec4(texture2D(uPicture, vUv).rgb, 1.0); }`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 0;
  }

  /** Paints the sea as `camera` sees it, `w` by `h` pixels, and puts it behind the scene. */
  paint(renderer: WebGLRenderer, camera: Camera, picture: 'main' | 'map', w: number, h: number) {
    const target = this.pictures[picture];
    target.setSize(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
    renderer.setRenderTarget(target);
    renderer.render(this.scene, camera);
    renderer.setRenderTarget(null);
    this.shown.value = target.texture;
  }
}

function buildSheet() {
  const geometry = new PlaneGeometry(260, 260);
  geometry.rotateX(-Math.PI / 2);
  const mesh = new Mesh(
    geometry,
    new ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms: shared,
      vertexShader: /* glsl */ `
        varying vec3 vAt;
        varying vec2 vScreen;
        void main() {
          vAt = position;
          gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
          vScreen = gl_Position.xy / gl_Position.w;
        }`,
      fragmentShader: /* glsl */ `
        ${LIGHT}
        varying vec3 vAt;
        varying vec2 vScreen;
        void main() {
          vec2 p = vAt.xz;
          vec4 a = texture2D(uNoise, p * 0.115 + uTime * vec2(0.0065, 0.0042));
          vec4 b = texture2D(uNoise, p.yx * vec2(0.19, -0.19) + uTime * vec2(-0.0075, 0.0055));
          float big = texture2D(uNoise, p * 0.017 + uTime * 0.0012).b;
          // The player's own water is warm and clear, the other side's cold and deep.
          float side = smoothstep(-5.0, 5.0, p.x);
          vec3 deep = mix(${glsl('#0b6a8c')}, ${glsl('#10446c')}, side);
          vec3 clear = mix(${glsl('#1f9fab')}, ${glsl('#1f6f92')}, side);
          float swell = a.b + b.b - 1.0;
          vec3 col = mix(deep, clear, clamp(big * 1.1 - 0.05 + swell * 0.3, 0.0, 1.0));
          float web = a.a * 0.55 + b.a * 0.45;
          col += ${glsl('#8ff0e0')} * smoothstep(0.42, 1.0, web) * 0.06;
          vec2 slope = a.rg + b.rg - 1.0;
          vec3 n = normalize(vec3(-slope.x, 1.25, -slope.y));
          vec3 v = normalize(cameraPosition - vAt);
          float glint = pow(max(dot(n, normalize(v + uSun)), 0.0), 420.0);
          float crest = texture2D(uNoise, p * 0.43 - uTime * vec2(0.011, 0.008)).b;
          col += ${glsl('#e2fbff')} * glint * smoothstep(0.56, 0.74, crest) * 0.17;
          float cloud = texture2D(uNoise, p * 0.0105 - uTime * vec2(0.0016, 0.0009)).b;
          col *= 0.86 + 0.24 * smoothstep(0.35, 0.65, cloud);
          col = mooded(col, vAt);
          col *= 1.0 - 0.5 * smoothstep(0.55, 1.5, length(vScreen * vec2(0.92, 1.0)));
          // Kept as the screen wants it: 8 bits of linear light would show steps in the dark.
          gl_FragColor = sRGBTransferOETF(vec4(col, 1.0));
        }`,
    }),
  );
  mesh.frustumCulled = false;
  return mesh;
}
