import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { ForgeGame } from './game/ForgeGame.js';

export default soloServer(manifest, new ForgeGame());
