/** A pointing hand with its fingertip at (x, y); `down` presses. Turned over, it points down. */
export function hand(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  u: number,
  down: number,
  over = false,
) {
  ctx.save();
  ctx.translate(x, y + (over ? -1 : 1) * (down ? 0 : 12 * u));
  ctx.scale(u, over ? -u : u);
  if (down) {
    ctx.strokeStyle = 'rgb(255 255 255 / 0.9)';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.rotate(-0.22);
  ctx.beginPath();
  ctx.roundRect(-7, -2, 14, 46, 7);
  ctx.roundRect(5, 21, 12, 26, 6);
  ctx.roundRect(15, 24, 11, 25, 5.5);
  ctx.roundRect(24, 28, 10, 24, 5);
  ctx.roundRect(-7, 34, 41, 34, 13);
  ctx.moveTo(-6, 58);
  ctx.quadraticCurveTo(-27, 42, -24, 34);
  ctx.quadraticCurveTo(-18, 27, -6, 42);
  ctx.closePath();
  ctx.lineJoin = 'round';
  ctx.lineWidth = 7;
  ctx.strokeStyle = '#1d1226';
  ctx.stroke();
  ctx.fillStyle = '#fff4dc';
  ctx.fill();
  ctx.restore();
}
