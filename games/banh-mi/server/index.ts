import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { SandwichGame } from './game/SandwichGame.js';

export default soloServer(manifest, new SandwichGame());
