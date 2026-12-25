/** 2048 Sơn Mài's pictures for the Hub's news panel. */
import shots from '../son-mai.mjs';

const named = (from, name) => ({ ...shots.find((s) => s.name === from), name });

export default [named('khay', 'khay'), named('vang-la', 'vang-la')];
