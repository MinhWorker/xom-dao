/** The little of WebGL 2 that the show needs. */

export function program(gl: WebGL2RenderingContext, vertex: string, fragment: string) {
  const made = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, vertex],
    [gl.FRAGMENT_SHADER, fragment],
  ] as const) {
    const shader = gl.createShader(type) as WebGLShader;
    gl.shaderSource(shader, `#version 300 es\nprecision highp float;\n${source}`);
    gl.compileShader(shader);
    gl.attachShader(made, shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost())
      throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
  }
  gl.linkProgram(made);
  const places = new Map<string, WebGLUniformLocation | null>();
  return {
    use: () => gl.useProgram(made),
    at(name: string) {
      if (!places.has(name)) places.set(name, gl.getUniformLocation(made, name));
      return places.get(name) ?? null;
    },
  };
}

/** Instances of `size` floats each, read by the shader as vec4s from location 0 on. */
export class Batch {
  data: Float32Array;
  count = 0;
  private dirty = true;
  private readonly buffer: WebGLBuffer;
  private readonly vao: WebGLVertexArrayObject;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    readonly size: number,
    readonly most: number,
  ) {
    this.data = new Float32Array(size * most);
    this.buffer = gl.createBuffer();
    this.vao = gl.createVertexArray();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < size / 4; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, size * 4, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
  }

  /** Adds one; when full, over the oldest it can find quickly. */
  add(...values: number[]) {
    const i = this.count < this.most ? this.count++ : Math.floor(Math.random() * this.most);
    this.data.set(values, i * this.size);
    this.dirty = true;
  }

  clear() {
    this.count = 0;
    this.dirty = true;
  }

  /** Drops those for which `gone` holds, given where their numbers start. */
  sweep(gone: (data: Float32Array, at: number) => boolean) {
    for (let i = this.count - 1; i >= 0; i--) {
      if (!gone(this.data, i * this.size)) continue;
      const last = --this.count;
      if (i !== last) this.data.copyWithin(i * this.size, last * this.size, (last + 1) * this.size);
      this.dirty = true;
    }
  }

  draw(vertices: number) {
    if (!this.count) return;
    const { gl } = this;
    gl.bindVertexArray(this.vao);
    if (this.dirty) {
      gl.bindBuffer(gl.ARRAY_BUFFER, this.buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, this.count * this.size);
      this.dirty = false;
    }
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, vertices, this.count);
  }
}

export function texture(gl: WebGL2RenderingContext, image: HTMLCanvasElement, mips = false) {
  const made = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, made);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  if (mips) gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(
    gl.TEXTURE_2D,
    gl.TEXTURE_MIN_FILTER,
    mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR,
  );
  return made;
}
