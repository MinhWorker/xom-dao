import type { GameServer } from '@xomdao/sdk';
import manifest from '../manifest.js';
import { CaNguaGame } from './game/CaNguaGame.js';
import type { Options, State, View } from './game/model.js';

export default { manifest, game: new CaNguaGame() } satisfies GameServer<State, Options, View>;
