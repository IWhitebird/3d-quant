// Level 1 · Probability: the language of uncertainty. One scene per formula, in the reference repo's order.
import bayes from './bayes.js';
import expectation from './expectation.js';
import variance from './variance.js';
import totalExpectation from './total-expectation.js';
import distributions from './distributions.js';

export default { n: 1, name: 'Probability', tagline: 'the language of uncertainty', scenes: [bayes, expectation, variance, totalExpectation, distributions] };
