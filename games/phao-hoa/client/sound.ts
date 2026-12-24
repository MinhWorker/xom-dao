/** Lò Pháo Hoa's sounds (made by `node scripts/sfx.mjs phao-hoa`, the recorded ones by `scripts/sfx-record.mjs`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  launch: [
    new URL('../assets/launch.wav', import.meta.url).href,
    new URL('../assets/launch-2.wav', import.meta.url).href,
    new URL('../assets/launch-3.wav', import.meta.url).href,
  ],
  burst: [
    new URL('../assets/burst.wav', import.meta.url).href,
    new URL('../assets/burst-2.wav', import.meta.url).href,
    new URL('../assets/burst-3.wav', import.meta.url).href,
    new URL('../assets/burst-4.wav', import.meta.url).href,
    new URL('../assets/burst-5.wav', import.meta.url).href,
  ],
  boom: [
    new URL('../assets/boom.wav', import.meta.url).href,
    new URL('../assets/boom-2.wav', import.meta.url).href,
    new URL('../assets/boom-3.wav', import.meta.url).href,
    new URL('../assets/boom-4.wav', import.meta.url).href,
  ],
  crackle: [
    new URL('../assets/crackle.wav', import.meta.url).href,
    new URL('../assets/crackle-2.wav', import.meta.url).href,
    new URL('../assets/crackle-3.wav', import.meta.url).href,
  ],
  note: new URL('../assets/note.wav', import.meta.url).href,
  dry: [
    new URL('../assets/dry.wav', import.meta.url).href,
    new URL('../assets/dry-2.wav', import.meta.url).href,
  ],
  light: [
    new URL('../assets/light.wav', import.meta.url).href,
    new URL('../assets/light-2.wav', import.meta.url).href,
  ],
  cheer: [
    new URL('../assets/cheer.wav', import.meta.url).href,
    new URL('../assets/cheer-2.wav', import.meta.url).href,
    new URL('../assets/cheer-3.wav', import.meta.url).href,
  ],
  sigh: [
    new URL('../assets/sigh.wav', import.meta.url).href,
    new URL('../assets/sigh-2.wav', import.meta.url).href,
  ],
  found: new URL('../assets/found.wav', import.meta.url).href,
  buy: new URL('../assets/buy.wav', import.meta.url).href,
  no: new URL('../assets/no.wav', import.meta.url).href,
  tick: new URL('../assets/tick.wav', import.meta.url).href,
  gong: new URL('../assets/gong.wav', import.meta.url).href,
  willow: [
    new URL('../assets/willow.wav', import.meta.url).href,
    new URL('../assets/willow-2.wav', import.meta.url).href,
    new URL('../assets/willow-3.wav', import.meta.url).href,
  ],
  whistle: [
    new URL('../assets/whistle.wav', import.meta.url).href,
    new URL('../assets/whistle-2.wav', import.meta.url).href,
  ],
  crackler: [
    new URL('../assets/crackler.wav', import.meta.url).href,
    new URL('../assets/crackler-2.wav', import.meta.url).href,
    new URL('../assets/crackler-3.wav', import.meta.url).href,
  ],
  roar: new URL('../assets/roar.wav', import.meta.url).href,
  gulp: new URL('../assets/gulp.wav', import.meta.url).href,
  splash: new URL('../assets/splash.wav', import.meta.url).href,
  zap: new URL('../assets/zap.wav', import.meta.url).href,
  finale: new URL('../assets/finale.wav', import.meta.url).href,
});
