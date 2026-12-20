// Level 4 · Calculus and optimization: find the best decision. One scene per formula, in the reference repo's order.
import taylor from './taylor';
import gradientDescent from './gradient-descent';
import lagrange from './lagrange';
import meanVariance from './mean-variance';
import jensen from './jensen';
import { defineLevel } from '../../scene';

export default defineLevel({ n: 4, name: 'Calculus and optimization', tagline: 'find the best decision', scenes: [taylor, gradientDescent, lagrange, meanVariance, jensen] });
