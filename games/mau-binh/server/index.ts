import type { GameServer } from '@xomdao/sdk';
import manifest from '../manifest.js';
import { MauBinhGame } from './game/MauBinhGame.js';
import type { Options, State } from './game/model.js';

export default { manifest, game: new MauBinhGame() } satisfies GameServer<State, Options>;
