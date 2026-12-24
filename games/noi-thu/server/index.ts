import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { PairGame } from './game/PairGame.js';

export default soloServer(manifest, new PairGame());
