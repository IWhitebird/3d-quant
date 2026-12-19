// Level 8 · Portfolio and risk: how much to bet, how much you can lose. One scene per formula, in the reference repo's order.
import kelly from './kelly.js';
import valueAtRisk from './var.js';

export default { n: 8, name: 'Portfolio and risk', tagline: 'how much to bet, how much you can lose', scenes: [kelly, valueAtRisk] };
