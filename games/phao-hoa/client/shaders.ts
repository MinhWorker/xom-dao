/** The show's shaders. All output is premultiplied; light has no alpha, so one blend does for all. */

/** The land by night, and what the fire in the sky shows of it. */
export const LAND_VERTEX = `
out vec2 at;
void main() {
  at = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = vec4(at.x * 2.0 - 1.0, 1.0 - at.y * 2.0, 0.0, 1.0);
}`;
export const LAND_FRAGMENT = `
in vec2 at;
uniform sampler2D night;
uniform sampler2D lit;
uniform vec3 glow;
uniform float shore;
uniform float now;
out vec4 color;
void main() {
  vec2 p = at;
  float deep = max(0.0, (at.y - shore) / (1.0 - shore));
  p.x += sin(at.y * 420.0 + now * 1.7) * sin(at.y * 97.0 - now) * 0.003 * step(0.0001, deep);
  vec3 sky = glow * 0.16 * smoothstep(-0.2, 1.0, at.y / shore) * step(at.y, shore);
  color = vec4(texture(night, p).rgb + texture(lit, p).rgb * glow + sky, 1.0);
}`;

/**
 * Streaks of fire: each instance is one \`Fire\`, whose sparks fly as in \`server/game/fire.ts\`. After the
 * sparks that light shells come fainter ones between them.
 */
export const SPARK_VERTEX = `
layout(location = 0) in vec4 a; // x, y, born, life
layout(location = 1) in vec4 b; // direction, arc, sparks
layout(location = 2) in vec4 c; // far, fall, tail, width
layout(location = 3) in vec4 d; // colour, twinkle
layout(location = 4) in vec4 e; // colour of the fainter sparks, seed
uniform vec4 view;   // scale and offset to clip space
uniform vec2 px;     // a pixel in clip space
uniform float now;
uniform int parts;
uniform float extra; // fainter sparks for each true one
uniform vec4 mirror; // the shore in clip space, squash, strength, on
out vec3 light;
out float side;

float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }

void main() {
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  light = vec3(0.0);
  int strip = 2 * parts + 4;
  int spark = gl_VertexID / strip;
  int k = clamp(gl_VertexID % strip - 1, 0, 2 * parts + 1);
  side = float(k & 1) * 2.0 - 1.0;
  float f = float(k >> 1) / float(parts);
  float u = (now - a.z) / a.w;
  float n = b.w;
  float i = float(spark);
  if (u <= 0.0 || u > 1.5 || i >= n + floor(n * extra)) return;

  bool faint = i >= n;
  float r = hash(i + e.w * 7.0);
  float turn = b.z > 0.0
    ? (faint ? r - 0.5 : (n > 1.0 ? i / (n - 1.0) - 0.5 : 0.0)) * b.z
    : (faint ? i + r : i) * 6.2831853 / n;
  vec2 ray = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * b.xy;
  float far = c.x * (faint ? 0.42 + 0.55 * hash(i * 3.1 + e.w) : 1.0);

  float t = max(0.0, u - c.z * (1.0 - f));
  float w = 1.0 - min(t, 1.0);
  vec2 p = a.xy + ray * far * (1.0 - w * w * w) + vec2(0.0, c.y * t * t);
  vec2 along = ray * far * 3.0 * max(w * w, 0.02) + vec2(0.0, 2.0 * c.y * t);
  vec2 q = p * view.xy + view.zw;
  vec2 dir = normalize(along * view.xy / px);
  float thick = c.w * (faint ? 0.62 : 1.0) * (0.2 + 0.8 * f) * (1.0 - 0.75 * step(0.99, f));
  // Near the middle there is room only for thin ones, or they melt into a white blot.
  float room = far * (1.0 - w * w * w) * view.x / px.x * (b.z > 0.0 ? b.z : 6.28) / (n * (1.0 + extra));
  if (n > 1.0) thick = min(thick, 0.35 + room * 0.55);
  vec2 off = vec2(-dir.y, dir.x) * side * thick;

  float fade = 1.0 - smoothstep(0.62, 1.4, u);
  float twinkle = mix(1.0, 0.35 + 1.5 * step(0.55, hash(i + floor(now * 22.0 + r * 9.0))), d.w * smoothstep(0.35, 0.7, u));
  vec3 hue = faint ? e.rgb * 0.6 : d.rgb;
  hue = mix(vec3(1.0, 0.96, 0.86), hue, smoothstep(0.0, 0.32, u + (1.0 - f) * 0.3));
  light = hue * f * f * fade * twinkle * (faint ? 0.8 : 1.25);
  if (mirror.w > 0.0) {
    q.y = mirror.x - (q.y - mirror.x) * mirror.y;
    q.x += sin(q.y * 90.0 + now * 3.0) * 0.006;
    off.y *= -0.4;
    light *= mirror.z;
  }
  gl_Position = vec4(q + off * px, 0.0, 1.0);
}`;
export const SPARK_FRAGMENT = `
in vec3 light;
in float side;
out vec4 color;
void main() {
  float s = 1.0 - side * side;
  color = vec4(light * s, 0.0);
}`;

/** Pictures from the atlas. */
export const SPRITE_VERTEX = `
layout(location = 0) in vec4 a; // x, y, width, height, all in pixels
layout(location = 1) in vec4 b; // turn, cell, strength, how much it is light
layout(location = 2) in vec4 c; // tint
uniform vec2 px;
out vec2 uv;
out vec4 tint;
out float glow;
void main() {
  vec2 v = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 o = (v - 0.5) * a.zw;
  float s = sin(b.x), co = cos(b.x);
  vec2 p = a.xy + vec2(o.x * co - o.y * s, o.x * s + o.y * co);
  gl_Position = vec4(p.x * px.x - 1.0, 1.0 - p.y * px.y, 0.0, 1.0);
  float cell = floor(b.y + 0.5);
  uv = (vec2(mod(cell, 8.0), floor(cell / 8.0)) + v * 0.98 + 0.01) / vec2(8.0, 5.0);
  tint = vec4(c.rgb * b.z, b.z);
  glow = b.w;
}`;
export const SPRITE_FRAGMENT = `
in vec2 uv;
in vec4 tint;
in float glow;
uniform sampler2D atlas;
out vec4 color;
void main() {
  color = texture(atlas, uv) * tint;
  color.a *= 1.0 - glow;
}`;
