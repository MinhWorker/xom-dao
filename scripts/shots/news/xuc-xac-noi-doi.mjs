/** Xúc Xắc Nói Dối's pictures for the Hub's news panel. */
import scenes from '../xuc-xac-noi-doi.mjs';

const from = (name, as) => ({ ...scenes.find((s) => s.name === name), name: as });

export default [from('noi-doi', 'bat'), from('muc-tieu', 'dem')];
