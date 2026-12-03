import type { RealtimeGameServer } from '@xomdao/sdk';
import manifest from '../manifest.js';
import { FishingGame } from './game/FishingGame.js';
import type { Input, Options, State } from './game/model.js';

export default { manifest, game: new FishingGame() } satisfies RealtimeGameServer<
  State,
  Input,
  Options
>;
