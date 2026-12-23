/** Flat pictures drawn many at a time: shadows, stickers, the aiming line, drops and scraps. */
import {
  type CanvasTexture,
  DynamicDrawUsage,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
} from 'three';
import { lcg } from './skins.js';

const PICTURES = ['soft', 'drop', 'shard', 'scrap', 'ring', 'cracker', 'clock', 'chalk'] as const;
export type Picture = (typeof PICTURES)[number];
const CELL = 128;
const COLS = 4;
const ROWS = 2;

const PAINT: Record<Picture, (c: CanvasRenderingContext2D) => void> = {
  soft(c) {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 62);
    g.addColorStop(0, 'rgb(255 255 255 / 1)');
    g.addColorStop(0.45, 'rgb(255 255 255 / 0.72)');
    g.addColorStop(1, 'rgb(255 255 255 / 0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  },
  drop(c) {
    c.fillStyle = '#e4e4e4';
    c.beginPath();
    c.arc(64, 64, 54, 0, 7);
    c.fill();
    c.fillStyle = '#fff';
    c.beginPath();
    c.ellipse(48, 44, 22, 16, -0.6, 0, 7);
    c.fill();
  },
  shard(c) {
    c.fillStyle = '#fff';
    c.beginPath();
    for (const [x, y] of [
      [14, 58],
      [34, 24],
      [58, 34],
      [86, 14],
      [116, 52],
      [96, 78],
      [78, 74],
      [62, 108],
      [44, 84],
    ] as const)
      c.lineTo(x, y);
    c.fill();
    c.fillStyle = 'rgb(0 0 0 / 0.16)';
    c.beginPath();
    c.moveTo(14, 58);
    c.lineTo(44, 84);
    c.lineTo(62, 108);
    c.lineTo(78, 74);
    c.lineTo(50, 66);
    c.fill();
  },
  scrap(c) {
    c.fillStyle = '#fff';
    c.fillRect(24, 40, 80, 48);
    c.fillStyle = 'rgb(0 0 0 / 0.18)';
    c.fillRect(24, 68, 80, 20);
  },
  ring(c) {
    c.strokeStyle = '#fff';
    c.lineWidth = 9;
    c.beginPath();
    c.arc(64, 64, 54, 0, 7);
    c.stroke();
  },
  cracker(c) {
    c.translate(64, 66);
    c.rotate(0.5);
    c.fillStyle = '#fff6e2';
    c.beginPath();
    c.roundRect(-30, -46, 60, 100, 14);
    c.fill();
    c.fillStyle = '#d8281f';
    c.beginPath();
    c.roundRect(-22, -36, 44, 82, 7);
    c.fill();
    c.fillStyle = '#ffce3a';
    c.fillRect(-22, -26, 44, 9);
    c.fillRect(-22, 27, 44, 9);
    c.fillStyle = 'rgb(255 255 255 / 0.35)';
    c.fillRect(-15, -36, 8, 82);
    c.strokeStyle = '#3b2a1a';
    c.lineWidth = 6;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(0, -38);
    c.quadraticCurveTo(2, -54, 18, -52);
    c.stroke();
    c.fillStyle = '#ffb21f';
    c.beginPath();
    for (let i = 0; i < 16; i++) {
      const r = i % 2 ? 6 : 14;
      c.lineTo(21 + Math.cos((i / 16) * 6.283) * r, -52 + Math.sin((i / 16) * 6.283) * r);
    }
    c.fill();
  },
  clock(c) {
    c.fillStyle = '#fff6e2';
    c.beginPath();
    c.arc(64, 64, 58, 0, 7);
    c.fill();
    c.fillStyle = '#2b7fc4';
    c.beginPath();
    c.arc(64, 64, 49, 0, 7);
    c.fill();
    c.fillStyle = '#f7fbff';
    c.beginPath();
    c.arc(64, 64, 38, 0, 7);
    c.fill();
    c.strokeStyle = '#1c3550';
    c.lineWidth = 9;
    c.lineCap = 'round';
    c.beginPath();
    c.moveTo(64, 38);
    c.lineTo(64, 64);
    c.lineTo(82, 73);
    c.stroke();
  },
  chalk(c) {
    const rng = lcg(9);
    c.fillStyle = '#fff';
    c.beginPath();
    c.arc(64, 64, 42, 0, 7);
    c.fill();
    c.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 90; i++) {
      c.globalAlpha = 0.5;
      c.fillRect(rng() * 128, rng() * 128, 3 + rng() * 5, 2 + rng() * 4);
    }
  },
};

export function paintSprites(): HTMLCanvasElement {
  const el = document.createElement('canvas');
  el.width = CELL * COLS;
  el.height = CELL * ROWS;
  const c = el.getContext('2d') as CanvasRenderingContext2D;
  PICTURES.forEach((name, i) => {
    c.save();
    c.translate((i % COLS) * CELL, Math.floor(i / COLS) * CELL);
    c.beginPath();
    c.rect(1, 1, CELL - 2, CELL - 2);
    c.clip();
    PAINT[name](c);
    c.restore();
  });
  return el;
}

const vertex = /* glsl */ `
attribute vec4 box;
attribute vec2 look;
attribute vec4 tint;
varying vec2 vUv;
varying vec4 vTint;
void main() {
  float col = mod(look.y, ${COLS}.0);
  float row = floor(look.y / ${COLS}.0);
  vUv = vec2((col + uv.x) / ${COLS}.0, 1.0 - (row + 1.0 - uv.y) / ${ROWS}.0);
  vTint = tint;
  float s = sin(look.x);
  float c = cos(look.x);
  vec2 p = position.xy * box.zw;
  p = vec2(p.x * c - p.y * s, p.x * s + p.y * c);
  gl_Position = projectionMatrix * viewMatrix * vec4(box.x + p.x, -box.y + p.y, 0.0, 1.0);
}`;
const fragment = /* glsl */ `
uniform sampler2D map;
varying vec2 vUv;
varying vec4 vTint;
void main() {
  gl_FragColor = texture2D(map, vUv) * vTint;
  #include <colorspace_fragment>
}`;

export type Rgb = [number, number, number];

/** A CSS `#rrggbb` as the linear colour the shaders work in. */
export function rgb(hex: string): Rgb {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v / 255) ** 2.2) as Rgb;
}

export class SpriteMesh {
  readonly mesh: Mesh;
  private readonly box: InstancedBufferAttribute;
  private readonly look: InstancedBufferAttribute;
  private readonly tint: InstancedBufferAttribute;
  private readonly geometry = new InstancedBufferGeometry();
  private count = 0;

  constructor(
    map: CanvasTexture,
    order: number,
    private readonly most: number,
  ) {
    const plane = new PlaneGeometry(1, 1);
    this.geometry.index = plane.index;
    this.geometry.setAttribute('position', plane.getAttribute('position'));
    this.geometry.setAttribute('uv', plane.getAttribute('uv'));
    const attribute = (name: string, size: number) => {
      const made = new InstancedBufferAttribute(new Float32Array(most * size), size);
      made.setUsage(DynamicDrawUsage);
      this.geometry.setAttribute(name, made);
      return made;
    };
    this.box = attribute('box', 4);
    this.look = attribute('look', 2);
    this.tint = attribute('tint', 4);
    this.mesh = new Mesh(
      this.geometry,
      new ShaderMaterial({
        uniforms: { map: { value: map } },
        vertexShader: vertex,
        fragmentShader: fragment,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = false;
  }

  begin() {
    this.count = 0;
  }

  add(
    picture: Picture,
    x: number,
    y: number,
    w: number,
    h: number,
    color: Rgb,
    alpha = 1,
    turn = 0,
  ) {
    if (this.count >= this.most) return;
    const i = this.count++;
    this.box.setXYZW(i, x, y, w, h);
    this.look.setXY(i, turn, PICTURES.indexOf(picture));
    this.tint.setXYZW(i, ...color, alpha);
  }

  end() {
    this.geometry.instanceCount = this.count;
    for (const attribute of [this.box, this.look, this.tint]) attribute.needsUpdate = true;
  }
}
