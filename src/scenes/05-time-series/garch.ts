import { label, thin, fatLine, makeBars, makeRibbon } from '../../kit';
import { clamp, ease, rng, pct, num } from '../../math';
import { garchForecast, garchLongRunVariance, garchNextVariance } from '../../qtmath/level05_time_series';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const ND = 200, NF = 60, V = 0.0005, Z = Float64Array.from({ length: ND }, rng(9)); // 200 past days, a 60-day forecast, long-run variance held at 0.0005 (2.24% a day)
[[46, -3.4], [47, 2.3], [122, 3.7], [123, -2.4]].forEach(([d, z]) => { Z[d] = z; }); // two scripted jolts, so the history has storms to remember
function run(p: { beta: number; alpha: number; shock: number }) { // simulate the past with GARCH(1,1), end on today's move, then forecast
  const beta = Math.min(p.beta, 0.995 - p.alpha), omega = V * (1 - p.alpha - beta), r = new Float64Array(ND), v = new Float64Array(ND + 1); v[0] = V;
  for (let t = 0; t < ND; t++) { r[t] = t === ND - 1 ? -p.shock : Math.sqrt(v[t]) * Z[t]; v[t + 1] = garchNextVariance(omega, p.alpha, beta, r[t], v[t]); }
  const keep = p.alpha + beta;
  return { beta, omega, r, v, next: Math.sqrt(v[ND]), f: garchForecast(omega, p.alpha, beta, v[ND], NF), keep, fade: keep > 0.02 ? Math.log(0.5) / Math.log(keep) : 0 };
}

export default defineScene({
  id: 'garch', ref: '5.5', nav: 'GARCH', cam: [2.2, 2.3, 3.8],
  title: 'Calm follows calm, storms follow storms',
  tex: String.raw`\sigma_t^2=\omega+\alpha\,\varepsilon_{t-1}^2+\beta\,\sigma_{t-1}^2`,
  plain: 'Every slab on the floor is one day\'s move: toward you for an up day, away for a down day. The <b>wall</b> is the volatility GARCH expects for the next day. A big move pushes it up (α), and it sinks back only slowly (β), so big days arrive in clusters. Past today, the wall becomes a <b>forecast</b> that relaxes to its long-run level.',
  controls: [
    { key: 'alpha', label: 'Reaction to a shock (α)', min: 0, max: 0.3, step: 0.01, value: 0.08, fmt: v => num(v) },
    { key: 'beta', label: 'Memory of past volatility (β)', min: 0, max: 0.97, step: 0.01, value: 0.9, fmt: v => num(v) },
    { key: 'shock', label: "Today's fall", min: 0, max: 0.1, step: 0.005, value: 0.05, fmt: v => '−' + pct(v) },
  ],
  tries: [
    { label: 'A −9% crash today', set: { alpha: 0.08, beta: 0.9, shock: 0.09 }, note: 'Tomorrow\'s forecast jumps to 3.0% a day, and the extra height takes 34 days to halve. Trade smaller while the wall is up.' },
    { label: 'Short memory (β = 0.5)', set: { alpha: 0.08, beta: 0.5, shock: 0.05 }, note: 'Shocks are forgotten within a day or two: the wall barely rises and drops straight back. Calm no longer follows calm.' },
    { label: 'No reaction at all (α = 0)', set: { alpha: 0, beta: 0.9, shock: 0.05 }, note: 'With α = 0 the wall is flat: every day gets the same forecast, however wild yesterday was. That is the constant-volatility world GARCH replaced.' },
  ],
  init(g) {
    const x0 = -1.15, xT = 0.4, x1 = 0.98, ZS = 11, HS = 20, dx = (xT - x0) / ND, X = (t: number) => x0 + (t + 0.5) * dx, XF = (h: number) => xT + (h + 0.5) * (x1 - xT) / NF, H = (s: number) => clamp(s * HS, 0, 1.08), base = Math.sqrt(V);
    const slabs = makeBars(g, ND), wall = makeRibbon(g, ND + 1, { color: T.ink, opacity: 0.22 }), ahead = makeRibbon(g, NF + 1, { color: T.ink, opacity: 0.1 });
    const top = fatLine(g, ND + 1, 0xffffff, 2.5, 1.4), topF = fatLine(g, NF + 1, T.sub, 2, 1), banks = [1, -1].map(() => fatLine(g, ND + NF + 1, T.line, 1.5, 1)), today = fatLine(g, 2, T.mark, 2.5, 1.1);
    thin(g, [[x0, H(base), 0], [x1, H(base), 0]], T.line, 0.55); thin(g, [[x0, 0, 0], [x1, 0, 0]], T.line, 0.35);
    label(g, 'long-run level ' + pct(base), [x1 + 0.3, H(base), 0], { size: 0.075 }); label(g, '200 days of moves', [(x0 + xT) / 2, 0, 1.15], { color: T.ink }); label(g, 'forecast', [(xT + x1) / 2, 0, 1.15], { color: T.ink });
    label(g, 'up days', [x0 + 0.1, 0, 0.82], { size: 0.08 }); label(g, 'down days', [x0 + 0.12, 0, -0.85], { size: 0.08 });
    const lNext = label(g, 'tomorrow', [0, 0, 0], { color: T.markText, size: 0.09 }), lWall = label(g, 'expected volatility', [0, 0, 0], { color: T.ink, size: 0.085 });
    return (p, t, rv) => {
      const m = run(p), shownDays = ND * ease(rv * 1.4), late = ease(rv * 3 - 2);
      for (let i = 0; i < ND; i++) { // each day's move lies flat on the floor; today's fall is the red one
        const d = clamp(m.r[i] * ZS, -1, 1) * (i < shownDays ? 1 : 0);
        if (Math.abs(d) > 0.004) slabs.set(i, X(i), 0, d / 2, dx * 0.72, 0.014, Math.abs(d), i === ND - 1 ? T.matte.red : T.matte.bone); else slabs.hide(i);
      }
      slabs.commit();
      for (let i = 0; i <= ND; i++) { const x = x0 + i * dx, y = H(Math.sqrt(m.v[i])); wall.set(i, x, y, 0); top.set(i, x, y, 0); } // the wall: volatility expected for each day
      const drawn = Math.max(2, Math.round((ND + 1) * ease(rv * 1.4))); wall.commit(drawn); top.commit(drawn);
      for (let h = 0; h <= NF; h++) { const x = xT + h * (x1 - xT) / NF, y = H(Math.sqrt(m.f[Math.min(h, NF - 1)])); ahead.set(h, x, y, 0); topF.set(h, x, y, 0); }
      ahead.commit(); topF.commit(); ahead.mesh.material.opacity = 0.1 * late; topF.line.material.opacity = late;
      banks.forEach((l, k) => { // where most moves should land: two standard deviations either side, past and forecast
        for (let i = 0; i <= ND + NF; i++) { const past = i < ND, s = Math.sqrt(past ? m.v[i] : m.f[Math.min(i - ND, NF - 1)]); l.set(i, past ? X(i) : XF(i - ND), 0.008, clamp((k ? -2 : 2) * s * ZS, -1.02, 1.02)); }
        l.commit(Math.max(2, Math.round((ND + NF + 1) * ease(rv * 1.2)))); l.line.material.opacity = 0.75;
      });
      const yN = H(m.next); today.set(0, xT, 0, 0); today.set(1, xT, yN, 0); today.commit(); today.line.material.opacity = late;
      lNext.setText('tomorrow: ' + pct(m.next)); lNext.position.set(xT + 0.04, yN + 0.2, 0); lNext.material.opacity = late;
      lWall.position.set(X(88), H(Math.sqrt(Math.max(m.v[70], m.v[80], m.v[90], m.v[100]))) + 0.1, 0); lWall.material.opacity = late;
    };
  },
  read(p) {
    const m = run(p), base = Math.sqrt(garchLongRunVariance(m.omega, p.alpha, m.beta)), w = m.omega.toExponential(2);
    return {
      hero: { v: pct(m.next, 2), k: "tomorrow's volatility forecast, per day", tone: m.next > base * 1.25 ? 'warn' : '' },
      rows: [
        { k: 'Long-run level', v: pct(base, 2) }, { k: "Today's move", v: p.shock ? '−' + pct(p.shock) : pct(0), tone: p.shock > 0.03 ? 'bad' : '' },
        { k: 'Extra volatility halves in', v: m.fade < 1.5 ? 'about a day' : Math.round(m.fade) + ' days' }, { k: 'How much carries over (α + β)', v: num(m.keep) },
      ],
      code: `ts = qm.time_series\nts.garch_next_variance(${w},\n  ${num(p.alpha)}, ${num(m.beta)}, ${num(-p.shock, 3)},\n  ${m.v[ND - 1].toExponential(3)}) ** 0.5   # ${num(m.next, 4)}\nts.garch_long_run_variance(${w},\n  ${num(p.alpha)}, ${num(m.beta)}) ** 0.5     # ${num(base, 4)}`,
    };
  },
});
