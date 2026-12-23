import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { RiceGame } from './game/RiceGame.js';

export default soloServer(manifest, new RiceGame());
