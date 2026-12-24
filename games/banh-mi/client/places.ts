/**
 * The ten places behind the stall. The street is measured from the stall's feet: x grows to the right, y
 * down, a person is about 150 tall, the pavement ends at y 46 and the road lies under it. A picture has to reach well past
 * what a window shows: from -1300 to 1300 across and from -1000 to 700 down.
 */
import { at, box, type Ctx, fade, line, noise, oval, path, poly, sign, stroke } from './paint.js';

const L = -1300;
const W = 2600;
const TOP = -1000;

const sky = (ctx: Ctx, ...stops: [number, string][]) => {
  ctx.fillStyle = fade(ctx, -760, -40, ...stops);
  ctx.fillRect(L, TOP, W, 1010);
};

const cloud = (ctx: Ctx, color: string, x: number, y: number, s: number) =>
  at(
    ctx,
    x,
    y,
    () =>
      path(
        ctx,
        color,
        'M-70 16C-92 14 -88 -12 -62 -10C-58 -36 -20 -42 -6 -22C10 -38 46 -30 46 -6C74 -10 84 14 60 16Z',
      ),
    s,
  );

/** Pavement of tiles with a kerb, and the road. */
function street(ctx: Ctx, walk: string, seam: string, road: string, mark: string | null) {
  box(ctx, walk, L, -34, W, 82);
  ctx.save();
  ctx.globalAlpha = 0.6;
  for (const [y, h] of [
    [-20, 1.5],
    [0, 2],
    [22, 2.4],
  ] as const)
    box(ctx, seam, L, y, W, h);
  for (let i = -26; i <= 26; i++) line(ctx, seam, 1.8, i * 46, -34, i * 62, 46);
  ctx.restore();
  box(ctx, seam, L, 46, W, 12);
  box(ctx, road, L, 58, W, 660);
  if (mark)
    for (let x = L; x < L + W; x += 190)
      poly(ctx, mark, x, 178, x + 96, 178, x + 90, 188, x - 6, 188);
}

const tree = (
  ctx: Ctx,
  x: number,
  y: number,
  s: number,
  dark: string,
  light: string,
  bloom?: string,
) =>
  at(
    ctx,
    x,
    y,
    () => {
      path(
        ctx,
        '#5b4030',
        'M-9 0C-5 -60 -10 -100 -30 -150L-20 -156C-6 -126 -2 -110 0 -96C4 -124 16 -150 32 -164L40 -156C18 -126 10 -70 12 0Z',
      );
      for (const [cx, cy, r] of [
        [-54, -170, 46],
        [0, -206, 60],
        [56, -176, 48],
        [-20, -158, 44],
        [26, -150, 40],
      ] as const)
        oval(ctx, dark, cx, cy, r, r * 0.78);
      for (const [cx, cy, r] of [
        [-62, -184, 32],
        [-8, -224, 42],
        [48, -192, 32],
      ] as const)
        oval(ctx, light, cx, cy, r, r * 0.66);
      if (bloom)
        for (let i = 0; i < 46; i++) {
          const a = noise(i, x) * 6.283;
          const d = Math.sqrt(noise(x, i)) * 92;
          oval(
            ctx,
            bloom,
            Math.cos(a) * d,
            -186 + Math.sin(a) * d * 0.62,
            5 + noise(i, i) * 7,
            4 + noise(i, 2) * 4,
          );
        }
    },
    s,
  );

const palm = (ctx: Ctx, x: number, y: number, s: number, lean = 1) =>
  at(
    ctx,
    x,
    y,
    () => {
      path(ctx, '#8a6240', 'M-10 0C-4 -90 6 -170 38 -250L50 -246C26 -170 14 -90 12 0Z');
      for (let i = 0; i < 6; i++)
        stroke(ctx, '#6d4a2f', 3, `M${-6 + i * 5} ${-30 - i * 36}q8 5 17 0`);
      for (const [a, c] of [
        [-2.9, '#2f7a4a'],
        [-2.3, '#3c9258'],
        [-1.6, '#2f7a4a'],
        [-0.8, '#3c9258'],
        [-0.1, '#2f7a4a'],
        [0.5, '#3c9258'],
        [2.6, '#266a3f'],
      ] as const)
        at(
          ctx,
          44,
          -250,
          () =>
            path(
              ctx,
              c,
              'M0 0C40 -34 96 -30 132 14C112 4 104 8 98 12C86 2 78 4 70 10C56 0 48 2 40 8C26 2 12 4 0 0Z',
            ),
          1,
          a,
        );
      oval(ctx, '#8d5a2b', 38, -240, 9);
      oval(ctx, '#a56b35', 52, -238, 9);
    },
    [s * lean, s],
  );

/** A narrow town house with shutters, as in Sài Gòn. */
function house(
  ctx: Ctx,
  x: number,
  w: number,
  h: number,
  wall: string,
  trim: string,
  shut: string,
  n: number,
) {
  const y = -34 - h;
  box(ctx, wall, x, y, w, h);
  box(ctx, trim, x - 4, y - 12, w + 8, 14);
  box(ctx, trim, x, y + h - 116, w, 8);
  const floors = Math.max(1, Math.floor((h - 130) / 96));
  for (let f = 0; f < floors; f++) {
    const fy = y + 24 + f * 96;
    for (let k = 0; k < 2; k++) {
      const wx = x + w * (0.27 + k * 0.46) - 17;
      box(ctx, trim, wx - 4, fy - 4, 42, 60, 3);
      box(ctx, shut, wx, fy, 34, 52);
      for (let r = 0; r < 6; r++) box(ctx, 'rgba(0,0,0,0.16)', wx + 2, fy + 4 + r * 8, 30, 3);
      line(ctx, wall, 2, wx + 17, fy, wx + 17, fy + 52);
      if (noise(n + f, k) > 0.55) {
        box(ctx, '#a2563a', wx - 2, fy + 50, 38, 8, 2);
        for (let q = 0; q < 5; q++)
          oval(ctx, q % 2 ? '#4f9a4a' : '#3b8a44', wx + 2 + q * 8, fy + 48, 6, 7);
        oval(ctx, '#ff7aa0', wx + 9, fy + 43, 3.4);
        oval(ctx, '#ffd23c', wx + 24, fy + 44, 3.4);
      }
    }
  }
  // The shop downstairs, its iron gate half shut.
  box(ctx, 'rgba(30,20,30,0.55)', x + 8, -140, w - 16, 106);
  for (let g = x + 12; g < x + w * 0.45; g += 7)
    box(ctx, 'rgba(255,255,255,0.22)', g, -140, 2.4, 106);
}

const wires = (ctx: Ctx, color: string) => {
  for (let i = 0; i < 5; i++)
    stroke(
      ctx,
      color,
      2,
      `M${L} ${-330 - i * 9}Q-900 ${-270 - i * 14} -560 ${-338 - i * 7}T160 ${-342 - i * 8}T900 ${-330 - i * 6}T1300 ${-334 - i * 8}`,
    );
};

const lantern = (ctx: Ctx, color: string, x: number, y: number, s = 1) =>
  at(
    ctx,
    x,
    y,
    () => {
      ctx.save();
      ctx.globalAlpha = 0.22;
      oval(ctx, color, 0, 20, 40);
      ctx.restore();
      line(ctx, '#3a2420', 2, 0, -16, 0, 2);
      oval(ctx, color, 0, 20, 19, 17);
      ctx.save();
      ctx.globalAlpha = 0.45;
      oval(ctx, '#fff2c0', 0, 20, 9, 15);
      ctx.restore();
      box(ctx, '#6b3420', -8, 1, 16, 4, 1);
      box(ctx, '#6b3420', -8, 35, 16, 4, 1);
      line(ctx, color, 2.4, -4, 40, -4, 54, 0, 40, 0, 58, 4, 40, 4, 54);
    },
    s,
  );

function alley(ctx: Ctx) {
  sky(ctx, [0, '#7fd0d8'], [0.6, '#c9ecd9'], [1, '#ffe6b0']);
  oval(ctx, '#fff3c8', 330, -520, 62);
  cloud(ctx, '#f4fbf2', -420, -560, 1.7);
  cloud(ctx, '#f4fbf2', 560, -640, 1.3);
  for (let i = 0; i < 16; i++) {
    const h = 210 + noise(i, 3) * 240;
    box(ctx, i % 2 ? '#a9d6c8' : '#b9dfcb', L + i * 168, -34 - h, 150, h);
  }
  const walls = [
    ['#f3b84c', '#fff0cc', '#2f8a7a'],
    ['#7fc4b4', '#f6f1dc', '#b5533b'],
    ['#f0927a', '#ffe9d6', '#3a6f8f'],
    ['#efe2bf', '#c98a5a', '#4a8a5c'],
    ['#8fb4d8', '#f4f4ea', '#d98a3a'],
  ] as const;
  let x = L;
  for (let i = 0; x < 1300; i++) {
    const w = 150 + noise(i, 8) * 70;
    const [a, b, c] = walls[i % walls.length] as (typeof walls)[number];
    house(ctx, x, w, 330 + noise(i, 9) * 190, a, b, c, i);
    x += w + 3;
  }
  for (const px of [-590, 470]) {
    box(ctx, '#8d8a86', px, -470, 14, 440);
    box(ctx, '#77746f', px - 40, -420, 94, 8);
  }
  wires(ctx, '#4d4a55');
  tree(ctx, 420, -26, 1.25, '#2f8a55', '#4fae66');
  street(ctx, '#e6cda6', '#c4a57e', '#7d7a86', '#efe6d0');
}

function school(ctx: Ctx) {
  sky(ctx, [0, '#5cb8ea'], [0.7, '#bfe6f4'], [1, '#fff0c9']);
  cloud(ctx, '#ffffff', -300, -600, 2);
  cloud(ctx, '#ffffff', 480, -540, 1.5);
  cloud(ctx, '#eef9ff', 60, -680, 1.2);
  box(ctx, '#f7d774', -760, -430, 1420, 400);
  box(ctx, '#e8bd4e', -760, -430, 1420, 16);
  poly(ctx, '#c8553a', -800, -428, -720, -484, 620, -484, 700, -428);
  for (let f = 0; f < 2; f++) {
    box(ctx, '#fff3cf', -760, -300 + f * 146, 1420, 14);
    for (let i = 0; i < 15; i++) {
      const wx = -730 + i * 94;
      box(ctx, '#3f7fa8', wx, -400 + f * 146, 54, 74, 3);
      box(ctx, '#8fd0ea', wx + 4, -396 + f * 146, 21, 66);
      box(ctx, '#a6dcf0', wx + 29, -396 + f * 146, 21, 66);
      box(ctx, '#e8bd4e', wx + 70, -414 + f * 146, 8, 130);
    }
  }
  box(ctx, '#efe7d2', L, -122, W, 92);
  for (let i = 0; i < 60; i++) box(ctx, '#d2c6a8', L + i * 44, -122, 5, 92);
  box(ctx, '#d2c6a8', L, -126, W, 8);
  at(ctx, 0, 0, () => {
    box(ctx, '#d8574a', -250, -330, 26, 300);
    box(ctx, '#d8574a', 224, -330, 26, 300);
    box(ctx, '#2f6fa8', -262, -372, 524, 58, 6);
    sign(ctx, 'TRƯỜNG LÀNG', '#fff3cf', 0, -341, 34);
  });
  line(ctx, '#cfc7b8', 6, 560, -30, 560, -640);
  poly(ctx, '#d8262c', 563, -636, 650, -626, 640, -600, 650, -574, 563, -582);
  path(ctx, '#ffd93b', 'M603 -622l4 11h12l-9 7l4 12l-11 -7l-10 7l3 -12l-9 -7h12Z');
  tree(ctx, -430, -20, 1.6, '#3a8a4a', '#58ab57', '#f0402c');
  tree(ctx, 430, -22, 1.35, '#3a8a4a', '#58ab57', '#f0402c');
  street(ctx, '#ecd3ae', '#cba987', '#807d8a', '#f2ead8');
  for (let i = 0; i < 40; i++)
    oval(ctx, '#f0402c', L + noise(i, 71) * W, -26 + noise(i, 72) * 66, 5, 2.6, i);
}

function station(ctx: Ctx) {
  sky(ctx, [0, '#33507f'], [0.5, '#8a7fb0'], [0.85, '#ffb18a'], [1, '#ffd9a0']);
  oval(ctx, '#ffe0a8', -300, -190, 70);
  cloud(ctx, '#c79ab8', 300, -430, 1.9);
  cloud(ctx, '#e0a9a8', -560, -330, 1.5);
  box(ctx, '#5a5a86', L, -210, W, 190);
  for (let i = 0; i < 22; i++)
    box(ctx, i % 3 ? '#4f4f7a' : '#64648f', L + i * 120, -240 - noise(i, 4) * 150, 104, 400);
  const bus = (x: number, body: string, stripe: string, to: string) =>
    at(ctx, x, -30, () => {
      box(ctx, body, -200, -190, 400, 168, 22);
      box(ctx, stripe, -200, -86, 400, 26);
      for (let i = 0; i < 6; i++)
        box(ctx, i % 2 ? '#ffe7a8' : '#bfe0ea', -182 + i * 56, -166, 48, 62, 6);
      box(ctx, '#e4f2f6', 156, -170, 38, 110, 8);
      box(ctx, '#33303f', -120, -208, 180, 20, 5);
      box(ctx, '#c98a3b', -100, -230, 60, 24, 3);
      box(ctx, '#7a5fa8', -34, -226, 50, 20, 3);
      for (const wx of [-120, 120]) {
        oval(ctx, '#2a2733', wx, -20, 32);
        oval(ctx, '#b9b6c2', wx, -20, 15);
      }
      box(ctx, '#26222d', -70, -76, 190, 0.1);
      sign(ctx, to, '#fffaf0', -30, -73, 19);
    });
  box(ctx, '#d9d3c4', -900, -470, 1800, 46);
  box(ctx, '#2f8a7a', -900, -476, 1800, 14);
  for (let i = 0; i < 7; i++) box(ctx, '#bdb6a5', -860 + i * 288, -430, 20, 400);
  box(ctx, '#d7372b', -270, -560, 540, 78, 8);
  sign(ctx, 'BẾN XE MIỀN TÂY', '#ffe08a', 0, -519, 42);
  bus(-470, '#f4f0e4', '#d7372b', 'CẦN THƠ');
  bus(450, '#ffc93c', '#2f7a4a', 'CÀ MAU');
  bus(-930, '#7fc4d8', '#fdf6e3', 'BẾN TRE');
  street(ctx, '#b9a8a6', '#8f7f88', '#565268', '#e8dcc0');
}

function pagoda(ctx: Ctx) {
  sky(ctx, [0, '#9ed9c8'], [0.6, '#e4f2cf'], [1, '#fff3cf']);
  oval(ctx, '#fffbe6', 420, -560, 58);
  path(
    ctx,
    '#8cc4a4',
    `M${L} -160C-1000 -420 -800 -430 -600 -230C-420 -470 -200 -480 60 -240C260 -430 500 -440 720 -220C900 -330 1100 -330 1300 -190V0H${L}Z`,
  );
  path(
    ctx,
    '#6fae8c',
    `M${L} -120C-1050 -260 -820 -260 -640 -140C-400 -280 -100 -250 100 -140C340 -270 700 -260 900 -130C1080 -210 1200 -190 1300 -140V0H${L}Z`,
  );
  const roof = (y: number, w: number, color: string, edge: string) => {
    path(
      ctx,
      color,
      `M${-w} ${y}C${-w * 0.8} ${y - 14} ${-w * 0.62} ${y - 40} ${-w * 0.5} ${y - 74}H${w * 0.5}C${w * 0.62} ${y - 40} ${w * 0.8} ${y - 14} ${w} ${y}L${w + 22} ${y - 26}L${w + 12} ${y + 14}H${-w - 12}L${-w - 22} ${y - 26}Z`,
    );
    box(ctx, edge, -w - 6, y + 6, w * 2 + 12, 9);
    for (let i = -8; i <= 8; i++)
      line(ctx, 'rgba(60,20,10,0.22)', 3, i * w * 0.057, y - 70, i * w * 0.11, y + 4);
  };
  box(ctx, '#c9694a', -300, -230, 600, 200);
  for (const x of [-280, -170, 150, 260]) box(ctx, '#8d2f22', x, -230, 22, 200);
  box(ctx, '#5a2a20', -130, -200, 260, 170, 6);
  roof(-240, 370, '#b5472f', '#e8b04a');
  box(ctx, '#d9805a', -190, -372, 380, 66);
  roof(-376, 240, '#b5472f', '#e8b04a');
  oval(ctx, '#e8b04a', 0, -462, 14);
  box(ctx, '#f2dfae', L, -112, 900, 80);
  box(ctx, '#f2dfae', 400, -112, 900, 80);
  box(ctx, '#b5472f', L, -124, 900, 14);
  box(ctx, '#b5472f', 400, -124, 900, 14);
  for (const x of [-420, 396]) {
    box(ctx, '#e8d09a', x, -300, 34, 270);
    box(ctx, '#b5472f', x - 10, -312, 54, 16, 3);
    oval(ctx, '#e8b04a', x + 17, -326, 14);
  }
  tree(ctx, -560, -26, 1.7, '#3f8a5c', '#62ab72');
  tree(ctx, 600, -26, 1.45, '#3f8a5c', '#62ab72');
  street(ctx, '#e4d6b0', '#c2b088', '#a89a7c', null);
  for (const x of [-400, 340]) {
    path(ctx, '#7a5240', `M${x} -8h64l-8 34h-48Z`);
    for (let i = 0; i < 3; i++) {
      oval(ctx, '#ff9fb8', x + 14 + i * 18, -30 - (i % 2) * 16, 11, 8);
      oval(ctx, '#ffd0dc', x + 14 + i * 18, -34 - (i % 2) * 16, 6, 6);
      line(ctx, '#3f8a5c', 3, x + 14 + i * 18, -22 - (i % 2) * 16, x + 30, -4);
    }
  }
}

function beach(ctx: Ctx) {
  sky(ctx, [0, '#28a5dc'], [0.7, '#9fe0ee'], [1, '#e4f7ec']);
  oval(ctx, '#fff6cf', -380, -600, 66);
  cloud(ctx, '#ffffff', 220, -600, 2.1);
  cloud(ctx, '#ffffff', 620, -480, 1.3);
  path(
    ctx,
    '#5fa6b0',
    'M-1300 -210C-1150 -330 -980 -330 -820 -210ZM420 -210C560 -380 760 -350 860 -270C960 -330 1100 -280 1200 -210Z',
  );
  path(ctx, '#4d8f8c', 'M620 -210C700 -290 800 -280 900 -210Z');
  ctx.fillStyle = fade(ctx, -214, -60, [0, '#1487b8'], [0.7, '#2fbcc8'], [1, '#8fe6d8']);
  ctx.fillRect(L, -214, W, 170);
  for (let i = 0; i < 60; i++) {
    const y = -206 + noise(i, 1) * 130;
    line(
      ctx,
      'rgba(255,255,255,0.6)',
      2 + (y + 206) / 50,
      L + noise(i, 2) * W,
      y,
      L + noise(i, 2) * W + 20 + (y + 206) / 4,
      y,
    );
  }
  const boat = (x: number, y: number, s: number, c: string) =>
    at(
      ctx,
      x,
      y,
      () => {
        path(ctx, c, 'M-60 -14C-40 12 40 12 64 -22L58 -4C44 20 -40 20 -60 -14Z');
        path(ctx, '#d7372b', 'M-56 -8C-40 12 40 12 60 -14L58 -4C44 20 -40 20 -56 -8Z');
        box(ctx, '#fdf6e3', -20, -30, 34, 24, 3);
        line(ctx, '#5b4030', 3, 20, -8, 20, -56);
        oval(ctx, '#fff', 46, -8, 4);
        oval(ctx, '#222', 47, -8, 2);
      },
      s,
    );
  boat(-420, -150, 1, '#2f7fc4');
  boat(360, -176, 0.8, '#3f9f6f');
  boat(-120, -190, 0.5, '#e8743b');
  path(ctx, '#fffbe8', `M${L} -70Q-900 -44 -500 -66T300 -62T1300 -70V0H${L}Z`);
  box(ctx, '#f6deaa', L, -52, W, 770);
  for (let i = 0; i < 170; i++)
    oval(
      ctx,
      i % 3 ? '#e6c687' : '#fff0c9',
      L + noise(i, 31) * W,
      -44 + noise(i, 32) * 420,
      4 + noise(i, 33) * 7,
      2,
    );
  palm(ctx, -470, -20, 1.6);
  palm(ctx, -640, -8, 1.3, -1);
  palm(ctx, 520, -14, 1.75, -1);
  at(ctx, 420, 4, () => {
    line(ctx, '#b07a48', 7, 0, 0, 0, -150);
    path(ctx, '#ff6f5a', 'M-90 -134C-70 -200 70 -200 90 -134Z');
    path(ctx, '#fff3d6', 'M-32 -134C-26 -186 -8 -184 0 -184C8 -184 26 -186 32 -134Z');
    poly(ctx, '#3fb0c4', 40, -8, 130, -30, 138, -20, 60, 6);
  });
  path(ctx, '#f0c9a0', 'M-430 92C-430 62 -350 62 -350 92ZM-412 70h44v-22h-44Z');
  path(ctx, '#ff8f7a', 'M560 110l12 -26l12 26l28 4l-22 18l6 28l-24 -14l-24 14l6 -28l-22 -18Z');
}

function hoiAn(ctx: Ctx) {
  sky(ctx, [0, '#1d2350'], [0.55, '#5a3f7a'], [0.85, '#d9707a'], [1, '#ffb070']);
  for (let i = 0; i < 60; i++)
    oval(ctx, '#fff3cf', L + noise(i, 11) * W, -980 + noise(i, 12) * 480, 1.2 + noise(i, 13) * 1.8);
  oval(ctx, '#ffe9b8', 300, -600, 48);
  let x = L;
  for (let i = 0; x < 1300; i++) {
    const w = 220 + noise(i, 14) * 90;
    const h = 270 + noise(i, 15) * 70;
    const y = -34 - h;
    box(ctx, i % 2 ? '#e8a53a' : '#f2ba4e', x, y, w, h);
    box(ctx, 'rgba(120,50,30,0.2)', x, y, w, h * 0.42);
    path(ctx, '#6b3a34', `M${x - 16} ${y}L${x + 22} ${y - 66}H${x + w - 22}L${x + w + 16} ${y}Z`);
    for (let k = 0; k < 12; k++)
      line(
        ctx,
        '#532a2a',
        3,
        x + 26 + (k * (w - 52)) / 11,
        y - 62,
        x - 8 + (k * (w + 16)) / 11,
        y - 3,
      );
    for (let k = 0; k < 2; k++) {
      const wx = x + w * (0.25 + 0.5 * k) - 24;
      box(ctx, '#4a2a20', wx, y + 26, 48, 70, 3);
      box(ctx, '#ffd98a', wx + 5, y + 31, 17, 60);
      box(ctx, '#ffd98a', wx + 26, y + 31, 17, 60);
    }
    box(ctx, '#532a22', x + 12, -160, w - 24, 126, 3);
    box(ctx, '#ffcf7a', x + 24, -146, w - 48, 112);
    for (let k = 0; k < 5; k++) box(ctx, '#532a22', x + 24 + (k * (w - 54)) / 4, -146, 6, 112);
    path(ctx, '#7c443a', `M${x - 4} -164L${x + 10} -196H${x + w - 10}L${x + w + 4} -164Z`);
    if (i % 2) {
      for (let q = 0; q < 26; q++)
        oval(
          ctx,
          q % 3 ? '#e2487a' : '#ff86a8',
          x + 10 + noise(q, i) * 90,
          y - 10 + noise(i, q) * 70,
          8,
          6,
        );
    }
    x += w;
  }
  const colors = ['#f0402c', '#ffb52e', '#e2487a', '#3fb58a', '#ff7d3b', '#8a6fe0'];
  for (const [y, sag, k] of [
    [-470, 40, 0],
    [-390, 46, 3],
  ] as const) {
    stroke(
      ctx,
      '#2f2030',
      2,
      `M${L} ${y}${Array.from({ length: 5 }, () => `q260 ${sag * 2} 520 0`).join('')}`,
    );
    for (let i = 0; i < 27; i++) {
      const t = ((i * 100 + k * 16) % 520) / 520;
      lantern(
        ctx,
        colors[(i + k) % 6] as string,
        L + i * 100 + k * 16,
        y + 4 * sag * t * (1 - t) + 12,
        0.92 + (i % 3) * 0.14,
      );
    }
  }
  street(ctx, '#a8705a', '#7d4a48', '#4a3350', null);
  for (let i = 0; i < 90; i++)
    oval(ctx, i % 2 ? '#553c5c' : '#604462', L + noise(i, 41) * W, 76 + noise(i, 42) * 300, 26, 8);
}

function daLat(ctx: Ctx) {
  sky(ctx, [0, '#8fb4cf'], [0.6, '#cfdfe4'], [1, '#f2efe6']);
  const pines = (y: number, n: number, s: number, dark: string, light: string, k: number) => {
    for (let i = 0; i < n; i++)
      at(
        ctx,
        L + (i + noise(i, k) * 0.7) * (W / n),
        y - noise(i, k + 1) * 26,
        () => {
          box(ctx, '#5a4640', -5, -30, 10, 34);
          for (let r = 0; r < 4; r++) {
            const w = 56 - r * 11;
            poly(ctx, dark, 0, -96 - r * 34, w, -24 - r * 34, -w, -24 - r * 34);
            poly(ctx, light, 0, -96 - r * 34, 6, -24 - r * 34, -w, -24 - r * 34);
          }
        },
        s * (0.8 + noise(i, k + 2) * 0.5),
      );
  };
  path(
    ctx,
    '#a3bccb',
    'M-1300 -260C-1000 -470 -760 -420 -560 -330C-300 -530 -60 -520 140 -350C400 -500 700 -480 900 -340C1060 -420 1200 -380 1300 -320V0H-1300Z',
  );
  path(
    ctx,
    '#83a7ae',
    'M-1300 -200C-1040 -320 -800 -330 -560 -230C-300 -360 60 -350 300 -240C560 -350 900 -330 1300 -230V0H-1300Z',
  );
  pines(-190, 24, 0.7, '#6d9698', '#7ca3a1', 50);
  ctx.save();
  ctx.globalAlpha = 0.6;
  for (let i = 0; i < 9; i++) oval(ctx, '#f6f6f0', L + i * 320, -176 + (i % 2) * 20, 270, 26);
  ctx.restore();
  box(ctx, '#a9c9cf', L, -136, W, 110);
  for (let i = 0; i < 40; i++)
    line(
      ctx,
      'rgba(255,255,255,0.5)',
      2,
      L + noise(i, 61) * W,
      -130 + noise(i, 62) * 80,
      L + noise(i, 61) * W + 50,
      -130 + noise(i, 62) * 80,
    );
  at(ctx, 330, -120, () => {
    box(ctx, '#f2e4cd', -120, -150, 250, 170);
    poly(ctx, '#9a4238', -146, -146, -40, -256, 70, -256, 156, -146);
    poly(ctx, '#7f332e', -60, -146, 10, -232, 80, -146);
    box(ctx, '#8d6a50', -84, -276, 26, 70);
    for (const x of [-94, -10, 74]) {
      box(ctx, '#8d5a40', x - 5, -110, 44, 56, 2);
      box(ctx, '#ffe3a0', x, -105, 34, 46);
      line(ctx, '#8d5a40', 3, x + 17, -105, x + 17, -59);
    }
  });
  pines(-40, 11, 1.5, '#2f5f52', '#3d7464', 80);
  for (let i = 0; i < 90; i++) {
    const x = L + noise(i, 91) * W;
    const y = -46 + noise(i, 92) * 16;
    oval(ctx, '#4f8a5a', x, y + 4, 16, 10);
    for (let k = 0; k < 3; k++)
      oval(
        ctx,
        ['#7f9ae0', '#c78ad8', '#f0f0ff'][i % 3] as string,
        x + k * 8 - 8,
        y - (k % 2) * 6,
        6,
        5,
      );
  }
  street(ctx, '#c9bfae', '#a39a8e', '#6d7078', '#e4e4dc');
}

function paris(ctx: Ctx) {
  sky(ctx, [0, '#8fa8e0'], [0.55, '#e4c4d8'], [1, '#ffe0b8']);
  cloud(ctx, '#fbe6ec', -500, -580, 2);
  cloud(ctx, '#fbe6ec', 200, -700, 1.5);
  at(
    ctx,
    -330,
    -40,
    () => {
      const c = '#7a6a8a';
      path(
        ctx,
        c,
        'M-150 0C-90 -120 -44 -300 -14 -640H14C44 -300 90 -120 150 0H104C80 -70 40 -110 0 -110C-40 -110 -80 -70 -104 0Z',
      );
      path(ctx, '#e4c4d4', 'M-54 -166C-40 -200 -30 -240 -24 -290H24C30 -240 40 -200 54 -166Z');
      path(ctx, '#d8b4cc', 'M-18 -336L-9 -520H9L18 -336Z');
      for (const [y, w] of [
        [-130, 84],
        [-306, 44],
        [-560, 24],
      ] as const)
        box(ctx, '#665878', -w, y, w * 2, 17, 2);
      line(ctx, c, 5, 0, -640, 0, -700);
      for (let i = 0; i < 7; i++)
        line(ctx, c, 4, -50 + i * 4, -176 - i * 18, 50 - i * 4, -176 - i * 18);
      for (let i = 0; i < 9; i++) line(ctx, c, 3, -18 + i, -340 - i * 20, 18 - i, -340 - i * 20);
    },
    1.02,
  );
  const block = (x: number, w: number, h: number, wall: string) => {
    const y = -34 - h;
    path(ctx, '#5f6f8f', `M${x} ${y}L${x + 16} ${y - 76}H${x + w - 16}L${x + w} ${y}Z`);
    box(ctx, wall, x, y, w, h);
    box(ctx, '#d8c4a4', x - 5, y - 6, w + 10, 12);
    const n = Math.floor(w / 72);
    for (let k = 0; k < n; k++) {
      const wx = x + (w / n) * (k + 0.5) - 16;
      box(ctx, '#f6ead2', wx, y - 56, 32, 40, 4);
      box(ctx, '#7f93b8', wx + 5, y - 51, 22, 34);
      for (let f = 0; f < Math.floor((h - 120) / 98); f++) {
        const fy = y + 24 + f * 98;
        box(ctx, '#fbf3e0', wx - 5, fy - 5, 42, 72, 2);
        box(ctx, (k + f) % 4 ? '#7f93b8' : '#ffe0a0', wx, fy, 32, 64);
        line(ctx, '#fbf3e0', 3, wx + 16, fy, wx + 16, fy + 64);
        box(ctx, '#3a3444', wx - 9, fy + 44, 50, 3);
        for (let r = 0; r < 7; r++) box(ctx, '#3a3444', wx - 7 + r * 7.6, fy + 44, 2, 24);
        box(ctx, '#3a3444', wx - 9, fy + 67, 50, 3);
      }
    }
    box(ctx, '#7a2f45', x + 14, -146, w - 28, 112);
    box(ctx, '#ffdfa0', x + 28, -118, w - 56, 84);
  };
  block(-1300, 380, 420, '#ecdcc0');
  block(-900, 330, 470, '#f2e4cb');
  block(130, 380, 440, '#f0e0c4');
  block(516, 360, 480, '#e8d6b8');
  block(882, 420, 430, '#f2e4cb');
  for (const x of [-540, 420]) {
    line(ctx, '#33303f', 8, x, -26, x, -250);
    oval(ctx, 'rgba(255,230,160,0.35)', x, -276, 46);
    path(ctx, '#fff0c0', `M${x - 16} -256L${x - 11} -296H${x + 11}L${x + 16} -256Z`);
    poly(ctx, '#33303f', x - 16, -296, x, -314, x + 16, -296);
    box(ctx, '#33303f', x - 10, -40, 20, 16, 3);
  }
  street(ctx, '#d2c2bc', '#ad9ca0', '#77718a', null);
  for (let r = 0; r < 14; r++)
    for (let i = 0; i < 46; i++)
      box(
        ctx,
        (i + r) % 3 ? '#807a93' : '#6c667f',
        L + i * 58 + (r % 2) * 29,
        62 + r * 24,
        52,
        19,
        7,
      );
}

function tokyo(ctx: Ctx) {
  sky(ctx, [0, '#0d1033'], [0.6, '#2b1f5c'], [1, '#7a3a8a']);
  at(ctx, -330, -60, () => {
    path(
      ctx,
      '#e8503c',
      'M-90 0C-50 -140 -24 -320 -7 -560H7C24 -320 50 -140 90 0H62C44 -70 20 -90 0 -90C-20 -90 -44 -70 -62 0Z',
    );
    for (const [y, w] of [
      [-150, 60],
      [-330, 34],
    ] as const)
      box(ctx, '#ffe9d6', -w, y, w * 2, 22, 3);
    line(ctx, '#ffe9d6', 5, 0, -560, 0, -620);
  });
  for (let i = 0; i < 20; i++) {
    const h = 240 + noise(i, 21) * 330;
    const x = L + i * 132;
    if (x > -470 && x < -230) continue;
    box(ctx, i % 2 ? '#1c1a4a' : '#241f56', x, -34 - h, 126, h);
    for (let k = 0; k < 40; k++)
      if (noise(i, k + 40) > 0.45)
        box(
          ctx,
          noise(k, i) > 0.7 ? '#7fe0ff' : '#ffd98a',
          x + 12 + (k % 5) * 22,
          -20 - h + Math.floor(k / 5) * 32,
          12,
          16,
        );
  }
  const neon = (
    x: number,
    y: number,
    w: number,
    h: number,
    back: string,
    glow: string,
    draw: () => void,
  ) => {
    ctx.save();
    ctx.shadowColor = glow;
    ctx.shadowBlur = 26;
    box(ctx, back, x, y, w, h, 6);
    ctx.restore();
    ctx.strokeStyle = glow;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(x + 5, y + 5, w - 10, h - 10, 4);
    ctx.stroke();
    draw();
  };
  neon(-620, -420, 74, 230, '#3a0f4a', '#ff5fc4', () => {
    for (const [i, c] of ['S', 'U', 'S', 'H', 'I'].entries())
      sign(ctx, c, '#ffd0ee', -583, -390 + i * 42, 34);
  });
  neon(250, -500, 210, 74, '#0f2f4a', '#4fe0ff', () =>
    sign(ctx, 'KARAOKE', '#d6f7ff', 355, -461, 32),
  );
  neon(500, -400, 78, 210, '#4a2a0a', '#ffb52e', () => {
    for (const [i, c] of ['R', 'A', 'M', 'E', 'N'].entries())
      sign(ctx, c, '#fff0c0', 539, -372 + i * 38, 31);
  });
  neon(-230, -420, 150, 60, '#0f3a2a', '#5fffb0', () =>
    sign(ctx, '24 GIỜ', '#d8ffe8', -155, -388, 27),
  );
  for (let i = 0; i < 12; i++) {
    const x = L + i * 220;
    box(ctx, i % 2 ? '#30265f' : '#3a2a5c', x, -210, 214, 180);
    box(ctx, '#ffe3a0', x + 14, -130, 186, 98);
    for (let k = 0; k < 5; k++)
      box(ctx, i % 2 ? '#d7372b' : '#2f4f9a', x + 14 + k * 38, -140, 34, 40);
  }
  tree(ctx, 440, -24, 1.25, '#d86a9a', '#ffa3c4');
  tree(ctx, -520, -24, 1.35, '#d86a9a', '#ffa3c4');
  street(ctx, '#4f4678', '#352f5c', '#1d1a3a', '#8a86c0');
  ctx.save();
  ctx.globalAlpha = 0.28;
  for (const [x, c] of [
    [-583, '#ff5fc4'],
    [355, '#4fe0ff'],
    [539, '#ffb52e'],
    [-155, '#5fffb0'],
  ] as const)
    for (let k = 0; k < 6; k++)
      oval(ctx, c, x + (noise(k, x) - 0.5) * 40, 74 + k * 26, 70 - k * 8, 5);
  ctx.restore();
  for (let i = 0; i < 60; i++)
    oval(ctx, '#ffb8d2', L + noise(i, 71) * W, -28 + noise(i, 72) * 200, 4.6, 2.4, i);
}

function moon(ctx: Ctx) {
  sky(ctx, [0, '#05060f'], [0.7, '#0f1230'], [1, '#23264f']);
  for (let i = 0; i < 220; i++)
    oval(
      ctx,
      i % 7 ? '#ffffff' : '#ffd9a0',
      L + noise(i, 11) * W,
      -1000 + noise(i, 12) * 860,
      0.8 + noise(i, 13) ** 3 * 3,
    );
  ctx.save();
  ctx.globalAlpha = 0.16;
  oval(ctx, '#8ad0ff', 330, -540, 150);
  ctx.restore();
  ctx.save();
  ctx.beginPath();
  ctx.arc(330, -540, 122, 0, 7);
  ctx.clip();
  box(ctx, '#2f8fd8', 200, -670, 260, 260);
  path(
    ctx,
    '#5fb86a',
    'M230 -640C290 -680 330 -640 312 -610C350 -600 330 -560 300 -556C290 -520 250 -530 246 -570C220 -580 214 -620 230 -640ZM370 -560C410 -580 460 -550 440 -500C420 -450 370 -450 366 -500C350 -520 350 -550 370 -560Z',
  );
  path(
    ctx,
    'rgba(255,255,255,0.8)',
    'M210 -560C260 -580 330 -570 380 -590C360 -570 300 -556 210 -548ZM280 -480C330 -496 400 -480 440 -500C410 -470 330 -466 280 -470Z',
  );
  path(ctx, 'rgba(5,6,20,0.42)', 'M330 -670C420 -640 420 -440 330 -410H470V-670Z');
  ctx.restore();
  path(
    ctx,
    '#6d6f8f',
    'M-1300 -120C-1100 -220 -940 -190 -800 -120C-600 -230 -420 -200 -260 -110C0 -200 240 -170 420 -110C620 -210 860 -190 1000 -120C1120 -170 1230 -150 1300 -120V0H-1300Z',
  );
  path(
    ctx,
    '#8a8caa',
    'M-1300 -70C-1000 -130 -700 -110 -400 -70C-100 -120 300 -100 600 -70C900 -120 1100 -100 1300 -70V0H-1300Z',
  );
  at(ctx, -420, -56, () => {
    line(ctx, '#c9b06a', 7, -46, -44, -84, 0, -100, 0);
    line(ctx, '#c9b06a', 7, 46, -44, 84, 0, 100, 0);
    poly(ctx, '#d9b04a', -58, -30, -66, -84, 66, -84, 58, -30);
    poly(ctx, '#f2d27a', -58, -30, -66, -84, 0, -84, -4, -30);
    path(ctx, '#d5dbe6', 'M-52 -84L-60 -126L-34 -164H34L60 -126L52 -84Z');
    path(ctx, '#eef1f6', 'M-52 -84L-60 -126L-34 -164H0V-84Z');
    oval(ctx, '#33425f', 14, -124, 15);
    line(ctx, '#d5dbe6', 4, 0, -164, 0, -196);
    path(ctx, '#d5dbe6', 'M-20 -204Q0 -178 20 -204Z');
  });
  at(ctx, 420, -50, () => {
    line(ctx, '#d5dbe6', 5, 0, 0, 0, -170);
    poly(ctx, '#d8262c', 3, -168, 96, -168, 96, -106, 3, -106);
    path(ctx, '#ffd93b', 'M49 -160l5.500 15h16l-13 10l5 16l-14 -10l-13 10l5 -16l-13 -10h16Z');
  });
  box(ctx, '#b4b6cc', L, -50, W, 770);
  for (let i = 0; i < 46; i++) {
    const x = L + noise(i, 51) * W;
    const y = -34 + noise(i, 52) * 420;
    const r = 14 + noise(i, 53) * 50;
    oval(ctx, '#8f91ae', x, y, r, r * 0.3);
    oval(ctx, '#a3a5c0', x, y + r * 0.07, r * 0.86, r * 0.22);
    path(
      ctx,
      '#d2d4e4',
      `M${x - r} ${y}A${r} ${r * 0.3} 0 0 0 ${x + r} ${y}A${r} ${r * 0.38} 0 0 1 ${x - r} ${y}Z`,
    );
  }
}

const PAINTERS = [alley, school, station, pagoda, beach, hoiAn, daLat, paris, tokyo, moon];

/** Paints a place, from the sky to the road. */
export const paintPlace = (ctx: Ctx, place: number) => PAINTERS[place]?.(ctx);

/** Which places are dark, where lamps glow. */
export const NIGHT = new Set([2, 5, 8, 9]);
