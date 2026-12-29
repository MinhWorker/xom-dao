/** The five places the fights are in, painted once per window. `ground` is where feet stand. */
type Ctx = CanvasRenderingContext2D;

/** Where the ground is, as a share of the height. */
export const groundAt = (w: number, h: number) => (h > w ? 0.7 : 0.83);

const LAND = [
  {
    sky: ['#2f5a5e', '#8fae6e', '#f0d08a'],
    far: '#4a7a5e',
    mid: '#2f5a48',
    near: '#1d3b36',
    ground: ['#5a7a3a', '#2c4a2e'],
  },
  {
    sky: ['#1a2f4a', '#2f6a70', '#7ab08a'],
    far: '#2a5a5e',
    mid: '#1f4548',
    near: '#142c34',
    ground: ['#4a5f3a', '#1f3430'],
  },
  {
    sky: ['#1c1630', '#3a2a52', '#5a4470'],
    far: '#33264a',
    mid: '#271c3c',
    near: '#181028',
    ground: ['#5a4a62', '#2a2038'],
  },
  {
    sky: ['#3a5a8c', '#8ab0d4', '#e4eef4'],
    far: '#a4c0dc',
    mid: '#6a8cb4',
    near: '#3a5a84',
    ground: ['#eef5fa', '#a4bcd8'],
  },
  {
    sky: ['#1f0c1e', '#6a1a24', '#e0552a'],
    far: '#4a1524',
    mid: '#33101e',
    near: '#1c0a16',
    ground: ['#4a2a30', '#1f0f1a'],
  },
] as const;

/** Whole numbers that look thrown, the same for a land each time. */
const cast = (seed: number) => {
  let n = seed * 7919 + 13;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
};

export function paintLand(ctx: Ctx, w: number, h: number, id: number) {
  const land = LAND[id] ?? LAND[0];
  const u = Math.min(h / 390, w / 390);
  const floor = h * groundAt(w, h);
  const next = cast(id + 1);
  const sky = ctx.createLinearGradient(0, 0, 0, floor);
  land.sky.forEach((c, i) => {
    sky.addColorStop([0, 0.6, 1][i] as number, c);
  });
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  const ridge = (y: number, rough: number, step: number, fill: string, sharp = false) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(-10, h);
    ctx.lineTo(-10, y);
    for (let x = -10; x < w + step; x += step) {
      const top = y - next() * rough;
      if (sharp) {
        ctx.lineTo(x + step / 2, top);
        ctx.lineTo(x + step, y - next() * rough * 0.2);
      } else ctx.quadraticCurveTo(x + step / 2, top - rough * 0.5, x + step, y);
    }
    ctx.lineTo(w + 10, h);
    ctx.fill();
  };
  const disc = (x: number, y: number, r: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  };
  const trunk = (x: number, wide: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(x - wide * 0.4, -5);
    ctx.lineTo(x + wide * 0.4, -5);
    ctx.quadraticCurveTo(x + wide * 0.4, floor * 0.7, x + wide * 0.9, floor + 8 * u);
    ctx.lineTo(x - wide * 0.9, floor + 8 * u);
    ctx.quadraticCurveTo(x - wide * 0.4, floor * 0.7, x - wide * 0.4, -5);
    ctx.fill();
  };
  if (id === 0) {
    disc(w * 0.62, floor * 0.62, 46 * u, '#ffe9b0');
    ridge(floor * 0.82, 60 * u, 130 * u, land.far);
    for (let i = 0; i < w / (70 * u); i++)
      disc(
        i * 74 * u + next() * 30 * u,
        floor * 0.84 - next() * 30 * u,
        (34 + next() * 24) * u,
        land.mid,
      );
    ctx.fillStyle = land.mid;
    ctx.fillRect(0, floor * 0.84, w, h);
    for (let x = 0; x < w; x += (150 + next() * 90) * u) trunk(x + 10 * u, 22 * u, land.near);
    for (let i = 0; i < w / (56 * u); i++)
      disc(i * 60 * u, next() * 14 * u, (30 + next() * 24) * u, land.near);
  } else if (id === 1) {
    disc(w * 0.44, floor * 0.3, 32 * u, '#f0f4d0');
    ridge(floor * 0.76, 50 * u, 160 * u, land.far);
    ctx.fillStyle = '#3f8080';
    ctx.fillRect(0, floor * 0.8, w, h);
    ctx.fillStyle = 'rgb(220 255 230 / 0.35)';
    for (let i = 0; i < 16; i++)
      ctx.fillRect(next() * w, floor * (0.81 + next() * 0.17), (30 + next() * 60) * u, 2 * u);
    for (let i = 0; i < w / (26 * u); i++) {
      const x = i * 27 * u + next() * 18 * u;
      const tall = (50 + next() * 80) * u;
      ctx.strokeStyle = i % 2 ? land.mid : land.near;
      ctx.lineWidth = 3.4 * u;
      ctx.beginPath();
      ctx.moveTo(x, floor + 4);
      ctx.quadraticCurveTo(x, floor - tall * 0.6, x + (next() - 0.4) * 30 * u, floor - tall);
      ctx.stroke();
      if (i % 3 === 0) {
        ctx.lineWidth = 9 * u;
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#6b4430';
        ctx.beginPath();
        ctx.moveTo(x, floor - tall);
        ctx.lineTo(x, floor - tall - 18 * u);
        ctx.stroke();
      }
    }
  } else if (id === 2) {
    ridge(floor * 0.7, 80 * u, 110 * u, land.far, true);
    ridge(floor * 0.9, 90 * u, 90 * u, land.mid, true);
    ctx.fillStyle = land.near;
    for (let x = -20 * u; x < w; x += 44 * u) {
      const deep = (30 + next() * 100) * u;
      ctx.beginPath();
      ctx.moveTo(x, -5);
      ctx.lineTo(x + 54 * u, -5);
      ctx.lineTo(x + (20 + next() * 16) * u, deep);
      ctx.fill();
    }
    for (let i = 0; i < 6; i++) {
      const x = (0.06 + i * 0.17 + next() * 0.06) * w;
      const size = (22 + next() * 26) * u;
      const y = floor + 2 * u;
      const halo = ctx.createRadialGradient(x, y - size, 0, x, y - size, size * 3);
      halo.addColorStop(0, i % 2 ? 'rgb(120 220 255 / 0.4)' : 'rgb(230 140 255 / 0.4)');
      halo.addColorStop(1, 'rgb(120 120 255 / 0)');
      ctx.fillStyle = halo;
      ctx.fillRect(x - size * 3, y - size * 4, size * 6, size * 6);
      for (const [lean, k] of [
        [-0.5, 0.7],
        [0.5, 0.8],
        [0, 1.2],
      ] as const) {
        ctx.fillStyle = i % 2 ? (k > 1 ? '#a8ecff' : '#5ab4dc') : k > 1 ? '#f0b8ff' : '#b070d8';
        ctx.beginPath();
        ctx.moveTo(x - size * 0.2, y);
        ctx.lineTo(x + (lean - 0.2) * size, y - size * k);
        ctx.lineTo(x + lean * size, y - size * (k + 0.3));
        ctx.lineTo(x + (lean + 0.2) * size, y - size * k);
        ctx.lineTo(x + size * 0.2, y);
        ctx.fill();
      }
    }
  } else if (id === 3) {
    ridge(floor * 0.74, 190 * u, 190 * u, land.far, true);
    ctx.fillStyle = 'rgb(255 255 255 / 0.4)';
    ctx.fillRect(0, floor * 0.7, w, 26 * u);
    ridge(floor * 0.92, 130 * u, 150 * u, land.mid, true);
    for (let i = 0; i < w / (62 * u); i++) {
      const x = i * 66 * u + next() * 26 * u;
      const tall = (76 + next() * 60) * u;
      for (let k = 0; k < 3; k++) {
        ctx.fillStyle = k === 2 ? '#e4eef6' : land.near;
        const top = floor - tall + k * tall * 0.2;
        const wide = (12 + k * 8) * u;
        if (k === 2) {
          ctx.beginPath();
          ctx.moveTo(x, floor - tall - 4 * u);
          ctx.lineTo(x + 8 * u, floor - tall + 16 * u);
          ctx.lineTo(x - 8 * u, floor - tall + 16 * u);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.moveTo(x, top);
          ctx.lineTo(x + wide * 1.3, top + tall * 0.6);
          ctx.lineTo(x - wide * 1.3, top + tall * 0.6);
          ctx.fill();
        }
      }
    }
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 70; i++)
      disc(next() * w, next() * floor, (1 + next() * 2.4) * u, 'rgb(255 255 255 / 0.8)');
  } else {
    disc(w * 0.56, floor * 0.42, 58 * u, '#ffb03a');
    ridge(floor * 0.8, 170 * u, 170 * u, land.far, true);
    // The gate.
    const gx = w * 0.56;
    const gate = (x: number, wide: number, tall: number) => {
      ctx.fillStyle = land.near;
      ctx.fillRect(x - wide / 2, floor - tall, wide * 0.22, tall);
      ctx.fillRect(x + wide / 2 - wide * 0.22, floor - tall, wide * 0.22, tall);
      ctx.fillRect(x - wide / 2, floor - tall, wide, tall * 0.2);
      ctx.beginPath();
      ctx.moveTo(x - wide * 0.72, floor - tall - 12 * u);
      ctx.quadraticCurveTo(
        x - wide * 0.4,
        floor - tall + 4 * u,
        x - wide * 0.3,
        floor - tall - 26 * u,
      );
      ctx.lineTo(x + wide * 0.3, floor - tall - 26 * u);
      ctx.quadraticCurveTo(
        x + wide * 0.4,
        floor - tall + 4 * u,
        x + wide * 0.72,
        floor - tall - 12 * u,
      );
      ctx.lineTo(x + wide * 0.5, floor - tall + 10 * u);
      ctx.lineTo(x - wide * 0.5, floor - tall + 10 * u);
      ctx.fill();
    };
    gate(gx, 130 * u, 190 * u);
    gate(gx - 118 * u, 78 * u, 132 * u);
    gate(gx + 118 * u, 78 * u, 132 * u);
    ridge(floor * 0.99, 40 * u, 70 * u, land.mid, true);
  }
  const ground = ctx.createLinearGradient(0, floor, 0, h);
  ground.addColorStop(0, land.ground[0]);
  ground.addColorStop(1, land.ground[1]);
  ctx.fillStyle = ground;
  ctx.beginPath();
  ctx.moveTo(0, floor + 4 * u);
  ctx.quadraticCurveTo(w / 2, floor - 10 * u, w, floor + 4 * u);
  ctx.lineTo(w, h);
  ctx.lineTo(0, h);
  ctx.fill();
  for (let i = 0; i < 26; i++) {
    const x = next() * w;
    const y = floor + (12 + next() * (h - floor)) * 1;
    ctx.fillStyle = id === 4 && i % 3 === 0 ? 'rgb(255 122 30 / 0.8)' : 'rgb(20 10 30 / 0.16)';
    ctx.beginPath();
    ctx.ellipse(x, y, (12 + next() * 26) * u, (2 + next() * 3) * u, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}
