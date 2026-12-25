import type { GameServer } from '@xomdao/sdk';
import manifest from '../manifest.js';
import type { Options, State, View } from './game/model.js';
import { XucXacNoiDoiGame } from './game/XucXacNoiDoiGame.js';

export default { manifest, game: new XucXacNoiDoiGame() } satisfies GameServer<
  State,
  Options,
  View
>;
