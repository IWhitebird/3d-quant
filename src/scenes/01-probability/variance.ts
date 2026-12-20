import { label, thin, fatLine, makeBars, makePlane, makeRibbon } from '../../kit';
import { ease, damp, num, pct } from '../../math';
import { variance } from '../../qtmath/level01_probability';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const FACES = [1, 2, 3, 4, 5, 6], money = (v: number) => '$' + (Number.isInteger(+v.toFixed(2)) ? v.toFixed(0) : v.toFixed(2));
export function die(p: { load: number; stake: number }) { // six payoffs and their chances. Chances are kept to 3 decimals, so the Python call in the panel gives the very same number
  let probs;
  if (Math.abs(p.load) < 1e-6) probs = FACES.map(() => 1 / 6);
  else {
    const w = FACES.map(f => Math.exp(0.4 * p.load * (f - 3.5))), tot = w.reduce((a, b) => a + b); probs = w.map(v => Math.round(v / tot * 1000) / 1000);
    const big = probs.indexOf(Math.max(...probs)); probs[big] = Math.round((probs[big] + 1 - probs.reduce((a, b) => a + b)) * 1000) / 1000;
  }
  const values = FACES.map(f => f * p.stake), mean = values.reduce((a, v, i) => a + v * probs[i], 0), v = variance(values, probs);
  return { values, probs, mean, v, sd: Math.sqrt(v), fair: Math.abs(p.load) < 1e-6 };
}

export default defineScene({
  id: 'variance', ref: '1.3', nav: 'Variance', cam: [0.9, 2.0, 4.7],
  title: 'Variance is the average squared miss',
  tex: String.raw`\mathrm{Var}(X)=E\big[(X-\mu)^2\big]=E[X^2]-\mu^2`,
  plain: 'Roll a die and win its number in dollars. Each plate is one face: its <b>side</b> is how far that payoff lands from the average, its <b>thickness</b> how likely it is. The glowing frame is the <b>average square</b>. Its area is the variance, and its side is the standard deviation: the typical miss.',
  controls: [
    { key: 'stake', label: 'Stake (dollars per pip)', min: 0.5, max: 1.5, step: 0.25, value: 1, fmt: v => money(v) },
    { key: 'load', label: 'How loaded the die is', min: -1, max: 1, step: 0.1, value: 0, fmt: v => Math.abs(v) < 0.05 ? 'fair' : (v > 0 ? 'toward 6' : 'toward 1') },
  ],
  tries: [
    { label: 'Halve the stake', set: { stake: 0.5, load: 0 }, note: 'Every miss halves, so every square shrinks to a quarter: variance falls from 2.92 to 0.73. Risk measured this way grows with the square of your position size.' },
    { label: 'Raise the stake by half', set: { stake: 1.5, load: 0 }, note: 'One and a half times the stake, two and a quarter times the variance: 6.56. The standard deviation, the side of the frame, grows only one and a half times.' },
    { label: 'Load the die toward 6', set: { stake: 1, load: 1 }, note: 'Sixes now land 36% of the time. The average climbs to $4.57 and the plates near it are the thick ones: variance falls to 2.22. Outcomes bunched together mean less risk.' },
  ],
  init(g) {
    const u = 0.32, TAU = 0.5, GAP = 0.05, ZA = 0.98, ZB = 0.42, plates = makeBars(g, 6), zc = new Float32Array(6); let first = true;
    const wall = makePlane(g, { w: 1.95, d: 1.3, opacity: 0.05, upright: true }); wall.rotation.y = Math.PI / 2; // the average, as a sheet every plate leans on
    const lMean = label(g, 'average', [0, 0, 0], { color: T.ink, size: 0.085 }), lSd = label(g, 'the average square', [0, 0, 0], { color: T.ink, size: 0.085 });
    const edge = fatLine(g, 5, 0xffffff, 3, 1.5), fill = makeRibbon(g, 2, { color: T.ink, opacity: 0.1 }), ticks = FACES.map(() => label(g, '$1', [0, 0, 0], { size: 0.075 })), leads = FACES.map(() => fatLine(g, 2, T.line, 1, 1));
    thin(g, [[-1.3, 0, ZA], [1.3, 0, ZA]]); label(g, 'what the roll pays', [0, 0, ZA + 0.36], { color: T.ink });
    const order = FACES.map((_, i) => i);
    return (p, t, rv, dt) => {
      const d = die(p), X = (v: number) => (v - 3.5 * p.stake) * u, mx = X(d.mean), late = ease(rv * 3 - 2);
      order.sort((a, b) => Math.abs(d.values[b] - d.mean) - Math.abs(d.values[a] - d.mean) || a - b); // the furthest payoffs stand at the back
      let z = -0.9;
      order.forEach((i, rank) => {
        const th = d.probs[i] * TAU, x = X(d.values[i]), side = Math.abs(x - mx), to = z + th / 2; z += th + GAP;
        zc[i] = first ? to : damp(zc[i], to, 7, dt);
        plates.set(i, (x + mx) / 2, 0, zc[i], Math.max(side, 1e-3), side * ease(rv * 2.4 - rank * 0.2), th, d.values[i] < d.mean ? T.matte.grey : T.matte.bone);
        leads[i].set(0, x, 0.004, zc[i]); leads[i].set(1, x, 0.004, ZA); leads[i].commit(); leads[i].line.material.opacity = 0.6 * ease(rv * 2);
        ticks[i].setText(money(+d.values[i].toFixed(1))); ticks[i].position.set(x, 0, ZA + 0.12);
      });
      first = false;
      plates.commit();
      const s = d.sd * u, h = s * ease(rv * 2.6 - 1.4), zf = ZB; // the average square, as a frame in front: its side is the standard deviation
      [[0, 0], [s, 0], [s, h], [0, h], [0, 0]].forEach(([a, b], i) => edge.set(i, mx + a, b + 0.002, zf)); edge.commit(); edge.line.material.opacity = late;
      fill.set(0, mx, h, zf); fill.set(1, mx + s, h, zf); fill.commit(); fill.mesh.material.opacity = 0.1 * late;
      wall.position.set(mx, 0.65, 0); wall.material.opacity = 0.05 * ease(rv * 2);
      lMean.setText('average ' + money(+d.mean.toFixed(2))); lMean.position.set(mx, 1.4, -0.2); lMean.material.opacity = ease(rv * 2);
      lSd.setText('the average square: side ' + money(+d.sd.toFixed(2))); lSd.position.set(mx + s / 2 + 0.1, 0, zf + 0.2); lSd.material.opacity = late;
    };
  },
  read(p) {
    const d = die(p), far = d.values.reduce((a, v) => Math.max(a, Math.abs(v - d.mean)), 0), list = d.values.map(v => +v.toFixed(2)).join(', ');
    const pr = d.probs.map(v => v.toFixed(3));
    return {
      hero: { v: num(d.v), k: 'variance: the average squared miss, in dollars squared' },
      rows: [
        { k: 'Average payoff', v: money(+d.mean.toFixed(2)) }, { k: 'Typical miss (standard deviation)', v: money(+d.sd.toFixed(2)) },
        { k: 'Biggest miss, squared', v: num(far * far) }, { k: 'Chance of a six', v: pct(d.probs[5]) },
      ],
      code: d.fair ? `pr = qm.probability\npr.variance(\n    [${list}])   # ${num(d.v, 3)}`
        : `pr = qm.probability\npr.variance(\n    [${list}],\n    [${pr.slice(0, 3).join(', ')},\n     ${pr.slice(3).join(', ')}])   # ${num(d.v, 3)}`,
    };
  },
});
