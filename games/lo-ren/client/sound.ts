import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  back: new URL('../assets/back.wav', import.meta.url).href,
  bellows: [
    new URL('../assets/bellows.wav', import.meta.url).href,
    new URL('../assets/bellows-2.wav', import.meta.url).href,
  ],
  burn: [
    new URL('../assets/burn.wav', import.meta.url).href,
    new URL('../assets/burn-2.wav', import.meta.url).href,
  ],
  buy: new URL('../assets/buy.wav', import.meta.url).href,
  cheer: new URL('../assets/cheer.wav', import.meta.url).href,
  coals: [
    new URL('../assets/coals.wav', import.meta.url).href,
    new URL('../assets/coals-2.wav', import.meta.url).href,
  ],
  cold: [
    new URL('../assets/cold.wav', import.meta.url).href,
    new URL('../assets/cold-2.wav', import.meta.url).href,
  ],
  fall: new URL('../assets/fall.wav', import.meta.url).href,
  found: new URL('../assets/found.wav', import.meta.url).href,
  grind: [
    new URL('../assets/grind.wav', import.meta.url).href,
    new URL('../assets/grind-2.wav', import.meta.url).href,
  ],
  growl: new URL('../assets/growl.wav', import.meta.url).href,
  hammer: [
    new URL('../assets/hammer.wav', import.meta.url).href,
    new URL('../assets/hammer-2.wav', import.meta.url).href,
    new URL('../assets/hammer-3.wav', import.meta.url).href,
    new URL('../assets/hammer-4.wav', import.meta.url).href,
  ],
  hurt: [
    new URL('../assets/hurt.wav', import.meta.url).href,
    new URL('../assets/hurt-2.wav', import.meta.url).href,
    new URL('../assets/hurt-3.wav', import.meta.url).href,
  ],
  lose: new URL('../assets/lose.wav', import.meta.url).href,
  mark: new URL('../assets/mark.wav', import.meta.url).href,
  miss: new URL('../assets/miss.wav', import.meta.url).href,
  no: new URL('../assets/no.wav', import.meta.url).href,
  out: new URL('../assets/out.wav', import.meta.url).href,
  page: new URL('../assets/page.wav', import.meta.url).href,
  pour: [
    new URL('../assets/pour.wav', import.meta.url).href,
    new URL('../assets/pour-2.wav', import.meta.url).href,
  ],
  put: new URL('../assets/put.wav', import.meta.url).href,
  quench: new URL('../assets/quench.wav', import.meta.url).href,
  ready: new URL('../assets/ready.wav', import.meta.url).href,
  snap: new URL('../assets/snap.wav', import.meta.url).href,
  soak: [
    new URL('../assets/soak.wav', import.meta.url).href,
    new URL('../assets/soak-2.wav', import.meta.url).href,
  ],
  strike: [
    new URL('../assets/strike.wav', import.meta.url).href,
    new URL('../assets/strike-2.wav', import.meta.url).href,
    new URL('../assets/strike-3.wav', import.meta.url).href,
  ],
  tap: new URL('../assets/tap.wav', import.meta.url).href,
  tool: new URL('../assets/tool.wav', import.meta.url).href,
  win: new URL('../assets/win.wav', import.meta.url).href,
});
