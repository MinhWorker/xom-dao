/** Sudoku's sounds (made by `node scripts/sfx.mjs sudoku`). */
import { Sounds } from '@xomdao/solo/client';

export const sounds = new Sounds({
  write: [
    new URL('../assets/write.wav', import.meta.url).href,
    new URL('../assets/write-2.wav', import.meta.url).href,
    new URL('../assets/write-3.wav', import.meta.url).href,
  ],
  note: [
    new URL('../assets/note.wav', import.meta.url).href,
    new URL('../assets/note-2.wav', import.meta.url).href,
  ],
  pencil: new URL('../assets/pencil.wav', import.meta.url).href,
  erase: new URL('../assets/erase.wav', import.meta.url).href,
  clash: new URL('../assets/clash.wav', import.meta.url).href,
  full: new URL('../assets/full.wav', import.meta.url).href,
  hint: new URL('../assets/hint.wav', import.meta.url).href,
  page: new URL('../assets/page.wav', import.meta.url).href,
  stamp: new URL('../assets/stamp.wav', import.meta.url).href,
  done: new URL('../assets/done.wav', import.meta.url).href,
});
