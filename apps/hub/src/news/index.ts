import { gameById } from '../games.js';
import { ENTRIES } from './entries.js';
import { shownEntries } from './news.js';

const images = import.meta.glob<string>('./images/*.webp', {
  eager: true,
  query: '?url',
  import: 'default',
});

/** The address of `images/<name>.webp`. */
export const pictureUrl = (name: string) => images[`./images/${name}.webp`];

/** The news of this build, newest first. */
export const NEWS = shownEntries(ENTRIES, (id) => gameById(id) !== undefined);
