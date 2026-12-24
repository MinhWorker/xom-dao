import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { FireworkGame } from './game/FireworkGame.js';

export default soloServer(manifest, new FireworkGame());
