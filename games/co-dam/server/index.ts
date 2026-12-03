import type { GameServer } from '@xomdao/sdk';
import manifest from '../manifest.js';
import { CoDamGame } from './game/CoDamGame.js';
import type { Options, State } from './game/model.js';

export default { manifest, game: new CoDamGame() } satisfies GameServer<State, Options>;
