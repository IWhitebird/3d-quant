import * as THREE from 'three';
import { label, fatLine, makeBars } from '../../kit';
import { clamp, ease, uniform, num, pct } from '../../math';
import { expectedFixedPoints } from '../../qtmath/level01_probability';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const MAXN = 52, MAXR = 60, decks = new Map();
function shuffles(n: number) { // MAXR shuffles of an n-card deck. home[r * n + i] is 1 when card i landed back in slot i
  if (decks.has(n)) return decks.get(n);
  const home = new Uint8Array(MAXR * n), deck = new Int16Array(n);
  for (let r = 0; r < MAXR; r++) {
    const u = uniform(6992 * n + r); for (let i = 0; i < n; i++) deck[i] = i;
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(u() * (i + 1)), c = deck[i]; deck[i] = deck[j]; deck[j] = c; }
    for (let i = 0; i < n; i++) home[r * n + i] = deck[i] === i ? 1 : 0;
  }
  decks.set(n, home); return home;
}
export function deal(p: { n: number; r: number }) { // the first R shuffles, counted two ways: per shuffle (rows) and per slot (columns)
  const n = clamp(Math.round(p.n), 2, MAXN), R = clamp(Math.round(p.r), 1, MAXR), home = shuffles(n), slot = new Float32Array(n);
  let total = 0, none = 0, most = 0;
  for (let r = 0; r < R; r++) { let c = 0; for (let i = 0; i < n; i++) if (home[r * n + i]) { c++; slot[i]++; } total += c; if (!c) none++; if (c > most) most = c; }
  return { n, R, home, slot, avg: total / R, none, most };
}

export default defineScene({
  id: 'expectation', ref: '1.2', nav: 'Expectation', cam: [1.1, 2.9, 4.5],
  title: 'Averages simply add up',
  tex: String.raw`E\big[\textstyle\sum X_i\big]=\textstyle\sum E[X_i]=n\cdot\tfrac{1}{n}=1`,
  plain: 'Each row is one shuffle, each column a slot in the deck. A tile stands up when a card lands back in <b>its own slot</b>. One slot is right only 1 time in n, yet the n shares always stack to <b>exactly one</b> card per shuffle. A trading book adds up the same way: its expected profit is the sum of each position\'s, even when they move together.',
  controls: [
    { key: 'n', label: 'Cards in the deck', min: 2, max: 52, step: 1, value: 10, fmt: v => String(Math.round(v)) },
    { key: 'r', label: 'Shuffles dealt', min: 5, max: 60, step: 1, value: 40, fmt: v => String(Math.round(v)) },
  ],
  tries: [
    { label: 'Just two cards', set: { n: 2, r: 40 }, note: 'Either both cards are home or neither is. Two slots, each right half the time: a half plus a half is still one card per shuffle.' },
    { label: 'A full deck of 52', set: { n: 52, r: 60 }, note: 'Each slot is right only 1 time in 52, so the tiles are rare. But 52 slots times 1/52 is still one card per shuffle.' },
    { label: 'Only 8 shuffles', set: { n: 10, r: 8 }, note: 'With only 8 shuffles the average sits at 1.38. An expectation is what the average settles on in the long run, not a promise for tonight.' },
  ],
  init(g) {
    const X0 = -1.25, X1 = 0.35, U = 0.6, xs = 1.02, zs = 0.35, S = 0.17, field = makeBars(g, MAXN * MAXR), stack = makeBars(g, MAXN), dark = new THREE.Color(T.b.tn);
    const ring = fatLine(g, 5, 0xffffff, 2, 1.3); [[-S, -S], [S, -S], [S, S], [-S, S], [-S, -S]].forEach(([a, b], i) => ring.set(i, xs + a, U, zs + b)); ring.commit();
    const lOne = label(g, '1.00', [xs + 0.33, U, zs], { color: T.ink, size: 0.085 }), lStack = label(g, 'all the shares, stacked', [xs + 0.05, U + 0.24, zs], { color: T.ink, size: 0.085 });
    label(g, 'card slots', [(X0 + X1) / 2, 0, 1.3], { color: T.ink }); label(g, 'shuffles', [X0 - 0.3, 0, 0], { color: T.ink });
    label(g, '1', [X0 + 0.04, 0, 1.12], { size: 0.08 }); const lN = label(g, '10', [X1 - 0.04, 0, 1.12], { size: 0.08 });
    return (p, t, rv) => {
      const d = deal(p), cw = (X1 - X0) / d.n, rd = 2 / d.R; let k = 0;
      for (let r = 0; r < d.R; r++) { // the shuffles, front to back; a tile stands where a card came home
        const z = 1 - (r + 0.5) * rd, grow = ease(rv * 2.4 - r / d.R * 1.3);
        for (let i = 0; i < d.n; i++, k++) {
          const hit = d.home[r * d.n + i];
          field.set(k, X0 + (i + 0.5) * cw, 0, z, cw * 0.84, hit ? 0.012 + (0.24 + 0.012 * Math.sin(t * 2.2 + k * 0.7)) * grow : 0.012, rd * 0.8, hit ? T.matte.bone : dark);
        }
      }
      for (; k < MAXN * MAXR; k++) field.hide(k);
      field.commit();
      const up = ease(rv * 2.2 - 1); let y = 0;
      for (let i = 0; i < MAXN; i++) { // each slot's share of the shuffles, stacked: n slices of about 1/n
        if (i < d.n) { const h = d.slot[i] / d.R * U * up; stack.set(i, xs, y, zs, 0.27, h, 0.27, i % 2 ? T.matte.grey : T.matte.bone); y += h; } else stack.hide(i);
      }
      stack.commit(); lN.setText(String(d.n)); ring.line.material.opacity = lOne.material.opacity = lStack.material.opacity = up;
    };
  },
  read(p) {
    const d = deal(p), off = Math.abs(d.avg - 1);
    return {
      hero: { v: num(d.avg), k: 'cards back in their own slot, on average per shuffle', tone: off > 0.25 ? 'warn' : '' },
      rows: [
        { k: 'What the sum predicts (n × 1/n)', v: num(expectedFixedPoints(d.n)) }, { k: 'Chance any one slot is right', v: pct(1 / d.n) },
        { k: 'Shuffles with no card home', v: `${d.none} of ${d.R}` }, { k: 'Most cards home in one shuffle', v: String(d.most) },
      ],
      code: `pr = qm.probability\npr.expected_fixed_points(n=${d.n})   # 1.0\n# a book adds up the same way:\npr.expected_portfolio_pnl(\n    [1, 2], [100, 50])           # 200.0`,
    };
  },
});
