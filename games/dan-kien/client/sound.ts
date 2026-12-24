/** Đàn Kiến Tha Mồi's sounds (made by `node scripts/sfx.mjs dan-kien`, the recorded ones by `scripts/sfx-record.mjs`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  grab: new URL('../assets/grab.wav', import.meta.url).href,
  bring: new URL('../assets/bring.wav', import.meta.url).href,
  scent: new URL('../assets/scent.wav', import.meta.url).href,
  lift: new URL('../assets/lift.wav', import.meta.url).href,
  haul: new URL('../assets/haul.wav', import.meta.url).href,
  trophy: new URL('../assets/trophy.wav', import.meta.url).href,
  dig: [
    new URL('../assets/dig.wav', import.meta.url).href,
    new URL('../assets/dig-2.wav', import.meta.url).href,
    new URL('../assets/dig-3.wav', import.meta.url).href,
  ],
  no: new URL('../assets/no.wav', import.meta.url).href,
  warn: [
    new URL('../assets/warn.wav', import.meta.url).href,
    new URL('../assets/warn-2.wav', import.meta.url).href,
  ],
  stomp: [
    new URL('../assets/stomp.wav', import.meta.url).href,
    new URL('../assets/stomp-2.wav', import.meta.url).href,
  ],
  alarm: new URL('../assets/alarm.wav', import.meta.url).href,
  honey: new URL('../assets/honey.wav', import.meta.url).href,
  sweet: new URL('../assets/sweet.wav', import.meta.url).href,
  rally: new URL('../assets/rally.wav', import.meta.url).href,
  bite: new URL('../assets/bite.wav', import.meta.url).href,
  foe: new URL('../assets/foe.wav', import.meta.url).href,
  beaten: new URL('../assets/beaten.wav', import.meta.url).href,
});
