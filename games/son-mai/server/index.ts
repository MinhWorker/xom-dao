import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { LacquerGame } from './game/LacquerGame.js';

export default soloServer(manifest, new LacquerGame());
