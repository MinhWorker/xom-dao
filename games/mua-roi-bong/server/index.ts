import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { PuppetGame } from './game/PuppetGame.js';

export default soloServer(manifest, new PuppetGame());
