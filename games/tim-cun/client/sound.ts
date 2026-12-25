/** Tìm Cún Con's sounds (made by `node scripts/sfx.mjs tim-cun`, the recorded ones by `scripts/sfx-record.mjs`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  step: [
    new URL('../assets/step.wav', import.meta.url).href,
    new URL('../assets/step-2.wav', import.meta.url).href,
  ],
  push: [
    new URL('../assets/push.wav', import.meta.url).href,
    new URL('../assets/push-2.wav', import.meta.url).href,
  ],
  roll: new URL('../assets/roll.wav', import.meta.url).href,
  clank: new URL('../assets/clank.wav', import.meta.url).href,
  stuck: new URL('../assets/stuck.wav', import.meta.url).href,
  splash: [
    new URL('../assets/splash.wav', import.meta.url).href,
    new URL('../assets/splash-2.wav', import.meta.url).href,
  ],
  plate: new URL('../assets/plate.wav', import.meta.url).href,
  gate: new URL('../assets/gate.wav', import.meta.url).href,
  bark: [
    new URL('../assets/bark.wav', import.meta.url).href,
    new URL('../assets/bark-2.wav', import.meta.url).href,
    new URL('../assets/bark-3.wav', import.meta.url).href,
  ],
  found: new URL('../assets/found.wav', import.meta.url).href,
  back: new URL('../assets/back.wav', import.meta.url).href,
  hint: new URL('../assets/hint.wav', import.meta.url).href,
  bone: new URL('../assets/bone.wav', import.meta.url).href,
  win: new URL('../assets/win.wav', import.meta.url).href,
});
