// Level 3 · Linear algebra: how everything moves together. One scene per formula, in the reference repo's order.
import covariance from './covariance';
import portfolioVariance from './portfolio-variance';
import pca from './pca';
import conditioning from './conditioning';
import shrinkage from './shrinkage';
import { defineLevel } from '../../scene';

export default defineLevel({ n: 3, name: 'Linear algebra', tagline: 'how everything moves together', scenes: [covariance, portfolioVariance, pca, conditioning, shrinkage] });
