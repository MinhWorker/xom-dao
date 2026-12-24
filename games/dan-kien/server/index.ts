import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { AntGame } from './game/AntGame.js';

export default soloServer(manifest, new AntGame());
