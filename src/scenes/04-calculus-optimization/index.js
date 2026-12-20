// Level 4 · Calculus and optimization: find the best decision. One scene per formula, in the reference repo's order.
import taylor from './taylor.js';
import gradientDescent from './gradient-descent.js';
import lagrange from './lagrange.js';
import meanVariance from './mean-variance.js';
import jensen from './jensen.js';

export default { n: 4, name: 'Calculus and optimization', tagline: 'find the best decision', scenes: [taylor, gradientDescent, lagrange, meanVariance, jensen] };
