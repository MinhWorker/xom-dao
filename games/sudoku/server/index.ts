import { soloServer } from '@xomdao/solo';
import manifest from '../manifest.js';
import { SudokuGame } from './game/SudokuGame.js';

export default soloServer(manifest, new SudokuGame());
