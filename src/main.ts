// App shell: panels, controls, navigation, scene switching and the render loop.
import * as THREE from 'three';
import katex from 'katex';
import 'katex/dist/katex.min.css';
import './styles.css';
import { clamp, ease } from './math';
import { renderer, composer, camera, controls, world, dust, fatMats, DOT } from './stage';
import { SERIF, MONO } from './kit';
import { LEVELS, SCENES } from './scenes/index';
import type { Slider, Staged, Update } from './scene';

type Params = Record<string, number | string>;
interface Panel { hv: HTMLElement; hk: HTMLElement; dl: HTMLElement; pre: HTMLElement; sliders: Record<string, { input: HTMLInputElement; out: HTMLElement; c: Slider }>; seg: Record<string, (v: string) => void>; rows: HTMLElement[] }

const $ = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector<E>(s)!;
const story = $('#story'), lab = $('#lab'), dock = $('#dock'), index = $('#index'), caption = $('#caption'), veil = $('#veil');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let cur: Staged | undefined, target: Params = {}, shown: Params = {}, update: Update<Params> | null = null, ui: Panel | undefined, tShow = 0, auto = false, userMoved = false, capTimer: ReturnType<typeof setTimeout> | undefined;
const camTo = new THREE.Vector3(), camFrom = new THREE.Vector3(), LOOK = new THREE.Vector3(0, 0.4, 0);
controls.addEventListener('start', () => { userMoved = true; });
const go = (id: string) => { location.hash = id; };

// Dock: the ten levels on the left, the open level's formulas in the middle.
dock.innerHTML = `<div class="lv"><small></small><div class="nums" role="group" aria-label="Levels">${LEVELS.map(L => `<button data-lv="${L.n}" title="Level ${L.n} · ${L.name}"${L.scenes.length ? '' : ' disabled'}>${L.n}</button>`).join('')}</div></div>
  <span class="sep"></span><div class="sc"></div><span class="sep"></span>
  <button class="icon" id="all" title="All ${SCENES.length} formulas" aria-label="All formulas" aria-expanded="false">☰</button>
  <button class="icon" id="replay" title="Replay the animation" aria-label="Replay the animation">↻</button>`;
const last: Record<number, Staged> = {}; // the formula last opened in each level, so a level button returns you to where you were
dock.querySelectorAll<HTMLElement>('[data-lv]').forEach(b => { b.onclick = () => { const L = LEVELS[+b.dataset.lv! - 1]; go((last[L.n] || L.scenes[0]).id); }; });
$('#replay').onclick = () => { tShow = performance.now() / 1000; };
function renderNav(s: Staged) {
  const L = s.lvl, sc = dock.querySelector<HTMLElement>('.sc')!; last[L.n] = s;
  dock.querySelector('.lv small')!.textContent = `Level ${L.n} · ${L.name}`;
  dock.querySelectorAll<HTMLElement>('[data-lv]').forEach(b => b.setAttribute('aria-current', String(+b.dataset.lv! === L.n)));
  if (sc.dataset.lv !== String(L.n)) { sc.dataset.lv = String(L.n); sc.innerHTML = L.scenes.map(x => `<button data-id="${x.id}"><small>${x.ref}</small><b>${x.nav}</b></button>`).join(''); }
  document.querySelectorAll<HTMLElement>('#dock .sc button, #index button[data-id]').forEach(b => b.setAttribute('aria-current', String(b.dataset.id === s.id)));
  dock.querySelector('.sc [aria-current=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
dock.querySelector('.sc')!.addEventListener('click', e => { const b = (e.target as Element).closest('button'); if (b) go(b.dataset.id!); });

// Index: every level and formula on one page.
index.innerHTML = `<header><h2>${LEVELS.length} levels, ${SCENES.length} formulas</h2><p>the math behind trading systems, one picture at a time</p><button class="close">Close ✕</button></header>
  <div class="grid">${LEVELS.map(L => `<article><small>Level ${String(L.n).padStart(2, '0')}</small><h3>${L.name}</h3><p>${L.tagline}</p>${L.scenes.map(s => `<button data-id="${s.id}"><small>${s.ref}</small>${s.nav}</button>`).join('')}</article>`).join('')}</div>`;
const openIndex = (on: boolean) => { index.classList.toggle('on', on); index.inert = !on; $('#all').setAttribute('aria-expanded', String(on)); };
openIndex(false);
$('#all').onclick = () => openIndex(!index.classList.contains('on'));
index.addEventListener('click', e => { const b = (e.target as Element).closest('button'); if (b?.dataset.id) go(b.dataset.id); if (b || e.target === index) openIndex(false); });

window.addEventListener('keydown', e => {
  if (e.key === 'Escape') return openIndex(false);
  if (!cur || (e.target as Element).matches('input, button') || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  const i = SCENES.indexOf(cur) + (e.key === 'ArrowRight' ? 1 : -1); go(SCENES[(i + SCENES.length) % SCENES.length].id);
});
function renderFormula(s: Staged) { const el = document.querySelector<HTMLElement>('.formula'); if (el) katex.render(s.tex, el, { throwOnError: false, displayMode: true }); }
function say(text: string) { caption.textContent = text; caption.classList.add('on'); clearTimeout(capTimer); capTimer = setTimeout(() => caption.classList.remove('on'), 9000); }
function setFill(input: HTMLInputElement) { input.style.setProperty('--p', ((+input.value - +input.min) / (+input.max - +input.min) * 100) + '%'); }
function apply(s: Staged, set: Params, note?: string) { // a "try this" button: glide the sliders there so the change is visible
  Object.assign(target, set); auto = true;
  for (const c of s.controls) if (c.type === 'seg' && c.key in set) { shown[c.key] = set[c.key]; ui?.seg[c.key]?.(String(set[c.key])); }
  if (note) say(note); else caption.classList.remove('on');
}
function buildPanels(s: Staged) {
  story.innerHTML = `<div class="chip" style="--i:0">Level ${s.lvl.n} · ${s.lvl.name}</div><h1 style="--i:1">${s.title}</h1>
    <div class="formula" style="--i:2">${s.tex}</div><p class="plain" style="--i:3">${s.plain}</p>
    <h2 style="--i:4">Try this</h2><div class="tries" style="--i:5"></div>`;
  renderFormula(s);
  const tries = story.querySelector('.tries')!;
  s.tries.forEach(t => { const b = document.createElement('button'); b.textContent = t.label; b.onclick = () => apply(s, t.set as Params, t.note); tries.append(b); });
  const rb = document.createElement('button'); rb.className = 'reset'; rb.textContent = 'Back to the starting values';
  rb.onclick = () => apply(s, Object.fromEntries(s.controls.map(c => [c.key, c.value]))); tries.append(rb);

  lab.innerHTML = `<div class="hero" style="--i:0"><div class="hv"></div><div class="hk"></div></div><h2 style="--i:1">Play with it</h2><div id="ctls" style="--i:2"></div>
    <h2 style="--i:3">What the numbers say</h2><dl style="--i:4"></dl><details style="--i:5"><summary>Same number in Python</summary><pre></pre></details>`;
  const q = (sel: string) => lab.querySelector<HTMLElement>(sel)!, panel: Panel = { hv: q('.hv'), hk: q('.hk'), dl: q('dl'), pre: q('pre'), sliders: {}, seg: {}, rows: [] };
  const ctls = q('#ctls'); ui = panel;
  s.controls.forEach(c => {
    const d = document.createElement('div'); d.className = 'ctl';
    if (c.type === 'seg') {
      d.innerHTML = `<div class="seg" role="group" aria-label="${c.label || 'What to show'}">${c.options.map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('')}</div>`;
      const buttons = d.querySelectorAll<HTMLElement>('button'), mark = (v: string) => buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v)));
      buttons.forEach(b => { b.onclick = () => { target[c.key] = shown[c.key] = b.dataset.v!; mark(b.dataset.v!); }; });
      panel.seg[c.key] = mark; mark(c.value);
    } else {
      d.innerHTML = `<label for="c-${c.key}"><span>${c.label}</span><output>${c.fmt(c.value)}</output></label><input id="c-${c.key}" type="range" min="${c.min}" max="${c.max}" step="${c.step}" value="${c.value}">`;
      const input = d.querySelector('input')!, out = d.querySelector('output')!; setFill(input);
      input.oninput = () => { auto = false; target[c.key] = +input.value; out.textContent = c.fmt(+input.value); setFill(input); };
      panel.sliders[c.key] = { input, out, c };
    }
    ctls.append(d);
  });
}
function paint(s: Staged, panel: Panel) { // refresh the read-outs from the values currently on screen, touching the DOM only when text changes
  const r = s.read(shown), set = (el: HTMLElement, text: string, cls?: string) => { if (el.textContent !== text) el.textContent = text; if (cls !== undefined && el.className !== cls) el.className = cls; };
  set(panel.hv, r.hero.v, 'hv ' + (r.hero.tone || '') + (r.hero.v.length > 9 ? ' long' : '')); set(panel.hk, r.hero.k);
  if (panel.rows.length !== r.rows.length) {
    panel.dl.innerHTML = r.rows.map(x => `<dt>${x.sw ? `<i style="background:${x.sw};color:${x.sw}"></i>` : ''}${x.k}</dt><dd></dd>`).join(''); panel.rows = [...panel.dl.querySelectorAll('dd')];
  }
  r.rows.forEach((x, i) => set(panel.rows[i], x.v, x.tone || '')); set(panel.pre, r.code);
}
function clearWorld() {
  world.traverse(o => {
    const m = o as THREE.Object3D & { geometry?: THREE.BufferGeometry; material?: THREE.Material & { map?: THREE.Texture | null } };
    m.geometry?.dispose(); if (m.material) { if (m.material.map !== DOT) m.material.map?.dispose(); m.material.dispose(); }
  });
  world.clear(); fatMats.length = 0;
}
function fail(e: unknown) { console.error(e); update = null; say('This scene hit an error and stopped. The others still work.'); } // one broken scene must not take the page down
function enter(s: Staged) {
  cur = s; target = Object.fromEntries(s.controls.map(c => [c.key, c.value])); shown = { ...target }; auto = false; userMoved = false;
  renderNav(s); caption.classList.remove('on'); clearWorld(); buildPanels(s);
  try { update = s.init(world); } catch (e) { fail(e); }
  camTo.set(...s.cam); camFrom.copy(camTo).multiplyScalar(1.55).setY(camTo.y * 0.55); controls.target.copy(LOOK);
  tShow = performance.now() / 1000; veil.classList.remove('on');
}
{ // film grain: a small tile of random black and white specks, jittered by CSS
  const c = document.createElement('canvas'); c.width = c.height = 240; const x = c.getContext('2d')!, im = x.createImageData(240, 240), d = im.data;
  for (let i = 0; i < d.length; i += 4) { const v = Math.random() < 0.5 ? 0 : 255; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = Math.random() * (v ? 13 : 17); }
  x.putImageData(im, 0, 0); $('#grain').style.backgroundImage = `url(${c.toDataURL()})`;
}
let pending: ReturnType<typeof setTimeout> | undefined;
function show(id: string) {
  const s = SCENES.find(x => x.id === id) || SCENES[0]; openIndex(false); if (s === cur) return;
  veil.classList.add('on'); clearTimeout(pending); pending = setTimeout(() => enter(s), cur ? 280 : 0);
}
window.addEventListener('hashchange', () => show(location.hash.slice(1)));

const clock = new THREE.Clock(), tmp = new THREE.Vector3();
renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.05), t = performance.now() / 1000;
  dust.rotation.y = t * 0.012;
  if (cur && ui) {
    const rate = reduce ? 1e3 : auto ? 3.2 : 12; let moving = false;
    for (const k in ui.sliders) { // ease the displayed value toward the slider, so shapes morph instead of jumping
      const { input, out, c } = ui.sliders[k], to = target[k] as number, d = to - (shown[k] as number); let now = to;
      if (Math.abs(d) >= (c.max - c.min) * 1e-4) { now = (shown[k] as number) + d * (1 - Math.exp(-dt * rate)); moving = true; }
      shown[k] = now;
      if (auto) { input.value = String(now); out.textContent = c.fmt(now === to ? to : Math.round(now / c.step) * c.step); setFill(input); }
    }
    if (auto && !moving) auto = false;
    const rv = reduce ? 1 : clamp((t - tShow) / 2.2);
    if (update) try { update(shown, t, rv, dt); paint(cur, ui); } catch (e) { fail(e); }
    if (!userMoved && !reduce) { // fly in, then sway gently until the visitor takes over
      const a = Math.sin((t - tShow) * 0.28) * 0.2, e = ease((t - tShow) / 2.4);
      tmp.lerpVectors(camFrom, camTo, e); camera.position.set(tmp.x * Math.cos(a) + tmp.z * Math.sin(a), tmp.y, tmp.z * Math.cos(a) - tmp.x * Math.sin(a));
    } else if (!userMoved) camera.position.copy(camTo);
  }
  controls.update(); composer.render();
});
Promise.all([SERIF, MONO].map(f => document.fonts.load(f))).catch(() => {}).finally(() => show(location.hash.slice(1)));
