/**
 * Draws on one canvas over the page (CSS px): sprites, gathered into one instanced call, and generals'
 * paintings. Two canvases have one each: the generals at the table, and the effects above everything.
 */
import type { Kind } from '../server/game/cards.js';
import type { GeneralId } from '../server/game/generals.js';
import { AURAS, sheetOf } from './heroes.js';
import { type Mark, partOf } from './marks.js';
import { HERO_FRAGMENT, HERO_VERTEX, SPRITE_FRAGMENT, SPRITE_VERTEX } from './shaders.js';

export type Rgb = readonly [number, number, number];
export interface SpriteLook {
  turn?: number;
  color?: Rgb;
  alpha?: number;
  /** 0 covers what is under it, 1 only adds light. */
  add?: number;
  /** The part of a stroke that is drawn, along its length. */
  from?: number;
  to?: number;
  flip?: boolean;
}
export interface HeroLook {
  x: number;
  y: number;
  w: number;
  h: number;
  /** The part of the painting (0 to 1) that fills the box: x0, y0, x1, y1. */
  crop?: readonly [number, number, number, number];
  radius?: number;
  /** How far (px) the top leans over the bottom. */
  slant?: number;
  turn?: number;
  alpha?: number;
  time?: number;
  power?: number;
  hurt?: number;
  grey?: number;
  crack?: number;
  burn?: number;
  blink?: number;
  /** 0 leaves out the painted scene behind the general. */
  scenery?: number;
  /** 1 is a silhouette. */
  ink?: number;
}

const FLOATS = 17;
const MOST = 1400;
const WHITE: Rgb = [1, 1, 1];

export class Painter {
  readonly ok: boolean;
  width = 1;
  height = 1;
  private readonly gl: WebGL2RenderingContext;
  private readonly sprites!: WebGLProgram;
  private readonly heroes!: WebGLProgram;
  private readonly at = new Map<string, WebGLUniformLocation | null>();
  private readonly data = new Float32Array(FLOATS * MOST);
  private count = 0;
  private readonly buffer!: WebGLBuffer;
  private readonly spriteArray!: WebGLVertexArrayObject;
  private readonly heroArray!: WebGLVertexArrayObject;
  private readonly sheets: (WebGLTexture | null)[] = [null, null];
  private readonly paintings = new Map<GeneralId, WebGLTexture | null>();
  /** Called when a picture has arrived, so that a still canvas is drawn again. */
  onload = () => {};

  constructor(private readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      // The splash is drawn once and photographed.
      preserveDrawingBuffer: location.search.includes('splash'),
    });
    this.gl = gl as WebGL2RenderingContext;
    this.ok = !!gl;
    if (!gl) return;
    this.sprites = this.program(SPRITE_VERTEX, SPRITE_FRAGMENT);
    this.heroes = this.program(HERO_VERTEX, HERO_FRAGMENT);
    const quad = gl.createBuffer();
    const corners = () => {
      gl.bindBuffer(gl.ARRAY_BUFFER, quad);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    };
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
    this.heroArray = gl.createVertexArray();
    gl.bindVertexArray(this.heroArray);
    corners();
    this.spriteArray = gl.createVertexArray();
    gl.bindVertexArray(this.spriteArray);
    corners();
    this.buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (const [i, size, from] of [
      [1, 4, 0],
      [2, 4, 4],
      [3, 4, 8],
      [4, 4, 12],
      [5, 1, 16],
    ] as const) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, size, gl.FLOAT, false, FLOATS * 4, from * 4);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.load(new URL('../assets/fx.webp', import.meta.url).href, (t) => {
      this.sheets[0] = t;
    });
    this.load(new URL('../assets/pictures.webp', import.meta.url).href, (t) => {
      this.sheets[1] = t;
    });
  }

  private program(vertex: string, fragment: string) {
    const { gl } = this;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment],
    ] as const) {
      const shader = gl.createShader(type) as WebGLShader;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
        throw new Error(gl.getShaderInfoLog(shader) ?? 'A shader does not compile');
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    return program;
  }

  private uniform(name: string) {
    let at = this.at.get(name);
    if (at === undefined) {
      at = this.gl.getUniformLocation(this.heroes, name);
      this.at.set(name, at);
    }
    return at;
  }

  private load(url: string, done: (texture: WebGLTexture) => void) {
    const image = new Image();
    image.onload = () => {
      const { gl } = this;
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE2);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      done(texture);
      this.onload();
    };
    image.src = url;
  }

  /** Fetches a general's painting ahead of its first use. */
  prepare(id: GeneralId) {
    if (!this.ok || this.paintings.has(id)) return;
    this.paintings.set(id, null);
    this.load(sheetOf(id), (t) => this.paintings.set(id, t));
  }
  ready(id: GeneralId) {
    return !!this.paintings.get(id);
  }

  /** Settles once these generals and all marks can be drawn, or after `most` ms. */
  async loaded(ids: readonly GeneralId[], most: number) {
    const until = performance.now() + most;
    for (const id of ids) this.prepare(id);
    const missing = () => !this.sheets[0] || !this.sheets[1] || ids.some((id) => !this.ready(id));
    while (this.ok && missing() && performance.now() < until)
      await new Promise((done) => setTimeout(done, 40));
  }

  begin(ratio: number) {
    const { gl, canvas } = this;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    const w = Math.round(this.width * ratio);
    const h = Math.round(this.height * ratio);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  }

  sprite(
    name: Mark | Kind | 'flat',
    x: number,
    y: number,
    w: number,
    h: number,
    look: SpriteLook = {},
  ) {
    if (this.count >= MOST) this.flush();
    const { turn = 0, color = WHITE, alpha = 1, add = 0, from = -1, to = 2, flip } = look;
    if (alpha <= 0.003) return;
    const part = name === 'flat' ? null : partOf(name);
    const [u0, v0, u1, v1] = part?.uv ?? [0, 0, 1, 1];
    const at = this.count++ * FLOATS;
    const { data } = this;
    data[at] = x;
    data[at + 1] = y;
    data[at + 2] = w;
    data[at + 3] = h;
    data[at + 4] = flip ? u1 : u0;
    data[at + 5] = v0;
    data[at + 6] = flip ? u0 : u1;
    data[at + 7] = v1;
    data[at + 8] = color[0];
    data[at + 9] = color[1];
    data[at + 10] = color[2];
    data[at + 11] = alpha;
    data[at + 12] = turn;
    data[at + 13] = add;
    data[at + 14] = from;
    data[at + 15] = to;
    data[at + 16] = part ? part.sheet : 2;
  }

  flush() {
    const { gl, count } = this;
    this.count = 0;
    if (!count || !this.sheets[0] || !this.sheets[1]) return;
    gl.useProgram(this.sprites);
    gl.uniform2f(gl.getUniformLocation(this.sprites, 'window'), this.width, this.height);
    for (const [i, name] of ['marks', 'pictures'].entries()) {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.sheets[i] ?? null);
      gl.uniform1i(gl.getUniformLocation(this.sprites, name), i);
    }
    gl.bindVertexArray(this.spriteArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, count * FLOATS);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);
  }

  hero(id: GeneralId, look: HeroLook) {
    const { gl } = this;
    this.prepare(id);
    const painting = this.paintings.get(id);
    if (!painting || !this.sheets[0]) return;
    this.flush();
    gl.useProgram(this.heroes);
    const one = (name: string, value: number) => gl.uniform1f(this.uniform(name), value);
    const [x0, y0, x1, y1] = look.crop ?? coverOf(look.w, look.h);
    const { kind, hot, cool } = AURAS[id];
    gl.uniform2f(this.uniform('window'), this.width, this.height);
    gl.uniform4f(this.uniform('box'), look.x, look.y, look.w, look.h);
    gl.uniform4f(this.uniform('crop'), x0, y0, x1, y1);
    gl.uniform1i(this.uniform('aura'), kind);
    gl.uniform3f(this.uniform('hot'), ...hot);
    gl.uniform3f(this.uniform('cool'), ...cool);
    one('turn', look.turn ?? 0);
    one('time', look.time ?? 0);
    one('radius', look.radius ?? 0);
    one('slant', look.slant ?? 0);
    one('alpha', look.alpha ?? 1);
    one('power', look.power ?? 0);
    one('hurt', look.hurt ?? 0);
    one('grey', look.grey ?? 0);
    one('crack', look.crack ?? 0);
    one('burn', look.burn ?? 0);
    one('blink', look.blink ?? 0);
    one('scenery', look.scenery ?? 1);
    one('ink', look.ink ?? 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sheets[0]);
    gl.uniform1i(this.uniform('marks'), 0);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, painting);
    gl.uniform1i(this.uniform('sheet'), 1);
    gl.bindVertexArray(this.heroArray);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

/** The part of a 4:5 painting that covers a box, keeping the face in sight. */
export function coverOf(w: number, h: number): [number, number, number, number] {
  const wide = w / h / 0.8;
  if (wide >= 1) {
    const tall = 1 / wide;
    const top = Math.max(0, Math.min(1 - tall, 0.43 - tall * 0.5));
    return [0, top, 1, top + tall];
  }
  return [0.5 - wide / 2, 0, 0.5 + wide / 2, 1];
}
