// Level 6 · Stochastic calculus: the math of random paths. One scene per formula, in the reference repo's order.
import randomWalk from './random-walk';
import brownian from './brownian';
import gbm from './gbm';
import ito from './ito';
import gamblersRuin from './gamblers-ruin';
import { defineLevel } from '../../scene';

export default defineLevel({ n: 6, name: 'Stochastic calculus', tagline: 'the math of random paths', scenes: [randomWalk, brownian, gbm, ito, gamblersRuin] });
