// Level 1 · Probability: the language of uncertainty. One scene per formula, in the reference repo's order.
import bayes from './bayes';
import expectation from './expectation';
import variance from './variance';
import totalExpectation from './total-expectation';
import distributions from './distributions';
import { defineLevel } from '../../scene';

export default defineLevel({ n: 1, name: 'Probability', tagline: 'the language of uncertainty', scenes: [bayes, expectation, variance, totalExpectation, distributions] });
