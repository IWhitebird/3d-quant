// Level 7 · Derivatives: pricing the future. One scene per formula, in the reference repo's order.
import blackScholes from './black-scholes.js';
import parity from './parity.js';
import greeks from './greeks.js';
import impliedVol from './implied-vol.js';
import gammaPnl from './gamma-pnl.js';

export default { n: 7, name: 'Derivatives', tagline: 'pricing the future', scenes: [blackScholes, parity, greeks, impliedVol, gammaPnl] };
