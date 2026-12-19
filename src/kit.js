import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { T } from './theme.js';
import { clamp, ease } from './math.js';
import { view, fatMats, DOT } from './stage.js';

// Drawing kit shared by the scenes. Model box: x and z in [-1, 1], height in [0, H]
export const H = 1.0, SERIF = '400 88px "Instrument Serif", Georgia, serif', MONO = '500 62px "JetBrains Mono", ui-monospace, monospace'; // the site's own faces, for the labels inside the 3D scenes
export function label(g, text, pos, { color = T.sub, size = 0.1 } = {}) {
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true })); sp.renderOrder = 10; sp.position.set(...pos); g.add(sp);
  let cur;
  sp.setText = s => {
    if (s === cur) return; if (cur !== undefined) tex.dispose(); cur = s;
    const font = /^[-+$\d.,%× ]+$/.test(s) ? MONO : SERIF; // numbers in the mono face, words in the display serif, as in the panels
    ctx.font = font; const w = Math.ceil(ctx.measureText(s).width) + 48; cv.width = w; cv.height = 128;
    ctx.font = font; ctx.fillStyle = color; ctx.textBaseline = 'middle'; ctx.shadowColor = 'rgba(0,0,0,.9)'; ctx.shadowBlur = 10; ctx.fillText(s, 24, 68); ctx.fillText(s, 24, 68); // soft dark halo keeps text readable over bright shapes
    tex.needsUpdate = true; const k = (view.x < 700 ? 1.6 : 1) * 1.25; sp.scale.set(k * size * w / 128, k * size, 1); // larger on phones
  };
  sp.setText(text); return sp;
}
export function thin(g, pts, color = T.line, opacity = 0.55) {
  const l = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({ color, transparent: true, opacity })); g.add(l); return l;
}
// Screen-space thick line with a fixed number of points, updated in place. boost > 1 pushes it into bloom; keep it near 1 for the signal colour, which washes out to salmon when over-driven.
export function fatLine(g, nPts, color, width = 3, boost = 2.2) {
  const geo = new LineGeometry(); geo.setPositions(new Float32Array(nPts * 3));
  const mat = new LineMaterial({ color, linewidth: width, transparent: true }); mat.color.multiplyScalar(boost); mat.resolution.copy(view); fatMats.push(mat);
  const l = new Line2(geo, mat); l.frustumCulled = false; g.add(l);
  const buf = geo.attributes.instanceStart.data, a = buf.array;
  return {
    line: l,
    set(i, x, y, z) { if (i < nPts - 1) { a[6 * i] = x; a[6 * i + 1] = y; a[6 * i + 2] = z; } if (i > 0) { a[6 * i - 3] = x; a[6 * i - 2] = y; a[6 * i - 1] = z; } },
    commit(count = nPts) { buf.needsUpdate = true; geo.instanceCount = Math.max(0, count - 1); },
  };
}
export function axes(g, { x, z, y, zSide = 1 }) {
  thin(g, [[-1, 0, 1], [1, 0, 1]]); thin(g, [[zSide, 0, -1], [zSide, 0, 1]]); thin(g, [[-zSide, 0, -1], [-zSide, H + 0.08, -1]]);
  const out = {};
  if (y) out.y = label(g, y, [-zSide, H + 0.2, -1], { color: T.ink });
  if (x) { label(g, x.name, [0, 0, 1.3], { color: T.ink }); label(g, x.lo, [-0.86, 0, 1.13], { size: 0.085 }); out.xHi = label(g, x.hi, [0.86, 0, 1.13], { size: 0.085 }); }
  if (z) { label(g, z.name, [1.4 * zSide, 0, 0], { color: T.ink }); label(g, z.lo, [1.17 * zSide, 0, -0.86], { size: 0.085 }); label(g, z.hi, [1.17 * zSide, 0, 0.86], { size: 0.085 }); }
  return out;
}
export function ramp(c, t) { const R = T.ramp, s = clamp(t) * (R.length - 1), i = Math.min(Math.floor(s), R.length - 2); return c.copy(R[i]).lerp(R[i + 1], s - i); }

// A glossy height-field that is re-shaped in place every frame, so sliders morph it instead of rebuilding it.
export function makeSurface(g, n = 72) {
  const m = n + 1, cnt = m * m, pos = new Float32Array(cnt * 3), col = new Float32Array(cnt * 3), delay = new Float32Array(cnt), idx = [];
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const k = i * m + j, x = -1 + 2 * i / n, z = -1 + 2 * j / n; pos[3 * k] = x; pos[3 * k + 2] = z; delay[k] = Math.hypot(x, z) / 1.4143; }
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, b, c, b, d, c); }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(idx);
  g.add(new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, ...T.surf })));
  const pairs = [], every = n / 12;
  for (let a = 0; a <= n; a += every) for (let b = 0; b < n; b++) pairs.push(a * m + b, a * m + b + 1, b * m + a, (b + 1) * m + a);
  const lp = new Float32Array(pairs.length * 3), lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.BufferAttribute(lp, 3));
  g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: T.wireOp, depthWrite: false })));
  const c = new THREE.Color(); let rv = 1;
  const grow = d => ease(rv * 1.7 - d * 0.7); // rises from the centre outward
  return {
    m, cnt,
    field() { // scratch buffer of raw values with its own min/max
      const v = new Float32Array(cnt), F = { v, mn: 0, mx: 1,
        fill(f) { let mn = Infinity, mx = -Infinity; for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const x = f(i / n, j / n); v[i * m + j] = x; if (x < mn) mn = x; if (x > mx) mx = x; } F.mn = mn; F.mx = mx; return F; },
        norm(k, lo = F.mn, hi = F.mx) { return clamp((v[k] - lo) / ((hi - lo) || 1)); } };
      return F;
    },
    draw(hOf, colOf, reveal) { // hOf(k) in 0..1, colOf(k, h, color)
      rv = reveal;
      for (let k = 0; k < cnt; k++) { const h = hOf(k); pos[3 * k + 1] = h * H * grow(delay[k]); colOf(k, h, c); col[3 * k] = c.r; col[3 * k + 1] = c.g; col[3 * k + 2] = c.b; }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; geo.computeVertexNormals();
      for (let q = 0; q < pairs.length; q++) { const k = pairs[q]; lp[3 * q] = pos[3 * k]; lp[3 * q + 1] = pos[3 * k + 1] + 0.004; lp[3 * q + 2] = pos[3 * k + 2]; }
      lg.attributes.position.needsUpdate = true;
    },
    yAt(x, z, h) { return h * H * grow(Math.hypot(x, z) / 1.4143); },
  };
}
export function makeMarker(g, color = T.mark) { // glowing "you are here" ball with a stem and a pulsing ring on the floor
  const hdr = new THREE.Color(color).multiplyScalar(1.1);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: DOT, color, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false })); halo.scale.setScalar(0.24); g.add(halo); // soft glow in the true colour, instead of over-driving the ball
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.042, 28, 20), new THREE.MeshBasicMaterial({ color: hdr })); g.add(ball);
  const stem = thin(g, [[0, 0, 0], [0, 1, 0]], color, 0.7);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: hdr, transparent: true, depthWrite: false, side: THREE.DoubleSide })); g.add(ring);
  return { set(x, y, z, t) {
    ball.position.set(x, y, z); halo.position.set(x, y, z); ball.scale.setScalar(1 + 0.08 * Math.sin(t * 4));
    const p = stem.geometry.attributes.position; p.setXYZ(0, x, 0, z); p.setXYZ(1, x, y, z); p.needsUpdate = true;
    const w = (t * 0.7) % 1; ring.position.set(x, 0.003, z); ring.scale.setScalar(0.04 + 0.2 * w); ring.material.opacity = 0.8 * (1 - w);
  } };
}
