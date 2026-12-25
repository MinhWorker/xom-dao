import type { GameServer } from '@xomdao/sdk';
import manifest from '../manifest.js';
import type { Options, State } from './game/model.js';
import { OAnQuanGame } from './game/OAnQuanGame.js';

export default { manifest, game: new OAnQuanGame() } satisfies GameServer<State, Options>;
