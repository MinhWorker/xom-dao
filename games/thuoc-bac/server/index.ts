import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { HerbGame } from './game/HerbGame.js';

export default soloServer(manifest, new HerbGame());
