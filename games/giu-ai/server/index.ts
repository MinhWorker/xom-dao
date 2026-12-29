import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { PassGame } from './game/PassGame.js';

export default soloServer(manifest, new PassGame());
