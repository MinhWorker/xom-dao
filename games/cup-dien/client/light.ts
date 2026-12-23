/** The pictures and materials the night is lit with. */
import * as THREE from 'three';
import { hash } from './build.js';

export const NIGHT = '#101c31';

function canvas(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const el = document.createElement('canvas');
  el.width = w;
  el.height = h;
  const ctx = el.getContext('2d');
  if (ctx) paint(ctx);
  return el;
}

/** A soft round light. */
export function glowTexture(): THREE.Texture {
  const el = canvas(128, 128, (ctx) => {
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [stop, a] of [
      [0, 1],
      [0.15, 0.62],
      [0.4, 0.2],
      [0.7, 0.05],
      [1, 0],
    ] as const)
      g.addColorStop(stop, `rgba(255,255,255,${a})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  });
  return new THREE.CanvasTexture(el);
}

/** The light along a wire: bright in the middle, gone at the long edges. */
export function stripTexture(): THREE.Texture {
  const el = canvas(8, 64, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    for (let i = 0; i <= 16; i++) {
      const d = Math.abs(i / 8 - 1);
      g.addColorStop(i / 16, `rgba(255,255,255,${(0.75 * (1 - d) ** 2.4).toFixed(3)})`);
    }
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 8, 64);
  });
  return new THREE.CanvasTexture(el);
}

/** The lane: old paving, patched and worn. */
export function groundTexture(): THREE.Texture {
  const size = 512;
  const n = 8;
  const el = canvas(size, size, (ctx) => {
    ctx.fillStyle = '#4b5361';
    ctx.fillRect(0, 0, size, size);
    const s = size / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n * 2; x++) {
        const v = 66 + hash(x, y, 1) * 20;
        ctx.fillStyle = `rgb(${v},${v + 7},${v + 20})`;
        const dx = (y % 2) * (s / 4);
        ctx.fillRect(((x * s) / 2 + dx + 1.5) % size, y * s + 1.5, s / 2 - 3, s - 3);
      }
    }
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = hash(i, 9) > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.1)';
      ctx.fillRect(hash(i, 5) * size, hash(i, 6) * size, 2 + hash(i, 7) * 3, 2);
    }
  });
  const texture = new THREE.CanvasTexture(el);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

/** The sign put up where two wires touch, or one is in the wet. */
export function dangerTexture(): THREE.Texture {
  const el = canvas(128, 128, (ctx) => {
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(64, 14);
    ctx.lineTo(118, 108);
    ctx.lineTo(10, 108);
    ctx.closePath();
    ctx.fillStyle = '#ffd233';
    ctx.strokeStyle = '#1b1b1b';
    ctx.lineWidth = 16;
    ctx.stroke();
    ctx.fill();
    ctx.beginPath();
    for (const [x, y] of [
      [70, 40],
      [48, 76],
      [62, 76],
      [56, 100],
      [82, 66],
      [67, 66],
    ] as const)
      ctx.lineTo(x, y);
    ctx.closePath();
    ctx.fillStyle = '#1b1b1b';
    ctx.fill();
  });
  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** Rain water: dark, with rings from the last drops and a broken moon. */
export function waterTexture(): THREE.Texture {
  const el = canvas(256, 256, (ctx) => {
    const g = ctx.createRadialGradient(118, 108, 10, 128, 128, 130);
    g.addColorStop(0, '#2c6f8f');
    g.addColorStop(0.6, '#17445f');
    g.addColorStop(1, '#0e2c42');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
    for (const [x, y, rings] of [
      [86, 158, 3],
      [172, 92, 2],
    ] as const) {
      for (let i = 1; i <= rings; i++) {
        ctx.strokeStyle = `rgba(190,226,240,${0.5 / i})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(x, y, i * 15, i * 13, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.fillStyle = 'rgba(226,240,250,0.75)';
    for (const [x, y, w] of [
      [92, 70, 30],
      [80, 79, 44],
      [96, 88, 26],
      [88, 97, 14],
    ] as const) {
      ctx.beginPath();
      ctx.ellipse(x + w / 2, y, w / 2, 3, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  });
  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** What copper, porcelain and water mirror: a night sky with a moon, and a warm street low down. */
export function nightSky(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  const el = canvas(64, 64, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, '#4d6c9e');
    g.addColorStop(0.45, '#2c4166');
    g.addColorStop(0.52, '#6b5a52');
    g.addColorStop(1, '#1a1f2b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  });
  const sky = new THREE.CanvasTexture(el);
  sky.colorSpace = THREE.SRGBColorSpace;
  scene.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(20, 24, 16),
      new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide }),
    ),
  );
  for (const [x, y, z, r, power] of [
    [-6, 12, -5, 2.4, 9],
    [9, 7, 6, 1.6, 2],
  ] as const) {
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(r, 16, 12),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power * 1.1) }),
    );
    lamp.position.set(x, y, z);
    scene.add(lamp);
  }
  const maker = new THREE.PMREMGenerator(renderer);
  const { texture } = maker.fromScene(scene, 0.03);
  maker.dispose();
  return texture;
}

export const shine = (options: THREE.MeshBasicMaterialParameters = {}) =>
  new THREE.MeshBasicMaterial({
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
    ...options,
  });
