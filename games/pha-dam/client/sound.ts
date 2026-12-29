/** Phá Đám Cưới Chuột's sounds (made by `node scripts/sfx.mjs pha-dam`, the recorded ones by `scripts/sfx-record.mjs`). */
import { Sounds } from '@xomdao/solo/client';
import type { Event } from '../server/game/model.js';
import { pieceOf } from '../server/game/pieces.js';

export const sounds = new Sounds({
  stretch: new URL('../assets/stretch.wav', import.meta.url).href,
  shoot: new URL('../assets/shoot.wav', import.meta.url).href,
  dash: new URL('../assets/dash.wav', import.meta.url).href,
  split: new URL('../assets/split.wav', import.meta.url).href,
  slam: new URL('../assets/slam.wav', import.meta.url).href,
  whirl: new URL('../assets/whirl.wav', import.meta.url).href,
  knock: [
    new URL('../assets/knock.wav', import.meta.url).href,
    new URL('../assets/knock-2.wav', import.meta.url).href,
    new URL('../assets/knock-3.wav', import.meta.url).href,
  ],
  clink: [
    new URL('../assets/clink.wav', import.meta.url).href,
    new URL('../assets/clink-2.wav', import.meta.url).href,
  ],
  thud: [
    new URL('../assets/thud.wav', import.meta.url).href,
    new URL('../assets/thud-2.wav', import.meta.url).href,
  ],
  snap: [
    new URL('../assets/snap.wav', import.meta.url).href,
    new URL('../assets/snap-2.wav', import.meta.url).href,
    new URL('../assets/snap-3.wav', import.meta.url).href,
  ],
  smash: [
    new URL('../assets/smash.wav', import.meta.url).href,
    new URL('../assets/smash-2.wav', import.meta.url).href,
    new URL('../assets/smash-3.wav', import.meta.url).href,
  ],
  crumble: [
    new URL('../assets/crumble.wav', import.meta.url).href,
    new URL('../assets/crumble-2.wav', import.meta.url).href,
  ],
  squeak: [
    new URL('../assets/squeak.wav', import.meta.url).href,
    new URL('../assets/squeak-2.wav', import.meta.url).href,
    new URL('../assets/squeak-3.wav', import.meta.url).href,
  ],
  boom: [
    new URL('../assets/boom.wav', import.meta.url).href,
    new URL('../assets/boom-2.wav', import.meta.url).href,
  ],
  crackers: new URL('../assets/crackers.wav', import.meta.url).href,
  drum: new URL('../assets/drum.wav', import.meta.url).href,
  splash: [
    new URL('../assets/splash.wav', import.meta.url).href,
    new URL('../assets/splash-2.wav', import.meta.url).href,
  ],
  gold: new URL('../assets/gold.wav', import.meta.url).href,
  page: new URL('../assets/page.wav', import.meta.url).href,
  stamp: new URL('../assets/stamp.wav', import.meta.url).href,
  win: new URL('../assets/win.wav', import.meta.url).href,
  lose: new URL('../assets/lose.wav', import.meta.url).href,
});

const TRICK = { ot: 'dash', nhan: 'split', sau: 'slam', chuoi: 'whirl' } as const;
const HIT = { t: 'knock', s: 'clink', d: 'thud' } as const;
const BREAK = { t: 'snap', s: 'smash', d: 'crumble' } as const;

/** The sound of what the rules did; `side` says from where, -1 to 1. */
export function hear(event: Event, side: (x: number) => number) {
  const rate = 0.92 + Math.random() * 0.16;
  switch (event.kind) {
    case 'shoot':
      sounds.play('shoot', { rate, pan: -0.4 });
      return;
    case 'trick': {
      const sound = TRICK[event.fruit as keyof typeof TRICK];
      if (sound) sounds.play(sound, { rate, pan: side(event.x) });
      return;
    }
    case 'hit': {
      const { stuff } = pieceOf(event.what);
      const gain = Math.min(1, 0.12 + event.force / 11);
      const pan = side(event.x);
      if (event.what === 'z') sounds.play('drum', { rate, gain, pan });
      else if (stuff) sounds.play(HIT[stuff], { rate, gain, pan });
      else sounds.play('knock', { rate: rate * 0.7, gain: gain * 0.6, pan });
      return;
    }
    case 'gone': {
      const { what, stuff } = pieceOf(event.what);
      const pan = side(event.x);
      if (event.why === 'away' || event.why === 'rot') return;
      if (event.why === 'water') sounds.play('splash', { rate, pan });
      if (what === 'rat') {
        const big = event.what === 'm' ? 1.08 : event.what === 'K' ? 0.72 : 0.88;
        sounds.play('squeak', { rate: rate * big, pan });
      } else if (event.what === 'g') sounds.play('gold', { pan });
      else if (stuff && event.why === 'broken') sounds.play(BREAK[stuff], { rate, pan });
      return;
    }
    case 'blast':
      sounds.play('boom', { rate, pan: side(event.x) });
      if (event.what === 'x') sounds.play('crackers', { rate, pan: side(event.x) });
      return;
    case 'won':
      sounds.play('win', { delay: 80 });
      return;
    case 'lost':
      sounds.play('lose', { delay: 150 });
      return;
    default:
      return;
  }
}
