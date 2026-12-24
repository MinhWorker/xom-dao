/** Vớt Rác Biển's sounds (made by `node scripts/sfx.mjs vot-rac`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  pop: new URL('../assets/pop.wav', import.meta.url).href,
  gulp: new URL('../assets/gulp.wav', import.meta.url).href,
  clang: new URL('../assets/clang.wav', import.meta.url).href,
  full: new URL('../assets/full.wav', import.meta.url).href,
  coin: new URL('../assets/coin.wav', import.meta.url).href,
  ready: new URL('../assets/ready.wav', import.meta.url).href,
  swirl: new URL('../assets/swirl.wav', import.meta.url).href,
  back: new URL('../assets/back.wav', import.meta.url).href,
  find: new URL('../assets/find.wav', import.meta.url).href,
  freed: new URL('../assets/freed.wav', import.meta.url).href,
  letter: new URL('../assets/letter.wav', import.meta.url).href,
  open: new URL('../assets/open.wav', import.meta.url).href,
  clear: new URL('../assets/clear.wav', import.meta.url).href,
  bump: new URL('../assets/bump.wav', import.meta.url).href,
  buy: new URL('../assets/buy.wav', import.meta.url).href,
  horn: new URL('../assets/horn.wav', import.meta.url).href,
  page: new URL('../assets/page.wav', import.meta.url).href,
  no: new URL('../assets/no.wav', import.meta.url).href,
});
