/** Nối Thú Chợ Nổi's sounds (made by `node scripts/sfx.mjs noi-thu`, the recorded ones by `scripts/sfx-record.mjs`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  pick: new URL('../assets/pick.wav', import.meta.url).href,
  no: new URL('../assets/no.wav', import.meta.url).href,
  link: new URL('../assets/link.wav', import.meta.url).href,
  splash: [
    new URL('../assets/splash.wav', import.meta.url).href,
    new URL('../assets/splash-2.wav', import.meta.url).href,
    new URL('../assets/splash-3.wav', import.meta.url).href,
  ],
  horn: new URL('../assets/horn.wav', import.meta.url).href,
  gift: new URL('../assets/gift.wav', import.meta.url).href,
  sun: new URL('../assets/sun.wav', import.meta.url).href,
  leaves: new URL('../assets/leaves.wav', import.meta.url).href,
  hint: new URL('../assets/hint.wav', import.meta.url).href,
  mix: [
    new URL('../assets/mix.wav', import.meta.url).href,
    new URL('../assets/mix-2.wav', import.meta.url).href,
  ],
  turn: [
    new URL('../assets/turn.wav', import.meta.url).href,
    new URL('../assets/turn-2.wav', import.meta.url).href,
  ],
  tick: new URL('../assets/tick.wav', import.meta.url).href,
  win: new URL('../assets/win.wav', import.meta.url).href,
  star: new URL('../assets/star.wav', import.meta.url).href,
  lost: new URL('../assets/lost.wav', import.meta.url).href,
});
