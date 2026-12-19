// Level 2 · Statistics: is it real or is it noise?. One scene per formula, in the reference repo's order.
import standardError from './standard-error.js';
import sharpeT from './sharpe-t.js';
import ols from './ols.js';
import correlation from './correlation.js';
import multipleTesting from './multiple-testing.js';

export default { n: 2, name: 'Statistics', tagline: 'is it real or is it noise?', scenes: [standardError, sharpeT, ols, correlation, multipleTesting] };
