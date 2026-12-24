/** Dò San Hô's sounds (made by `node scripts/sfx.mjs do-san-ho`, the recorded ones by `scripts/sfx-record.mjs`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  crack: [
    new URL('../assets/crack.wav', import.meta.url).href,
    new URL('../assets/crack-2.wav', import.meta.url).href,
  ],
  bloom: new URL('../assets/bloom.wav', import.meta.url).href,
  buoy: [
    new URL('../assets/buoy.wav', import.meta.url).href,
    new URL('../assets/buoy-2.wav', import.meta.url).href,
  ],
  lift: new URL('../assets/lift.wav', import.meta.url).href,
  hurt: [
    new URL('../assets/hurt.wav', import.meta.url).href,
    new URL('../assets/hurt-2.wav', import.meta.url).href,
  ],
  no: new URL('../assets/no.wav', import.meta.url).href,
  hint: new URL('../assets/hint.wav', import.meta.url).href,
  alive: new URL('../assets/alive.wav', import.meta.url).href,
  pearl: new URL('../assets/pearl.wav', import.meta.url).href,
  zone: new URL('../assets/zone.wav', import.meta.url).href,
});

/** The scale an opening climbs, one note a wave, in half tones. */
const SCALE = [0, 2, 4, 7, 9];

export function playWave(wave: number, cells: number, pan: number) {
  const note = Math.min(wave, 14);
  const tone = (SCALE[note % 5] ?? 0) + 12 * Math.floor(note / 5);
  sounds.play('bloom', {
    rate: 2 ** (tone / 12),
    gain: Math.min(1, 0.6 + cells * 0.06),
    pan: Math.max(-1, Math.min(1, pan)) * 0.5,
  });
  if (wave === 0) sounds.play('crack', { rate: 0.94 + Math.random() * 0.12, pan: pan * 0.5 });
}
