// Scene registry, in the order they appear in the dock.
// Each scene exports { id, nav, level, title, tex, plain, controls, tries, cam, init(group) -> update(params, time, reveal, dt), read(params) }.
import bayes from './bayes.js';
import correlation from './correlation.js';
import gradientDescent from './gradient-descent.js';
import randomPaths from './random-paths.js';
import blackScholes from './black-scholes.js';
import kelly from './kelly.js';

export const SCENES = [bayes, correlation, gradientDescent, randomPaths, blackScholes, kelly];
