/** What every material of the battle shares: the sun, the clock, flashes, the mood and the noise. */
import { Color, type DataTexture, Vector3, Vector4 } from 'three';

/** Towards the sun: high, behind and to the left, so shadows fall down and to the right. */
export const SUN = new Vector3(-0.5, 0.82, -0.42).normalize();

/** The same uniform objects are handed to every material, so one write reaches them all. */
export const shared = {
  uTime: { value: 0 },
  uNoise: { value: null as DataTexture | null },
  uSun: { value: SUN },
  /** Where the last blast is and how bright it still is. */
  uFlash: { value: new Vector4(0, 0.6, 0, 0) },
  /** How far the light is drawn down while the other side plays, and once the Match is lost. */
  uDim: { value: 0 },
  uDusk: { value: 0 },
};

export const LIGHT = /* glsl */ `
  uniform float uTime;
  uniform sampler2D uNoise;
  uniform vec3 uSun;
  uniform vec4 uFlash;
  uniform float uDim;
  uniform float uDusk;
  vec3 mooded(vec3 c, vec3 at) {
    vec3 d = at - uFlash.xyz;
    c += vec3(1.0, 0.5, 0.18) * (c + 0.05) * uFlash.w * exp(-dot(d, d) * 0.22);
    float grey = dot(c, vec3(0.25, 0.6, 0.15));
    c = mix(c, grey * vec3(0.55, 0.68, 1.0), uDusk * 0.7) * (1.0 - uDusk * 0.3);
    return c * (1.0 - uDim * 0.38);
  }
`;

/** A colour as shaders take it: linear red, green and blue. */
export const linear = (hex: string): [number, number, number] => {
  const c = new Color(hex);
  return [c.r, c.g, c.b];
};
/** The same as a GLSL literal. */
export const glsl = (hex: string) =>
  `vec3(${linear(hex)
    .map((v) => v.toFixed(4))
    .join(', ')})`;
