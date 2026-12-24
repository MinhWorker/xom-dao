/** The little of WebGL 2 the sea needs: the bed, sprites under the water, the water, sprites on it. */
import { BED, SPRITE_FRAGMENT, SPRITE_VERTEX, SQUARE, WATER } from './shaders.js';

/** Where a picture is in the atlas, and its size on the map. */
export interface Sprite {
  u0: number;
  v0: number;
  u1: number;
  v1: number;
  w: number;
  h: number;
}
export type Tone = readonly [number, number, number];
const WHITE: Tone = [1, 1, 1];

const FLOATS = 20;
const SEGMENTS = 7;

/** What the two shaders of the sea are told; colours are 0 to 1. */
export interface SeaLook {
  time: number;
  /** Half of the bay, and how alive it is. */
  extent: number;
  /** How large what lives there is drawn. */
  size: number;
  life: number;
  sand: Tone;
  deep: Tone;
  weed: Tone;
  water: Tone;
  muck: Tone;
  flow: readonly [number, number];
  boat: readonly [number, number];
  /** Of the mouth's pull: how far, and 0 to 1 how strong it shows; the whirl's share. */
  reach: number;
  draw: number;
  swirl: number;
  low: boolean;
}

export interface Pose {
  angle?: number;
  sx?: number;
  sy?: number;
  alpha?: number;
  tone?: Tone;
  /** 1 fills the shape with `tone`. */
  flat?: number;
  /** Swings the tail, at `phase`. */
  bend?: number;
  phase?: number;
}

/** A list of sprites drawn with one call. */
export class Batch {
  readonly data: Float32Array;
  count = 0;
  constructor(readonly most: number) {
    this.data = new Float32Array(most * FLOATS);
  }
  put(
    p: Sprite,
    x: number,
    y: number,
    { angle = 0, sx = 1, sy, alpha = 1, tone = WHITE, flat = 0, bend = 0, phase = 0 }: Pose = {},
  ) {
    if (this.count >= this.most) return;
    const { data } = this;
    let i = this.count++ * FLOATS;
    data[i++] = x;
    data[i++] = y;
    data[i++] = p.w * sx;
    data[i++] = p.h * (sy ?? sx);
    data[i++] = Math.cos(angle);
    data[i++] = Math.sin(angle);
    data[i++] = alpha;
    data[i++] = flat;
    data[i++] = p.u0;
    data[i++] = p.v0;
    data[i++] = p.u1;
    data[i++] = p.v1;
    data[i++] = tone[0];
    data[i++] = tone[1];
    data[i++] = tone[2];
    data[i++] = 0;
    data[i++] = bend;
    data[i++] = phase;
    data[i++] = 0;
    data[i] = 0;
  }
}

interface Program {
  program: WebGLProgram;
  at(name: string): WebGLUniformLocation | null;
}

export class Painter {
  private readonly gl: WebGL2RenderingContext;
  private sprites!: Program;
  private bed!: Program;
  private water!: Program;
  private buffer!: WebGLBuffer;
  private vao!: WebGLVertexArrayObject;
  private empty!: WebGLVertexArrayObject;
  private textures: Partial<Record<'atlas' | 'noise' | 'coast' | 'murk', WebGLTexture>> = {};
  private view: [number, number, number, number] = [1, 1, 0, 0];

  constructor(
    canvas: HTMLCanvasElement,
    private readonly most: number,
  ) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false });
    if (!gl) throw new Error('WebGL 2');
    this.gl = gl;
    this.build();
  }

  private program(vertex: string, fragment: string): Program {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type) as WebGLShader;
      gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${source}`);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost())
        throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
    }
    gl.linkProgram(program);
    const places = new Map<string, WebGLUniformLocation | null>();
    return {
      program,
      at(name) {
        if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
        return places.get(name) ?? null;
      },
    };
  }

  /** Makes all that lives on the graphics card, again after it was lost. */
  build() {
    const { gl } = this;
    this.sprites = this.program(SPRITE_VERTEX, SPRITE_FRAGMENT);
    this.bed = this.program(SQUARE, BED);
    this.water = this.program(SQUARE, WATER);
    this.empty = gl.createVertexArray();
    this.buffer = gl.createBuffer();
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.most * FLOATS * 4, gl.STREAM_DRAW);
    for (let i = 0; i < 5; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.textures = {};
  }

  private texture(name: keyof typeof this.textures, wrap: number, smooth: number) {
    const { gl } = this;
    const old = this.textures[name];
    if (old) gl.deleteTexture(old);
    const made = gl.createTexture();
    this.textures[name] = made;
    gl.bindTexture(gl.TEXTURE_2D, made);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, smooth);
  }

  setAtlas(image: HTMLCanvasElement) {
    const { gl } = this;
    this.texture('atlas', gl.CLAMP_TO_EDGE, gl.LINEAR_MIPMAP_LINEAR);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  /** Four kinds of noise that repeat: the last is the light that waves throw. */
  setNoise(data: Uint8Array, side: number) {
    const { gl } = this;
    this.texture('noise', gl.REPEAT, gl.LINEAR_MIPMAP_LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, side, side, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    gl.generateMipmap(gl.TEXTURE_2D);
  }

  /** How far each place is from land, as `COAST` in `shaders.ts` packs it. */
  setCoast(data: Uint8Array, side: number) {
    this.grey('coast', data, side);
  }

  setMurk(data: Uint8Array, side: number) {
    this.grey('murk', data, side);
  }

  private grey(name: 'coast' | 'murk', data: Uint8Array, side: number) {
    const { gl } = this;
    if (!this.textures[name]) this.texture(name, gl.CLAMP_TO_EDGE, gl.LINEAR);
    gl.bindTexture(gl.TEXTURE_2D, this.textures[name] ?? null);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, side, side, 0, gl.RED, gl.UNSIGNED_BYTE, data);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
  }

  /** Starts a frame. `view` maps the map to clip space. */
  begin(size: readonly [number, number], view: [number, number, number, number]) {
    this.gl.viewport(0, 0, size[0], size[1]);
    this.view = view;
  }

  private bind(name: keyof typeof this.textures, unit: number, place: WebGLUniformLocation | null) {
    const { gl } = this;
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, this.textures[name] ?? null);
    gl.uniform1i(place, unit);
  }

  /** The bed with the land, or the surface of the water over it. */
  sea(which: 'bed' | 'water', look: SeaLook) {
    const { gl } = this;
    const { program, at } = this[which];
    gl.useProgram(program);
    gl.uniform4f(at('view'), ...this.view);
    this.bind('noise', 0, at('noise'));
    this.bind('coast', 1, at('coast'));
    this.bind('murk', 2, at('murk'));
    for (const name of ['time', 'extent', 'size', 'life', 'reach', 'draw', 'swirl'] as const)
      gl.uniform1f(at(name), look[name]);
    for (const name of ['sand', 'deep', 'weed', 'water', 'muck'] as const)
      gl.uniform3f(at(name), ...look[name]);
    gl.uniform2f(at('flow'), ...look.flow);
    gl.uniform2f(at('boat'), ...look.boat);
    gl.uniform1f(at('low'), look.low ? 1 : 0);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  draw(batch: Batch) {
    const { gl } = this;
    if (!batch.count) return;
    const { program, at } = this.sprites;
    gl.useProgram(program);
    gl.uniform4f(at('view'), ...this.view);
    this.bind('atlas', 0, at('atlas'));
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.most * FLOATS * 4, gl.STREAM_DRAW);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, batch.data, 0, batch.count * FLOATS);
    gl.uniform1f(at('segments'), SEGMENTS);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (SEGMENTS + 1) * 2, batch.count);
    batch.count = 0;
  }
}
