import { shoot } from '../pha-dam.mjs';

const hide = ['#goals', '#basket', '#list', '#again', '#tap'];

export default [
  { name: 'dong', query: 'demo&level=8', hide, play: (it) => shoot(it, { ms: 1250 }) },
  { name: 'ben', query: 'demo&level=20', hide, play: (it) => shoot(it, { ms: 1500 }) },
  { name: 'rap', query: 'demo&level=40', hide, play: (it) => shoot(it, { ms: 1500 }) },
];
