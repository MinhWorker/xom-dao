import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  motor: new URL('../assets/motor.wav', import.meta.url).href,
  bell: new URL('../assets/bell.wav', import.meta.url).href,
  pedal: new URL('../assets/pedal.wav', import.meta.url).href,
  diesel: new URL('../assets/diesel.wav', import.meta.url).href,
  bump: new URL('../assets/bump.wav', import.meta.url).href,
  horn: new URL('../assets/horn.wav', import.meta.url).href,
  shove: new URL('../assets/shove.wav', import.meta.url).href,
  park: new URL('../assets/park.wav', import.meta.url).href,
  hand: new URL('../assets/hand.wav', import.meta.url).href,
  zoom: new URL('../assets/zoom.wav', import.meta.url).href,
  unlock: new URL('../assets/unlock.wav', import.meta.url).href,
  locked: new URL('../assets/locked.wav', import.meta.url).href,
  full: new URL('../assets/full.wav', import.meta.url).href,
  back: new URL('../assets/back.wav', import.meta.url).href,
  hint: new URL('../assets/hint.wav', import.meta.url).href,
  helmet: new URL('../assets/helmet.wav', import.meta.url).href,
  win: new URL('../assets/win.wav', import.meta.url).href,
});
