/** Múa Rối Bóng's pictures for the Hub's news panel. */
import { card, fit, hold } from '../mua-roi-bong.mjs';

const view = { width: 854, height: 480 };
/** The scene alone, without the card of the level's end. */
const hide = ['#end'];

export default [
  {
    name: 'voi',
    query: 'demo&level=12',
    view,
    hide,
    async play(tools) {
      await fit(tools);
      await card(tools, 1500);
    },
  },
  {
    name: 'xep',
    query: 'demo&level=8',
    view,
    async play(tools) {
      await fit(tools, 1);
      await hold(tools, 3, { x: 0.9, y: 0.8 });
    },
  },
  {
    name: 'cu',
    query: 'demo&level=27',
    view,
    hide,
    async play(tools) {
      await fit(tools);
      await card(tools, 700);
    },
  },
];
