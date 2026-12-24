/** Xe Bánh Mì's sounds (made by `node scripts/sfx.mjs banh-mi`, the recorded ones by `scripts/sfx-record.mjs`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  coals: [
    new URL('../assets/coals.wav', import.meta.url).href,
    new URL('../assets/coals-2.wav', import.meta.url).href,
  ],
  knife: [
    new URL('../assets/knife.wav', import.meta.url).href,
    new URL('../assets/knife-2.wav', import.meta.url).href,
  ],
  wrap: [
    new URL('../assets/wrap.wav', import.meta.url).href,
    new URL('../assets/wrap-2.wav', import.meta.url).href,
    new URL('../assets/wrap-3.wav', import.meta.url).href,
  ],
  coin: [
    new URL('../assets/coin.wav', import.meta.url).href,
    new URL('../assets/coin-2.wav', import.meta.url).href,
  ],
  buy: new URL('../assets/buy.wav', import.meta.url).href,
  drop: new URL('../assets/drop.wav', import.meta.url).href,
  lift: new URL('../assets/lift.wav', import.meta.url).href,
  bite: new URL('../assets/bite.wav', import.meta.url).href,
  near: new URL('../assets/near.wav', import.meta.url).href,
  find: new URL('../assets/find.wav', import.meta.url).href,
  bell: new URL('../assets/bell.wav', import.meta.url).href,
  heart: new URL('../assets/heart.wav', import.meta.url).href,
  horn: new URL('../assets/horn.wav', import.meta.url).href,
  rush: new URL('../assets/rush.wav', import.meta.url).href,
  open: new URL('../assets/open.wav', import.meta.url).href,
  stamp: new URL('../assets/stamp.wav', import.meta.url).href,
  no: new URL('../assets/no.wav', import.meta.url).href,
});
