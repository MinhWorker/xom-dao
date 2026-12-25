/** Tiệm Thuốc Bắc's sounds (made by `node scripts/sfx.mjs thuoc-bac`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  pick: new URL('../assets/pick.wav', import.meta.url).href,
  back: new URL('../assets/back.wav', import.meta.url).href,
  drop: new URL('../assets/drop.wav', import.meta.url).href,
  pour: new URL('../assets/pour.wav', import.meta.url).href,
  fire: new URL('../assets/fire.wav', import.meta.url).href,
  boil: new URL('../assets/boil.wav', import.meta.url).href,
  mark: new URL('../assets/mark.wav', import.meta.url).href,
  lift: new URL('../assets/lift.wav', import.meta.url).href,
  fail: new URL('../assets/fail.wav', import.meta.url).href,
  close: new URL('../assets/close.wav', import.meta.url).href,
  known: new URL('../assets/known.wav', import.meta.url).href,
  found: new URL('../assets/found.wav', import.meta.url).href,
  wares: new URL('../assets/wares.wav', import.meta.url).href,
  page: new URL('../assets/page.wav', import.meta.url).href,
  hint: new URL('../assets/hint.wav', import.meta.url).href,
  win: new URL('../assets/win.wav', import.meta.url).href,
});
