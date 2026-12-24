/** Bắn Trứng's sounds (made by `node scripts/sfx.mjs ban-trung`, the recorded ones by `scripts/sfx-record.mjs`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  fire: [
    new URL('../assets/fire.wav', import.meta.url).href,
    new URL('../assets/fire-2.wav', import.meta.url).href,
  ],
  bounce: new URL('../assets/bounce.wav', import.meta.url).href,
  land: [
    new URL('../assets/land.wav', import.meta.url).href,
    new URL('../assets/land-2.wav', import.meta.url).href,
    new URL('../assets/land-3.wav', import.meta.url).href,
  ],
  swap: new URL('../assets/swap.wav', import.meta.url).href,
  crack: [
    new URL('../assets/crack.wav', import.meta.url).href,
    new URL('../assets/crack-2.wav', import.meta.url).href,
    new URL('../assets/crack-3.wav', import.meta.url).href,
    new URL('../assets/crack-4.wav', import.meta.url).href,
  ],
  squish: [
    new URL('../assets/squish.wav', import.meta.url).href,
    new URL('../assets/squish-2.wav', import.meta.url).href,
    new URL('../assets/squish-3.wav', import.meta.url).href,
  ],
  fall: [
    new URL('../assets/fall.wav', import.meta.url).href,
    new URL('../assets/fall-2.wav', import.meta.url).href,
  ],
  blast: [
    new URL('../assets/blast.wav', import.meta.url).href,
    new URL('../assets/blast-2.wav', import.meta.url).href,
  ],
  hold: new URL('../assets/hold.wav', import.meta.url).href,
  level: new URL('../assets/level.wav', import.meta.url).href,
  danger: new URL('../assets/danger.wav', import.meta.url).href,
  over: new URL('../assets/over.wav', import.meta.url).href,
});
