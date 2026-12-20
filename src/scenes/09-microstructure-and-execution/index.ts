// Level 9 · Microstructure: where the edge leaks out. One scene per formula, in the reference repo's order.
import spread from './spread';
import imbalance from './imbalance';
import impact from './impact';
import vwap from './vwap';
import marketMaking from './market-making';
import { defineLevel } from '../../scene';

export default defineLevel({ n: 9, name: 'Microstructure', tagline: 'where the edge leaks out', scenes: [spread, imbalance, impact, vwap, marketMaking] });
