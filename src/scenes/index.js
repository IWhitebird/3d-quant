// Scene registry: ten levels, each a folder holding one scene per formula. Levels and numbering follow quant-trading-math.
// A scene exports { id, ref, nav, title, tex, plain, cam, controls, tries, init(group) -> update(params, time, reveal, dt), read(params) }.
import l01 from './01-probability/index.js';
import l02 from './02-statistics/index.js';
import l03 from './03-linear-algebra/index.js';
import l04 from './04-calculus-optimization/index.js';
import l05 from './05-time-series/index.js';
import l06 from './06-stochastic-calculus/index.js';
import l07 from './07-derivatives/index.js';
import l08 from './08-portfolio-risk/index.js';
import l09 from './09-microstructure-and-execution/index.js';
import l10 from './10-research-ml/index.js';

export const LEVELS = [l01, l02, l03, l04, l05, l06, l07, l08, l09, l10];
LEVELS.forEach(L => L.scenes.forEach(s => { s.lvl = L; })); // each scene knows its level
export const SCENES = LEVELS.flatMap(L => L.scenes);
