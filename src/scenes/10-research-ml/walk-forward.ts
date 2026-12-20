import { label, thin, makeBars } from '../../kit';
import { clamp, ease, damp, uniform, pct } from '../../math';
import { walkForwardSplits } from '../../qtmath/level10_research_ml';
import { T } from '../../theme';
import { defineScene } from '../../scene';

const N = 60, ROWS = 12, TRAIN = 1, GAP = 2, TEST = 3, FUTURE = 4; // kinds of month in a fold; 0 is a month the fold does not use
const PERM = (() => { const u = uniform(9), a = Array.from({ length: N }, (_, i) => i); for (let i = N - 1; i > 0; i--) { const j = Math.floor(u() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; })();
let memo: { key: string; rows: Uint8Array[]; train: number; test: number; purge: number; tested: number; leak: number; lo: number; hi: number } | null = null;
function plan(p: { train: number; test: number; purge: number; mode: string }) { // what every month is used for in every fold
  const train = Math.round(p.train), test = Math.round(p.test), purge = Math.round(p.purge), key = `${p.mode}|${train}|${test}|${purge}`;
  if (memo?.key === key) return memo;
  const rows: Uint8Array[] = [];
  if (p.mode === 'kfold') { // shuffled k-fold: test months drawn at random, everything else is training data
    const k = clamp(Math.round(N / test), 3, ROWS);
    for (let j = 0; j < k; j++) {
      const kinds = new Uint8Array(N).fill(TRAIN), mine = PERM.slice(Math.round(j * N / k), Math.round((j + 1) * N / k)), first = Math.min(...mine);
      mine.forEach(i => { kinds[i] = TEST; }); for (let i = first + 1; i < N; i++) if (kinds[i] === TRAIN) kinds[i] = FUTURE; // learned from months after a month it is tested on
      rows.push(kinds);
    }
  } else for (const [tr, te] of walkForwardSplits(N, train, test, purge, p.mode === 'grow')) {
    const kinds = new Uint8Array(N); tr.forEach(i => { kinds[i] = TRAIN; }); for (let i = te[0] - purge; i < te[0]; i++) kinds[i] = GAP; te.forEach(i => { kinds[i] = TEST; }); rows.push(kinds);
  }
  const count = (k: number) => rows.reduce((a, r) => a + r.reduce((b, v) => b + +(v === k), 0), 0), sizes = rows.map(r => r.reduce((b, v) => b + +(v === TRAIN || v === FUTURE), 0));
  const tested = new Set(rows.flatMap(r => [...r].map((v, i) => v === TEST ? i : -1))).size - 1;
  return (memo = { key, rows, train, test, purge, tested, leak: count(FUTURE) / Math.max(1, count(FUTURE) + count(TRAIN)), lo: Math.min(...sizes), hi: Math.max(...sizes) });
}

export default defineScene({
  id: 'walk-forward', ref: '10.2', nav: 'Walk-forward', cam: [2.7, 2.5, 4.3],
  title: 'Test only on what comes next',
  tex: String.raw`\text{train [past]}\;\rightarrow\;\text{test [next block]}\;\rightarrow\;\text{roll}`,
  plain: 'Each row is one test of your model on the same 60 months of data. It <b>learns</b> from the grey months, skips a small gap, and is <b>scored</b> on the tall white months right after, which it has never seen. Then the whole window rolls forward a step. No row ever learns from months that come after its test.',
  controls: [
    { key: 'mode', type: 'seg', value: 'roll', label: 'How to split the data', options: [['roll', 'Rolling'], ['grow', 'Expanding'], ['kfold', 'Shuffled']] },
    { key: 'train', label: 'Months to learn from', min: 12, max: 36, step: 2, value: 24, fmt: v => String(Math.round(v)) },
    { key: 'test', label: 'Months to test on', min: 4, max: 12, step: 1, value: 6, fmt: v => String(Math.round(v)) },
    { key: 'purge', label: 'Gap left between them', min: 0, max: 6, step: 1, value: 2, fmt: v => String(Math.round(v)) },
  ],
  tries: [
    { label: 'Shuffle the months instead', set: { mode: 'kfold', train: 24, test: 6, purge: 2 }, note: 'Shuffled k-fold scatters the test months through the data. In red: 89% of what the model learns from happened after a month it is tested on. The score is fiction.' },
    { label: 'Keep everything it has seen', set: { mode: 'grow', train: 24, test: 6, purge: 2 }, note: 'An expanding window starts at month 1 every time. Later rows learn from more data, 22 months at first and 52 at the end, and still never from the future.' },
    { label: 'Short tests, many rows', set: { mode: 'roll', train: 12, test: 4, purge: 1 }, note: 'Twelve rows now. 48 of the 60 months get scored on data the model had never seen, each of them exactly once.' },
  ],
  init(g) {
    const bars = makeBars(g, ROWS * N), h = new Float32Array(ROWS * N), rgb = new Float32Array(ROWS * N * 3), c = T.matte.bone.clone(), W = 2 / N;
    const TALL = [0.014, 0.07, 0, 0.22, 0.07], TONE = [T.matte.dark, T.matte.grey, T.matte.dark, T.matte.bone, T.matte.red];
    thin(g, [[-1, 0, 1], [1, 0, 1]]); label(g, 'Five years of data, month by month', [0, 0, 1.3], { color: T.ink });
    label(g, 'month 1', [-0.88, 0, 1.13], { size: 0.085 }); label(g, 'month 60', [0.86, 0, 1.13], { size: 0.085 });
    const lFirst = label(g, 'test 1', [0, 0, 0], { size: 0.085 }), lLast = label(g, 'test', [0, 0, 0], { size: 0.085 });
    const lLearn = label(g, 'learns here', [0, 0, 0], { color: T.ink, size: 0.09 }), lTest = label(g, 'scored here', [0, 0, 0], { color: T.ink, size: 0.09 }), lLeak = label(g, 'learned from the future', [0, 0, 0], { color: T.markText, size: 0.095 });
    let dz: number | null = null, dy: number | null = null, shuffled = 0;
    return (p, t, rv, dt) => {
      const P = plan(p), F = P.rows.length, k = 1 - Math.exp(-dt * 9), dzT = Math.min(0.3, 1.6 / Math.max(F - 1, 1)), dyT = Math.min(0.1, 0.72 / Math.max(F - 1, 1));
      dz = dz === null ? dzT : damp(dz, dzT, 7, dt); dy = dy === null ? dyT : damp(dy, dyT, 7, dt); shuffled = damp(shuffled, p.mode === 'kfold' ? 1 : 0, 6, dt);
      const zOf = (f: number) => 0.8 - f * dz!, yOf = (f: number) => f * dy!, deep = Math.min(dz * 0.78, 0.15);
      for (let f = 0; f < ROWS; f++) for (let i = 0; i < N; i++) { // the rows climb like stairs: each fold sits further back and a step higher
        const j = f * N + i, kind = f < F ? P.rows[f][i] : -1, tone = TONE[Math.max(kind, 0)], o = 3 * j;
        h[j] += ((kind < 0 ? 0 : TALL[kind]) * ease(rv * 2.4 - i / N * 0.7 - f * 0.1) - h[j]) * k;
        rgb[o] += (tone.r - rgb[o]) * k; rgb[o + 1] += (tone.g - rgb[o + 1]) * k; rgb[o + 2] += (tone.b - rgb[o + 2]) * k;
        if (h[j] > 0.004) bars.set(j, -1 + (i + 0.5) * W, yOf(f), zOf(f), W * 0.84, h[j], deep, c.setRGB(rgb[o], rgb[o + 1], rgb[o + 2])); else bars.hide(j);
      }
      bars.commit();
      const top = F - 1, late = ease(rv * 3 - 2), row = P.rows[top], mid = (kind: number) => { let a = N, b = -1; row.forEach((v, i) => { if (v === kind) { a = Math.min(a, i); b = Math.max(b, i); } }); return -1 + (a + b + 1) * W / 2; };
      lFirst.position.set(-1.07 - lFirst.scale.x / 2, 0.06, zOf(0)); lLast.setText('test ' + F); lLast.position.set(-1.07 - lLast.scale.x / 2, yOf(top) + 0.05, zOf(top)); lFirst.material.opacity = lLast.material.opacity = late;
      lLearn.position.set(mid(TRAIN), yOf(top) + 0.17, zOf(top)); lTest.position.set(clamp(mid(TEST), -0.8, 0.8), yOf(top) + 0.33, zOf(top)); lLeak.position.set(0.15, yOf(top) + 0.34, zOf(top));
      lLearn.material.opacity = lTest.material.opacity = late * (1 - shuffled); lLeak.material.opacity = late * shuffled;
    };
  },
  read(p) {
    const P = plan(p), F = P.rows.length, wf = p.mode !== 'kfold';
    return {
      hero: { v: pct(P.leak, 0), k: 'of the training data comes from after a month the model is tested on', tone: P.leak > 0 ? 'bad' : '' },
      rows: [
        { k: 'Tests run', v: String(F) }, { k: 'Months scored on unseen data', v: wf ? `${P.tested} of ${N}` : `0 of ${N}`, tone: wf ? 'good' : 'bad' },
        { k: 'Months it learns from, per test', v: P.lo === P.hi ? String(P.lo) : `${P.lo} to ${P.hi}` }, { k: 'Months left out as a gap', v: wf ? String(P.purge) : 'none' },
      ],
      code: `rs = qm.research\nfolds = list(rs.walk_forward_splits(\n    ${N}, ${P.train}, ${P.test}, purge=${P.purge}${p.mode === 'grow' ? ',\n    expanding=True' : ''}))\nlen(folds)   # ${walkForwardSplits(N, P.train, P.test, P.purge, p.mode === 'grow').length}${wf ? '' : '\n# shuffled k-fold breaks this rule:\n# train must come before test'}`,
    };
  },
});
