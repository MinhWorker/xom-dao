import type { GameServer } from '@xomdao/sdk';
import manifest from '../manifest.js';
import { MatChuocGame } from './game/MatChuocGame.js';
import type { Options, State, View } from './game/model.js';

export default { manifest, game: new MatChuocGame() } satisfies GameServer<State, Options, View>;
