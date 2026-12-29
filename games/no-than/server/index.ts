import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { CitadelGame } from './game/CitadelGame.js';

export default soloServer(manifest, new CitadelGame());
