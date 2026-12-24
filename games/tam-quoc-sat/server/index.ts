import type { GameServer } from '@xomdao/sdk';
import manifest from '../manifest.js';
import type { Options, State, View } from './game/model.js';
import { TamQuocSatGame } from './game/TamQuocSatGame.js';

export default { manifest, game: new TamQuocSatGame() } satisfies GameServer<State, Options, View>;
