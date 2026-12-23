import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { PowerGame } from './game/PowerGame.js';

export default soloServer(manifest, new PowerGame());
