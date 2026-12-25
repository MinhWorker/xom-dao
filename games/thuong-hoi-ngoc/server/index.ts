import type { GameServer } from '@xomdao/sdk';
import manifest from '../manifest.js';
import type { Options, State, View } from './game/model.js';
import { ThuongHoiNgocGame } from './game/ThuongHoiNgocGame.js';

export default { manifest, game: new ThuongHoiNgocGame() } satisfies GameServer<
  State,
  Options,
  View
>;
