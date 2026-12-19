// Level 8 · Portfolio and risk. JavaScript ports of qtmath/level08_portfolio_risk.py: same names in camelCase, same numbers.
// (kelly_bet_fraction lives in src/math.js as kellyFraction, where the Kelly scene has always used it.)
import { normInv, normPdf } from '../math.js';

// 8.5 VaR, ES and drawdown
export const parametricVar = (sigma, value, confidence = 0.95) => normInv(confidence) * sigma * value; // normal VaR = z sigma V
export const parametricEs = (sigma, value, confidence = 0.95) => sigma * normPdf(normInv(confidence)) / (1 - confidence) * value; // average loss beyond VaR
export function maxDrawdown(equity) { // largest peak-to-trough fall, as a positive fraction
  let peak = -Infinity, worst = 0;
  for (const e of equity) { if (e > peak) peak = e; if ((peak - e) / peak > worst) worst = (peak - e) / peak; }
  return worst;
}
