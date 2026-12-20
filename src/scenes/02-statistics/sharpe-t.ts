import { H, axes, label, fatLine, ramp, makeSurface, makeMarker, makePlane } from '../../kit';
import { ease, num, pct } from '../../math';
import { sharpeTStat, sharpePValue, periodsForTStat } from '../../qtmath/level02_statistics';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const SR = 2, YEARS = 10, TOP = sharpeTStat(SR, YEARS), BAR = 2; // the surface covers Sharpe 0..2 and 0..10 years

export default defineScene({
  id: 'sharpe-t', ref: '2.2', nav: 'Sharpe t-stat', cam: [-3.3, 2.5, 3.8],
  title: 'A good Sharpe ratio still has to last',
  tex: String.raw`t\approx \mathrm{SR}\times\sqrt{T}`,
  plain: 'A Sharpe ratio (return per unit of risk) from a short track record is mostly noise. Multiply it by the square root of the years it has lasted and you get a <b>t-stat</b>. The sheet is t = 2, the usual bar: below it could be luck. Only where the surface breaks through can you trust the record.',
  controls: [
    { key: 'sr', label: 'Sharpe ratio (per year)', min: 0.1, max: 2, step: 0.01, value: 1, fmt: v => num(v) },
    { key: 'T', label: 'Years of track record', min: 0.5, max: 10, step: 0.5, value: 4, fmt: v => num(v, 1) },
  ],
  tries: [
    { label: 'Monthly Sharpe 0.2 for 3 years', set: { sr: 0.69, T: 3 }, note: 'A monthly Sharpe of 0.2 kept up for 36 months is 0.69 a year for 3 years: t = 1.2. Zero skill looks that good about 1 time in 4. It needs 8.4 years.' },
    { label: 'A star: Sharpe 2 for one year', set: { sr: 2, T: 1 }, note: 'Even a Sharpe of 2 needs a full year to reach the bar. A great quarter (t = 1) proves nothing.' },
    { label: 'Sharpe 0.5 for a decade', set: { sr: 0.5, T: 10 }, note: 'A steady Sharpe of 0.5 is still below the bar after 10 years. It needs 16.' },
  ],
  init(g) {
    const surf = makeSurface(g), F = surf.field().fill((u, v) => sharpeTStat(SR * u, YEARS * v)), mk = makeMarker(g), n01 = (t: number) => t / TOP;
    axes(g, { x: { name: 'Sharpe ratio', lo: '0', hi: '2' }, z: { name: 'Years', lo: '0', hi: '10' }, y: 't-stat', zSide: -1 });
    const bar = makePlane(g, { opacity: 0.08 }), luck = fatLine(g, 65, 0xffffff, 3, 1.5), lBar = label(g, 't = 2, the usual bar', [-0.45, 0, -1.08], { size: 0.09, color: T.ink });
    const lLuck = label(g, 'could be luck', [-0.45, 0.2, 0.5], { size: 0.095, color: T.ink }), lReal = label(g, 'hard to fake', [1, 0, 1], { size: 0.095, color: '#ffffff' });
    let built = false;
    return (p, t, rv) => {
      if (rv < 1 || !built) { // the surface itself never changes, so it is only redrawn while it builds up
        surf.draw(k => n01(F.v[k]), (k, h, c) => F.v[k] < BAR ? ramp(c, 0.1 + 0.16 * F.v[k] / BAR) : ramp(c, 0.52 + 0.48 * (F.v[k] - BAR) / (TOP - BAR)), rv);
        for (let j = 0; j <= 64; j++) { const yrs = 1 + (YEARS - 1) * j / 64, x = BAR / Math.sqrt(yrs) - 1, z = 2 * yrs / YEARS - 1; luck.set(j, x, surf.yAt(x, z, n01(BAR)) + 0.012, z); } // where t is exactly 2
        luck.commit(Math.round(65 * ease(rv * 2 - 1)));
        const y = n01(BAR) * H * ease(rv * 1.5), late = ease(rv * 3 - 2); bar.position.y = y; lBar.position.y = y + 0.07;
        lReal.position.y = surf.yAt(1, 1, 1) + 0.13; lBar.material.opacity = lLuck.material.opacity = lReal.material.opacity = late; built = rv >= 1;
      }
      const x = 2 * p.sr / SR - 1, z = 2 * p.T / YEARS - 1; mk.set(x, surf.yAt(x, z, n01(sharpeTStat(p.sr, p.T))) + 0.03, z, t);
    };
  },
  read(p) {
    const t = sharpeTStat(p.sr, p.T), pv = sharpePValue(p.sr, p.T), need = periodsForTStat(p.sr, BAR), ok = t > 1.995;
    return {
      hero: { v: num(t), k: 't-stat: how many standard errors this Sharpe stands above zero', tone: ok ? '' : 'warn' },
      rows: [
        { k: 'Chance zero skill looks this extreme', v: pct(pv), tone: pv > 0.05 ? 'bad' : 'good' },
        { k: 'Years needed to reach t = 2', v: num(need, 1) },
        { k: 'Verdict', v: t >= 3 ? 'strong evidence' : ok ? 'just clears the bar' : 'could be luck', tone: ok ? 'good' : 'warn' },
      ],
      code: `qm.sharpe_t_stat(sharpe=${num(p.sr)},\n    periods=${num(p.T, 1)})             # ${num(t)}\nst = qm.statistics\nst.sharpe_p_value(${num(p.sr)}, ${num(p.T, 1)})      # ${num(pv, 3)}\nst.periods_for_t_stat(${num(p.sr)}, 2.0)  # ${num(need, 1)}`,
    };
  },
});
