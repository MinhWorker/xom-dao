import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { PuppyGame } from './game/PuppyGame.js';

export default soloServer(manifest, new PuppyGame());
