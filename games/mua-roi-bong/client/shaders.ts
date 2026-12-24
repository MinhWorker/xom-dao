import { GROWTH, REACH, WALL } from '../server/game/shadow.js';

const num = (n: number) => n.toFixed(4);

/** Throws a thing on the screen: `cast` in the rules' `shadow.ts`, for the graphics card. */
export const CAST_VERTEX = /* glsl */ `
uniform mat3 turned;
uniform vec3 place;
uniform float lamp;
void main() {
  vec3 v = turned * position / ${num(GROWTH)};
  float grow = ${num(REACH)} / (${num(REACH)} - place.z - v.z);
  vec2 at = vec2(lamp, 0.0) + (place.xy + v.xy - vec2(lamp, 0.0)) * grow;
  gl_Position = vec4(at / vec2(${num(WALL.width / 2)}, ${num(WALL.height / 2)}), 0.0, 1.0);
}`;
export const CAST_FRAGMENT = /* glsl */ `
uniform vec3 channel;
void main() { gl_FragColor = vec4(channel, 1.0); }`;

/** A thing in the room, lit by the lamps before it. */
export const SOLID_VERTEX = /* glsl */ `
uniform mat4 view;
uniform mat3 turned;
uniform vec3 place;
uniform float shrink;
varying vec3 vAt;
varying vec3 vNormal;
varying vec3 vColour;
void main() {
  vAt = place + turned * position * shrink;
  vNormal = turned * normal;
  vColour = color;
  gl_Position = view * vec4(vAt, 1.0);
}`;
export const SOLID_FRAGMENT = /* glsl */ `
uniform vec3 lampAt[2];
uniform vec3 lampColour[2];
uniform vec3 ambient;
uniform vec3 eye;
uniform float gloss;
uniform float chosen;
uniform float dim;
varying vec3 vAt;
varying vec3 vNormal;
varying vec3 vColour;
void main() {
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  vec3 look = normalize(eye);
  vec3 light = ambient * (0.75 + 0.25 * n.y);
  vec3 shine = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    vec3 to = lampAt[i] - vAt;
    float far = length(to);
    to /= far;
    float fall = 26.0 / (12.0 + far * far);
    float facing = max(0.0, dot(n, to) * 0.8 + 0.2);
    light += lampColour[i] * facing * fall;
    float glint = pow(max(0.0, dot(n, normalize(to + look))), mix(8.0, 60.0, gloss));
    shine += lampColour[i] * glint * gloss * 0.55 * fall;
  }
  float rim = pow(1.0 - abs(dot(n, look)), 2.5);
  vec3 c = vColour * light + shine + rim * chosen * vec3(1.0, 0.72, 0.3) * 1.3;
  gl_FragColor = vec4(c * dim, 1.0);
  #include <colorspace_fragment>
}`;

export const GLASS_FRAGMENT = /* glsl */ `
uniform vec3 eye;
uniform vec3 tint;
varying vec3 vAt;
varying vec3 vNormal;
varying vec3 vColour;
void main() {
  float edge = pow(1.0 - abs(dot(normalize(vNormal), normalize(eye))), 1.6);
  gl_FragColor = vec4(tint * (0.25 + edge * 0.8), 0.18 + edge * 0.5);
  #include <colorspace_fragment>
}`;

/** The flame and its halo: a square that always faces the window. */
export const FLAME_VERTEX = /* glsl */ `
uniform mat4 view;
uniform vec3 place;
uniform vec2 size;
varying vec2 vUv;
void main() {
  vUv = position.xy;
  vec4 at = view * vec4(place, 1.0);
  gl_Position = at + vec4(position.xy * size * at.w, 0.0, 0.0);
}`;
export const FLAME_FRAGMENT = /* glsl */ `
uniform vec3 tint;
uniform float flicker;
varying vec2 vUv;
void main() {
  float halo = pow(max(0.0, 1.0 - length(vUv)), 2.6) * 0.75 * flicker;
  vec2 p = vUv * vec2(15.0, 8.5 / flicker) - vec2(0.0, 0.25);
  float body = length(vec2(p.x * (1.0 + 0.55 * max(0.0, p.y)), p.y * (p.y > 0.0 ? 0.62 : 1.0)));
  float flame = 1.0 - smoothstep(0.55, 1.0, body);
  float heart = 1.0 - smoothstep(0.1, 0.6, body);
  vec3 c = tint * halo + mix(tint, vec3(1.0, 0.95, 0.8), 0.45 + 0.5 * heart) * flame * 1.4;
  gl_FragColor = vec4(c, max(halo * 0.0, flame));
}`;

export const QUAD_VERTEX = /* glsl */ `
uniform vec4 rect;
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(mix(rect.xy, rect.zw, vUv), 0.999, 1.0);
}`;
export const PICTURE_FRAGMENT = /* glsl */ `
uniform sampler2D map;
varying vec2 vUv;
void main() { gl_FragColor = texture2D(map, vUv); }`;

/**
 * The screen. `now` holds the shadows of the moment (a channel for each lamp, and the chosen thing's in
 * the third), `goal` those the level asks for, `extra` what a scene draws (red: ink, green: light).
 */
export const SCREEN_FRAGMENT = /* glsl */ `
uniform sampler2D now;
uniform sampler2D goal;
uniform sampler2D extra;
uniform sampler2D cloth;
uniform vec3 lampColour[2];
uniform vec2 lampX;
uniform float lamps;
uniform float chalk;
uniform float alive;
uniform float chosen;
uniform float flash;
uniform float flicker;
varying vec2 vUv;

const vec2 UNIT = vec2(${num(1 / WALL.width)}, ${num(1 / WALL.height)});

float both(vec4 t) { return max(t.r, t.g); }

void main() {
  vec2 at = (vUv - 0.5) / UNIT;
  vec3 weave = texture2D(cloth, vUv).rgb;

  // Shadows with a soft edge, and the chalk line where the wanted ones end.
  vec4 dark = texture2D(now, vUv);
  float wanted = both(texture2D(goal, vUv));
  float low = wanted, high = wanted, off = 0.0, ring = 0.0;
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7853982;
    vec2 d = vec2(cos(a), sin(a)) * UNIT;
    dark += texture2D(now, vUv + d * 0.035);
    float g = both(texture2D(goal, vUv + d * 0.05));
    low = min(low, g);
    high = max(high, g);
    off += abs(both(texture2D(now, vUv + d * 0.2)) - both(texture2D(goal, vUv + d * 0.2)));
    float s = texture2D(now, vUv + d * 0.07).b;
    ring = max(ring, abs(s - texture2D(now, vUv - d * 0.07).b));
  }
  dark /= 9.0;

  vec4 more = texture2D(extra, vUv);
  float ink = more.r;
  float hole = more.g;

  vec3 light = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    float shade = i == 0 ? dark.r : dark.g;
    vec2 d = at - vec2(i == 0 ? lampX.x : lampX.y, 0.0);
    float pool = exp(-dot(d, d) * 0.03);
    light += lampColour[i] * (0.12 + 1.02 * pool) * (1.0 - max(shade, ink) * 0.94) * flicker;
  }
  vec3 c = weave * (light + vec3(0.022, 0.02, 0.035));
  // Light through a hole in the puppet.
  c = mix(c, vec3(1.0, 0.8, 0.42) * 1.15, hole);

  // The chosen thing's shadow has a warm edge.
  c += vec3(1.0, 0.55, 0.15) * ring * chosen * 0.32;

  float grain = 0.55 + 0.75 * fract(sin(dot(floor(at * 34.0), vec2(12.99, 78.23))) * 43758.5);
  float line = (high - low) * chalk * min(1.0, grain);
  float match = 1.0 - smoothstep(0.7, 1.9, off);
  vec3 stroke = mix(vec3(0.93, 0.95, 1.0) * 0.72, vec3(1.0, 0.74, 0.2) * 1.2, match);
  c = mix(c, stroke, line * mix(0.8, 1.0, match));
  c += vec3(1.0, 0.7, 0.3) * flash * (high - low) * 0.6;
  c += vec3(1.0, 0.75, 0.4) * alive * 0.05;

  // The cloth darkens where it is tied to its frame.
  vec2 edge = smoothstep(vec2(0.0), vec2(0.05, 0.06), min(vUv, 1.0 - vUv));
  c *= 0.45 + 0.55 * edge.x * edge.y;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;
