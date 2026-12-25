import type { GameServer } from '@xomdao/sdk';
import manifest from '../manifest.js';
import type { Options, State } from './game/model.js';
import { RaoLangGame } from './game/RaoLangGame.js';

export default { manifest, game: new RaoLangGame() } satisfies GameServer<State, Options>;
