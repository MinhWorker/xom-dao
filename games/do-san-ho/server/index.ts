import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { ReefGame } from './game/ReefGame.js';

export default soloServer(manifest, new ReefGame());
