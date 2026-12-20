// Level 6 · Stochastic calculus: the math of random paths. One scene per formula, in the reference repo's order.
import randomWalk from './random-walk.js';
import brownian from './brownian.js';
import gbm from './gbm.js';
import ito from './ito.js';
import gamblersRuin from './gamblers-ruin.js';

export default { n: 6, name: 'Stochastic calculus', tagline: 'the math of random paths', scenes: [randomWalk, brownian, gbm, ito, gamblersRuin] };
