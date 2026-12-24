import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { HerdGame } from './game/HerdGame.js';

export default soloServer(manifest, new HerdGame());
