// Level 7 · Derivatives: pricing the future. One scene per formula, in the reference repo's order.
import blackScholes from './black-scholes';
import parity from './parity';
import greeks from './greeks';
import impliedVol from './implied-vol';
import gammaPnl from './gamma-pnl';
import { defineLevel } from '../../scene';

export default defineLevel({ n: 7, name: 'Derivatives', tagline: 'pricing the future', scenes: [blackScholes, parity, greeks, impliedVol, gammaPnl] });
