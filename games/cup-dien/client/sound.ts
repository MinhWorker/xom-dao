/** Cúp Điện's sounds (made by `node scripts/sfx.mjs cup-dien`, the recorded ones by `scripts/sfx-record.mjs`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  turn: [
    new URL('../assets/turn.wav', import.meta.url).href,
    new URL('../assets/turn-2.wav', import.meta.url).href,
  ],
  gear: [
    new URL('../assets/gear.wav', import.meta.url).href,
    new URL('../assets/gear-2.wav', import.meta.url).href,
  ],
  stuck: [
    new URL('../assets/stuck.wav', import.meta.url).href,
    new URL('../assets/stuck-2.wav', import.meta.url).href,
  ],
  hum: new URL('../assets/hum.wav', import.meta.url).href,
  lamp: new URL('../assets/lamp.wav', import.meta.url).href,
  dark: [
    new URL('../assets/dark.wav', import.meta.url).href,
    new URL('../assets/dark-2.wav', import.meta.url).href,
  ],
  trip: [
    new URL('../assets/trip.wav', import.meta.url).href,
    new URL('../assets/trip-2.wav', import.meta.url).href,
  ],
  win: new URL('../assets/win.wav', import.meta.url).href,
  bulb: new URL('../assets/bulb.wav', import.meta.url).href,
  tap: new URL('../assets/tap.wav', import.meta.url).href,
});
