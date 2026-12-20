// Level 5 · Time series: markets have memory, sometimes. One scene per formula, in the reference repo's order.
import logReturns from './log-returns';
import autocorrelation from './autocorrelation';
import stationarity from './stationarity';
import cointegration from './cointegration';
import garch from './garch';
import { defineLevel } from '../../scene';

export default defineLevel({ n: 5, name: 'Time series', tagline: 'markets have memory, sometimes', scenes: [logReturns, autocorrelation, stationarity, cointegration, garch] });
