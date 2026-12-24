/** The two programs every picture is drawn with: sprites (brush marks, card pictures, flat colour) in
 * one instanced call, and a general's painting, whose layers move and wear their aura. */

export const SPRITE_VERTEX = `#version 300 es
layout(location=0) in vec2 corner;
layout(location=1) in vec4 place;   // centre, size
layout(location=2) in vec4 uv;
layout(location=3) in vec4 color;
layout(location=4) in vec4 look;    // turn, add, from, to
layout(location=5) in float sheet;
uniform vec2 window;
out vec2 vUv; out vec4 vColor; out vec4 vLook; out vec2 vCorner; flat out int vSheet;
void main() {
  vec2 p = (corner - 0.5) * place.zw;
  float s = sin(look.x), c = cos(look.x);
  vec2 at = place.xy + vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  gl_Position = vec4(at / window * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
  vUv = mix(uv.xy, uv.zw, corner);
  vColor = color; vLook = look; vCorner = corner; vSheet = int(sheet);
}`;

export const SPRITE_FRAGMENT = `#version 300 es
precision mediump float;
in vec2 vUv; in vec4 vColor; in vec4 vLook; in vec2 vCorner; flat in int vSheet;
uniform sampler2D marks; uniform sampler2D pictures;
out vec4 color;
void main() {
  vec2 dx = dFdx(vUv), dy = dFdy(vUv);
  vec4 t = vec4(1.0);
  if (vSheet == 0) t = textureGrad(marks, vUv, dx, dy);
  else if (vSheet == 1) t = textureGrad(pictures, vUv, dx, dy);
  // A stroke is drawn from its start to its end, and wiped off the same way.
  float seen = smoothstep(vLook.z - 0.06, vLook.z + 0.02, vCorner.x) * (1.0 - smoothstep(vLook.w - 0.02, vLook.w + 0.06, vCorner.x));
  t *= vec4(vColor.rgb * vColor.a, vColor.a) * seen;
  color = vec4(t.rgb, t.a * (1.0 - vLook.y));
}`;

export const HERO_VERTEX = `#version 300 es
layout(location=0) in vec2 corner;
uniform vec2 window; uniform vec4 box; uniform float turn;
out vec2 vAt;
void main() {
  vec2 p = (corner - 0.5) * box.zw;
  float s = sin(turn), c = cos(turn);
  vec2 at = box.xy + box.zw * 0.5 + vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  gl_Position = vec4(at / window * vec2(2.0, -2.0) + vec2(-1.0, 1.0), 0.0, 1.0);
  vAt = corner;
}`;

export const HERO_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vAt;
uniform sampler2D sheet; uniform sampler2D marks;
uniform vec4 box; uniform vec4 crop; uniform float time;
uniform float radius; uniform float slant; uniform float alpha;
uniform int aura; uniform vec3 hot; uniform vec3 cool;
uniform float power; uniform float hurt; uniform float grey; uniform float crack; uniform float burn;
uniform float blink; uniform float scenery; uniform float ink;
out vec4 color;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; } return v; }

vec4 cell(int i, vec2 p) {
  if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) return vec4(0.0);
  return texture(sheet, (vec2(float(i % 4), float(i / 4)) + clamp(p, 0.003, 0.997)) / vec2(4.0, 2.0));
}
vec4 over(vec4 under, vec4 top) { return top + under * (1.0 - top.a); }
vec2 spin(vec2 p, vec2 c, float a) {
  p = (p - c) * vec2(0.8, 1.0); float s = sin(a), k = cos(a);
  return vec2(p.x * k - p.y * s, p.x * s + p.y * k) / vec2(0.8, 1.0) + c;
}

/** Light laid over the painting: one kind of air for each general. */
vec3 air(vec2 p, float t) {
  vec2 q = p * vec2(0.8, 1.0);
  float side = abs(p.x - 0.5) * 2.0;
  if (aura == 0) {                                   // fire
    float n = fbm(vec2(q.x * 6.0, q.y * 4.0 + t * 1.7));
    float f = smoothstep(0.52, 1.05, p.y * 0.95 + n * 0.62 - 0.28 + side * 0.16);
    vec2 g = vec2(q.x * 24.0, q.y * 24.0 + t * 7.0);
    float spark = step(0.975, hash(floor(g))) * smoothstep(0.42, 0.1, length(fract(g) - 0.5)) * smoothstep(0.2, 0.9, p.y);
    return mix(hot, cool, clamp(f * 1.5 - 0.3, 0.0, 1.0)) * f * 0.85 + cool * spark;
  }
  if (aura == 1) {                                   // lightning
    vec3 c = vec3(0.0);
    for (int i = 0; i < 3; i++) {
      float k = float(i), beat = floor(t * 7.0 + k * 3.7);
      float x = 0.14 + 0.36 * k + (fbm(vec2(p.y * 5.0, beat * 3.1 + k * 9.0)) - 0.47) * 0.5;
      float d = abs(p.x - x);
      c += mix(hot, cool, exp(-d * 60.0)) * (0.006 / (d + 0.004)) * step(0.62, hash(vec2(beat, k)));
    }
    return c * 0.9 + hot * 0.16 * fbm(q * 4.0 - t * 0.4);
  }
  if (aura == 2) {                                   // smoke
    float n = fbm(q * 3.4 + vec2(t * 0.12, t * 0.26) + fbm(q * 5.0 - t * 0.1));
    float f = smoothstep(0.46, 0.86, n + (p.y - 0.5) * 0.5 + side * 0.12);
    return mix(cool, hot, n) * f * 0.95;
  }
  if (aura == 3) {                                   // water
    vec3 c = vec3(0.0);
    for (int i = 0; i < 4; i++) {
      float k = float(i);
      float y = 0.66 + k * 0.09 + sin(p.x * (7.0 + k) + t * (1.0 + k * 0.23) + k) * 0.022;
      c += mix(hot, cool, k / 3.0) * (0.05 * smoothstep(0.0, 0.2, p.y - y) + 0.0045 / (abs(p.y - y) + 0.006));
    }
    return c + cool * 0.4 * pow(noise(q * 9.0 + t * 0.7), 5.0);
  }
  if (aura == 4) {                                   // stars
    vec2 g = q * 11.0; vec2 id = floor(g); float h = hash(id);
    float d = length(fract(g) - 0.5 - (vec2(hash(id + 3.0), hash(id + 7.0)) - 0.5) * 0.6);
    float s = step(0.72, h) * 0.014 / (d * d + 0.012) * (0.55 + 0.45 * sin(t * 2.4 + h * 40.0));
    vec2 r = (p - vec2(0.5, 0.41)) * vec2(0.8, 1.0); float len = length(r), a = atan(r.y, r.x) + t * 0.32;
    float arc = (0.0016 / (abs(len - 0.335) + 0.0018)) * smoothstep(0.1, 0.9, 0.5 + 0.5 * sin(a * 3.0));
    return hot * s + cool * arc * 0.8;
  }
  if (aura == 5) {                                   // wind
    vec2 d = normalize(vec2(1.0, -0.5));
    float along = dot(q, d), across = dot(q, vec2(-d.y, d.x));
    across += sin(along * 6.0 - t * 1.3) * 0.045;
    float n = noise(vec2(along * 2.2 - t * 2.1, across * 21.0)) * noise(vec2(along * 0.9 - t * 1.1, across * 7.0 + 4.0));
    return mix(cool, hot, n) * smoothstep(0.42, 0.78, n) * 1.25;
  }
  vec3 c = vec3(0.0);                                // drifting lights
  for (int i = 0; i < 3; i++) {
    float k = float(i), z = 5.0 + k * 3.0;
    vec2 g = q * z + vec2(sin(t * 0.4 + k) * 0.5, -t * (0.35 + 0.12 * k)); vec2 id = floor(g);
    float h = hash(id + k * 11.0);
    float d = length(fract(g) - 0.5 - (vec2(h, hash(id + 5.0)) - 0.5) * 0.5);
    c += mix(hot, cool, h) * step(0.6, h) * smoothstep(0.24, 0.05, d) * (0.5 + 0.5 * sin(t * 1.5 + h * 30.0)) * 0.6;
  }
  return c;
}

void main() {
  vec2 px = vAt * box.zw;
  // The edge: rounded corners, or a slanted strip.
  float lean = slant * (vAt.y - 0.5);
  vec2 d = abs(vec2(px.x + lean, px.y) - box.zw * 0.5) - (box.zw - vec2(abs(slant), 0.0)) * 0.5 + radius;
  float edge = 1.0 - smoothstep(-0.75, 0.75, length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - radius);
  if (edge <= 0.0) discard;

  vec2 p = mix(crop.xy, crop.zw, vAt);
  float t = time, live = 1.0 - grey, stir = live * (1.0 + power * 1.6);
  vec2 far = (p - vec2(0.5, 0.45)) * 0.94 + vec2(0.5 + sin(t * 0.23) * 0.012, 0.45 + cos(t * 0.31) * 0.008);
  vec4 c = cell(0, far) * scenery;
  vec3 wind = air(p, t) * live;
  // Without its scene the figure melts into the air at its sides, and so does its aura.
  float lone = 1.0 - scenery;
  float rim = smoothstep(0.0, 0.11, p.x) * smoothstep(1.0, 0.89, p.x) * smoothstep(1.0, 0.86, p.y);
  float open = mix(1.0, rim * smoothstep(0.0, 0.25, p.y) * smoothstep(0.62, 0.3, length((p - vec2(0.5, 0.55)) * vec2(0.9, 0.7))), lone);
  c.rgb += wind * (0.42 + power * 0.7) * max(c.a, power * 0.6 * open);

  vec2 q = p;
  q.x += sin(t * 1.7 + p.y * 7.0 + p.x * 4.0) * 0.0085 * stir * smoothstep(0.72, 0.1, p.y);
  q.y += sin(t * 1.3 + p.x * 8.0) * 0.005 * stir;
  c = over(c, cell(1, q));
  float breath = sin(t * 1.5) * live;
  c = over(c, cell(2, p + vec2(0.0, breath * 0.0032)));
  vec2 h = spin(p + vec2(0.0, breath * 0.0055), vec2(0.5, 0.66), sin(t * 0.83) * 0.016 * live);
  c = over(c, cell(3, h));
  c = over(c, cell(7, h) * blink);
  vec2 b = h;
  float loose = p.y > 0.43 ? pow((p.y - 0.43) / 0.5, 1.4) : pow((0.43 - p.y) / 0.42, 1.6) * 0.75;
  b.x += sin(t * 2.0 + p.y * 9.0) * 0.022 * stir * loose + sin(t * 3.3 + p.x * 20.0) * 0.004 * stir * loose;
  c = over(c, cell(4, b));
  vec2 w = spin(p, vec2(0.5, 1.25), sin(t * 1.1 + 1.0) * 0.012 * stir);
  c = over(c, cell(5, w));
  vec4 shine = p.y < 0.56 && p.x > 0.27 && p.x < 0.73 ? cell(6, h) : cell(6, w);
  c.rgb += shine.rgb * live * (0.12 + 0.12 * sin(t * 2.2) + power * 1.1);
  c.rgb += wind * (0.1 + power * 0.5) * smoothstep(0.25, 1.0, p.y + abs(p.x - 0.5) * 0.5) * max(c.a, power * 0.5 * open);
  c *= mix(1.0, rim, lone);

  float grain = dot(c.rgb, vec3(0.3, 0.55, 0.15));
  c.rgb = mix(c.rgb, vec3(grain) * vec3(0.62, 0.55, 0.54), grey * 0.92);
  c.rgb = mix(c.rgb, vec3(0.95, 0.12, 0.07) * (grain + 0.35) * c.a, clamp(hurt, 0.0, 1.0) * 0.75);
  c.rgb = mix(c.rgb, vec3(0.08, 0.03, 0.04) * c.a, ink);
  if (crack > 0.0) {
    float line = texture(marks, (vec2(512.0, 512.0) + clamp(p, 0.01, 0.99) * 512.0) / 2048.0).a;
    float shown = smoothstep(crack, crack - 0.25, length((p - vec2(0.5, 0.45)) * vec2(0.8, 1.0)) * 1.5);
    c.rgb = mix(c.rgb, mix(vec3(0.04, 0.01, 0.01), vec3(1.0, 0.3, 0.1), 0.25 + 0.25 * sin(t * 6.0)), line * shown * c.a);
  }
  if (burn > 0.0) {
    float n = fbm(p * vec2(5.0, 6.0)) * 0.8 + (1.0 - p.y) * 0.28;
    float left = smoothstep(burn - 0.02, burn + 0.01, n);
    c.rgb += vec3(1.0, 0.42, 0.1) * smoothstep(burn + 0.1, burn, n) * c.a * 1.6;
    c *= left;
  }
  color = c * edge * alpha;
}`;
