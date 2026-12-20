// Level 9 · Microstructure and execution. JavaScript ports of qtmath/level09_microstructure.py: same names in camelCase, same numbers.
import { mean } from '../math';

// 9.1 Spread and mid
export const midPrice = (bid: number, ask: number) => (bid + ask) / 2;
export const spreadBps = (bid: number, ask: number) => (ask - bid) / midPrice(bid, ask) * 1e4; // quoted spread, in basis points of the mid
export const halfSpreadCostBps = (bid: number, ask: number) => spreadBps(bid, ask) / 2; // crossing once costs half the spread; a round trip pays all of it

// 9.2 Order-book imbalance
export const bookImbalance = (bidSize: number, askSize: number) => bidSize / (bidSize + askSize); // above 0.5 the bid side is heavier
export const weightedMid = (bid: number, ask: number, bidSize: number, askSize: number) => (bid * askSize + ask * bidSize) / (bidSize + askSize); // fair value leans toward the thin side

// 9.3 Square-root impact
export const sqrtImpact = (sigma: number, orderSize: number, dailyVolume: number, y = 1) => y * sigma * Math.sqrt(orderSize / dailyVolume); // a fraction of the price

// 9.4 VWAP, TWAP, shortfall
export function vwap(prices: ArrayLike<number>, quantities: ArrayLike<number>) { // sum(p q) / sum(q)
  let pq = 0, q = 0;
  for (let i = 0; i < prices.length; i++) { pq += prices[i] * quantities[i]; q += quantities[i]; }
  return pq / q;
}
export const twap = (prices: ArrayLike<number>) => mean(prices); // equal slices over time, so the plain mean
export function implementationShortfall(side: string, decisionPrice: number, fillPrices: ArrayLike<number>, fillQuantities: ArrayLike<number>, totalQuantity?: number, finalPrice?: number) { // paper P&L minus real P&L, in currency; positive = you lost
  const sgn = side === 'buy' ? 1 : -1; let cost = 0, filled = 0;
  for (let i = 0; i < fillPrices.length; i++) { cost += sgn * (fillPrices[i] - decisionPrice) * fillQuantities[i]; filled += fillQuantities[i]; }
  // finalPrice is only needed when totalQuantity is given, as in the Python
  if (totalQuantity !== undefined && totalQuantity > filled) cost += sgn * (finalPrice! - decisionPrice) * (totalQuantity - filled); // the part you never traded is charged at the final price
  return cost;
}

// 9.5 Avellaneda-Stoikov
export const reservationPrice = (mid: number, inventory: number, gamma: number, sigma: number, timeLeft: number) => mid - inventory * gamma * sigma ** 2 * timeLeft; // long inventory pulls the centre of the quotes below the mid
export const optimalSpread = (gamma: number, sigma: number, timeLeft: number, k: number) => gamma * sigma ** 2 * timeLeft + 2 / gamma * Math.log1p(gamma / k); // total width of the quotes
export function asQuotes(mid: number, inventory: number, gamma: number, sigma: number, timeLeft: number, k: number) { // [bid, ask], centred on the reservation price
  const r = reservationPrice(mid, inventory, gamma, sigma, timeLeft), half = optimalSpread(gamma, sigma, timeLeft, k) / 2;
  return [r - half, r + half];
}
