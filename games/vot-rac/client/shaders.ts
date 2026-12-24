/** The sea's shaders. All think in the map's units; `view` maps those to clip space. */

/** A byte of the coast picture: `(byte / 255) * far - land` is the way to the nearest land. */
export const COAST = { far: 22, land: 9 };
/** A bay's pictures reach this much farther than its extent width. */
export const MARGIN = 1.16;

export const SPRITE_VERTEX = `
layout(location = 0) in vec4 box;    // middle, size
layout(location = 1) in vec4 turn;   // cos, sin, alpha, how much of the colour is flat
layout(location = 2) in vec4 uv;
layout(location = 3) in vec4 ink;
layout(location = 4) in vec4 swim;   // bend, phase
uniform vec4 view;
uniform float segments;
out vec2 st;
out vec4 tone;
flat out float only;
void main() {
  vec2 k = vec2(float(gl_VertexID >> 1) / segments, float(gl_VertexID & 1));
  vec2 p = (k - 0.5) * box.zw;
  float tail = 1.0 - k.x;
  p.y += sin(swim.y - tail * 3.2) * swim.x * box.z * (0.12 + tail * tail);
  p = vec2(p.x * turn.x - p.y * turn.y, p.x * turn.y + p.y * turn.x) + box.xy;
  gl_Position = vec4(p * view.xy + view.zw, 0.0, 1.0);
  st = mix(uv.xy, uv.zw, k);
  tone = vec4(ink.rgb, turn.z);
  only = turn.w;
}`;

export const SPRITE_FRAGMENT = `
uniform sampler2D atlas;
in vec2 st;
in vec4 tone;
flat in float only;
out vec4 color;
void main() {
  vec4 c = texture(atlas, st);
  color = mix(vec4(c.rgb * tone.rgb, c.a), vec4(tone.rgb * c.a, c.a), only) * tone.a;
}`;

export const SQUARE = `
uniform vec4 view;
out vec2 at;
void main() {
  vec2 p = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2.0 - 1.0;
  at = (p - view.zw) / view.xy;
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const SHARED = `
uniform sampler2D noise;
uniform sampler2D coast;
uniform sampler2D murk;
uniform float time, extent, size, life, reach, draw, swirl, low;
uniform vec3 sand, deep, weed, water, muck;
uniform vec2 flow, boat;
in vec2 at;
out vec4 color;
vec2 onBay(vec2 p) { return p / (2.0 * extent * ${MARGIN}) + 0.5; }
float shore(vec2 p) {
  float wobble = (texture(noise, p * 0.021).r - 0.5) * 3.4 + (texture(noise, p * 0.09).g - 0.5) * 1.1;
  return texture(coast, onBay(p)).r * ${COAST.far.toFixed(1)} - ${COAST.land.toFixed(1)} + wobble;
}
// Bends and turns the way into the noise, so that its grid never shows.
vec2 bent(vec2 p, float by) {
  vec2 q = mat2(0.80, 0.60, -0.60, 0.80) * p;
  return q + (texture(noise, q * 0.019 + 0.13).rg + texture(noise, q * 0.071).gr * 0.4 - 0.7) * by;
}
// How foul the water is, without the squares it is kept in.
float dirt(vec2 p) {
  vec2 w = (texture(noise, p * 0.05 + 0.4).rg + texture(noise, p * 0.13).gr * 0.5 - 0.75) * 3.6 * sqrt(size);
  vec2 e = vec2(1.1, 0.0) / vec2(textureSize(murk, 0));
  vec2 q = onBay(p + w);
  return (texture(murk, q).r * 2.0 + texture(murk, q + e.xy).r + texture(murk, q - e.xy).r
    + texture(murk, q + e.yx).r + texture(murk, q - e.yx).r) / 6.0;
}
float light(vec2 p, float dense) {
  vec2 q = bent(p, 6.0) * dense;
  float a = texture(noise, q + vec2(time * 0.011, time * 0.007)).a;
  float b = texture(noise, q * 1.27 + vec2(-time * 0.009, time * 0.012) + 0.37).a;
  return min(a, b);
}
`;

export const BED = `${SHARED}
void main() {
  vec2 p = at;
  float h = shore(p);
  float foul = dirt(p);
  float alive = smoothstep(0.55, 0.12, foul) * (0.35 + 0.65 * life);
  vec2 s = p / size;
  float big = texture(noise, s * 0.012).r;
  float mid = texture(noise, s * 0.045 + 0.3).g;
  float fine = texture(noise, s * 0.23).b;
  if (h < 0.0) {
    // The land: wet sand, dry sand, then grass.
    vec3 dry = mix(vec3(0.93, 0.84, 0.64), vec3(0.87, 0.74, 0.52), mid);
    vec3 grass = mix(vec3(0.36, 0.58, 0.30), vec3(0.24, 0.46, 0.27), smoothstep(0.35, 0.65, mid));
    grass = mix(grass, vec3(0.55, 0.70, 0.36), smoothstep(0.62, 0.7, fine) * 0.5);
    float edge = h + (mid - 0.5) * 1.6;
    vec3 c = mix(dry, grass, smoothstep(-2.6, -3.1, edge));
    c *= mix(1.0, 0.8, smoothstep(-3.6, -2.7, edge) * smoothstep(-2.4, -2.7, edge));
    c = mix(c, c * vec3(0.72, 0.68, 0.62), smoothstep(-0.9, -0.1, h));
    c *= 0.94 + fine * 0.12;
    color = vec4(c, 1.0);
    return;
  }
  float far = smoothstep(1.0, 12.0, h + (big - 0.5) * 9.0);
  vec3 c = mix(sand, deep, far * 0.86);
  // Ripples in the sand, a little bent.
  float r = sin((s.x * 0.8 + s.y * 2.3) + (mid - 0.5) * 14.0);
  c *= 1.0 + 0.055 * r * (1.0 - far * 0.7);
  float patches = smoothstep(0.52, 0.66, texture(noise, bent(s, 16.0) * 0.017 + 0.6).g + (fine - 0.5) * 0.2);
  vec3 grown = mix(vec3(dot(weed, vec3(0.33)) * 0.9), weed, alive);
  c = mix(c, grown * (0.72 + fine * 0.5), patches * 0.7);
  c = mix(c, mix(c, vec3(dot(c, vec3(0.32))) * vec3(1.0, 1.0, 0.92), 0.55), 1.0 - alive);
  c *= 0.93 + fine * 0.14;
  float dance = pow(light(s, 0.075), 2.0);
  c += dance * vec3(0.95, 1.0, 0.86) * 0.62 * (0.2 + 0.8 * alive) * (1.0 - far * 0.45);
  color = vec4(c, 1.0);
}`;

export const WATER = `${SHARED}
void main() {
  vec2 p = at;
  float h = shore(p);
  if (h < -0.35) { color = vec4(0.0); return; }
  float edge = smoothstep(-0.35, 0.1, h);
  vec2 off = p - boat;
  float d = length(off);
  float turn = atan(off.y, off.x);
  // The mouth draws the water in; the whirl winds it up.
  float inside = smoothstep(reach, reach * 0.55, d);
  vec2 q = p - flow * time;
  float wind = swirl * inside * (2.6 + 2.0 * (1.0 - d / max(reach, 0.1)));
  float cs = cos(wind), sn = sin(wind);
  q = mix(q, boat + mat2(cs, sn, -sn, cs) * off, swirl * inside);
  float foul = dirt(p);
  float scum = texture(noise, q * 0.035 + time * 0.0016).g;
  float film = texture(noise, q * 0.11 - time * 0.003).r;
  float thick = smoothstep(0.03, 0.75, foul + (scum - 0.5) * 0.42 * smoothstep(0.02, 0.25, foul));
  // Clear water, a shade over the bed.
  vec4 clear = vec4(water, 0.08 + 0.13 * smoothstep(0.0, 12.0, h));
  vec3 mud = mix(muck * 0.74, muck * 1.18, smoothstep(0.3, 0.7, scum));
  mud = mix(mud, mud * vec3(0.72, 0.82, 0.86) + 0.05, smoothstep(0.56, 0.6, film) * 0.55);
  // An oily shimmer lies on the worst of it.
  float sheen = smoothstep(0.62, 0.95, foul) * smoothstep(0.55, 0.75, film);
  mud += sheen * 0.10 * vec3(sin(film * 40.0) + 0.6, sin(film * 40.0 + 2.1) + 0.5, sin(film * 40.0 + 4.2) + 0.8);
  vec3 c = mix(clear.rgb, mud, thick);
  float a = mix(clear.a, 0.93, thick);
  // The rim where the dirt ends.
  float rim = smoothstep(0.10, 0.2, thick) * smoothstep(0.44, 0.22, thick);
  c = mix(c, mud * 1.3 + 0.1, rim * 0.5);
  float glint = light(p / size * vec2(0.8, 1.5) + 31.0, 0.05);
  float calm = texture(noise, p / size * 0.03 + vec2(time * 0.004, 0.0)).r;
  float sun = smoothstep(0.42, 0.75, glint) * smoothstep(0.45, 0.7, calm) * (1.0 - thick * 0.8);
  c = mix(c, vec3(1.0), sun * 0.6);
  a = max(a, sun * 0.42);
  // Foam where waves meet the land.
  float beat = h - 0.5 - 0.45 * sin(time * 0.9 + p.x * 0.24 + p.y * 0.19);
  float froth = texture(noise, p * 0.16 + time * 0.004).g;
  float foam = smoothstep(0.32, 0.0, abs(beat) - (froth - 0.45) * 0.9) * 0.85;
  foam = max(foam, smoothstep(0.16, 0.0, abs(beat - 1.5) - (froth - 0.62) * 0.9) * 0.5);
  if (draw > 0.0 && d < reach * 1.05) {
    float in01 = d / reach;
    float lanes = texture(noise, vec2(turn * 0.955 + swirl * (1.0 - in01) * 0.9, in01 * 0.28 + time * (0.32 + swirl * 0.5))).g;
    float pullIn = smoothstep(0.55, 0.68, lanes) * smoothstep(1.0, 0.72, in01) * smoothstep(0.12, 0.4, in01);
    float line = smoothstep(0.03, 0.0, abs(in01 - 0.985)) * (0.55 + 0.45 * sin(turn * 26.0 + time * 3.0));
    foam = max(foam, (pullIn * (0.34 + swirl * 0.5) + line * 0.5) * draw);
    float arm = sin(turn * 3.0 + log(in01 + 0.06) * 5.2 + time * 9.0);
    foam = max(foam, swirl * smoothstep(0.35, 0.95, arm + (froth - 0.5)) * smoothstep(1.0, 0.8, in01) * 0.9);
    a = mix(a, 0.75, swirl * smoothstep(0.42, 0.05, in01));
    c = mix(c, deep * 0.55, swirl * smoothstep(0.42, 0.05, in01));
  }
  c = mix(c, vec3(1.0, 1.0, 0.97), foam);
  a = max(a, foam);
  a *= edge;
  color = vec4(clamp(c, 0.0, 1.0) * a, a);
}`;
