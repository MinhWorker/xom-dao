/** The dark table the board stands on: a window's light over it, through the shadows of bamboo leaves. */
import { surface } from './sprites.js';

/** The shadows are painted this many times smaller, which is also what blurs them. */
const SOFT = 14;

const random = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

/** Sprays of slim leaves hanging in from the upper left, `size` canvas pixels a leaf. */
function bamboo(width: number, height: number, size: number) {
  const { canvas, ctx } = surface(width / SOFT + 2, height / SOFT + 2);
  const r = random(4021);
  const n = Math.round(((width + height) / size) * 2.6);
  ctx.scale(1 / SOFT, 1 / SOFT);
  ctx.fillStyle = 'rgb(9 7 5 / 0.27)';
  for (let i = 0; i < n; i++) {
    // Thicker near the window's corner than far from it.
    const [x, y] = [r() ** 1.35 * width, r() ** 1.35 * height];
    const hang = 0.55 + r() * 0.75;
    const leaves = 3 + Math.floor(r() * 3);
    for (let k = 0; k < leaves; k++) {
      const long = size * (0.75 + r() * 0.5);
      const wide = long * (0.1 + r() * 0.05);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(hang + (k - (leaves - 1) / 2) * 0.46 + r() * 0.12);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(long * 0.35, -wide, long, 0);
      ctx.quadraticCurveTo(long * 0.35, wide, 0, 0);
      ctx.fill();
      ctx.restore();
    }
  }
  return canvas;
}

/** A tile of faint grain, which also keeps the slow gradients from showing in bands. */
function grain() {
  const { canvas, ctx } = surface(192, 192);
  const image = ctx.createImageData(192, 192);
  const r = random(7);
  for (let i = 0; i < image.data.length; i += 4) {
    const light = r() < 0.5 ? 255 : 0;
    image.data.set([light, light, light, r() * 7], i);
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

/** Paints the table over all of `ctx`; `plain` leaves the leaves out. */
export function paintTable(ctx: CanvasRenderingContext2D, ratio: number, plain: boolean) {
  const { width, height } = ctx.canvas;
  ctx.fillStyle = '#4b443c';
  ctx.fillRect(0, 0, width, height);
  if (!plain) {
    const size = Math.min(210 * ratio, Math.max(width, height) * 0.17);
    const leaves = bamboo(width, height, size);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(leaves, 0, 0, leaves.width * SOFT, leaves.height * SOFT);
  }
  const far = Math.hypot(width, height);
  const light = ctx.createRadialGradient(width * 0.16, -height * 0.1, 0, width * 0.3, 0, far);
  light.addColorStop(0, 'rgb(255 222 176 / 0.2)');
  light.addColorStop(0.28, 'rgb(150 120 90 / 0.06)');
  light.addColorStop(0.6, 'rgb(14 12 11 / 0.42)');
  light.addColorStop(1, 'rgb(10 9 9 / 0.76)');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = ctx.createPattern(grain(), 'repeat') as CanvasPattern;
  ctx.fillRect(0, 0, width, height);
}
