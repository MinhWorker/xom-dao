/**
 * The six customers and the smith, on 140 × 200 units with the ground at 192, looking right. The arm that
 * holds the weapon is a picture of its own, turned about the shoulder.
 */
import type { HeroId } from '../server/game/content.js';
import { c, e, lit, p, r, s, small, svg } from './svg.js';

const SKIN = '#e0a276';
const INK = '#2b1a26';

/** Where the arm turns, in units of the picture. */
export const SHOULDER = { x: 60, y: 104 };
/** The hand on the arm's own picture, which has the shoulder at (20, 20). */
export const HAND = { x: 66, y: 34 };
export const FOLK = { w: 140, h: 200, ground: 192 };

const face = (skin = SKIN, brow = INK) =>
  s('M70 53L80 50M91 50L100 53', brow, 3.4) +
  e(77, 61, 3.2, 4.6, INK) +
  e(95, 61, 3.2, 4.6, INK) +
  p('M85 62q7 5 0 8z', skin, 'opacity="0.6" style="filter:brightness(0.75)"');
const smile = s('M78 75Q87 82 95 74', '#7a2f2b', 3);
const head = (skin = SKIN) =>
  lit(
    p('M54 52C54 30 70 24 84 24C100 24 110 36 109 56C108 76 98 86 84 86C66 86 54 74 54 52z', skin),
  ) + small(e(56, 60, 7, 9, skin));
const foot = (x: number, fill: string) => p(`M${x} 192v-10h15q11 1 12 10z`, fill);
const legs = (trousers: string, shoe: string) =>
  lit(p('M46 138H70V184H48zM72 138H96L94 184H74z', trousers)) + foot(47, shoe) + foot(74, shoe);
const torso = (d: string, fill: string) => lit(p(d, fill));

const ART: Record<HeroId | 'tho', { body: string; sleeve: string; skin?: string }> = {
  ti: {
    sleeve: '#8a5a3c',
    body:
      lit(p('M50 140H70V176H52zM72 140H94V176H76z', '#6a7f4a')) +
      small(p('M54 172h13v14h-13zM77 172h13v14h-13z', SKIN)) +
      foot(52, SKIN) +
      foot(76, SKIN) +
      torso('M44 92Q70 82 96 92L98 146H44z', '#8a5a3c') +
      s('M70 90V144', '#5f3c28', 3) +
      s('M44 124Q70 134 98 122', '#e8c15a', 5) +
      head() +
      face() +
      smile +
      s('M91 73l18 -7', '#9bc25a', 3) +
      p('M56 46C60 30 74 26 88 27C102 30 108 40 108 48C96 40 84 42 74 40C66 46 60 50 56 46z', INK) +
      lit(p('M20 44Q62 -10 88 2Q112 8 134 50Q78 28 20 44z', '#e3bd6c')) +
      s('M84 4L52 38M88 4L84 32M92 6L114 40', '#b98f45', 2.4),
  },
  man: {
    sleeve: '#c8455a',
    body:
      p('M56 40C34 50 30 90 36 128C46 132 52 120 52 100L64 60z', INK) +
      lit(p('M46 130H98L106 184Q72 192 38 184z', '#2f3a5c')) +
      foot(52, '#7a4a30') +
      foot(78, '#7a4a30') +
      torso('M46 92Q72 82 96 92L100 146H42z', '#c8455a') +
      p('M64 87L74 112L86 87z', '#fbe9d2') +
      s('M42 138Q70 148 100 136', '#f2c14e', 7) +
      head('#f0bb92') +
      face('#f0bb92') +
      smile +
      c(72, 71, 4, '#e88a7a') +
      c(101, 70, 3.4, '#e88a7a') +
      p(
        'M52 58C48 30 68 18 86 19C106 20 114 38 110 56C104 44 96 38 86 36C76 46 62 48 58 62z',
        INK,
      ) +
      s('M50 44Q80 20 112 42', '#f2c14e', 6) +
      small(c(56, 26, 13, INK)),
  },
  sau: {
    sleeve: '#4f6e56',
    body:
      s('M36 74L30 150', '#7d5a3c', 13) +
      s('M30 70l4 -22M38 70l8 -20M34 70l0 -26', '#e8e0cc', 3) +
      legs('#6b5a48', '#3b2a2a') +
      torso('M42 92Q70 80 98 92L100 150H42z', '#4f6e56') +
      p('M42 92L98 138L100 150L92 150L42 108z', '#8a5a3c') +
      s('M42 138H100', '#3b2a2a', 7) +
      head('#cf8f66') +
      face('#cf8f66', '#b9b2a8') +
      p('M62 68Q84 60 108 68Q106 98 86 104Q64 96 62 68z', '#d9d2c6') +
      s('M78 78Q87 74 96 78', '#7a2f2b', 3) +
      lit(p('M46 46C44 22 66 10 84 12C104 12 118 28 116 44Q82 32 46 46z', '#7d5a3c')) +
      p('M46 46Q82 32 116 44L120 52Q82 42 44 54z', '#e8d9b8'),
  },
  lam: {
    sleeve: '#b3553a',
    body:
      s('M22 84H48M20 98H48M22 112H48', '#8a5f3a', 12) +
      s('M22 84h1M20 98h1M22 112h1', '#e3bd8a', 8) +
      legs('#3f4a66', '#4a2f2a') +
      torso('M38 92Q70 78 102 92L104 150H38z', '#b3553a') +
      s('M56 88V150M84 88V150', '#3f4a66', 9) +
      s('M56 126H84', '#3f4a66', 9) +
      head('#d9966c') +
      face('#d9966c', '#8a4a2c') +
      p('M56 62Q60 74 72 70Q86 64 98 70Q108 70 109 58Q114 92 86 108Q56 96 56 62z', '#a3562f') +
      s('M80 77Q88 80 95 76', '#5a1f1f', 3) +
      p('M54 50C52 30 68 20 86 21C102 22 112 34 110 48C96 36 76 36 66 42Q58 44 54 50z', '#a3562f') +
      s('M52 42Q82 24 112 42', '#e8e0cc', 7) +
      p('M50 38l-16 -8l4 16z', '#e8e0cc'),
  },
  trang: {
    sleeve: '#c98a5e',
    body:
      lit(p('M44 140H72V178H48zM72 140H100L96 178H76z', '#c98a5e')) +
      foot(46, '#c98a5e') +
      foot(74, '#c98a5e') +
      p('M36 136H108L104 158L80 156L72 172L62 156L40 158z', '#b8332a') +
      torso('M26 104Q32 84 70 84Q108 84 114 104Q112 128 106 146H36Q28 126 26 104z', '#d99a6c') +
      s('M50 112Q62 120 71 112Q82 120 94 110M71 118V138', '#a86a44', 3.4) +
      s('M34 140H108', '#f2c14e', 8) +
      head('#d99a6c') +
      face('#d99a6c') +
      s('M77 76H95', '#7a2f2b', 3.4) +
      p(
        'M54 50C52 28 70 18 86 20C104 22 112 36 109 50C100 38 92 34 84 34C72 34 60 40 54 50z',
        INK,
      ) +
      small(c(80, 14, 11, INK)) +
      s('M53 47Q82 34 111 47', '#b8332a', 7) +
      p('M54 44L32 48L36 62L54 52z', '#b8332a'),
  },
  tham: {
    sleeve: '#d99a2e',
    body:
      p('M48 92C26 120 22 160 26 186L98 184L92 100z', '#a3273f') +
      legs('#7a2434', '#3b2a2a') +
      torso('M42 92Q70 80 98 92L98 140L70 152L42 140z', '#d99a2e') +
      s('M48 106H94M46 120H96M48 134H92', '#a86a1c', 3) +
      s('M70 86V148', '#a86a1c', 3) +
      lit(p('M36 138L104 138L108 164L90 156L72 166L54 156L32 164z', '#c98524')) +
      c(71, 112, 8, '#b8332a') +
      head('#f0bb92') +
      face('#f0bb92') +
      s('M80 76Q88 79 95 75', '#a3273f', 3.4) +
      p(
        'M52 64C44 40 60 22 84 22C108 22 116 40 110 60C104 50 98 44 86 42C72 44 60 50 60 72z',
        INK,
      ) +
      p('M46 46Q60 24 84 20Q108 20 116 42L104 34L96 44L84 28L72 46L62 36z', '#f2c14e') +
      c(84, 38, 4.5, '#d9463a') +
      s('M58 32Q34 14 18 24M56 30Q40 2 26 4', '#d9463a', 5),
  },
  tho: {
    sleeve: '#8a5a48',
    body:
      legs('#4a4258', '#2f2230') +
      torso('M34 92Q70 78 106 92L108 150H34z', '#d9976a') +
      p('M46 88L62 88L64 112H82L84 88H96L104 176H40z', '#6b4430') +
      s('M42 138H104', '#4a2c22', 6) +
      head('#d9976a') +
      face('#d9976a', '#e8e0d4') +
      p('M60 66Q86 58 110 66Q112 96 86 110Q58 98 60 66z', '#efe8dc') +
      s('M78 77Q87 81 96 76', '#7a2f2b', 3) +
      lit(p('M52 46C52 26 68 18 84 18C102 18 112 30 111 46Q82 36 52 46z', '#a3372a')) +
      p('M53 44L34 38L38 56L54 52z', '#a3372a'),
  },
};

export type Folk = keyof typeof ART;
export const body = (id: Folk): string => svg(FOLK.w, FOLK.h, ART[id].body);
/** The arm on 100 × 60 units, held out level. */
export const arm = (id: Folk): string => {
  const { sleeve, skin = SKIN } = ART[id];
  return svg(
    100,
    60,
    lit(r(0, 0, 100, 60, 0, 'none'), s('M20 20L42 30', sleeve, 19), s('M42 31L62 34', skin, 11)) +
      small(c(66, 34, 8.5, skin)),
  );
};
/** A face for the counter: the upper part of the body. */
export const portrait = (id: Folk): string => svg(110, 110, ART[id].body, '18 -6 124 124');
