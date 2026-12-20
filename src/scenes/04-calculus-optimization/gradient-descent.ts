import * as THREE from 'three';
import { fatLine, axes, ramp, makeSurface } from '../../kit';
import { clamp, lerp, num } from '../../math';
import { T } from '../../theme';
import { defineScene } from '../../scene';
import type { Vec3 } from '../../scene';

// the descent itself, in parameter space
function path(p: { lr: number; c: number }) {
  let x = -1.8, z = -1.5; const pts: Vec3[] = [], f = (a: number, b: number) => 0.5 * (a * a + p.c * b * b);
  for (let i = 0; i <= 60; i++) { pts.push([x, z, f(x, z)]); x -= p.lr * x; z -= p.lr * p.c * z; if (Math.abs(z) > 2 || Math.abs(x) > 2) break; }
  return pts;
}

export default defineScene({
  id: 'gd', ref: '4.2', nav: 'Gradient descent', cam: [2.5, 3.5, 3.5],
  title: 'Walk downhill, but mind your step size',
  tex: String.raw`\theta\leftarrow\theta-\eta\,\nabla L(\theta)\qquad \eta<\dfrac{2}{\text{curvature}}`,
  plain: 'The bowl is a loss: lower is better. The ball keeps stepping in the steepest downhill direction, which is how models get fitted. Small steps are slow. Bigger steps zig-zag across the steep valley. Past a hard limit every step lands <b>higher</b> than the last and the fit blows up.',
  controls: [
    { key: 'lr', label: 'Step size (learning rate η)', min: 0.02, max: 0.8, step: 0.01, value: 0.1, fmt: v => num(v) },
    { key: 'c', label: 'Steepness of the narrow direction', min: 1, max: 8, step: 0.5, value: 4, fmt: v => num(v, 1) },
  ],
  tries: [
    { label: 'Bigger steps (0.45)', set: { lr: 0.45, c: 4 }, note: 'It overshoots the valley and zig-zags, but every bounce is smaller than the last. It still arrives.' },
    { label: 'Too big (0.52)', set: { lr: 0.52, c: 4 }, note: 'Past the limit of 0.50, every bounce is bigger than the last. The model blows up.' },
    { label: 'Tiny steps (0.03)', set: { lr: 0.03, c: 4 }, note: 'Perfectly safe, painfully slow.' },
  ],
  init(g) {
    const D = 2, surf = makeSurface(g), F = surf.field(), MAX = 61;
    axes(g, { x: { name: 'Parameter 1', lo: '−2', hi: '2' }, z: { name: 'Parameter 2', lo: '−2', hi: '2' }, y: 'Loss' });
    const trail = fatLine(g, MAX, T.mark, 3.5, 1.1);
    const dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(T.mark).multiplyScalar(1.1) }), MAX); dots.frustumCulled = false; g.add(dots);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.06, 32, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(T.ball).multiplyScalar(1.5) })); g.add(ball);
    const M = new THREE.Matrix4(), P = new Float32Array(MAX * 3);
    return (p, t, rv) => {
      const top = 0.5 * (D * D + p.c * D * D) * 1.5;
      F.fill((u, v) => { const x = D * (2 * u - 1), z = D * (2 * v - 1); return 0.5 * (x * x + p.c * z * z); });
      surf.draw(k => F.v[k] / top, (k, h, c) => ramp(c, 0.1 + h * 1.05), rv);
      const pts = path(p), L = pts.length;
      for (let i = 0; i < MAX; i++) { const q = pts[Math.min(i, L - 1)], x = q[0] / D, z = q[1] / D; P[3 * i] = x; P[3 * i + 1] = surf.yAt(x, z, q[2] / top) + 0.022; P[3 * i + 2] = z; trail.set(i, x, P[3 * i + 1], z); }
      const s = (t * 5) % (L + 7), shown = rv < 1 ? 1 : Math.min(L, Math.floor(s) + 1); // the trail is laid down as the ball walks, then it loops
      trail.commit(shown);
      for (let i = 0; i < MAX; i++) dots.setMatrixAt(i, M.makeTranslation(P[3 * i], i < shown ? P[3 * i + 1] : -5, P[3 * i + 2]));
      dots.instanceMatrix.needsUpdate = true;
      const i = Math.min(shown - 1, L - 1), j = Math.min(i + 1, L - 1), w = rv < 1 ? 0 : clamp(s - Math.floor(s));
      ball.position.set(lerp(P[3 * i], P[3 * j], w), lerp(P[3 * i + 1], P[3 * j + 1], w) + 0.035 + 0.05 * Math.sin(w * Math.PI) * Number(i < j), lerp(P[3 * i + 2], P[3 * j + 2], w));
    };
  },
  read(p) {
    const limit = 2 / p.c, state = p.lr >= limit ? 'bad' : p.lr >= 1 / p.c ? 'warn' : 'good', pts = path(p), reach = pts.findIndex(q => q[2] < 0.01 * pts[0][2]);
    return {
      hero: { v: { good: 'Smooth descent', warn: 'Zig-zags, still converges', bad: 'Diverges' }[state], k: 'what happens at this step size', tone: state === 'good' ? '' : state },
      rows: [
        { k: 'Largest safe step size', v: num(limit, 3) }, { k: 'Your step size', v: num(p.lr, 2), tone: state },
        { k: 'Steps to cut the loss by 99%', v: state === 'bad' ? 'never' : reach < 0 ? '60+' : String(reach), tone: state === 'bad' ? 'bad' : '' },
      ],
      code: `opt = qm.optimization\nopt.max_stable_learning_rate(\n    curvature=${num(p.c, 1)})            # ${num(limit, 3)}\nopt.gd_converges(\n    lr=${num(p.lr)}, curvature=${num(p.c, 1)})   # ${p.lr < limit ? 'True' : 'False'}`,
    };
  },
});
