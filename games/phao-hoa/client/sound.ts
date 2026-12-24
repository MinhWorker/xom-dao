/** Lò Pháo Hoa's sounds (made by `node scripts/sfx.mjs phao-hoa`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  launch: new URL('../assets/launch.wav', import.meta.url).href,
  burst: new URL('../assets/burst.wav', import.meta.url).href,
  boom: new URL('../assets/boom.wav', import.meta.url).href,
  crackle: new URL('../assets/crackle.wav', import.meta.url).href,
  note: new URL('../assets/note.wav', import.meta.url).href,
  dry: new URL('../assets/dry.wav', import.meta.url).href,
  light: new URL('../assets/light.wav', import.meta.url).href,
  cheer: new URL('../assets/cheer.wav', import.meta.url).href,
  sigh: new URL('../assets/sigh.wav', import.meta.url).href,
  found: new URL('../assets/found.wav', import.meta.url).href,
  buy: new URL('../assets/buy.wav', import.meta.url).href,
  no: new URL('../assets/no.wav', import.meta.url).href,
  tick: new URL('../assets/tick.wav', import.meta.url).href,
  gong: new URL('../assets/gong.wav', import.meta.url).href,
});
