// Level 5 · Time series: markets have memory, sometimes. One scene per formula, in the reference repo's order.
import logReturns from './log-returns.js';
import autocorrelation from './autocorrelation.js';
import stationarity from './stationarity.js';
import cointegration from './cointegration.js';
import garch from './garch.js';

export default { n: 5, name: 'Time series', tagline: 'markets have memory, sometimes', scenes: [logReturns, autocorrelation, stationarity, cointegration, garch] };
