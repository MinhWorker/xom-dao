import type { RealtimeGameServer } from '@xomdao/sdk';
import manifest from '../manifest.js';
import { ElementGame } from './game/ElementGame.js';
import type { Input, Options, State } from './game/model.js';

export default { manifest, game: new ElementGame() } satisfies RealtimeGameServer<
  State,
  Input,
  Options
>;
