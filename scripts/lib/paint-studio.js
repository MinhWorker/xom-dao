// The studio the board Games' painters share (`co-vua-paint.js`, `co-tuong-paint.js`), run in headless
// Chromium by `paint-page.mjs`: turned shapes, painted wood, and a renderer that lights a model with
// many small lights (soft shadows and ambient shade) and gives it back as a sprite of a parallel view.
import * as THREE from 'three';

/** The parallel view: one unit is one square; a height is `rise` tall on screen, a depth `depth`. */
let view = { rise: 0.6, depth: 0.8 };
export function setView(next) {
  view = next;
}

const canvas = document.createElement('canvas');
const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.BasicShadowMap;
renderer.setClearColor(0, 0);

export function rng(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

// ---- Textures -------------------------------------------------------------------------------

export function painted(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Straight-grained wood: a base colour, long wavering streaks and short pores. */
export function wood(seed, base, dark, light, { streaks = 120, pores = 900, wave = 10 } = {}) {
  return painted(512, 512, (g, w, h) => {
    const r = rng(seed);
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const rings = r() * 0.02 + 0.012;
    for (let k = 0; k < streaks; k++) {
      const x0 = r() * w;
      g.strokeStyle = r() < 0.6 ? dark : light;
      g.globalAlpha = 0.05 + r() * 0.2;
      g.lineWidth = 0.6 + r() * r() * 9;
      g.beginPath();
      const phase = r() * 6;
      const amp = wave * (0.4 + r() * 0.6);
      for (let y = -8; y <= h + 8; y += 8) {
        const x = x0 + Math.sin(y * rings * 0.7 + phase) * amp + Math.sin(y * 0.031 + phase) * 1.5;
        if (y < 0) g.moveTo(x, y);
        else g.lineTo(x, y);
      }
      g.stroke();
    }
    g.fillStyle = dark;
    for (let k = 0; k < pores; k++) {
      g.globalAlpha = 0.12 + r() * 0.28;
      g.fillRect(r() * w, r() * h, 0.8 + r() * 0.7, 3 + r() * 14);
    }
    g.globalAlpha = 1;
  });
}

export const matte = (o) => new THREE.MeshPhysicalMaterial(o);

/** Points of a profile: `[radius, height]` corners, `ring(r, y, h, out)` a rounded bead and
 * `curve(...)` a smooth run through points. */
export function profile(...parts) {
  const out = [];
  for (const part of parts)
    for (const [r, y] of part) out.push(new THREE.Vector2(Math.max(r, 0.0005), y));
  return out;
}
export const at = (r, y) => [[r, y]];
/** A bead from height `y` to `y + h`, standing `out` proud of radius `r`. */
export const ring = (r, y, h, out) =>
  Array.from({ length: 13 }, (_, i) => {
    const a = (Math.PI * i) / 12;
    return [r + Math.sin(a) * out, y + ((1 - Math.cos(a)) / 2) * h];
  });
export const curve = (...points) =>
  new THREE.SplineCurve(points.map(([r, y]) => new THREE.Vector2(r, y)))
    .getPoints(points.length * 10)
    .map((p) => [p.x, p.y]);

export const lathe = (points, seg = 128) => new THREE.LatheGeometry(points, seg);

export function mesh(geometry, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

// ---- Light ----------------------------------------------------------------------------------

/** The lights: a broad warm window up and to the left, a sky dome and a little bounce. */
function lights(n, sun = 2.35, sky = 1.5, spread = 0.52) {
  const r = rng(77);
  const out = [];
  const key = new THREE.Vector3(-0.62, 1, -0.18).normalize();
  const n1 = Math.round(n * 0.4);
  for (let i = 0; i < n1; i++) {
    const v = key
      .clone()
      .addScaledVector(new THREE.Vector3(r() - 0.5, r() - 0.5, r() - 0.5), spread)
      .normalize();
    out.push({ v, rgb: [1, 0.9, 0.74].map((c) => (c * sun) / n1) });
  }
  const n2 = n - n1;
  for (let i = 0; i < n2; i++) {
    // Cosine-weighted dome, golden-angle spread.
    const u = (i + 0.5) / n2;
    const a = i * 2.39996;
    const s = Math.sqrt(u) * 0.985;
    const v = new THREE.Vector3(Math.cos(a) * s, Math.sqrt(1 - s * s), Math.sin(a) * s);
    const k = sky * (1 + 0.3 * v.z);
    out.push({ v, rgb: [0.8, 0.88, 1].map((c) => (c * k) / n2) });
  }
  // Shuffled so each pass mixes both.
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** The room the lacquer and brass reflect: a dark café with a bright window and a pale ceiling. */
const environment = (() => {
  const s = new THREE.Scene();
  const box = (w, h, d, x, y, z, color) => {
    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    s.add(m);
    return m;
  };
  const c = (r, g, b) => new THREE.Color(r, g, b);
  box(20, 12, 20, 0, 2, 0, c(0.13, 0.1, 0.08));
  box(20, 0.1, 20, 0, -3.5, 0, c(0.2, 0.13, 0.08));
  for (let i = 0; i < 4; i++) box(0.2, 1.1, 5.6, -8, 2.2 + i * 1.5, -2, c(9, 7.6, 5.6));
  box(6, 0.2, 5, 2, 7.6, 0, c(1.7, 1.8, 2));
  box(9, 2.6, 0.2, 0, 3.2, 9.4, c(3.4, 2.7, 1.9));
  box(0.2, 5, 2, 8.5, 3, 4, c(1.8, 1.5, 1.2));
  const pm = new THREE.PMREMGenerator(renderer);
  return pm.fromScene(s, 0.02).texture;
})();

const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const quad = new THREE.Mesh(
  new THREE.PlaneGeometry(2, 2),
  new THREE.ShaderMaterial({
    uniforms: { map: { value: null }, k: { value: 1 }, tone: { value: 0 }, alpha: { value: 1 } },
    vertexShader:
      'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float k; uniform float tone; uniform float alpha; varying vec2 u;
      vec3 film(vec3 x){ x *= 1.0; return clamp((x*(2.2*x+0.1))/(x*(2.0*x+0.72)+0.12), 0.0, 1.0); }
      void main(){
        vec4 c = texture2D(map, u) * k;
        if (tone > 0.5) {
          float a = clamp(c.a, 0.0, 1.0);
          vec3 v = a > 0.001 ? c.rgb / a : vec3(0.0);
          v = pow(film(v), vec3(1.0/2.2));
          c = vec4(v * a, a);
        }
        gl_FragColor = vec4(c.rgb, c.a * alpha);
      }`,
    blending: THREE.CustomBlending,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneFactor,
    depthTest: false,
    depthWrite: false,
    transparent: true,
  }),
);
const quadScene = new THREE.Scene().add(quad);

/**
 * Renders `object` in the parallel view into a canvas of `w` × `h` squares at `px` per square, the
 * world's origin `foot` above the bottom and in the middle (or at `left`). `n` lights, four a pass, the
 * camera nudged each pass (which also smooths the edges). With `raw` it returns the light itself.
 */
export function render(
  object,
  {
    w,
    h,
    foot,
    px,
    n = 160,
    left = w / 2,
    radius = 2,
    map = 1024,
    raw = false,
    camera: own,
    sun,
    sky,
    spread,
  },
) {
  const [W, H] = [Math.round(w * px), Math.round(h * px)];
  renderer.setSize(W, H, false);
  const type = { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace };
  const one = new THREE.WebGLRenderTarget(W, H, type);
  const sum = new THREE.WebGLRenderTarget(W, H, type);
  const scene = new THREE.Scene().add(object);
  const camera = own ?? new THREE.OrthographicCamera(-left, w - left, h - foot, -foot, 0.1, 60);
  if (!own) {
    camera.position.set(0, view.depth * 25, view.rise * 25);
    camera.lookAt(0, 0, 0);
  }
  const rig = Array.from({ length: 4 }, () => {
    const l = new THREE.DirectionalLight();
    l.castShadow = true;
    l.shadow.mapSize.set(map, map);
    l.shadow.normalBias = (12 * radius) / (2 * map);
    l.shadow.bias = -0.0006;
    Object.assign(l.shadow.camera, {
      left: -radius,
      right: radius,
      top: radius,
      bottom: -radius,
      near: 0.5,
      far: 40,
    });
    l.shadow.camera.updateProjectionMatrix();
    scene.add(l, l.target);
    return l;
  });
  const all = lights(n, sun, sky, spread);
  const passes = Math.ceil(all.length / 4);
  const r = rng(5);
  const u = quad.material.uniforms;
  renderer.setRenderTarget(sum);
  renderer.clear();
  const add = (k, alpha = 1) => {
    renderer.setRenderTarget(sum);
    renderer.autoClear = false;
    u.map.value = one.texture;
    u.k.value = k;
    u.alpha.value = alpha;
    u.tone.value = 0;
    renderer.render(quadScene, quadCamera);
    renderer.autoClear = true;
  };
  // The lacquer reflects only the room (below): small lights would show as dots in it.
  const lacquer = new Map();
  scene.traverse((m) => m.material?.clearcoat && lacquer.set(m.material, m.material.clearcoat));
  for (const m of lacquer.keys()) m.clearcoat = 1e-4;
  for (let i = 0; i < passes; i++) {
    camera.setViewOffset(W, H, r() - 0.5, r() - 0.5, W, H);
    rig.forEach((l, k) => {
      const light = all[(i * 4 + k) % all.length];
      l.position.copy(light.v).multiplyScalar(15);
      // Each pass carries a share of the whole light, so the mean of the passes is the picture.
      l.color.setRGB(...light.rgb.map((c) => c * passes));
    });
    renderer.setRenderTarget(one);
    renderer.render(scene, camera);
    add(1 / passes);
  }
  if (!raw) {
    for (const [m, value] of lacquer) m.clearcoat = value;
    for (const l of rig) l.color.setRGB(0, 0, 0);
    scene.environment = environment;
    scene.environmentIntensity = SHINE;
    const calm = Math.max(3, Math.round(passes / 4));
    for (let i = 0; i < calm; i++) {
      camera.setViewOffset(W, H, r() - 0.5, r() - 0.5, W, H);
      renderer.setRenderTarget(one);
      renderer.render(scene, camera);
      // Its alpha would count the object twice.
      add(1 / calm, 0);
    }
  }
  for (const l of rig) l.dispose();
  const out = document.createElement('canvas');
  out.width = W;
  out.height = H;
  if (raw) {
    const data = new Uint16Array(W * H * 4);
    renderer.readRenderTargetPixels(sum, 0, 0, W, H, data);
    one.dispose();
    sum.dispose();
    return {
      W,
      H,
      light: (x, y) => THREE.DataUtils.fromHalfFloat(data[((H - 1 - y) * W + x) * 4 + 1]),
    };
  }
  renderer.setRenderTarget(null);
  u.map.value = sum.texture;
  u.k.value = u.alpha.value = 1;
  u.tone.value = 1;
  renderer.render(quadScene, quadCamera);
  out.getContext('2d').drawImage(canvas, 0, 0);
  one.dispose();
  sum.dispose();
  return out;
}
/** How strongly the room reflects. */
const SHINE = 0.46;

export function sheet(cols, rows, cell, draw) {
  const [w, h] = [Math.round(cell.w * cell.px), Math.round(cell.h * cell.px)];
  const c = document.createElement('canvas');
  c.width = cols * w;
  c.height = rows * h;
  const g = c.getContext('2d');
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < cols; col++) g.drawImage(draw(col, row), col * w, row * h);
  return c;
}

/** A sheet of the soft shadows that `build(col)` throws on the board, as black of varying alpha. */
export function shadowSheet(cols, cell, n, build) {
  const white = new THREE.MeshLambertMaterial({ color: '#fff' });
  const ground = () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2), white);
    m.receiveShadow = true;
    // A hair under the foot, which would otherwise not darken what it stands on.
    m.position.y = -0.035;
    return m;
  };
  const size = { ...cell, n, raw: true };
  const open = render(ground(), size);
  return sheet(cols, 1, cell, (col) => {
    const g = build(col);
    g.traverse((m) => {
      if (m.isMesh)
        m.material = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    });
    const lit = render(new THREE.Group().add(ground(), g), size);
    const c = document.createElement('canvas');
    c.width = lit.W;
    c.height = lit.H;
    const ctx = c.getContext('2d');
    const image = ctx.createImageData(lit.W, lit.H);
    for (let y = 0; y < lit.H; y++)
      for (let x = 0; x < lit.W; x++) {
        const k = 1 - lit.light(x, y) / open.light(x, y);
        // Fades out before the cell's edge.
        const edge = Math.min(x, y, lit.W - 1 - x, lit.H - 1 - y) / 10;
        image.data[(y * lit.W + x) * 4 + 3] =
          Math.max(0, Math.min(1, k * 1.05 - 0.012)) * Math.min(1, edge) * 255;
      }
    ctx.putImageData(image, 0, 0);
    return c;
  });
}
