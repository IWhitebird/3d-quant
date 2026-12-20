import { label, thin, fatLine, makePlane, makePoints, makeThreads } from '../../kit';
import { ease, damp, uniform, pct, num } from '../../math';
import { doublingStrategyRuinProbability, gamblersRuinUnfair, gamblersRuinWinProbability } from '../../qtmath/level06_stochastic_calculus';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const NP = 60, CAP = 16000, NS = 180, POW = 0.6; // gamblers, the most bets any of them is followed for, points per thread, and how much the time axis is squeezed
interface Sim { start: number; target: number; end: Int32Array; out: Int8Array; wins: number; ruins: number; longest: number }
let coins: Float32Array | undefined, game: Int16Array[], memo = '', sim: Sim; // each gambler's coin flips are drawn once, so the same gamblers replay as the sliders move
function play(p: { start: number; target: number; p: number }) { // every gambler's whole game, $1 a bet; re-run only when a slider has moved
  const start = Math.round(p.start), target = Math.round(p.target), key = start + '|' + target + '|' + p.p;
  if (key === memo) return sim;
  if (!coins) { const u = uniform(5); coins = new Float32Array(NP * CAP); for (let i = 0; i < coins.length; i++) coins[i] = u(); game = Array.from({ length: NP }, () => new Int16Array(CAP + 1)); }
  const end = new Int32Array(NP), out = new Int8Array(NP); let wins = 0, ruins = 0, longest = 1;
  for (let i = 0; i < NP; i++) {
    const g = game[i]; let pos = start, k = 0; g[0] = pos;
    while (k < CAP && pos > 0 && pos < target) { pos += coins[i * CAP + k] < p.p ? 1 : -1; g[++k] = pos; }
    end[i] = k; out[i] = pos >= target ? 1 : pos <= 0 ? -1 : 0; wins += +(out[i] > 0); ruins += +(out[i] < 0); if (k > longest) longest = k;
  }
  memo = key; sim = { start, target, end, out, wins, ruins, longest };
  return sim;
}

export default defineScene({
  id: 'gamblers-ruin', ref: '6.5', nav: "Gambler's ruin", cam: [3.2, 1.7, 4.2],
  title: 'A fair game gives you start ÷ target, no more',
  tex: String.raw`P(\text{win})=\dfrac{i}{N}\qquad P_p=\dfrac{1-(q/p)^{i}}{1-(q/p)^{N}}`,
  plain: 'Each thread is one gambler betting $1 a time, starting with <b>$30</b> and stopping at the <b>$100</b> target (the ceiling) or at <b>ruin</b> (the floor). On a fair coin 30% reach the top: your chance is your starting money divided by the target, and no way of sizing bets changes it. In trading, the coin is your edge after costs.',
  controls: [
    { key: 'start', label: 'Starting money', min: 10, max: 90, step: 5, value: 30, fmt: v => '$' + Math.round(v) },
    { key: 'target', label: 'Target', min: 100, max: 200, step: 10, value: 100, fmt: v => '$' + Math.round(v) },
    { key: 'p', label: 'Chance of winning each bet', min: 0.45, max: 0.55, step: 0.005, value: 0.5, fmt: v => pct(v) },
  ],
  tries: [
    { label: 'A 49% coin', set: { start: 30, target: 100, p: 0.49 }, note: 'One point of house edge and the chance drops from 30% to 4.3%. A small disadvantage, repeated thousands of times, is close to certain ruin.' },
    { label: 'A 51% coin', set: { start: 30, target: 100, p: 0.51 }, note: 'Tilt it one point your way and you reach the target 71% of the time. The same force that ruins the gambler builds the casino.' },
    { label: 'Start with $90', set: { start: 90, target: 100, p: 0.5 }, note: 'A fair coin and $90 of the $100 already in hand: 90%. In a fair game the chance is simply start ÷ target.' },
  ],
  init(g) {
    const threads = makeThreads(g, NP, NS, { opacity: 0.85 }), dots = makePoints(g, NP, { size: 0.085 }), from = fatLine(g, 2, 0xffffff, 3, 1.4);
    makePlane(g, { color: T.ink, opacity: 0.07 }).position.y = 1; makePlane(g, { color: T.mark, opacity: 0.05 }).position.y = 0.003;
    [1, 0.004].forEach(y => { thin(g, [[-1, y, -1], [1, y, -1], [1, y, 1], [-1, y, 1], [-1, y, -1]], y > 0.5 ? T.ink : T.mark, y > 0.5 ? 0.4 : 0.6); });
    thin(g, [[-1, 0, 1], [-1, 1, 1]], T.line, 0.4); thin(g, [[-1, 0, -1], [-1, 1, -1]], T.line, 0.4);
    label(g, 'Bets placed', [0, 0, 1.42], { color: T.ink }); label(g, 'first bet', [-0.84, 0, 1.2], { size: 0.085 });
    const lLong = label(g, '9,000 bets', [0.8, 0, 1.2], { size: 0.085 }), lTarget = label(g, 'target $100', [-0.55, 1.09, 1], { color: T.ink }), lRuin = label(g, 'ruin $0', [0, 0, 1.2], { color: T.markText, size: 0.09 });
    const lStart = label(g, 'start $30', [0, 0, 0], { color: T.ink, size: 0.09 }), lWin = label(g, '18 made it', [0, 0, 0], { color: T.ink, size: 0.095 }), lLost = label(g, '42 ruined', [0, 0, 0], { color: T.markText, size: 0.095 });
    let span = 0;
    return (p, t, rv, dt) => {
      const s = play(p), y0 = s.start / s.target; span = span ? damp(span, s.longest, 6, dt) : s.longest; // the time axis stretches to the longest game
      const steps = NS * ease(rv * 1.3), xOf = (k: number) => -1 + 2 * Math.min(1, k / span) ** POW, reach = -1 + 2 * steps / NS;
      for (let i = 0; i < NP; i++) {
        const z = -0.9 + 1.8 * i / (NP - 1), ke = s.end[i], xe = xOf(ke), ye = s.out[i] > 0 ? 1 : s.out[i] < 0 ? 0 : game[i][ke] / s.target, gm = game[i];
        for (let j = 0; j <= NS; j++) { const k = Math.round(span * (j / NS) ** (1 / POW)); if (k < ke) threads.set(i, j, -1 + 2 * j / NS, gm[k] / s.target, z); else threads.set(i, j, xe, ye, z); }
        threads.tint(i, s.out[i] > 0 ? T.threads.up : s.out[i] < 0 ? T.threads.dn : T.threads.dim, 0.5);
        dots.set(i, xe, s.out[i] && xe <= reach ? (ye ? 1.004 : 0.008) : -9, z, s.out[i] > 0 ? T.flat.bone : T.flat.red); // a dot where each game ended
      }
      threads.commit(steps); dots.commit();
      const late = ease(rv * 3 - 2); from.set(0, -1, y0, -0.94); from.set(1, -1, y0, 0.94); from.commit();
      lStart.setText('start $' + s.start); lStart.position.set(-0.97 + lStart.scale.x / 2, y0 + (y0 > 0.8 ? -0.09 : 0.09), 1.02); lTarget.setText('target $' + s.target);
      lLong.setText((Math.round(span / 100) * 100).toLocaleString('en-US') + ' bets'); lRuin.position.set(-0.1, 0, 1.2);
      lWin.setText(s.wins + ' made it'); lWin.position.set(1.07 + lWin.scale.x / 2, 1, 0.95); lLost.setText(s.ruins + ' ruined'); lLost.position.set(1.07 + lLost.scale.x / 2, 0.03, 0.95);
      lWin.material.opacity = lLost.material.opacity = late;
    };
  },
  read(p) {
    const s = play(p), win = gamblersRuinUnfair(s.start, s.target, p.p), fair = gamblersRuinWinProbability(s.start, s.target);
    return {
      hero: { v: pct(win, win < 0.0995 ? 2 : 1), k: `chance of reaching $${s.target} before going broke`, tone: win < fair * 0.6 ? 'bad' : '' },
      rows: [
        { k: 'Fair coin: start ÷ target', v: pct(fair) }, { k: 'Gamblers here who made it', v: `${s.wins} of ${NP}` },
        { k: 'Longest game, in bets', v: (s.wins + s.ruins < NP ? 'over ' : '') + s.longest.toLocaleString('en-US') },
        { k: 'Doubling bets: wiped out 1 time in', v: String(Math.round(1 / doublingStrategyRuinProbability(s.start, 1, p.p))) },
      ],
      code: `qm.gamblers_ruin_win_probability(\n    start=${s.start}, target=${s.target})      # ${num(fair, 3)}\nqm.stochastic.gamblers_ruin_unfair(\n    start=${s.start}, target=${s.target},\n    p=${num(p.p, 3)})                   # ${num(win, 3)}`,
    };
  },
});
