// Level 10 · Research and ML: the art of not fooling yourself. One scene per formula, in the reference repo's order.
import backtestBiases from './backtest-biases';
import walkForward from './walk-forward';
import deflatedSharpe from './deflated-sharpe';
import precisionRecall from './precision-recall';
import regimes from './regimes';
import { defineLevel } from '../../scene';

export default defineLevel({ n: 10, name: 'Research and ML', tagline: 'the art of not fooling yourself', scenes: [backtestBiases, walkForward, deflatedSharpe, precisionRecall, regimes] });
