import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { SlingGame } from './game/SlingGame.js';

export default soloServer(manifest, new SlingGame());
