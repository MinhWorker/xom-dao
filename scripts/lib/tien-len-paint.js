// The paintings of `scripts/tien-len-art.mjs`, run inside a browser page: Tiến Lên's cards, its
// lacquer table and the sprites of its effects, all from paths.

const FONT = '"Be Vietnam Pro"';
const TAU = Math.PI * 2;

/** A seeded random source: the same art every run. */
function dice(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

function sheet(w, h = w) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, g: canvas.getContext('2d') };
}

const box = (g, x, y, w, h, r) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
};

// ------------------------------------------------------------------------------------- The cards

/** The atlas: 8 cells across, 7 down. A card is `CW` × `CH`, in the middle of its cell. */
const CELL = { w: 264, h: 374 };
const CW = 240;
const CH = 337;
const [JACK, QUEEN, KING, ACE, TWO] = [8, 9, 10, 11, 12];
const RANKS = ['3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A', '2'];
const RED = '#c4202c';
const BLACK = '#1d1b26';

/** A suit's shape, `s` tall, round the origin: 0 ♠, 1 ♣, 2 ♦, 3 ♥. */
function suit(g, kind, s) {
  const u = s / 2;
  g.beginPath();
  if (kind === 2) {
    g.moveTo(0, -u);
    g.quadraticCurveTo(u * 0.32, -u * 0.38, u * 0.76, 0);
    g.quadraticCurveTo(u * 0.32, u * 0.38, 0, u);
    g.quadraticCurveTo(-u * 0.32, u * 0.38, -u * 0.76, 0);
    g.quadraticCurveTo(-u * 0.32, -u * 0.38, 0, -u);
  } else if (kind === 3) {
    g.moveTo(0, u * 0.95);
    g.bezierCurveTo(-u * 0.35, u * 0.45, -u, u * 0.1, -u, -u * 0.4);
    g.bezierCurveTo(-u, -u * 1.05, -u * 0.18, -u * 1.1, 0, -u * 0.42);
    g.bezierCurveTo(u * 0.18, -u * 1.1, u, -u * 1.05, u, -u * 0.4);
    g.bezierCurveTo(u, u * 0.1, u * 0.35, u * 0.45, 0, u * 0.95);
  } else {
    if (kind === 0) {
      g.moveTo(0, -u);
      g.bezierCurveTo(u * 0.3, -u * 0.5, u * 0.95, -u * 0.2, u * 0.95, u * 0.28);
      g.bezierCurveTo(u * 0.95, u * 0.8, u * 0.25, u * 0.82, u * 0.05, u * 0.4);
      g.lineTo(-u * 0.05, u * 0.4);
      g.bezierCurveTo(-u * 0.25, u * 0.82, -u * 0.95, u * 0.8, -u * 0.95, u * 0.28);
      g.bezierCurveTo(-u * 0.95, -u * 0.2, -u * 0.3, -u * 0.5, 0, -u);
    } else {
      const r = u * 0.46;
      for (const [x, y] of [
        [0, -u * 0.52],
        [-u * 0.52, u * 0.2],
        [u * 0.52, u * 0.2],
      ]) {
        g.moveTo(x + r, y);
        g.arc(x, y, r, 0, Math.PI * 2);
      }
      g.rect(-u * 0.16, -u * 0.3, u * 0.32, u * 0.6);
    }
    g.moveTo(-u * 0.07, u * 0.2);
    g.quadraticCurveTo(-u * 0.04, u * 0.8, -u * 0.36, u);
    g.lineTo(u * 0.36, u);
    g.quadraticCurveTo(u * 0.04, u * 0.8, u * 0.07, u * 0.2);
  }
  g.closePath();
  g.fill();
}

const LINE = '#2a1a22';
const SKIN = '#f6d3ae';

const shape = (g, fill, path, line = 3) => {
  g.beginPath();
  path();
  g.fillStyle = fill;
  g.fill();
  if (line) {
    g.lineWidth = line;
    g.strokeStyle = LINE;
    g.stroke();
  }
};

const DRESS = {
  0: { robe: '#2e4a86', deep: '#1c2f5c', gold: '#e6b84f', sash: '#c4412f' },
  1: { robe: '#2f6f63', deep: '#1d4a45', gold: '#e6b84f', sash: '#c4412f' },
  2: { robe: '#d98a22', deep: '#a45a14', gold: '#f7d777', sash: '#a3262b' },
  3: { robe: '#c9372f', deep: '#8f1f22', gold: '#f0c25a', sash: '#2f6f63' },
};

/** The face every court card shares, round (0, 0). */
function face(g, rank) {
  shape(g, SKIN, () => g.ellipse(0, 0, 27, 32, 0, 0, Math.PI * 2));
  g.fillStyle = 'rgba(224, 96, 84, 0.35)';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.ellipse(s * 15, 10, 6, 4.5, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = LINE;
  g.lineCap = 'round';
  g.lineWidth = 3;
  for (const s of [-1, 1]) {
    g.beginPath();
    g.moveTo(s * 6, -10 - (rank === QUEEN ? 1 : 0));
    g.quadraticCurveTo(s * 12, rank === KING ? -17 : -15, s * 19, -9);
    g.stroke();
    g.fillStyle = LINE;
    g.beginPath();
    g.ellipse(s * 11.5, -1, 3.2, 3.8, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.lineWidth = 2.4;
  g.beginPath();
  g.moveTo(-1, 0);
  g.quadraticCurveTo(-5, 10, 1, 11);
  g.stroke();
  if (rank === QUEEN) {
    g.fillStyle = '#c4242b';
    g.beginPath();
    g.ellipse(0, 19, 6, 3.6, 0, 0, Math.PI * 2);
    g.fill();
  } else {
    g.beginPath();
    g.moveTo(-6, 19);
    g.quadraticCurveTo(0, 23, 6, 19);
    g.stroke();
  }
}

/** A cloud-and-disc roundel sewn on a robe. */
function roundel(g, x, y, r, d) {
  shape(g, d.deep, () => g.arc(x, y, r, 0, Math.PI * 2), 2.5);
  g.strokeStyle = d.gold;
  g.lineWidth = 3;
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2;
    g.beginPath();
    g.arc(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42, r * 0.34, a - 1.4, a + 1.9);
    g.stroke();
  }
}

/** The upper half of a court figure, in a frame 164 wide whose middle is (0, 0): J a guard in a
 * pointed hat, Q a lady in a great turban, K a king under a beaded crown. */
function figure(g, rank, d) {
  const headY = -62;
  shape(g, d.robe, () => {
    g.moveTo(-84, 14);
    g.bezierCurveTo(-82, -22, -48, -32, -20, -36);
    g.lineTo(20, -36);
    g.bezierCurveTo(48, -32, 82, -22, 84, 14);
    g.lineTo(84, 60);
    g.lineTo(-84, 60);
  });
  g.strokeStyle = d.deep;
  g.lineWidth = 5;
  for (const s of [-1, 1])
    for (const r of [0, 1]) {
      g.beginPath();
      g.moveTo(s * (54 + r * 15), -18 + r * 7);
      g.quadraticCurveTo(s * (46 + r * 16), 10, s * (52 + r * 14), 50);
      g.stroke();
    }
  if (rank === KING) {
    // The king: a wide collar, a roundel and a long beard.
    shape(g, d.gold, () => {
      g.moveTo(-38, -34);
      g.quadraticCurveTo(0, 8, 38, -34);
      g.lineTo(22, -38);
      g.quadraticCurveTo(0, -14, -22, -38);
    });
    roundel(g, 0, 24, 21, d);
    shape(g, d.gold, () => {
      g.moveTo(-31, headY - 12);
      g.lineTo(-35, headY - 40);
      g.lineTo(35, headY - 40);
      g.lineTo(31, headY - 12);
    });
    shape(g, '#3b2b33', () => {
      g.moveTo(-14, headY + 25);
      g.quadraticCurveTo(-12, headY + 46, 0, headY + 56);
      g.quadraticCurveTo(12, headY + 46, 14, headY + 25);
      g.quadraticCurveTo(0, headY + 34, -14, headY + 25);
    });
  } else if (rank === QUEEN) {
    // The lady: hair, a halo of a turban, earrings and a lotus at her breast.
    shape(g, '#2a1f2b', () => g.ellipse(0, headY + 3, 35, 38, 0, 0, Math.PI * 2));
    shape(g, d.gold, () => {
      g.ellipse(0, headY - 11, 57, 43, 0, Math.PI * 0.94, Math.PI * 2.06);
      g.ellipse(0, headY + 4, 31, 34, 0, Math.PI * 2.0, Math.PI, true);
    });
    g.strokeStyle = d.sash;
    g.lineWidth = 5;
    for (const r of [0.38, 0.72]) {
      g.beginPath();
      g.ellipse(0, headY - 7, 31 + 25 * r, 34 + 13 * r, 0, Math.PI * 1.04, Math.PI * 1.96);
      g.stroke();
    }
    shape(g, d.sash, () => {
      g.moveTo(-17, -36);
      g.lineTo(-10, -22);
      g.lineTo(10, -22);
      g.lineTo(17, -36);
    });
    for (let i = -2; i <= 2; i++) {
      g.save();
      g.translate(0, 34);
      g.rotate(i * 0.5);
      shape(
        g,
        i % 2 ? '#f7c9cf' : '#fbe3e2',
        () => {
          g.moveTo(0, 4);
          g.quadraticCurveTo(-13, -16, 0, -36);
          g.quadraticCurveTo(13, -16, 0, 4);
        },
        2.5,
      );
      g.restore();
    }
  } else {
    // The guard: a spear, a scarf and a pointed hat with a tuft.
    g.strokeStyle = LINE;
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(58, 60);
    g.lineTo(58, -84);
    g.stroke();
    g.strokeStyle = '#a8683a';
    g.lineWidth = 4;
    g.stroke();
    shape(g, '#dfe6e8', () => {
      g.moveTo(58, -122);
      g.quadraticCurveTo(71, -98, 58, -80);
      g.quadraticCurveTo(45, -98, 58, -122);
    });
    shape(g, d.sash, () => {
      g.moveTo(-24, -40);
      g.quadraticCurveTo(0, -18, 24, -40);
      g.lineTo(26, -24);
      g.quadraticCurveTo(0, -2, -26, -24);
    });
    shape(g, d.gold, () => g.roundRect(-30, 2, 60, 40, 7));
    g.strokeStyle = d.deep;
    g.lineWidth = 4;
    for (const y of [15, 28]) {
      g.beginPath();
      g.moveTo(-22, y);
      g.lineTo(22, y);
      g.stroke();
    }
  }
  g.save();
  g.translate(0, headY);
  face(g, rank);
  if (rank === KING) {
    shape(
      g,
      '#3b2b33',
      () => {
        g.moveTo(-20, 13);
        g.quadraticCurveTo(-8, 9, 0, 14);
        g.quadraticCurveTo(8, 9, 20, 13);
        g.quadraticCurveTo(10, 21, 0, 17);
        g.quadraticCurveTo(-10, 21, -20, 13);
      },
      0,
    );
    // The crown's flat board and its strings of beads.
    shape(g, d.sash, () => g.roundRect(-30, -33, 60, 14, 4));
    shape(g, d.deep, () => g.roundRect(-52, -46, 104, 12, 4));
    g.fillStyle = d.gold;
    for (const x of [-46, -36, 36, 46])
      for (let i = 0; i < 4; i++) {
        g.beginPath();
        g.arc(x, -29 + i * 9, 3.4, 0, Math.PI * 2);
        g.fill();
      }
  } else if (rank === QUEEN) {
    for (const s of [-1, 1]) shape(g, d.gold, () => g.arc(s * 29, 18, 5, 0, Math.PI * 2), 2);
  } else {
    shape(g, d.gold, () => {
      g.moveTo(-44, -15);
      g.quadraticCurveTo(-14, -30, 0, -58);
      g.quadraticCurveTo(14, -30, 44, -15);
      g.quadraticCurveTo(0, -6, -44, -15);
    });
    g.lineWidth = 2.5;
    g.strokeStyle = d.deep;
    for (const r of [0.4, 0.72]) {
      g.beginPath();
      g.moveTo(-44 * r, -58 + 41 * r);
      g.quadraticCurveTo(0, -58 + 51 * r, 44 * r, -58 + 41 * r);
      g.stroke();
    }
    shape(g, d.sash, () => g.ellipse(0, -60, 6, 9, 0, 0, Math.PI * 2), 2.5);
  }
  g.restore();
}

/** The pig of Đông Hồ prints, for the 2s ("heo"), round the origin and 160 wide: a fat back, a
 * snout, a curled tail and the yin-yang whorls on its flank. */
function pig(g, ink, blush) {
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const line = (width, path, color = ink) => {
    g.beginPath();
    path();
    g.lineWidth = width;
    g.strokeStyle = color;
    g.stroke();
  };
  // Legs, behind the belly.
  g.fillStyle = ink;
  for (const [x, w] of [
    [-40, 17],
    [-15, 15],
    [28, 15],
    [51, 17],
  ]) {
    g.beginPath();
    g.moveTo(x - w / 2, 24);
    g.lineTo(x - w / 2 + 2, 55);
    g.lineTo(x + w / 2 - 1, 55);
    g.lineTo(x + w / 2 + 2, 24);
    g.fill();
  }
  // The body and head in one sweep, the snout to the left.
  g.beginPath();
  g.moveTo(-78, 6);
  g.quadraticCurveTo(-88, 5, -88, -4);
  g.quadraticCurveTo(-88, -14, -77, -14);
  g.quadraticCurveTo(-66, -20, -60, -34);
  g.quadraticCurveTo(-34, -50, -8, -42);
  g.bezierCurveTo(24, -62, 74, -52, 76, -6);
  g.bezierCurveTo(78, 34, 48, 42, 8, 42);
  g.bezierCurveTo(-28, 44, -44, 36, -52, 22);
  g.quadraticCurveTo(-66, 18, -78, 6);
  g.closePath();
  g.fillStyle = ink;
  g.fill();
  // The flank, printed in the second colour, with its two whorls.
  const whorl = (x, y, r) => {
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fillStyle = '#fff7e6';
    g.fill();
    g.beginPath();
    g.arc(x, y, r * 0.8, -Math.PI / 2, Math.PI / 2);
    g.arc(x, y + r * 0.4, r * 0.4, Math.PI / 2, -Math.PI / 2, true);
    g.arc(x, y - r * 0.4, r * 0.4, Math.PI / 2, -Math.PI / 2);
    g.fillStyle = blush;
    g.fill();
    g.beginPath();
    g.arc(x, y - r * 0.4, r * 0.13, 0, TAU);
    g.arc(x, y + r * 0.4, r * 0.13, 0, TAU);
    g.fillStyle = ink;
    g.fill();
  };
  whorl(44, -4, 25);
  whorl(1, 2, 21);
  // The ear, the eye, the cheek and the nostril.
  g.beginPath();
  g.moveTo(-48, -36);
  g.quadraticCurveTo(-34, -66, -22, -40);
  g.quadraticCurveTo(-24, -14, -44, -20);
  g.closePath();
  g.fillStyle = blush;
  g.fill();
  line(
    4,
    () => {
      g.moveTo(-48, -36);
      g.quadraticCurveTo(-34, -66, -22, -40);
      g.quadraticCurveTo(-24, -14, -44, -20);
    },
    '#fff7e6',
  );
  line(3.6, () => g.arc(-57, -11, 5.5, Math.PI * 1.05, Math.PI * 1.95), '#fff7e6');
  line(
    3.2,
    () => {
      g.moveTo(-84, 0);
      g.quadraticCurveTo(-70, 6, -60, 2);
    },
    '#fff7e6',
  );
  g.fillStyle = '#fff7e6';
  g.beginPath();
  g.arc(-82, -6, 2.4, 0, TAU);
  g.fill();
  // Bristles along the back and the curl of the tail.
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const x = -4 + t * 62;
    const y = -46 - Math.sin(t * Math.PI) * 7 + t * 5;
    line(3.4, () => {
      g.moveTo(x, y);
      g.lineTo(x + 5, y - 10);
    });
  }
  line(5, () => {
    g.moveTo(74, -14);
    g.bezierCurveTo(96, -26, 98, -2, 86, -4);
    g.bezierCurveTo(76, -8, 90, -24, 98, -30);
  });
  g.restore();
}

/** Where a number card's suits go beside the index: columns -1, 0, 1 and rows 0 to 1. */
const PIPS = (() => {
  const pair = (y) => [
    [-1, y],
    [1, y],
  ];
  const four = [...pair(0), ...pair(1)];
  const eight = [...pair(0), ...pair(1 / 3), ...pair(2 / 3), ...pair(1)];
  return {
    3: [
      [0, 0],
      [0, 0.5],
      [0, 1],
    ],
    4: four,
    5: [...four, [0, 0.5]],
    6: [...four, ...pair(0.5)],
    7: [...four, ...pair(0.5), [0, 0.25]],
    8: [...four, ...pair(0.5), [0, 0.25], [0, 0.75]],
    9: [...eight, [0, 0.5]],
    10: [...eight, [0, 1 / 6], [0, 5 / 6]],
  };
})();

/** A face: the index in the corner every overlap leaves free, and beside it the suits, a court
 * figure, the Ace's sun or the pig of a 2. */
function paintFace(g, card) {
  const rank = Math.floor(card / 4);
  const kind = card % 4;
  const ink = kind >= 2 ? RED : BLACK;
  const paper = g.createLinearGradient(0, 0, CW * 0.4, CH);
  paper.addColorStop(0, '#fffdf4');
  paper.addColorStop(1, '#f7ecd2');
  g.fillStyle = paper;
  g.fillRect(0, 0, CW, CH);
  if (rank >= JACK && rank <= KING) {
    const d = DRESS[kind];
    const glow = g.createRadialGradient(152, 216, 20, 152, 216, 150);
    glow.addColorStop(0, `${d.gold}77`);
    glow.addColorStop(1, `${d.gold}00`);
    g.fillStyle = glow;
    g.fillRect(0, 0, CW, CH);
    g.save();
    g.translate(146, 276);
    g.scale(1.09, 1.09);
    figure(g, rank, d);
    g.restore();
    g.fillStyle = d.gold;
    g.fillRect(0, CH - 15, CW, 15);
    g.fillStyle = LINE;
    g.fillRect(0, CH - 17, CW, 3);
  } else if (rank === ACE) {
    g.save();
    g.translate(150, 226);
    g.strokeStyle = '#d3a044';
    g.lineWidth = 3.4;
    for (let i = 0; i < 12; i++) {
      g.rotate(TAU / 12);
      g.beginPath();
      g.moveTo(0, -66);
      g.quadraticCurveTo(13, -75, 0, -88);
      g.quadraticCurveTo(-13, -75, 0, -66);
      g.stroke();
    }
    g.beginPath();
    g.arc(0, 0, 63, 0, TAU);
    g.stroke();
    g.fillStyle = ink;
    suit(g, kind, 92);
    g.restore();
  } else if (rank === TWO) {
    g.save();
    g.translate(140, 246);
    const halo = g.createRadialGradient(0, 0, 10, 0, 0, 110);
    halo.addColorStop(0, 'rgba(236, 190, 92, 0.5)');
    halo.addColorStop(1, 'rgba(236, 190, 92, 0)');
    g.fillStyle = halo;
    g.fillRect(-140, -150, 280, 260);
    g.scale(0.98, 0.98);
    pig(g, ink, kind >= 2 ? '#e8a13a' : '#c4202c');
    g.restore();
  } else {
    g.fillStyle = ink;
    for (const [col, row] of PIPS[rank + 3]) {
      g.save();
      g.translate(174 + col * 38, 58 + row * 226);
      if (row > 0.5) g.rotate(Math.PI);
      suit(g, kind, 43);
      g.restore();
    }
  }
  const name = RANKS[rank];
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'alphabetic';
  g.font = `900 ${name === '10' ? 78 : 96}px ${FONT}`;
  g.letterSpacing = name === '10' ? '-9px' : '0px';
  g.fillText(name, name === '10' ? 46 : 47, name === '10' ? 82 : 87);
  g.letterSpacing = '0px';
  g.save();
  g.translate(47, 132);
  suit(g, kind, 56);
  g.restore();
}

/** The back: vermilion lacquer, a net of gold lotus petals and a lotus seen from above. */
function paintBack(g) {
  g.fillStyle = '#fdf6e4';
  g.fillRect(0, 0, CW, CH);
  g.save();
  box(g, 11, 11, CW - 22, CH - 22, 13);
  const red = g.createRadialGradient(CW / 2, CH / 2, 10, CW / 2, CH / 2, CH * 0.62);
  red.addColorStop(0, '#b8322d');
  red.addColorStop(1, '#7d1720');
  g.fillStyle = red;
  g.fill();
  g.clip();
  g.strokeStyle = 'rgba(247, 206, 122, 0.55)';
  g.lineWidth = 2.2;
  const [sx, sy] = [36.4, 42];
  for (let y = -5; y <= 5; y++)
    for (let x = -4; x <= 4; x++) {
      const [cx, cy] = [CW / 2 + x * sx, CH / 2 + y * sy];
      for (const s of [-1, 1]) {
        g.beginPath();
        g.moveTo(cx - sx / 2, cy);
        g.quadraticCurveTo(cx - 2, cy + (s * sy) / 2, cx, cy + s * sy * 0.5);
        g.quadraticCurveTo(cx + 2, cy + (s * sy) / 2, cx + sx / 2, cy);
        g.stroke();
      }
      g.fillStyle = 'rgba(247, 206, 122, 0.42)';
      g.beginPath();
      g.arc(cx, cy, 3.4, 0, TAU);
      g.fill();
    }
  g.restore();
  g.strokeStyle = '#efc66d';
  g.lineWidth = 3.6;
  box(g, 11, 11, CW - 22, CH - 22, 13);
  g.stroke();
  g.lineWidth = 1.6;
  box(g, 18, 18, CW - 36, CH - 36, 9);
  g.stroke();
  g.save();
  g.translate(CW / 2, CH / 2);
  for (const [r, color] of [
    [56, '#efc66d'],
    [52, '#6f121b'],
  ]) {
    g.fillStyle = color;
    g.beginPath();
    g.arc(0, 0, r, 0, TAU);
    g.fill();
  }
  lotusTop(g, 45, ['#f8d987', '#e2a94b', '#f8d987'], '#6f121b');
  g.restore();
}

/** A lotus seen from above, `r` across to the tips: rings of petals round the seed head. */
function lotusTop(g, r, fills, line, width = 2) {
  g.lineWidth = width;
  g.strokeStyle = line;
  g.lineJoin = 'round';
  for (const [ring, count, out, wide] of [
    [0, 10, 1, 0.24],
    [1, 8, 0.74, 0.21],
    [2, 6, 0.5, 0.17],
  ]) {
    for (let i = 0; i < count; i++) {
      g.save();
      g.rotate(((i + ring * 0.5) / count) * TAU);
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(-r * wide * 1.5, -r * out * 0.5, -r * wide, -r * out * 0.8, 0, -r * out);
      g.bezierCurveTo(r * wide, -r * out * 0.8, r * wide * 1.5, -r * out * 0.5, 0, 0);
      g.fillStyle = fills[ring];
      g.fill();
      g.stroke();
      g.restore();
    }
  }
  g.beginPath();
  g.arc(0, 0, r * 0.19, 0, TAU);
  g.fillStyle = fills[1];
  g.fill();
  g.stroke();
  g.fillStyle = line;
  for (let i = 0; i < 6; i++) {
    g.beginPath();
    g.arc(
      Math.cos((i / 6) * TAU) * r * 0.11,
      Math.sin((i / 6) * TAU) * r * 0.11,
      r * 0.024,
      0,
      TAU,
    );
    g.fill();
  }
}

/** Every card on one sheet; after the 52 faces come the back (52), a soft shadow (53), a glow
 * (54) and a blank card (55). */
function cards() {
  const { canvas, g } = sheet(CELL.w * 8, CELL.h * 7);
  const [mx, my] = [(CELL.w - CW) / 2, (CELL.h - CH) / 2];
  for (let i = 0; i < 56; i++) {
    g.save();
    g.translate((i % 8) * CELL.w, Math.floor(i / 8) * CELL.h);
    g.beginPath();
    g.rect(0, 0, CELL.w, CELL.h);
    g.clip();
    if (i === 53 || i === 54) {
      // Painted small, as both are drawn larger than the card they lie under.
      g.filter = `blur(${i === 53 ? 11 : 9}px)`;
      g.fillStyle = i === 53 ? '#000' : '#fff';
      box(g, 34, 48, CELL.w - 68, CELL.h - 96, 16);
      g.fill();
      if (i === 54) g.fill();
    } else {
      g.translate(mx, my);
      g.save();
      box(g, 0, 0, CW, CH, 17);
      g.clip();
      if (i < 52) paintFace(g, i);
      else if (i === 52) paintBack(g);
      else {
        g.fillStyle = '#fff';
        g.fillRect(0, 0, CW, CH);
      }
      g.restore();
      if (i <= 52) {
        g.strokeStyle = 'rgba(96, 64, 28, 0.55)';
        g.lineWidth = 2.4;
        box(g, 1.2, 1.2, CW - 2.4, CH - 2.4, 16);
        g.stroke();
      }
    }
    g.restore();
  }
  return canvas;
}

// ------------------------------------------------------------------------------------- The table

/** The table: black lacquer over jade, sprinkled with gold, a pond of lotus round a medallion
 * where the cards land. `TABLE.mid` is the medallion's middle; the scene lays it under the pile. */
const TABLE = { w: 1920, h: 1200, mid: [960, 560] };

function table() {
  const { canvas, g } = sheet(TABLE.w, TABLE.h);
  const { w, h } = TABLE;
  const [cx, cy] = TABLE.mid;
  const r = dice(41);
  const ground = g.createRadialGradient(cx, cy, 40, cx, cy, 1130);
  for (const [at, color] of [
    [0, '#1b5f58'],
    [0.26, '#124945'],
    [0.6, '#0a2b2c'],
    [1, '#051416'],
  ])
    ground.addColorStop(at, color);
  g.fillStyle = ground;
  g.fillRect(0, 0, w, h);

  // The clouded depth of polished lacquer.
  g.save();
  g.filter = 'blur(46px)';
  for (let i = 0; i < 70; i++) {
    const light = r() < 0.5;
    g.fillStyle = light ? 'rgba(74, 160, 128, 0.13)' : 'rgba(2, 12, 16, 0.24)';
    g.beginPath();
    g.ellipse(r() * w, r() * h, 60 + r() * 220, 30 + r() * 90, r() * 0.8 - 0.4, 0, TAU);
    g.fill();
  }
  g.restore();

  // Ripples spreading from the middle, as fine gold lines that break and fade.
  for (let i = 0; i < 9; i++) {
    const rad = 292 + i * i * 7 + i * 44;
    g.lineWidth = 2.2;
    for (let k = 0; k < 7; k++) {
      const from = r() * TAU;
      g.strokeStyle = `rgba(226, 188, 104, ${0.2 * (1 - i / 10)})`;
      g.beginPath();
      g.ellipse(cx, cy, rad * 1.12, rad * 0.92, 0, from, from + 0.35 + r() * 0.75);
      g.stroke();
    }
  }

  // Pads and flowers, thick at the sides and thin toward the middle.
  const pads = [
    [250, 330, 150, 0.5],
    [92, 470, 116, 2.4],
    [420, 210, 92, 4.1],
    [330, 505, 74, 1.2],
    [120, 190, 104, 3.4],
    [585, 128, 66, 0.2],
    [70, 700, 128, 5.4],
    [296, 722, 96, 2.9],
    [1668, 330, 146, 2.2],
    [1838, 480, 120, 0.6],
    [1500, 200, 88, 5.2],
    [1600, 512, 70, 3.8],
    [1806, 176, 108, 1.6],
    [1330, 124, 62, 2.8],
    [1850, 720, 124, 4.4],
    [1630, 734, 92, 0.1],
    [470, 930, 110, 1.9],
    [1450, 940, 116, 4.9],
    [210, 980, 140, 0.9],
    [1716, 990, 136, 3.1],
    [760, 1060, 82, 5.9],
    [1170, 1070, 86, 2.5],
    [960, 60, 54, 4.2],
  ];
  for (const [x, y, rad, turn] of pads) pad(g, x, y, rad, turn, r);
  for (const [x, y, size, turn] of [
    [330, 338, 98, -0.2],
    [1580, 344, 94, 0.3],
    [168, 612, 74, 0.4],
    [1762, 610, 76, -0.3],
    [560, 1000, 80, 0.1],
    [1350, 1010, 84, -0.15],
  ])
    lotus(g, x, y, size, turn);

  medallion(g, cx, cy);

  // Gold leaf, crushed and sprinkled.
  for (let i = 0; i < 5200; i++) {
    const [x, y] = [r() * w, r() * h];
    const far = Math.min(Math.hypot((x - cx) / 900, (y - cy) / 560), 1);
    g.fillStyle = `rgba(240, 204, 124, ${(0.05 + r() * 0.28) * (0.25 + far * 0.75)})`;
    const s = 0.7 + r() * r() * 3.4;
    g.save();
    g.translate(x, y);
    g.rotate(r() * TAU);
    g.fillRect(-s / 2, -s / 2, s, s * (0.5 + r() * 0.6));
    g.restore();
  }

  // The lamp above the table: bright in the middle, dark at the rim.
  const lamp = g.createRadialGradient(cx, cy, 120, cx, cy, 760);
  lamp.addColorStop(0, 'rgba(255, 226, 160, 0.17)');
  lamp.addColorStop(1, 'rgba(255, 226, 160, 0)');
  g.fillStyle = lamp;
  g.fillRect(0, 0, w, h);
  const dark = g.createRadialGradient(cx, cy, 480, cx, cy, 1160);
  dark.addColorStop(0, 'rgba(2, 8, 12, 0)');
  dark.addColorStop(1, 'rgba(2, 8, 12, 0.72)');
  g.fillStyle = dark;
  g.fillRect(0, 0, w, h);
  return canvas;
}

/** A floating lotus pad: gold veins on green-black, a notch to its middle. */
function pad(g, x, y, rad, turn, r) {
  g.save();
  g.translate(x, y);
  g.fillStyle = 'rgba(1, 10, 12, 0.4)';
  g.beginPath();
  g.ellipse(6, 12, rad * 1.02, rad * 0.9, 0, 0, TAU);
  g.fill();
  g.scale(1, 0.88);
  g.rotate(turn);
  g.beginPath();
  g.moveTo(0, 0);
  for (let i = 0; i <= 48; i++) {
    const a = 0.16 + (i / 48) * (TAU - 0.32);
    const e = rad * (1 + Math.sin(a * 9 + turn * 7) * 0.018);
    g.lineTo(Math.cos(a) * e, Math.sin(a) * e);
  }
  g.closePath();
  const leaf = g.createRadialGradient(-rad * 0.3, -rad * 0.3, 0, 0, 0, rad);
  leaf.addColorStop(0, '#286348');
  leaf.addColorStop(0.6, '#164434');
  leaf.addColorStop(1, '#0a2925');
  g.fillStyle = leaf;
  g.fill();
  g.strokeStyle = 'rgba(224, 184, 98, 0.8)';
  g.lineWidth = 3;
  g.stroke();
  g.lineWidth = 1.6;
  g.strokeStyle = 'rgba(224, 184, 98, 0.44)';
  const veins = 13;
  for (let i = 0; i < veins; i++) {
    const a = 0.34 + (i / (veins - 1)) * (TAU - 0.68);
    const [vx, vy] = [Math.cos(a), Math.sin(a)];
    g.beginPath();
    g.moveTo(vx * rad * 0.08, vy * rad * 0.08);
    g.lineTo(vx * rad * 0.62, vy * rad * 0.62);
    for (const s of [-1, 1]) {
      g.moveTo(vx * rad * 0.62, vy * rad * 0.62);
      g.lineTo(Math.cos(a + s * 0.13) * rad * 0.93, Math.sin(a + s * 0.13) * rad * 0.93);
    }
    g.stroke();
  }
  // A drop of water now and then.
  if (r() < 0.6) {
    g.fillStyle = 'rgba(232, 250, 236, 0.5)';
    g.beginPath();
    g.arc(rad * (r() * 0.7 - 0.35), rad * (r() * 0.7 - 0.35), 4 + r() * 4, 0, TAU);
    g.fill();
  }
  g.restore();
}

/** A lotus in side view, inlaid in eggshell with vermilion tips. */
function lotus(g, x, y, s, turn) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.fillStyle = 'rgba(1, 10, 12, 0.35)';
  g.beginPath();
  g.ellipse(6, s * 0.34, s * 0.9, s * 0.3, 0, 0, TAU);
  g.fill();
  const petal = (angle, long, wide, light) => {
    g.save();
    g.translate(0, s * 0.3);
    g.rotate(angle);
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-wide, -long * 0.35, -wide * 0.85, -long * 0.72, 0, -long);
    g.bezierCurveTo(wide * 0.85, -long * 0.72, wide, -long * 0.35, 0, 0);
    const c = g.createLinearGradient(0, 0, 0, -long);
    c.addColorStop(0, light ? '#f6ead0' : '#dcc9a8');
    c.addColorStop(0.62, light ? '#f3d6c0' : '#d9b094');
    c.addColorStop(1, light ? '#d9655a' : '#b8443f');
    g.fillStyle = c;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = 'rgba(122, 78, 32, 0.75)';
    g.stroke();
    // The crackle of eggshell.
    g.save();
    g.clip();
    g.lineWidth = 0.9;
    g.strokeStyle = 'rgba(96, 60, 30, 0.35)';
    const k = dice(Math.round(500 + angle * 100 + long));
    for (let i = 0; i < 14; i++) {
      const [px, py] = [(k() - 0.5) * wide * 2, -k() * long];
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(px + (k() - 0.5) * 26, py + (k() - 0.5) * 26);
      g.lineTo(px + (k() - 0.5) * 44, py + (k() - 0.5) * 34);
      g.stroke();
    }
    g.restore();
    g.restore();
  };
  for (const a of [-1.32, 1.32]) petal(a, s * 0.86, s * 0.2, false);
  for (const a of [-0.92, 0.92]) petal(a, s * 0.98, s * 0.25, false);
  for (const a of [-0.3, 0.3]) petal(a, s * 1.04, s * 0.26, false);
  for (const a of [-0.62, 0.62]) petal(a, s * 0.98, s * 0.26, true);
  petal(0, s * 0.96, s * 0.27, true);
  g.restore();
}

/** The medallion under the pile: two koi circling a lotus, in gold on dark lacquer. */
function medallion(g, cx, cy) {
  g.save();
  g.translate(cx, cy);
  const pool = g.createRadialGradient(0, 0, 20, 0, 0, 262);
  pool.addColorStop(0, 'rgba(6, 34, 34, 0.15)');
  pool.addColorStop(1, 'rgba(4, 26, 28, 0.62)');
  g.fillStyle = pool;
  g.beginPath();
  g.arc(0, 0, 262, 0, TAU);
  g.fill();
  const ring = (rad, width, alpha) => {
    g.lineWidth = width;
    g.strokeStyle = `rgba(230, 192, 108, ${alpha})`;
    g.beginPath();
    g.arc(0, 0, rad, 0, TAU);
    g.stroke();
  };
  ring(262, 4, 0.62);
  ring(252, 1.6, 0.5);
  ring(222, 1.6, 0.42);
  // Waves between the two rings.
  g.lineWidth = 2;
  for (let i = 0; i < 40; i++) {
    g.save();
    g.rotate((i / 40) * TAU);
    g.translate(0, -224);
    for (const [q, alpha] of [
      [17, 0.42],
      [10, 0.3],
    ]) {
      g.strokeStyle = `rgba(230, 192, 108, ${alpha})`;
      g.beginPath();
      g.arc(0, 0, q, Math.PI, TAU);
      g.stroke();
    }
    g.restore();
  }
  for (const s of [0, 1]) {
    g.save();
    g.rotate(s * Math.PI + 0.35);
    koi(g, 142, s ? '#c8503a' : '#d9a548');
    g.restore();
  }
  g.globalAlpha = 0.62;
  lotusTop(g, 74, ['#c9973f', '#a5752e', '#dcb35c'], '#0b2f2d', 2.4);
  g.restore();
}

/** A koi swimming round the origin at radius `rad`. */
function koi(g, rad, color) {
  g.save();
  g.globalAlpha = 0.58;
  const at = (a, out) => [Math.cos(a) * (rad + out), Math.sin(a) * (rad + out)];
  const span = 1.36;
  const width = (t) =>
    t < 0.3 ? 30 * Math.sin((0.16 + t * 1.13) * Math.PI) ** 0.7 : 30 - (t - 0.3) * 36;
  g.beginPath();
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    g.lineTo(...at(-t * span, Math.sin(t * 5) * 7 + width(t)));
  }
  for (let i = 30; i >= 0; i--) {
    const t = i / 30;
    g.lineTo(...at(-t * span, Math.sin(t * 5) * 7 - width(t)));
  }
  g.closePath();
  g.fillStyle = color;
  g.fill();
  g.save();
  g.clip();
  g.strokeStyle = 'rgba(8, 40, 38, 0.6)';
  g.lineWidth = 1.7;
  for (let i = 4; i < 26; i++)
    for (let k = -3; k <= 3; k++) {
      const [x, y] = at((-i / 30) * span, k * 11 + (i % 2) * 5.5 + Math.sin((i / 30) * 5) * 7);
      g.beginPath();
      g.arc(x, y, 7, (-i / 30) * span, (-i / 30) * span + Math.PI);
      g.stroke();
    }
  g.restore();
  // Tail, fins and eyes.
  g.fillStyle = color;
  const fin = (a, out, da, dout, da2, dout2) => {
    const [p, q, s] = [at(a, out), at(a + da, out + dout), at(a + da2, out + dout2)];
    g.beginPath();
    g.moveTo(...p);
    g.quadraticCurveTo((p[0] + q[0]) / 2 + 6, (p[1] + q[1]) / 2 - 6, ...q);
    g.quadraticCurveTo((q[0] + s[0]) / 2, (q[1] + s[1]) / 2, ...s);
    g.closePath();
    g.fill();
  };
  fin(-span * 0.95, -4, -0.42, 34, -0.2, 4);
  fin(-span * 0.95, -6, -0.4, -36, -0.2, -4);
  fin(-0.36, 26, -0.22, 32, -0.26, 8);
  fin(-0.36, -26, -0.26, -34, -0.3, -8);
  g.fillStyle = '#082624';
  for (const s of [-1, 1]) {
    g.beginPath();
    g.arc(...at(-0.13, s * 11), 3.6, 0, TAU);
    g.fill();
  }
  g.restore();
}

/** The band inlaid along the table's edge, a tile that repeats across: eggshell in lacquer
 * between two gold lines. */
function inlay() {
  const [w, h] = [512, 48];
  const { canvas, g } = sheet(w, h);
  g.fillStyle = '#20100c';
  g.fillRect(0, 0, w, h);
  const r = dice(7);
  g.fillStyle = '#efe5cc';
  const cell = 128;
  const chip = (path) => {
    g.save();
    g.beginPath();
    path();
    g.clip();
    g.fillStyle = '#efe5cc';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = 'rgba(70, 42, 26, 0.75)';
      g.lineWidth = 0.9;
      const [x, y] = [r() * w, r() * h];
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + (r() - 0.5) * 22, y + (r() - 0.5) * 22);
      g.lineTo(x + (r() - 0.5) * 34, y + (r() - 0.5) * 26);
      g.stroke();
    }
    g.restore();
  };
  for (let i = 0; i < 4; i++) {
    const x = i * cell;
    chip(() => {
      g.moveTo(x + 40, 24);
      g.quadraticCurveTo(x + 64, 6, x + 88, 24);
      g.quadraticCurveTo(x + 64, 42, x + 40, 24);
    });
    for (const s of [0, 88])
      chip(() => {
        g.moveTo(x + s + 4, 24);
        g.lineTo(x + s + 20, 14);
        g.lineTo(x + s + 36, 24);
        g.lineTo(x + s + 20, 34);
        g.closePath();
      });
    g.fillStyle = '#c0392f';
    g.beginPath();
    g.arc(x + 64, 24, 4.4, 0, TAU);
    g.fill();
  }
  g.fillStyle = '#d9ae58';
  g.fillRect(0, 0, w, 3);
  g.fillRect(0, h - 3, w, 3);
  return canvas;
}

// ----------------------------------------------------------------------------------- The effects

/** The sprites of the effects, white where the client tints them. Cells of 128 (`SPRITES` in
 * `games/tien-len/godot/fx.gd`). */
function effects() {
  const { canvas, g } = sheet(1024, 512);
  const cell = (col, row, wide, high, paint) => {
    g.save();
    g.translate(col * 128 + wide * 64, row * 128 + high * 64);
    paint();
    g.restore();
  };
  const radial = (rad, stops) => {
    const c = g.createRadialGradient(0, 0, 0, 0, 0, rad);
    for (const [at, alpha] of stops) c.addColorStop(at, `rgba(255, 255, 255, ${alpha})`);
    g.fillStyle = c;
    g.fillRect(-rad, -rad, rad * 2, rad * 2);
  };
  // A ring of water (0, 0) and a lamp's pool of light (2, 0), each 256.
  cell(0, 0, 2, 2, () => {
    g.filter = 'blur(1.2px)';
    for (const [rad, width, alpha] of [
      [112, 7, 0.95],
      [99, 3, 0.5],
      [88, 2, 0.28],
    ]) {
      g.lineWidth = width;
      g.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
      g.beginPath();
      g.arc(0, 0, rad, 0, TAU);
      g.stroke();
    }
  });
  cell(2, 0, 2, 2, () =>
    radial(126, [
      [0, 0.9],
      [0.35, 0.5],
      [0.7, 0.13],
      [1, 0],
    ]),
  );
  // Rays (4, 0), 256: behind the winner and a bomb.
  cell(4, 0, 2, 2, () => {
    for (let i = 0; i < 14; i++) {
      g.save();
      g.rotate((i / 14) * TAU);
      const c = g.createLinearGradient(0, 0, 0, -124);
      c.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
      c.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(-3, 0);
      g.lineTo(i % 2 ? -11 : -19, -124);
      g.lineTo(i % 2 ? 11 : 19, -124);
      g.lineTo(3, 0);
      g.fill();
      g.restore();
    }
  });
  // A mai petal (6, 0), a leaf of gold (7, 0), a spark (6, 1), a puff (7, 1).
  cell(6, 0, 1, 1, () => {
    g.fillStyle = '#fff';
    g.beginPath();
    g.moveTo(0, 48);
    g.bezierCurveTo(-52, 14, -46, -40, -12, -46);
    g.quadraticCurveTo(0, -48, 0, -36);
    g.quadraticCurveTo(0, -48, 12, -46);
    g.bezierCurveTo(46, -40, 52, 14, 0, 48);
    g.fill();
    g.strokeStyle = 'rgba(160, 90, 10, 0.4)';
    g.lineWidth = 3;
    for (const a of [-0.35, 0, 0.35]) {
      g.beginPath();
      g.moveTo(0, 40);
      g.quadraticCurveTo(a * 40, 4, a * 70, -24);
      g.stroke();
    }
  });
  cell(7, 0, 1, 1, () => {
    g.fillStyle = '#fff';
    g.beginPath();
    for (const [x, y] of [
      [-40, -18],
      [-8, -34],
      [34, -22],
      [42, 10],
      [12, 32],
      [-30, 24],
    ])
      g.lineTo(x, y);
    g.fill();
  });
  cell(6, 1, 1, 1, () => {
    radial(56, [
      [0, 0.9],
      [0.2, 0.35],
      [1, 0],
    ]);
    g.fillStyle = '#fff';
    g.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      const d = i % 2 ? 9 : 58;
      g.lineTo(Math.sin(a) * d, -Math.cos(a) * d);
    }
    g.fill();
  });
  cell(7, 1, 1, 1, () =>
    radial(60, [
      [0, 0.6],
      [0.5, 0.34],
      [1, 0],
    ]),
  );
  // The slash of a chop (0, 2), 512 × 128: a brush stroke tapering at both ends.
  cell(0, 2, 4, 1, () => {
    const blade = (fill, k) => {
      g.fillStyle = fill;
      g.beginPath();
      g.moveTo(-250, 10 * k);
      g.quadraticCurveTo(-20, -34 * k, 250, -4 * k);
      g.quadraticCurveTo(-10, 16 * k, -250, 10 * k);
      g.fill();
    };
    g.filter = 'blur(9px)';
    blade('rgba(255, 255, 255, 0.75)', 1.6);
    g.filter = 'none';
    blade('#fff', 1);
  });
  // The brushed ribbon behind the big words (0, 3), 512 × 128.
  cell(0, 3, 4, 1, () => {
    const r = dice(23);
    for (let i = 0; i < 46; i++) {
      const y = (i / 45 - 0.5) * 92;
      const edge = 1 - (Math.abs(y) / 50) ** 3;
      const from = -252 + r() * 44 + (1 - edge) * 40;
      const to = 252 - r() * 70 - (1 - edge) * 50;
      const c = g.createLinearGradient(from, 0, to, 0);
      const a = 0.62 + r() * 0.38;
      c.addColorStop(0, `rgba(255, 255, 255, ${a * 0.5})`);
      c.addColorStop(0.14, `rgba(255, 255, 255, ${a})`);
      c.addColorStop(0.8, `rgba(255, 255, 255, ${a})`);
      c.addColorStop(1, 'rgba(255, 255, 255, 0)');
      g.fillStyle = c;
      g.fillRect(from, y - 1.6, to - from, 3.2);
    }
  });
  // The medals of the four places (4, 2) to (7, 2), and the crown (4, 3).
  [
    ['#ffe08a', '#c98a22', '#8a5510'],
    ['#eef3f4', '#a5b4ba', '#5f7078'],
    ['#f3b98a', '#b46a3a', '#7a3f1c'],
    ['#8fa39d', '#4f625d', '#2d3d39'],
  ].forEach(([light, deep, line], i) => {
    cell(4 + i, 2, 1, 1, () => {
      g.fillStyle = deep;
      g.beginPath();
      for (let k = 0; k < 32; k++) {
        const d = k % 2 ? 53 : 58;
        g.lineTo(Math.sin((k / 32) * TAU) * d, -Math.cos((k / 32) * TAU) * d);
      }
      g.fill();
      const c = g.createRadialGradient(-16, -20, 4, 0, 0, 50);
      c.addColorStop(0, light);
      c.addColorStop(1, deep);
      g.fillStyle = c;
      g.beginPath();
      g.arc(0, 0, 47, 0, TAU);
      g.fill();
      g.strokeStyle = light;
      g.lineWidth = 3;
      g.beginPath();
      g.arc(0, 0, 44, 0, TAU);
      g.stroke();
      g.fillStyle = line;
      g.textAlign = 'center';
      g.textBaseline = 'alphabetic';
      g.font = `900 62px ${FONT}`;
      g.fillText(String(i + 1), 0, 22);
    });
  });
  cell(4, 3, 1, 1, () => {
    const c = g.createLinearGradient(0, -40, 0, 40);
    c.addColorStop(0, '#ffe79a');
    c.addColorStop(1, '#d08f22');
    g.fillStyle = c;
    g.strokeStyle = '#7d4c0e';
    g.lineWidth = 4;
    g.lineJoin = 'round';
    g.beginPath();
    for (const [x, y] of [
      [-48, 34],
      [-54, -20],
      [-26, 6],
      [0, -40],
      [26, 6],
      [54, -20],
      [48, 34],
    ])
      g.lineTo(x, y);
    g.closePath();
    g.fill();
    g.stroke();
    for (const [x, y, color] of [
      [-54, -24, '#e34b3c'],
      [0, -44, '#e34b3c'],
      [54, -24, '#e34b3c'],
      [0, 20, '#2f9a78'],
      [-26, 22, '#fff3cf'],
      [26, 22, '#fff3cf'],
    ]) {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, y, 7.5, 0, TAU);
      g.fill();
      g.lineWidth = 2.5;
      g.stroke();
    }
  });
  return canvas;
}

// ---------------------------------------------------------------------------------- The splash

/** The Game's splash (`scripts/splash.mjs`): a hand fanned over the medallion, its middle at 68%. */
function splash() {
  const [w, h] = [2560, 1152];
  const { canvas, g } = sheet(w, h);
  const [cx, cy] = [w * 0.68, h * 0.5];
  const zoom = 1.42;
  g.fillStyle = '#051416';
  g.fillRect(0, 0, w, h);
  g.drawImage(
    table(),
    cx - TABLE.mid[0] * zoom,
    cy - TABLE.mid[1] * zoom,
    TABLE.w * zoom,
    TABLE.h * zoom,
  );
  const deck = cards();
  const put = (index, x, y, turn, size) => {
    const cell = (i, grow) => {
      g.save();
      g.translate(x, y + (grow > 1 ? 18 : 0));
      g.rotate(turn);
      const [cw, ch] = [CELL.w * size * grow, CELL.h * size * grow];
      const from = [(i % 8) * CELL.w, Math.floor(i / 8) * CELL.h, CELL.w, CELL.h];
      g.drawImage(deck, ...from, -cw / 2, -ch / 2, cw, ch);
      g.restore();
    };
    cell(53, 1.14);
    cell(index, 1);
  };
  const r = dice(97);
  for (let i = 0; i < 26; i++) {
    g.save();
    g.translate(cx + (r() - 0.5) * 1700, cy + (r() - 0.5) * 1100);
    g.rotate(r() * TAU);
    const s = 9 + r() * 15;
    g.scale(s / 46, (s / 46) * (0.4 + r() * 0.6));
    g.globalAlpha = 0.9;
    g.fillStyle = ['#ffd34a', '#ffc02e', '#ffe58a', '#f59a86'][Math.floor(r() * 4)];
    g.beginPath();
    g.moveTo(0, 48);
    g.bezierCurveTo(-52, 14, -46, -40, -12, -46);
    g.quadraticCurveTo(0, -48, 0, -36);
    g.quadraticCurveTo(0, -48, 12, -46);
    g.bezierCurveTo(46, -40, 52, 14, 0, 48);
    g.fill();
    g.restore();
  }
  g.imageSmoothingQuality = 'high';
  for (let i = 0; i < 4; i++) put(52, cx + 640 - i * 5, cy + 290 - i * 6, 0.5 - i * 0.02, 1.15);
  // A straight of mixed suits, then the red pig.
  const hand = [34, 39, 40, 45, 51];
  const radius = 1080;
  hand.forEach((card, i) => {
    const turn = (i - (hand.length - 1) / 2) * 0.225;
    put(card, cx + Math.sin(turn) * radius, cy + 40 + radius - Math.cos(turn) * radius, turn, 1.72);
  });
  return canvas;
}

window.PAINT = { cards, table, inlay, effects, splash };
