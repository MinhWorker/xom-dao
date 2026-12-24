/** Trâu Về Chuồng's sounds (made by `node scripts/sfx.mjs trau-ve-chuong`, the recorded ones by `scripts/sfx-record.mjs`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  slide: [
    new URL('../assets/slide.wav', import.meta.url).href,
    new URL('../assets/slide-2.wav', import.meta.url).href,
    new URL('../assets/slide-3.wav', import.meta.url).href,
  ],
  hop: new URL('../assets/hop.wav', import.meta.url).href,
  thud: [
    new URL('../assets/thud.wav', import.meta.url).href,
    new URL('../assets/thud-2.wav', import.meta.url).href,
  ],
  bonk: [
    new URL('../assets/bonk.wav', import.meta.url).href,
    new URL('../assets/bonk-2.wav', import.meta.url).href,
    new URL('../assets/bonk-3.wav', import.meta.url).href,
  ],
  moo: [
    new URL('../assets/moo.wav', import.meta.url).href,
    new URL('../assets/moo-2.wav', import.meta.url).href,
  ],
  calf: [
    new URL('../assets/calf.wav', import.meta.url).href,
    new URL('../assets/calf-2.wav', import.meta.url).href,
    new URL('../assets/calf-3.wav', import.meta.url).href,
  ],
  quack: [
    new URL('../assets/quack.wav', import.meta.url).href,
    new URL('../assets/quack-2.wav', import.meta.url).href,
    new URL('../assets/quack-3.wav', import.meta.url).href,
  ],
  splash: [
    new URL('../assets/splash.wav', import.meta.url).href,
    new URL('../assets/splash-2.wav', import.meta.url).href,
    new URL('../assets/splash-3.wav', import.meta.url).href,
  ],
  munch: [
    new URL('../assets/munch.wav', import.meta.url).href,
    new URL('../assets/munch-2.wav', import.meta.url).href,
  ],
  stuck: new URL('../assets/stuck.wav', import.meta.url).href,
  bell: new URL('../assets/bell.wav', import.meta.url).href,
  back: new URL('../assets/back.wav', import.meta.url).href,
  hint: new URL('../assets/hint.wav', import.meta.url).href,
  win: new URL('../assets/win.wav', import.meta.url).href,
});
