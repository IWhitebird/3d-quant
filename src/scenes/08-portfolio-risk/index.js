// Level 8 · Portfolio and risk: how much to bet, how much you can lose. One scene per formula, in the reference repo's order.
import capm from './capm.js';
import famaFrench from './fama-french.js';
import sharpe from './sharpe.js';
import kelly from './kelly.js';
import valueAtRisk from './var.js';

export default { n: 8, name: 'Portfolio and risk', tagline: 'how much to bet, how much you can lose', scenes: [capm, famaFrench, sharpe, kelly, valueAtRisk] };
