/** Rào Làng's pictures for the Hub's news panel. */
import shots from '../rao-lang.mjs';

const named = (from, name) => ({ ...shots.find((s) => s.name === from), name });

export default [named('san-lang', 'san'), named('thang', 'dich')];
