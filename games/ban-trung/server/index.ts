import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { EggGame } from './game/EggGame.js';

export default soloServer(manifest, new EggGame());
