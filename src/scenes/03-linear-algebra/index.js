// Level 3 · Linear algebra: how everything moves together. One scene per formula, in the reference repo's order.
import covariance from './covariance.js';
import portfolioVariance from './portfolio-variance.js';
import pca from './pca.js';
import conditioning from './conditioning.js';
import shrinkage from './shrinkage.js';

export default { n: 3, name: 'Linear algebra', tagline: 'how everything moves together', scenes: [covariance, portfolioVariance, pca, conditioning, shrinkage] };
