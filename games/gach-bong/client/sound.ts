/** Gạch Bông's sounds (made by `node scripts/sfx.mjs gach-bong`, the recorded ones by `scripts/sfx-record.mjs`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  pick: new URL('../assets/pick.wav', import.meta.url).href,
  put: [
    new URL('../assets/put.wav', import.meta.url).href,
    new URL('../assets/put-2.wav', import.meta.url).href,
    new URL('../assets/put-3.wav', import.meta.url).href,
  ],
  back: [
    new URL('../assets/back.wav', import.meta.url).href,
    new URL('../assets/back-2.wav', import.meta.url).href,
  ],
  turn: [
    new URL('../assets/turn.wav', import.meta.url).href,
    new URL('../assets/turn-2.wav', import.meta.url).href,
  ],
  no: new URL('../assets/no.wav', import.meta.url).href,
  hint: new URL('../assets/hint.wav', import.meta.url).href,
  knock: new URL('../assets/knock.wav', import.meta.url).href,
  fill: new URL('../assets/fill.wav', import.meta.url).href,
  flower: new URL('../assets/flower.wav', import.meta.url).href,
  house: new URL('../assets/house.wav', import.meta.url).href,
});
