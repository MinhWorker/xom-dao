/** Vựa Lúa's sounds (made by `node scripts/sfx.mjs vua-lua`, the recorded ones by `scripts/sfx-record.mjs`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  hoe: [
    new URL('../assets/hoe.wav', import.meta.url).href,
    new URL('../assets/hoe-2.wav', import.meta.url).href,
    new URL('../assets/hoe-3.wav', import.meta.url).href,
  ],
  sow: [
    new URL('../assets/sow.wav', import.meta.url).href,
    new URL('../assets/sow-2.wav', import.meta.url).href,
  ],
  water: [
    new URL('../assets/water.wav', import.meta.url).href,
    new URL('../assets/water-2.wav', import.meta.url).href,
  ],
  cut: [
    new URL('../assets/cut.wav', import.meta.url).href,
    new URL('../assets/cut-2.wav', import.meta.url).href,
  ],
  reap: new URL('../assets/reap.wav', import.meta.url).href,
  pound: [
    new URL('../assets/pound.wav', import.meta.url).href,
    new URL('../assets/pound-2.wav', import.meta.url).href,
  ],
  made: new URL('../assets/made.wav', import.meta.url).href,
  coin: [
    new URL('../assets/coin.wav', import.meta.url).href,
    new URL('../assets/coin-2.wav', import.meta.url).href,
  ],
  deliver: new URL('../assets/deliver.wav', import.meta.url).href,
  order: new URL('../assets/order.wav', import.meta.url).href,
  bloom: new URL('../assets/bloom.wav', import.meta.url).href,
  buy: new URL('../assets/buy.wav', import.meta.url).href,
  no: new URL('../assets/no.wav', import.meta.url).href,
  level: new URL('../assets/level.wav', import.meta.url).href,
  season: new URL('../assets/season.wav', import.meta.url).href,
  thunder: new URL('../assets/thunder.wav', import.meta.url).href,
});
