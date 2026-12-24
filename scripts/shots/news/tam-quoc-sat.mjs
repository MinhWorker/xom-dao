/** Tam Quốc Sát's pictures for the Hub's news panel. */
import { HEROES, moment, open, table } from '../tam-quoc-sat.mjs';

/** One of the client's overlays (`board`, `moves`, `scenes`) over a Match under way. */
const overlay = (name, code, ms) => ({
  name,
  play: async ({ page }) => {
    await open(page, table(HEROES, { turn: 1 }));
    const show = `(({ board, moves, scenes }) => { ${code} })(window.tamQuocSat)`;
    await moment(page, () => page.evaluate(show), ms);
  },
});

export default [
  overlay('quyet-dau', "scenes.duel(board, 'truong-phi', 'lu-bo', 1350)", 820),
  overlay('ky-nang', "scenes.unleash(board, 'dieu-thuyen', 'ly-gian', 1700)", 800),
  overlay('ha-guc', "scenes.fall(board, 2, 'tao-thao', 'Phản tặc', 'Đăng', 2300)", 1100),
  overlay('nam-man', 'scenes.stampede(board, 3, 1350)', 700),
];
