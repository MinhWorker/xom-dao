/** Everyone on the street: a big head, a small body and two dots for eyes, dressed from a `Look`. */
import type { RegularId } from '../server/game/content.js';
import { drawClosed } from './foods.js';
import { at, box, type Ctx, line, noise, oval, path, poly, stroke } from './paint.js';

export interface Look {
  skin: string;
  hair: string;
  /** How the hair or the hat is. */
  head:
    | 'short'
    | 'bun'
    | 'long'
    | 'tails'
    | 'cap'
    | 'non'
    | 'helmet'
    | 'curly'
    | 'bald'
    | 'pony'
    | 'beret'
    | 'bandana'
    | 'space';
  hat?: string;
  top: string;
  legs: string;
  /** Extra things worn or carried. */
  has?: readonly (
    | 'glasses'
    | 'beard'
    | 'pack'
    | 'apron'
    | 'tickets'
    | 'bag'
    | 'scarf'
    | 'tash'
    | 'box'
  )[];
  /** 1 is a grown-up. */
  size?: number;
  cat?: true;
}

export type Mood = 'calm' | 'glad' | 'sad';

export interface Pose {
  /** Where the legs are in their stride (radians); missing: standing. */
  stride?: number;
  mood?: Mood;
  /** What the arms do: hang, work at a counter (0 to 1 round and round), hold a sandwich, reach out. */
  arms?: 'down' | 'work' | 'hold' | 'wave';
  beat?: number;
  menu?: number;
  /** -1 looks left. */
  side?: number;
  blink?: boolean;
}

export const REGULAR_LOOKS: Record<RegularId, Look> = {
  'ba-tu': {
    skin: '#e0a57c',
    hair: '#e4e0da',
    head: 'non',
    hat: '#e9cf8a',
    top: '#8a5fa8',
    legs: '#33303f',
    has: ['tickets', 'glasses'],
    size: 0.9,
  },
  'be-na': {
    skin: '#f3c09a',
    hair: '#2a1c1a',
    head: 'tails',
    hat: '#ff5f7a',
    top: '#fdfaf0',
    legs: '#d9405a',
    has: ['pack', 'scarf'],
    size: 0.7,
  },
  'chu-ba': {
    skin: '#b9794f',
    hair: '#2b2320',
    head: 'helmet',
    hat: '#2f7fc4',
    top: '#5c7a4a',
    legs: '#3a3f55',
    has: ['tash'],
    size: 1.04,
  },
  ship: {
    skin: '#d99a6e',
    hair: '#1f1a1c',
    head: 'cap',
    hat: '#13a06f',
    top: '#13a06f',
    legs: '#2a2f3a',
    has: ['box'],
  },
  han: {
    skin: '#d08f64',
    hair: '#3b2018',
    head: 'pony',
    hat: '#ff7d3b',
    top: '#ff7d3b',
    legs: '#2b2b3a',
    size: 1.02,
  },
  dieu: {
    skin: '#eab48c',
    hair: '#5b4a48',
    head: 'bun',
    hat: '#b98a4a',
    top: '#a89f8d',
    legs: '#8a8172',
    has: ['bag'],
  },
  kevin: {
    skin: '#ffd2b5',
    hair: '#e9a94a',
    head: 'curly',
    top: '#e94f4f',
    legs: '#c9b083',
    has: ['beard', 'pack'],
    size: 1.14,
  },
  'ong-sau': {
    skin: '#a8683f',
    hair: '#d8d4cc',
    head: 'bandana',
    hat: '#c23a2e',
    top: '#2f5f80',
    legs: '#4a4034',
    has: ['beard'],
  },
  vu: {
    skin: '#efbd98',
    hair: '#241d29',
    head: 'beret',
    hat: '#6b2f4f',
    top: '#26222d',
    legs: '#26222d',
    has: ['glasses', 'scarf'],
    size: 1.03,
  },
  muop: {
    skin: '#a8a29a',
    hair: '#5d5852',
    head: 'bald',
    top: '#a8a29a',
    legs: '#a8a29a',
    cat: true,
  },
};

export const CREW_LOOKS: readonly Look[] = [
  {
    skin: '#cf8f62',
    hair: '#241a18',
    head: 'bandana',
    hat: '#d7372b',
    top: '#f4ead2',
    legs: '#33303f',
    has: ['apron'],
  },
  {
    skin: '#eab48c',
    hair: '#33201a',
    head: 'bun',
    hat: '#ffc93c',
    top: '#2c8f7c',
    legs: '#33303f',
    has: ['apron'],
  },
  {
    skin: '#d99a6e',
    hair: '#1f1a1c',
    head: 'cap',
    hat: '#ffc93c',
    top: '#e8743b',
    legs: '#33303f',
    has: ['apron'],
  },
];
/** The player, who does whatever nobody is hired for. */
export const OWNER: Look = {
  skin: '#e3a679',
  hair: '#2a1c1a',
  head: 'short',
  top: '#ffc93c',
  legs: '#33303f',
  has: ['apron'],
};

const SKINS = ['#e3a679', '#cf8f62', '#f3c09a', '#b9794f', '#ffd2b5'];
const HAIRS = ['#241a18', '#3b2018', '#1f1a1c', '#6b4a30', '#e4e0da'];
const TOPS = [
  '#e94f4f',
  '#3f8fc4',
  '#f2b134',
  '#7a5fa8',
  '#3f9f6f',
  '#f08a5a',
  '#f4ead2',
  '#e07a9f',
];
const LEGS = ['#33303f', '#3a4f7a', '#6a5a48', '#2f3f3a'];

/** Somebody passing by a place; the same number is always the same person. */
export function passer(place: number, n: number): Look {
  const pick = <T>(list: readonly T[], k: number) =>
    list[Math.floor(noise(n, k) * list.length)] as T;
  const base = {
    skin: pick(SKINS, 1),
    hair: pick(HAIRS, 2),
    top: pick(TOPS, 3),
    legs: pick(LEGS, 4),
  };
  const heads = ['short', 'long', 'bun', 'pony', 'cap', 'curly'] as const;
  const look: Look = {
    ...base,
    head: pick(heads, 5),
    hat: pick(TOPS, 6),
    size: 0.92 + noise(n, 7) * 0.16,
  };
  switch (place) {
    case 1:
      return {
        ...look,
        hair: pick(['#241a18', '#3b2018', '#1f1a1c'], 2),
        top: '#fdfaf0',
        legs: '#2f4f8a',
        head: pick(['short', 'tails', 'pony'], 5),
        hat: '#e94f4f',
        has: ['scarf', 'pack'],
        size: 0.68 + noise(n, 7) * 0.12,
      };
    case 2:
      return { ...look, has: ['pack'], head: pick(['cap', 'non', 'short', 'helmet'], 5) };
    case 3:
      return {
        ...look,
        top: pick(['#a89f8d', '#8f7f6a', '#c98a3b'], 3),
        legs: '#7a7060',
        head: pick(['bun', 'bald', 'non'], 5),
      };
    case 4:
      return {
        ...look,
        legs: pick(['#e94f4f', '#3fb0c4', '#ffc93c'], 4),
        head: pick(['non', 'cap', 'short', 'pony'], 5),
      };
    case 5:
      return { ...look, head: pick(['non', 'long', 'bun', 'cap'], 5) };
    case 6:
      return {
        ...look,
        has: ['scarf'],
        top: pick(['#7a3f3f', '#3f5f7a', '#5f4a7a', '#b5533b'], 3),
        head: pick(['beret', 'long', 'short'], 5),
      };
    case 7:
      return {
        ...look,
        head: pick(['beret', 'curly', 'short', 'long'], 5),
        has: ['scarf'],
        top: pick(['#26222d', '#2f4f8a', '#f4ead2'], 3),
      };
    case 8:
      return {
        ...look,
        top: pick(['#26222d', '#3a4f7a', '#f4ead2'], 3),
        hair: '#1f1a1c',
        has: pick([['glasses'], ['bag'], []] as const, 8) as Look['has'],
      };
    case 9:
      return { ...look, top: '#eef1f6', legs: '#d5dbe6', head: 'space', hat: pick(TOPS, 6) };
    default:
      return look;
  }
}

const darker = (color: string, by = 0.8) => {
  const n = Number.parseInt(color.slice(1), 16);
  const c = (shift: number) =>
    Math.round(((n >> shift) & 255) * by)
      .toString(16)
      .padStart(2, '0');
  return `#${c(16)}${c(8)}${c(0)}`;
};

function head(ctx: Ctx, look: Look, mood: Mood, blink: boolean) {
  const { skin, hair, hat = '#d7372b' } = look;
  const shade = darker(skin, 0.86);
  if (look.head === 'long') box(ctx, hair, -28, -22, 56, 50, 20);
  if (look.head === 'tails')
    for (const x of [-30, 30]) {
      oval(ctx, hair, x, 4, 10, 15, x * 0.01);
      oval(ctx, hat, x * 0.88, -8, 5);
    }
  if (look.head === 'pony') path(ctx, hair, 'M12 -26C40 -34 46 -4 34 18C30 6 26 -8 14 -14Z');
  if (look.head === 'space') oval(ctx, '#dfe7f2', 0, -4, 38);
  oval(ctx, shade, -25, 2, 5.5, 7);
  oval(ctx, shade, 25, 2, 5.5, 7);
  path(ctx, skin, 'M-25 -6C-25 -30 25 -30 25 -6C26 14 14 26 0 26C-14 26 -26 14 -25 -6Z');
  switch (look.head) {
    case 'short':
      path(
        ctx,
        hair,
        'M-27 -2C-32 -34 -8 -38 4 -34C24 -36 32 -18 26 -1C24 -10 20 -14 14 -16C2 -10 -14 -12 -21 -14C-24 -10 -26 -6 -27 -2Z',
      );
      break;
    case 'bun':
      oval(ctx, hair, 0, -36, 13, 11);
      oval(ctx, hat, 0, -28, 10, 3);
      path(ctx, hair, 'M-27 0C-31 -32 31 -32 27 0C22 -12 10 -17 0 -18C-10 -17 -22 -12 -27 0Z');
      break;
    case 'long':
      path(ctx, hair, 'M-27 8C-33 -34 33 -34 27 8C25 -8 16 -16 4 -18C-8 -12 -20 -8 -27 8Z');
      break;
    case 'tails':
    case 'pony':
      path(ctx, hair, 'M-26 0C-32 -34 32 -34 26 0C22 -12 12 -15 0 -13C-12 -15 -22 -12 -26 0Z');
      if (look.head === 'pony') stroke(ctx, hat, 5, 'M-25 -13C-12 -21 12 -21 25 -13');
      break;
    case 'curly':
      for (let i = 0; i < 9; i++) {
        const a = Math.PI + (i / 8) * Math.PI;
        oval(ctx, hair, Math.cos(a) * 24, -8 + Math.sin(a) * 19, 10);
      }
      break;
    case 'bandana':
      if (look.hair !== '#241a18') oval(ctx, hair, 0, -2, 27, 14);
      path(ctx, skin, 'M-24 -4H24C24 14 14 26 0 26C-14 26 -24 14 -24 -4Z');
      path(ctx, hat, 'M-27 -6C-28 -36 28 -36 27 -6C12 -13 -12 -13 -27 -6Z');
      path(ctx, darker(hat), 'M24 -12L42 -18L36 -8L44 0L26 -5Z');
      break;
    case 'cap':
      path(ctx, hair, 'M-27 2L-26 -10H26L27 2L22 -6H-22Z');
      path(ctx, hat, 'M-26 -9C-28 -38 28 -38 26 -9Z');
      path(ctx, darker(hat), 'M-4 -12C14 -17 34 -14 40 -6C28 -9 10 -8 -4 -7Z');
      break;
    case 'helmet':
      path(ctx, hat, 'M-31 0C-36 -44 36 -44 31 0L25 -8H-25Z');
      path(ctx, '#ffffff', 'M-6 -36H6V-9H-6Z');
      stroke(ctx, '#33303f', 2.6, 'M-27 -2C-22 18 -12 27 0 27C12 27 22 18 27 -2');
      break;
    case 'non':
      if (hair !== '#e4e0da') path(ctx, hair, 'M-26 2V-12H26V2L20 -8H-20Z');
      else path(ctx, hair, 'M-27 8L-25 -12H25L27 8L19 -7H-19Z');
      poly(ctx, '#e9cf8a', 0, -48, 45, -8, 0, -2, -45, -8);
      poly(ctx, '#d2b062', 0, -48, 45, -8, 12, -4);
      stroke(ctx, '#c39e50', 1.6, 'M-30 -20C-12 -14 12 -14 30 -20M-16 -33C-6 -30 6 -30 16 -33');
      break;
    case 'beret':
      path(
        ctx,
        hair,
        'M-27 8C-28 -14 -26 -18 -20 -20H20C27 -16 28 -6 27 8C24 -6 14 -13 2 -12C-12 -12 -22 -6 -27 8Z',
      );
      path(ctx, hat, 'M-26 -15C-40 -32 -4 -42 16 -36C36 -32 36 -14 24 -14C8 -19 -10 -19 -26 -15Z');
      line(ctx, hat, 4, 4, -37, 7, -44);
      break;
    case 'space':
      path(ctx, '#241a18', 'M-24 -6C-26 -28 26 -28 24 -6C12 -15 -12 -15 -24 -6Z');
      break;
    case 'bald':
      break;
  }
  // The face.
  const eye = '#2a1a18';
  for (const x of [-9.5, 9.5]) {
    if (blink || mood === 'glad')
      stroke(
        ctx,
        eye,
        2.6,
        mood === 'glad' ? `M${x - 4} 3Q${x} -2.500 ${x + 4} 3` : `M${x - 3.5} 2H${x + 3.5}`,
      );
    else oval(ctx, eye, x, 2, 2.9, 3.6);
  }
  if (mood === 'sad') stroke(ctx, eye, 2.2, 'M-14 -4L-6 -7.500M14 -4L6 -7.500');
  ctx.save();
  ctx.globalAlpha = 0.35;
  oval(ctx, '#f0604a', -15, 9, 4.6, 3);
  oval(ctx, '#f0604a', 15, 9, 4.6, 3);
  ctx.restore();
  if (look.has?.includes('beard')) {
    path(
      ctx,
      hair,
      'M-24 2C-25 26 -10 33 0 33C10 33 25 26 24 2C18 12 10 9 0 9C-10 9 -18 12 -24 2Z',
    );
    path(
      ctx,
      mood === 'sad' ? '#7a2f2a' : '#a83a34',
      mood === 'glad' ? 'M-7 15Q0 25 7 15Z' : 'M-5 17H5V19H-5Z',
    );
  } else if (mood === 'glad') path(ctx, '#a83a34', 'M-7 11Q0 22 7 11Z');
  else if (mood === 'sad') stroke(ctx, eye, 2.4, 'M-5 17Q0 11.500 5 17');
  else stroke(ctx, eye, 2.4, 'M-4.500 13.500Q0 17 4.500 13.500');
  if (look.has?.includes('tash'))
    path(ctx, hair, 'M0 9C6 5 12 10 15 14C9 13 4 14 0 12C-4 14 -9 13 -15 14C-12 10 -6 5 0 9Z');
  if (look.has?.includes('glasses')) {
    ctx.strokeStyle = '#33303f';
    ctx.lineWidth = 2;
    for (const x of [-9.5, 9.5]) {
      ctx.beginPath();
      ctx.arc(x, 2, 7.2, 0, 7);
      ctx.stroke();
    }
    line(ctx, '#33303f', 2, -2.3, 1, 2.3, 1);
  }
  if (look.head === 'space') {
    ctx.save();
    ctx.globalAlpha = 0.24;
    oval(ctx, '#9fd4ff', 0, -4, 36);
    ctx.globalAlpha = 0.8;
    stroke(ctx, '#ffffff', 4, 'M-26 -20C-20 -30 -12 -34 -4 -35');
    ctx.restore();
    stroke(ctx, hat, 5, 'M-28 24C-14 34 14 34 28 24');
  }
}

function cat(ctx: Ctx, look: Look, pose: Pose) {
  const { skin, hair } = look;
  const wag = Math.sin((pose.beat ?? 0) * 6.283) * 8;
  const step = pose.stride === undefined ? 0 : Math.sin(pose.stride) * 5;
  stroke(ctx, hair, 8, `M-24 -14C-46 -16 -44 -40 ${-36 + wag} -50`);
  oval(ctx, skin, -4, -20, 27, 19);
  for (const [x, s] of [
    [-20, 1],
    [-8, -1],
    [6, 1],
    [15, -1],
  ] as const)
    line(ctx, skin, 8, x, -12, x + step * s, -3);
  stroke(ctx, hair, 5, 'M-16 -37C-15 -32 -15 -30 -17 -26M-5 -39C-4 -34 -4 -31 -6 -27');
  at(ctx, 20, -42, () => {
    poly(ctx, skin, -19, -8, -17, -28, -3, -17);
    poly(ctx, skin, 19, -8, 17, -28, 3, -17);
    poly(ctx, '#f0a8a0', -15, -13, -14, -22, -7, -16);
    poly(ctx, '#f0a8a0', 15, -13, 14, -22, 7, -16);
    oval(ctx, skin, 0, 0, 22, 18.5);
    stroke(ctx, hair, 4, 'M0 -18V-10M-8 -17L-6 -11M8 -17L6 -11');
    for (const x of [-9, 9]) {
      if (pose.mood === 'glad' || pose.blink)
        stroke(ctx, '#2a1a18', 2.4, `M${x - 4} 1Q${x} -4 ${x + 4} 1`);
      else {
        oval(ctx, '#ffd23c', x, -1, 5, 5.4);
        oval(ctx, '#2a1a18', x, -1, 1.8, 4.6);
      }
    }
    oval(ctx, '#fff', 0, 8, 8, 5.6);
    poly(ctx, '#e87a7a', -3, 4, 3, 4, 0, 7.4);
    stroke(
      ctx,
      '#2a1a18',
      1.8,
      pose.mood === 'sad'
        ? 'M-4 12Q0 8 4 12'
        : 'M0 7V9.500M-5 9Q-2.500 12.500 0 9.500Q2.500 12.500 5 9',
    );
    stroke(ctx, '#ffffff', 1.4, 'M-13 6L-27 3M-13 9L-26 11M13 6L27 3M13 9L26 11');
  });
}

/** Somebody with their feet at the origin, about 150 tall. */
export function drawPerson(ctx: Ctx, look: Look, pose: Pose = {}) {
  const size = look.size ?? 1;
  const walking = pose.stride !== undefined;
  const swing = walking ? Math.sin(pose.stride as number) : 0;
  const bob = walking ? Math.abs(Math.cos(pose.stride as number)) * 3 : 0;
  ctx.save();
  ctx.scale(size * (pose.side ?? 1), size);
  ctx.save();
  ctx.globalAlpha *= 0.2;
  oval(ctx, '#1a1020', 0, 0, look.cat ? 34 : 27, 6);
  ctx.restore();
  if (look.cat) {
    cat(ctx, look, pose);
    ctx.restore();
    return;
  }
  const { top, legs, skin, has = [] } = look;
  for (const s of [-1, 1]) {
    const x = s * 8 + swing * s * 11;
    line(ctx, legs, 13, s * 7, -44, x, -9);
    path(ctx, '#2a2024', `M${x - 7} -8H${x + 7}C${x + 13} -7 ${x + 13} 0 ${x + 9} 0H${x - 7}Z`);
  }
  ctx.translate(0, -bob);
  if (has.includes('pack'))
    box(ctx, look.size && look.size < 0.8 ? '#3f8fc4' : '#4a6b3f', -34, -92, 30, 46, 10);
  if (has.includes('box')) {
    box(ctx, '#0f7d57', -44, -104, 36, 44, 4);
    box(ctx, '#ffc93c', -40, -92, 28, 6);
  }
  const hand = (sx: number, sy: number, x: number, y: number) => {
    line(ctx, darker(top, 0.88), 12, sx, sy, (sx + x) / 2 + Math.sign(sx) * 5, (sy + y) / 2 + 4);
    line(ctx, skin, 9, (sx + x) / 2 + Math.sign(sx) * 5, (sy + y) / 2 + 4, x, y);
    oval(ctx, skin, x, y, 6.4);
  };
  if (pose.arms !== 'work') hand(-17, -84, -24 - swing * 12, -48);
  path(ctx, top, 'M-19 -92C-8 -98 8 -98 19 -92C24 -76 23 -54 21 -40H-21C-23 -54 -24 -76 -19 -92Z');
  path(
    ctx,
    darker(top, 0.88),
    'M7 -95C13 -95 17 -94 19 -92C24 -76 23 -54 21 -40H9C14 -58 14 -78 7 -95Z',
  );
  if (has.includes('apron')) {
    path(ctx, '#fdf6e3', 'M-12 -84H12L15 -34H-15Z');
    stroke(ctx, '#fdf6e3', 3, 'M-12 -84L-8 -95M12 -84L8 -95');
    box(ctx, '#d7372b', -7, -62, 14, 9, 2);
  }
  if (has.includes('scarf'))
    poly(
      ctx,
      look.size && look.size < 0.85 ? '#e2342f' : (look.hat ?? '#e2342f'),
      -15,
      -96,
      15,
      -96,
      6,
      -82,
      9,
      -68,
      0,
      -72,
      -7,
      -68,
      -5,
      -82,
    );
  if (has.includes('tickets')) {
    box(ctx, '#c98a3b', -16, -66, 30, 20, 3);
    for (let i = 0; i < 3; i++)
      box(ctx, ['#ff9fb2', '#9fd8c4', '#ffe08a'][i] as string, -14 + i * 9, -72, 8, 13, 1);
  }
  if (has.includes('bag')) {
    stroke(ctx, '#7a4a28', 3, 'M-14 -92L16 -54');
    box(ctx, '#b06a3b', 10, -58, 20, 18, 4);
  }
  at(ctx, 0, -114, () => head(ctx, look, pose.mood ?? 'calm', pose.blink ?? false));
  const beat = (pose.beat ?? 0) * 6.283;
  if (pose.arms === 'work') {
    hand(-17, -84, -13 + Math.sin(beat) * 7, -56 + Math.cos(beat) * 5);
    hand(17, -84, 13 + Math.sin(beat + 2) * 7, -56 + Math.cos(beat + 2) * 5);
  } else if (pose.arms === 'hold') {
    hand(17, -84, 21, -72);
    at(ctx, 25, -78, () => drawClosed(ctx, pose.menu ?? 3, true), 0.72, -0.35);
  } else if (pose.arms === 'wave') hand(17, -84, 34, -112 + Math.sin(beat * 2) * 6);
  else hand(17, -84, 24 + swing * 12, -48);
  ctx.restore();
}

/** The head and shoulders of a regular in a round picture of this radius. */
export function drawPortrait(ctx: Ctx, look: Look, r: number, back: string, mood: Mood = 'calm') {
  ctx.save();
  oval(ctx, back, 0, 0, r);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, 7);
  ctx.clip();
  const s = r / 44;
  ctx.scale(s, s);
  if (look.cat) ctx.translate(-26, 52);
  else {
    ctx.translate(0, 122);
    ctx.scale(1 / (look.size ?? 1), 1 / (look.size ?? 1));
  }
  if (look.cat) ctx.scale(1.35, 1.35);
  drawPerson(ctx, look, { mood });
  ctx.restore();
}
