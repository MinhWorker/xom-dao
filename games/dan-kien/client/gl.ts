/** The little of WebGL 2 the floor needs: one picture under everything and one list of sprites. */
import { MAP } from '../server/game/content.js';
import { FRAME } from './art.js';

const VERTEX = `
layout(location = 0) in vec4 box;    // middle, size
layout(location = 1) in vec4 turn;   // cos, sin, alpha, 1 for a flat colour and more for a soft one
layout(location = 2) in vec4 uv;
layout(location = 3) in vec4 ink;    // colour, and 1 for a round patch of the floor
uniform vec4 view;                   // scale to clip space, middle
uniform vec2 quarter;                // the window's turn
out vec2 st;
out vec2 at;
out vec4 tone;
flat out vec2 how;
void main() {
  vec2 k = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  vec2 p = (k - 0.5) * box.zw;
  p = vec2(p.x * turn.x - p.y * turn.y, p.x * turn.y + p.y * turn.x) + box.xy;
  vec2 spot = p;
  p = vec2(p.x * quarter.x - p.y * quarter.y, p.x * quarter.y + p.y * quarter.x);
  gl_Position = vec4(p * view.xy + view.zw, 0.0, 1.0);
  st = mix(uv.xy, uv.zw, k);
  if (ink.w > 0.5) st = spot;
  at = k * 2.0 - 1.0;
  tone = vec4(ink.rgb, turn.z);
  how = vec2(turn.w, ink.w);
}`;

const FRAGMENT = `
uniform sampler2D atlas;
uniform sampler2D ground;
uniform vec4 frame;                  // the floor picture's middle and size on the map
uniform vec2 sway;                   // time, and how much light plays on the floor
in vec2 st;
in vec2 at;
in vec4 tone;
flat in vec2 how;
out vec4 color;
void main() {
  if (how.y > 0.5) {
    vec3 c = texture(ground, (st - frame.xy) / frame.zw + 0.5, -0.4).rgb;
    // Branches outside sway in the light, and it falls off towards the edges.
    vec2 q = st * 0.0052;
    float t = sway.x * 0.22;
    float shade = sin(q.x * 2.1 + t + sin(q.y * 1.7 - t * 0.7) * 1.6) * sin(q.y * 2.6 - t * 0.8 + sin(q.x * 1.3 + t) * 1.3);
    c *= 1.0 + shade * 0.075 * sway.y;
    vec2 off = (st - frame.xy) / vec2(900.0, 560.0);
    c *= 1.0 - 0.34 * smoothstep(0.55, 1.5, dot(off, off));
    color = vec4(c, 1.0) * smoothstep(1.0, 0.95, length(at)) * tone.a;
    return;
  }
  // A soft shape is read from the smaller copies of the picture.
  vec4 c = texture(atlas, st, how.x > 1.0 ? how.x : -0.5);
  color = mix(vec4(c.rgb * tone.rgb, c.a), vec4(tone.rgb * c.a, c.a), min(1.0, how.x)) * tone.a;
}`;

/** Where a picture is in the atlas, and its size on the map. */
export interface Sprite {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  w: number;
  h: number;
}

const FLOATS = 16;

export class Painter {
  private readonly gl: WebGL2RenderingContext;
  private readonly data: Float32Array;
  private count = 0;
  private program!: WebGLProgram;
  private buffer!: WebGLBuffer;
  private vao!: WebGLVertexArrayObject;
  private atlas: WebGLTexture | null = null;
  private ground: WebGLTexture | null = null;
  private places: Record<string, WebGLUniformLocation | null> = {};

  constructor(
    canvas: HTMLCanvasElement,
    private readonly most: number,
  ) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
    if (!gl) throw new Error('WebGL 2');
    this.gl = gl;
    this.data = new Float32Array(most * FLOATS);
    this.build();
  }

  /** Makes all that lives on the graphics card, again after it was lost. */
  build() {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, VERTEX],
      [gl.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl.createShader(type) as WebGLShader;
      gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${source}`);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost())
        throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
    }
    gl.linkProgram(program);
    this.program = program;
    for (const name of ['view', 'quarter', 'atlas', 'ground', 'frame', 'sway'])
      this.places[name] = gl.getUniformLocation(program, name);
    this.buffer = gl.createBuffer();
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.STREAM_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.atlas = null;
    this.ground = null;
  }

  private texture(old: WebGLTexture | null, image: HTMLImageElement) {
    const { gl } = this;
    if (old) gl.deleteTexture(old);
    const made = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    return made;
  }

  setAtlas(image: HTMLImageElement) {
    this.atlas = this.texture(this.atlas, image);
  }

  setGround(image: HTMLImageElement) {
    this.ground = this.texture(this.ground, image);
  }

  /** Starts a frame with the floor: a patch so large that its round edge is out of sight. */
  begin() {
    this.count = 0;
    this.patch(MAP.w / 2, MAP.h / 2, 6000);
  }

  private put(
    ...[x, y, w, h, c, s, a, flat, u0, v0, u1, v1, r, g, b, round]: [
      ...[x: number, y: number, w: number, h: number],
      ...[c: number, s: number, a: number, flat: number],
      ...[u0: number, v0: number, u1: number, v1: number],
      ...[r: number, g: number, b: number, round: number],
    ]
  ) {
    if (this.count >= this.most) return;
    const { data } = this;
    const i = this.count++ * FLOATS;
    data[i] = x;
    data[i + 1] = y;
    data[i + 2] = w;
    data[i + 3] = h;
    data[i + 4] = c;
    data[i + 5] = s;
    data[i + 6] = a;
    data[i + 7] = flat;
    data[i + 8] = u0;
    data[i + 9] = v0;
    data[i + 10] = u1;
    data[i + 11] = v1;
    data[i + 12] = r;
    data[i + 13] = g;
    data[i + 14] = b;
    data[i + 15] = round;
  }

  /** A sprite in its own colours. */
  sprite(p: Sprite, x: number, y: number, angle = 0, size = 1, alpha = 1) {
    this.put(
      ...([x, y, p.w * size, p.h * size] as const),
      ...([Math.cos(angle), Math.sin(angle), alpha, 0] as const),
      ...([p.u0, p.v0, p.u1, p.v1] as const),
      ...([1, 1, 1, 0] as const),
    );
  }

  /** A sprite's shape in one colour, blurred by `soft`, which is the shadow of what is carried. */
  shape(
    p: Sprite,
    x: number,
    y: number,
    [r, g, b]: readonly [number, number, number],
    alpha: number,
    angle = 0,
    sx = 1,
    sy = sx,
    soft = 0,
  ) {
    this.put(
      ...([x, y, p.w * sx, p.h * sy] as const),
      ...([Math.cos(angle), Math.sin(angle), alpha, 1 + soft] as const),
      ...([p.u0, p.v0, p.u1, p.v1] as const),
      ...([r, g, b, 0] as const),
    );
  }

  /** The floor's own picture again, over what went behind something tall. */
  patch(x: number, y: number, r: number) {
    this.put(x, y, r * 2, r * 2, 1, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1);
  }

  /** Draws it all. `view` maps the turned map to clip space. */
  end(
    size: [number, number],
    view: [number, number, number, number],
    tall: boolean,
    sway: [number, number],
  ) {
    const { gl } = this;
    gl.viewport(0, 0, size[0], size[1]);
    if (!this.atlas || !this.ground) {
      gl.clearColor(0.17, 0.1, 0.07, 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return;
    }
    gl.useProgram(this.program);
    gl.uniform4f(this.places.view as WebGLUniformLocation, ...view);
    gl.uniform2f(this.places.quarter as WebGLUniformLocation, tall ? 0 : 1, tall ? -1 : 0);
    gl.uniform4f(
      this.places.frame as WebGLUniformLocation,
      ...([MAP.w / 2, MAP.h / 2, FRAME.w, FRAME.h] as const),
    );
    gl.uniform2f(this.places.sway as WebGLUniformLocation, ...sway);
    gl.uniform1i(this.places.atlas as WebGLUniformLocation, 0);
    gl.uniform1i(this.places.ground as WebGLUniformLocation, 1);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.atlas);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.ground);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.count * FLOATS);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);
  }

  get lost() {
    return this.gl.isContextLost();
  }
}
