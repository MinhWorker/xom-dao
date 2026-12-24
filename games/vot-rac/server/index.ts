import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { SweepGame } from './game/SweepGame.js';

export default soloServer(manifest, new SweepGame());
