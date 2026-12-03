import type { GameServer } from '@xomdao/sdk';
import manifest from '../manifest.js';
import { BaiCaoGame } from './game/BaiCaoGame.js';
import type { Options, State } from './game/model.js';

export default { manifest, game: new BaiCaoGame() } satisfies GameServer<State, Options>;
