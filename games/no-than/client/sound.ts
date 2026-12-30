/** Nỏ Thần's sounds; some have several takes. */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  broken: [
    new URL('../assets/broken-2.wav', import.meta.url).href,
    new URL('../assets/broken.wav', import.meta.url).href,
  ],
  buy: new URL('../assets/buy.wav', import.meta.url).href,
  coin: new URL('../assets/coin.wav', import.meta.url).href,
  crit: new URL('../assets/crit.wav', import.meta.url).href,
  dawn: new URL('../assets/dawn.wav', import.meta.url).href,
  dig: [
    new URL('../assets/dig-2.wav', import.meta.url).href,
    new URL('../assets/dig-3.wav', import.meta.url).href,
    new URL('../assets/dig.wav', import.meta.url).href,
  ],
  drum: [
    new URL('../assets/drum-2.wav', import.meta.url).href,
    new URL('../assets/drum.wav', import.meta.url).href,
  ],
  fallen: new URL('../assets/fallen.wav', import.meta.url).href,
  flame: [
    new URL('../assets/flame-2.wav', import.meta.url).href,
    new URL('../assets/flame.wav', import.meta.url).href,
  ],
  gift: new URL('../assets/gift.wav', import.meta.url).href,
  gnaw: [
    new URL('../assets/gnaw-2.wav', import.meta.url).href,
    new URL('../assets/gnaw.wav', import.meta.url).href,
  ],
  gong: [
    new URL('../assets/gong-2.wav', import.meta.url).href,
    new URL('../assets/gong.wav', import.meta.url).href,
  ],
  hammer: [
    new URL('../assets/hammer-2.wav', import.meta.url).href,
    new URL('../assets/hammer.wav', import.meta.url).href,
  ],
  heal: new URL('../assets/heal.wav', import.meta.url).href,
  herd: new URL('../assets/herd.wav', import.meta.url).href,
  loose: [
    new URL('../assets/loose-2.wav', import.meta.url).href,
    new URL('../assets/loose.wav', import.meta.url).href,
  ],
  no: new URL('../assets/no.wav', import.meta.url).href,
  omen: new URL('../assets/omen.wav', import.meta.url).href,
  page: new URL('../assets/page.wav', import.meta.url).href,
  ready: new URL('../assets/ready.wav', import.meta.url).href,
  roar: [
    new URL('../assets/roar-2.wav', import.meta.url).href,
    new URL('../assets/roar.wav', import.meta.url).href,
  ],
  rock: [
    new URL('../assets/rock-2.wav', import.meta.url).href,
    new URL('../assets/rock-3.wav', import.meta.url).href,
    new URL('../assets/rock.wav', import.meta.url).href,
  ],
  spark: new URL('../assets/spark.wav', import.meta.url).href,
  squish: [
    new URL('../assets/squish-2.wav', import.meta.url).href,
    new URL('../assets/squish.wav', import.meta.url).href,
  ],
  storm: new URL('../assets/storm.wav', import.meta.url).href,
  thwack: new URL('../assets/thwack.wav', import.meta.url).href,
});
