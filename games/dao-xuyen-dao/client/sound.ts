/** Đào Xuyên Đảo's sounds (made by `node scripts/sfx.mjs dao-xuyen-dao`, the recorded ones by `scripts/sfx-record.mjs`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  soil: [
    new URL('../assets/soil.wav', import.meta.url).href,
    new URL('../assets/soil-2.wav', import.meta.url).href,
    new URL('../assets/soil-3.wav', import.meta.url).href,
  ],
  stone: [
    new URL('../assets/stone.wav', import.meta.url).href,
    new URL('../assets/stone-2.wav', import.meta.url).href,
    new URL('../assets/stone-3.wav', import.meta.url).href,
    new URL('../assets/stone-4.wav', import.meta.url).href,
    new URL('../assets/stone-5.wav', import.meta.url).href,
  ],
  open: [
    new URL('../assets/open.wav', import.meta.url).href,
    new URL('../assets/open-2.wav', import.meta.url).href,
    new URL('../assets/open-3.wav', import.meta.url).href,
  ],
  rubble: [
    new URL('../assets/rubble.wav', import.meta.url).href,
    new URL('../assets/rubble-2.wav', import.meta.url).href,
    new URL('../assets/rubble-3.wav', import.meta.url).href,
  ],
  coin: new URL('../assets/coin.wav', import.meta.url).href,
  rich: new URL('../assets/rich.wav', import.meta.url).href,
  crystal: new URL('../assets/crystal.wav', import.meta.url).href,
  crit: [
    new URL('../assets/crit.wav', import.meta.url).href,
    new URL('../assets/crit-2.wav', import.meta.url).href,
  ],
  fuse: [
    new URL('../assets/fuse.wav', import.meta.url).href,
    new URL('../assets/fuse-2.wav', import.meta.url).href,
  ],
  boom: [
    new URL('../assets/boom.wav', import.meta.url).href,
    new URL('../assets/boom-2.wav', import.meta.url).href,
    new URL('../assets/boom-3.wav', import.meta.url).href,
  ],
  puff: new URL('../assets/puff.wav', import.meta.url).href,
  drum: [
    new URL('../assets/drum.wav', import.meta.url).href,
    new URL('../assets/drum-2.wav', import.meta.url).href,
  ],
  bolt: [
    new URL('../assets/bolt.wav', import.meta.url).href,
    new URL('../assets/bolt-2.wav', import.meta.url).href,
  ],
  burn: [
    new URL('../assets/burn.wav', import.meta.url).href,
    new URL('../assets/burn-2.wav', import.meta.url).href,
  ],
  oil: new URL('../assets/oil.wav', import.meta.url).href,
  boon: new URL('../assets/boon.wav', import.meta.url).href,
  relic: new URL('../assets/relic.wav', import.meta.url).href,
  layer: new URL('../assets/layer.wav', import.meta.url).href,
  munch: new URL('../assets/munch.wav', import.meta.url).href,
  thwack: new URL('../assets/thwack.wav', import.meta.url).href,
  clang: new URL('../assets/clang.wav', import.meta.url).href,
  squeal: new URL('../assets/squeal.wav', import.meta.url).href,
  bite: new URL('../assets/bite.wav', import.meta.url).href,
  low: new URL('../assets/low.wav', import.meta.url).href,
  winch: [
    new URL('../assets/winch.wav', import.meta.url).href,
    new URL('../assets/winch-2.wav', import.meta.url).href,
  ],
  sold: [
    new URL('../assets/sold.wav', import.meta.url).href,
    new URL('../assets/sold-2.wav', import.meta.url).href,
  ],
  buy: new URL('../assets/buy.wav', import.meta.url).href,
  rig: new URL('../assets/rig.wav', import.meta.url).href,
  tool: new URL('../assets/tool.wav', import.meta.url).href,
  no: new URL('../assets/no.wav', import.meta.url).href,
  core: [
    new URL('../assets/core.wav', import.meta.url).href,
    new URL('../assets/core-2.wav', import.meta.url).href,
  ],
  through: new URL('../assets/through.wav', import.meta.url).href,
});
export type SoundId = Parameters<typeof sounds.play>[0];
