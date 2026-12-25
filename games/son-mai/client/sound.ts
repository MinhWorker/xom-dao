/** 2048 Sơn Mài's sounds (made by `node scripts/sfx.mjs son-mai`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  slide: [
    new URL('../assets/slide.wav', import.meta.url).href,
    new URL('../assets/slide-2.wav', import.meta.url).href,
    new URL('../assets/slide-3.wav', import.meta.url).href,
  ],
  merge: [
    new URL('../assets/merge.wav', import.meta.url).href,
    new URL('../assets/merge-2.wav', import.meta.url).href,
    new URL('../assets/merge-3.wav', import.meta.url).href,
  ],
  gong: new URL('../assets/gong.wav', import.meta.url).href,
  blocked: new URL('../assets/blocked.wav', import.meta.url).href,
  undo: new URL('../assets/undo.wav', import.meta.url).href,
  win: new URL('../assets/win.wav', import.meta.url).href,
  stuck: new URL('../assets/stuck.wav', import.meta.url).href,
});
