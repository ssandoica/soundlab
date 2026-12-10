/* SoundLab · UD2 · Propagación · Festival en 3D · MAQUETA (Claude)
   Escena, sonómetro, memorias A/B y gráfica. Toda la física sale de fisica.js (GPT):
   levelAtDistance (igual nivel a 10 m) e intensityAt + intensityToLevelDb (igual potencia).
   En campo libre el nivel de intensidad y el de presión coinciden en la práctica (diap. 175, EJ. 32).
   Sin audio todavía: esto es la maqueta visual para que Sergio apruebe la estética. */
import * as T from './vendor/three-propagacion.js';
import {levelAtDistance, intensityAt, intensityToLevelDb} from './fisica.js';

// ---------- Modelo (solo datos; las fórmulas están en fisica.js) ----------
const M = {refLevel: 100, refDist: 10, powerW: 10, lineL: 6, rMin: 1, lMin: 75, lMax: 120};
const FIELD = {x0: -20, x1: 120, z0: -50, z1: 50};
const SRC = {x: 0.4, z: 0};
const st = {source: 'point', exp: 'nivel', meter: {x: 25, z: 7}, memA: null, memB: null, fronts: true, view: 'persp'};

const rOf = (x, z) => Math.hypot(x - SRC.x, z - SRC.z);
function levelAt(source, r) {
  r = Math.max(M.rMin, r);
  if (st.exp === 'nivel') return levelAtDistance(source, M.refLevel, M.refDist, r);
  return intensityToLevelDb(intensityAt(source, M.powerW, r, M.lineL));
}
const fmt = (v, d = 1) => v.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d});
const $ = id => document.getElementById(id);

// ---------- Rampa secuencial (un solo tono, oscuro = poco nivel, claro = mucho) ----------
// Un solo tono (azul, OKLCH h = 250) con luminosidad creciente: L 0,20 → 0,92
const RAMP = ['#03172c', '#042d50', '#0b4475', '#1c5d98', '#3578b8', '#5594d2', '#79b0e7', '#a2ccf8', '#cce8ff'];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const RAMP_RGB = RAMP.map(hex);
function rampColor(L) {
  const t = Math.min(1, Math.max(0, (L - M.lMin) / (M.lMax - M.lMin))) * (RAMP.length - 1);
  const i = Math.min(RAMP.length - 2, Math.floor(t)), f = t - i, a = RAMP_RGB[i], b = RAMP_RGB[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

// ---------- Escena ----------
const host = $('pgCanvas');
let renderer;
try { renderer = new T.WebGLRenderer({antialias: true}); } catch (e) { renderer = null; }
const has3D = !!renderer;
let scene, camera, controls, needs = true;
const ground = {}, srcObj = {}, fronts = [], meter3 = {}, pins = {};

if (has3D) {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
  renderer.toneMapping = T.ACESFilmicToneMapping;
  host.appendChild(renderer.domElement);
  scene = new T.Scene();
  scene.background = new T.Color('#0a131b');
  scene.fog = new T.Fog('#0a131b', 140, 320);
  camera = new T.PerspectiveCamera(42, 1, 0.5, 800);
  controls = new T.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.maxPolarAngle = Math.PI / 2 - 0.04; controls.minDistance = 8; controls.maxDistance = 260;
  controls.addEventListener('change', () => { needs = true; });

  scene.add(new T.HemisphereLight('#c9d6e8', '#1a1f26', 1.25));
  const sun = new T.DirectionalLight('#ffe6c4', 1.6); sun.position.set(-40, 80, 50); scene.add(sun);

  buildGround(); buildStage(); buildSources(); buildFOH(); buildCrowd(); buildMeter(); buildPins(); buildFronts();
} else {
  $('pgNoGL').hidden = false;
}

function mat(color, rough = 0.85, metal = 0.05) { return new T.MeshStandardMaterial({color, roughness: rough, metalness: metal}); }
function box(w, h, d, m, x, y, z, parent) { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); (parent || scene).add(o); return o; }

function buildGround() {
  const outer = new T.Mesh(new T.PlaneGeometry(700, 700), mat('#151b20', 1));
  outer.rotation.x = -Math.PI / 2; outer.position.y = -0.02; scene.add(outer);
  const W = FIELD.x1 - FIELD.x0, D = FIELD.z1 - FIELD.z0;
  const cv = document.createElement('canvas'); cv.width = 700; cv.height = 500;
  ground.cv = cv; ground.ctx = cv.getContext('2d');
  ground.tex = new T.CanvasTexture(cv); ground.tex.colorSpace = T.SRGBColorSpace;
  ground.tex.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const m = new T.MeshBasicMaterial({map: ground.tex, toneMapped: false});
  const plane = new T.Mesh(new T.PlaneGeometry(W, D), m);
  plane.rotation.x = -Math.PI / 2; plane.position.set((FIELD.x0 + FIELD.x1) / 2, 0, (FIELD.z0 + FIELD.z1) / 2);
  scene.add(plane); ground.mesh = plane;
}

function paintGround() {
  const {cv, ctx} = ground, w = cv.width, h = cv.height, img = ctx.createImageData(w, h), d = img.data;
  const sx = (FIELD.x1 - FIELD.x0) / w, sz = (FIELD.z1 - FIELD.z0) / h;
  const band = new Int16Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = FIELD.x0 + (i + 0.5) * sx, z = FIELD.z0 + (j + 0.5) * sz;
    const L = levelAt(st.source, rOf(x, z)), k = j * w + i, c = rampColor(L);
    band[k] = Math.floor(L / 3);
    d[k * 4] = c[0]; d[k * 4 + 1] = c[1]; d[k * 4 + 2] = c[2]; d[k * 4 + 3] = 255;
  }
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {   // isolíneas cada 3 dB
    const k = j * w + i;
    if (band[k] !== band[k + 1] || band[k] !== band[k + w]) {
      const on12 = Math.max(band[k], band[k + 1], band[k + w]) % 4 === 0;
      const a = on12 ? 0.55 : 0.28;
      for (let c = 0; c < 3; c++) d[k * 4 + c] = d[k * 4 + c] * (1 - a) + 235 * a;
    }
  }
  ctx.putImageData(img, 0, 0);
  ground.tex.needsUpdate = true; needs = true;
}

function buildStage() {
  const deck = mat('#272c35', 0.9), steel = mat('#3a414c', 0.5, 0.6), dark = mat('#14171c', 0.95);
  box(10, 1.4, 20, deck, -5, 0.7, 0);
  box(0.4, 10, 22, dark, -10.2, 5, 0);
  for (const zc of [-10.5, 10.5]) for (const xc of [-9.6, 0.6]) {
    const col = box(0.5, 12, 0.5, steel, xc, 6, zc);
    const e = new T.LineSegments(new T.EdgesGeometry(col.geometry), new T.LineBasicMaterial({color: '#59616d'})); col.add(e);
  }
  box(11.4, 0.7, 21.6, steel, -4.5, 12.2, 0);
  box(1.2, 0.6, 3, mat('#1d2128'), -2, 1.7, 6); box(1.2, 0.6, 3, mat('#1d2128'), -2, 1.7, -6); // backline
}

function buildSources() {
  const cab = mat('#1a1d22', 0.8), grille = mat('#2b3038', 0.95), steel = mat('#3a414c', 0.5, 0.6);
  // Fuente puntual: una caja sobre un sub en el borde del escenario
  const p = new T.Group();
  box(1.2, 1.0, 1.4, cab, 0, 1.9, 0, p);
  box(0.9, 1.4, 0.8, cab, 0, 3.1, 0, p);
  box(0.02, 1.3, 0.72, grille, 0.46, 3.1, 0, p);
  p.position.set(SRC.x - 0.3, 0, 0); scene.add(p); srcObj.point = p;
  // Line array: 14 cajas en J, unos 6 m de largo (L del modelo)
  const g = new T.Group(); const n = 14, hb = 0.42; let y = 11.6, ang = 0;
  const splay = [0, 0, 0.5, 0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8];
  box(0.9, 0.12, 1.5, steel, 0, y + 0.1, 0, g);
  for (let i = 0; i < n; i++) {
    ang += splay[i] * Math.PI / 180;
    const c = new T.Group(); c.position.set(Math.sin(ang) * 0.0 - i * 0.012, y - hb / 2, 0); c.rotation.z = -ang;
    box(0.65, hb - 0.03, 1.3, cab, 0, 0, 0, c); box(0.02, hb - 0.08, 1.2, grille, 0.33, 0, 0, c);
    g.add(c); y -= hb * Math.cos(ang);
  }
  const rig = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.6), steel); rig.position.set(0, 11.95, 0); g.add(rig);
  g.position.set(SRC.x - 0.3, 0, 0); scene.add(g); srcObj.line = g;
  srcObj.lineCenterY = (11.6 + y) / 2;
}

function buildFOH() {
  const steel = mat('#3a414c', 0.5, 0.6), deck = mat('#272c35', 0.9);
  const x = 32;
  for (const a of [-2.3, 2.3]) for (const b of [-2.3, 2.3]) box(0.18, 2.2, 0.18, steel, x + a, 1.1, b);
  box(5, 0.25, 5, deck, x, 2.3, 0);
  box(2.4, 0.9, 1, mat('#1d2128'), x, 2.9, 0);
  box(2.2, 0.04, 0.8, mat('#2f3a47', 0.4), x, 3.37, 0);
  for (const a of [-2.3, 2.3]) for (const b of [-2.3, 2.3]) box(0.12, 2.6, 0.12, steel, x + a, 3.7, b);
  box(5.4, 0.15, 5.4, mat('#202630'), x, 5.05, 0);
}

function buildCrowd() {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const n = 1100, geo = new T.CapsuleGeometry(0.22, 0.95, 3, 8), m = new T.MeshStandardMaterial({roughness: 0.9});
  const mesh = new T.InstancedMesh(geo, m, n), o = new T.Object3D(), c = new T.Color();
  const tones = ['#8a94a3', '#77818f', '#9aa0a8', '#6b7380', '#a0948a', '#848f9c'];
  let k = 0;
  while (k < n) {
    const x = 5 + Math.pow(rnd(), 1.5) * 70, z = (rnd() * 2 - 1) * (22 + x * 0.25);
    if (Math.abs(x - 32) < 4.5 && Math.abs(z) < 4.5) continue;
    o.position.set(x, 0.7, z); o.rotation.y = rnd() * 6.28; o.scale.setScalar(0.92 + rnd() * 0.16); o.updateMatrix();
    mesh.setMatrixAt(k, o.matrix); c.set(tones[Math.floor(rnd() * tones.length)]); mesh.setColorAt(k, c); k++;
  }
  scene.add(mesh);
}

function buildMeter() {
  const g = new T.Group(), steel = mat('#8b939e', 0.4, 0.7), body = mat('#2e333b', 0.6);
  for (let i = 0; i < 3; i++) {
    const leg = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 1.5), steel);
    const a = i * 2.094; leg.position.set(Math.cos(a) * 0.25, 0.7, Math.sin(a) * 0.25); leg.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); g.add(leg);
  }
  const head = new T.Group(); head.position.y = 1.5;
  head.add(new T.Mesh(new T.BoxGeometry(0.12, 0.34, 0.09), body));
  const mic = new T.Mesh(new T.CylinderGeometry(0.02, 0.03, 0.25, 12), steel); mic.position.y = 0.29; head.add(mic);
  const ball = new T.Mesh(new T.SphereGeometry(0.045, 12, 8), mat('#b7bcc4', 0.9)); ball.position.y = 0.43; head.add(ball);
  const lcd = new T.Mesh(new T.PlaneGeometry(0.08, 0.06), new T.MeshBasicMaterial({color: '#cfe9dc'})); lcd.position.set(0.061, 0.06, 0); lcd.rotation.y = Math.PI / 2; head.add(lcd);
  g.add(head);
  const ring = new T.Mesh(new T.RingGeometry(0.9, 1.08, 48), new T.MeshBasicMaterial({color: '#e8edf3', transparent: true, opacity: 0.9, toneMapped: false}));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.04; g.add(ring);
  const hit = new T.Mesh(new T.SphereGeometry(2.2, 8, 6), new T.MeshBasicMaterial({visible: false})); hit.position.y = 1; g.add(hit);
  // Etiqueta con la lectura, siempre del mismo tamaño en pantalla para encontrar el sonómetro en cualquier vista
  const lc = document.createElement('canvas'); lc.width = 256; lc.height = 96;
  const lt = new T.CanvasTexture(lc); lt.colorSpace = T.SRGBColorSpace;
  const tag = new T.Sprite(new T.SpriteMaterial({map: lt, toneMapped: false, depthTest: false, sizeAttenuation: false}));
  tag.scale.set(0.12, 0.045, 1); tag.center.set(0.5, 0); tag.position.y = 2.3; tag.renderOrder = 10; g.add(tag);
  scene.add(g); meter3.g = g; meter3.head = head; meter3.hit = hit; meter3.tag = {cv: lc, tex: lt, sprite: tag};
}

function labelSprite(txt) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
  c.fillStyle = '#f1f3fc'; c.beginPath(); c.arc(32, 32, 28, 0, 7); c.fill();
  c.fillStyle = '#10131e'; c.font = '700 36px Manrope, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 32, 34);
  const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteMaterial({map: t, toneMapped: false, depthTest: false})); s.scale.set(1.6, 1.6, 1); return s;
}
function buildPins() {
  for (const k of ['A', 'B']) {
    const g = new T.Group();
    const pole = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 2.6), mat('#c9ced6', 0.5)); pole.position.y = 1.3; g.add(pole);
    const s = labelSprite(k); s.position.y = 3.2; g.add(s);
    g.visible = false; scene.add(g); pins[k] = g;
  }
}

function buildFronts() {
  const matF = () => new T.MeshBasicMaterial({color: '#36e2e8', transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false});
  for (let i = 0; i < 4; i++) {
    const sph = new T.Mesh(new T.SphereGeometry(1, 48, 24), matF());
    const cyl = new T.Mesh(new T.CylinderGeometry(1, 1, M.lineL, 64, 1, true), matF());
    const ring = new T.Mesh(new T.RingGeometry(0.985, 1, 128), matF()); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.06;
    scene.add(sph, cyl, ring); fronts.push({sph, cyl, ring, phase: i / 4});
  }
}

const FRONT = {speed: 22, rMax: 100};   // m/s de la animación: mucho más lento que 340 m/s, a propósito
function updateFronts(t) {
  const point = st.source === 'point', cy = srcObj.lineCenterY, py = 3.1;
  for (const f of fronts) {
    const r = ((t * FRONT.speed / FRONT.rMax + f.phase) % 1) * FRONT.rMax + 1;
    // La opacidad sigue a la intensidad relativa: 1/r² en la esfera, 1/r en el cilindro (a 10 m vale la base)
    const rel = point ? (10 / r) ** 2 : 10 / r, op = Math.min(0.55, 0.16 * rel) * (st.fronts ? 1 : 0);
    f.sph.visible = point && st.fronts; f.cyl.visible = !point && st.fronts; f.ring.visible = st.fronts;
    f.sph.position.set(SRC.x, py, SRC.z); f.sph.scale.setScalar(r); f.sph.material.opacity = op * 0.3;
    f.cyl.position.set(SRC.x, cy, SRC.z); f.cyl.scale.set(r, 1, r); f.cyl.material.opacity = op * 0.35;
    const rg = point ? Math.sqrt(Math.max(0, r * r - py * py)) : r;
    f.ring.position.set(SRC.x, 0.06, SRC.z); f.ring.scale.setScalar(Math.max(0.01, rg)); f.ring.material.opacity = Math.min(0.9, op * 2.2);
  }
}

// ---------- Cámaras ----------
const VIEWS = {
  persp: {pos: [92, 40, 66], tgt: [34, 2, 0]},
  planta: {pos: [50, 175, 0.01], tgt: [50, 0, 0]},
  corte: {pos: [26, 7, 64], tgt: [26, 5.5, 0]},
};
let tween = null;
function setView(v, instant) {
  st.view = v;
  for (const b of $('pgViews').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === v);
  if (!has3D) return;
  const to = VIEWS[v];
  if (instant) { camera.position.set(...to.pos); controls.target.set(...to.tgt); controls.update(); needs = true; return; }
  tween = {t0: performance.now(), p0: camera.position.clone(), q0: controls.target.clone(), p1: new T.Vector3(...to.pos), q1: new T.Vector3(...to.tgt)};
}

// ---------- Sonómetro: arrastre en la escena ----------
const ray = new T.Raycaster(), ndc = new T.Vector2(), floor = new T.Plane(new T.Vector3(0, 1, 0), 0), hitP = new T.Vector3();
let drag = false, downAt = null;
function toNDC(e) { const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); }
function moveMeterToRay() {
  if (!ray.ray.intersectPlane(floor, hitP)) return;
  setMeter(Math.min(FIELD.x1 - 2, Math.max(SRC.x + 1, hitP.x)), Math.min(FIELD.z1 - 2, Math.max(FIELD.z0 + 2, hitP.z)));
}
if (has3D) {
  const el = renderer.domElement;
  el.addEventListener('pointerdown', e => {
    toNDC(e); downAt = {x: e.clientX, y: e.clientY};
    if (ray.intersectObject(meter3.hit).length) { drag = true; controls.enabled = false; host.classList.add('dragging'); el.setPointerCapture(e.pointerId); }
  });
  el.addEventListener('pointermove', e => { if (!drag) return; toNDC(e); moveMeterToRay(); });
  el.addEventListener('pointerup', e => {
    if (drag) { drag = false; controls.enabled = true; host.classList.remove('dragging'); return; }
    if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 5) { toNDC(e); moveMeterToRay(); }   // toque corto: llevar el sonómetro ahí
    downAt = null;
  });
}

function setMeter(x, z) {
  st.meter = {x, z};
  if (has3D) {
    meter3.g.position.set(x, 0, z);
    meter3.head.rotation.y = -Math.atan2(z - SRC.z, x - SRC.x);
    needs = true;
  }
  updateReadout();
}

function paintTag(L) {
  if (!has3D) return;
  const {cv, tex} = meter3.tag, c = cv.getContext('2d');
  c.clearRect(0, 0, 256, 96);
  c.fillStyle = '#0c1311ee'; c.strokeStyle = '#cfe9dc'; c.lineWidth = 3;
  c.beginPath(); c.roundRect(4, 4, 248, 68, 10); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(118, 72); c.lineTo(128, 92); c.lineTo(138, 72); c.fill();
  c.fillStyle = '#cfe9dc'; c.font = '700 40px JetBrains Mono, monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(fmt(L) + ' dB', 128, 40); tex.needsUpdate = true;
}
function meterR() { return Math.max(M.rMin, rOf(st.meter.x, st.meter.z)); }
function updateReadout() {
  const r = meterR(), L = levelAt(st.source, r);
  $('pgMeterL').textContent = fmt(L); paintTag(L);
  $('pgMeterR').textContent = 'r = ' + fmt(r) + ' m';
  const slider = $('pgDist'); if (document.activeElement !== slider) slider.value = Math.min(110, r).toFixed(1);
  renderMem(); drawChart();
}

function memText(k, m) {
  if (!m) return k + ': sin medida';
  const L = levelAt(m.source, m.r);
  return k + ': ' + fmt(L) + ' dB a ' + fmt(m.r) + ' m (' + (m.source === 'point' ? 'puntual' : 'lineal') + ')';
}
function renderMem() {
  const a = st.memA, b = st.memB, out = $('pgMemOut');
  if (!a && !b) { out.textContent = 'Guarda dos medidas para compararlas.'; return; }
  let h = memText('A', a) + '<br>' + memText('B', b);
  if (a && b) {
    const dL = levelAt(b.source, b.r) - levelAt(a.source, a.r);
    h += '<br><span class="d">B − A = ' + (dL >= 0 ? '+' : '') + fmt(dL) + ' dB · distancia ×' + fmt(b.r / a.r, 2) + '</span>';
  }
  out.innerHTML = h;
}
function saveMem(k) {
  const m = {r: meterR(), x: st.meter.x, z: st.meter.z, source: st.source};
  if (k === 'A') st.memA = m; else st.memB = m;
  if (has3D) { pins[k].visible = true; pins[k].position.set(m.x, 0, m.z); needs = true; }
  renderMem(); drawChart();
}

// ---------- Controles ----------
function seg(id, attr, fn) {
  $(id).addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    for (const x of $(id).querySelectorAll('button')) x.setAttribute('aria-pressed', x === b);
    fn(b.dataset[attr]);
  });
}
seg('pgSource', 's', v => { st.source = v; applySource(); });
seg('pgExp', 'e', v => { st.exp = v; applyExp(); });
seg('pgViews', 'v', v => setView(v));
$('pgFronts').addEventListener('change', e => { st.fronts = e.target.checked; needs = true; });
$('pgSaveA').addEventListener('click', () => saveMem('A'));
$('pgSaveB').addEventListener('click', () => saveMem('B'));
$('pgDist').addEventListener('input', e => {
  const r = +e.target.value, a = Math.atan2(st.meter.z - SRC.z, st.meter.x - SRC.x);
  setMeter(SRC.x + r * Math.cos(a), SRC.z + r * Math.sin(a));
});

function applySource() {
  if (has3D) { srcObj.point.visible = st.source === 'point'; srcObj.line.visible = st.source === 'line'; paintGround(); }
  $('pgLineWarn').hidden = st.source !== 'line';
  updateReadout();
}
function applyExp() {
  $('pgExpNote').textContent = st.exp === 'nivel'
    ? 'Las dos fuentes dan ' + M.refLevel + ' dB SPL a ' + M.refDist + ' m (como en la diapositiva 57 y el EJ. 15).'
    : 'Las dos emiten ' + fmt(M.powerW, 0) + ' W acústicos; la lineal mide L = ' + fmt(M.lineL, 0) + ' m (como en el EJ. 14).';
  if (has3D) paintGround();
  updateReadout();
}

// ---------- Leyenda del mapa ----------
(function legend() {
  $('pgLegendBar').style.background = 'linear-gradient(90deg,' + RAMP.join(',') + ')';
  let h = '';
  for (let L = 80; L <= 120; L += 10) h += '<span style="left:' + ((L - M.lMin) / (M.lMax - M.lMin) * 100) + '%">' + L + '</span>';
  $('pgLegendTicks').innerHTML = h;
  $('pgChartLegend').innerHTML = '<span><i style="background:var(--s-point)"></i>Puntual</span><span><i style="background:var(--s-line)"></i>Lineal</span>';
})();

// ---------- Gráfica nivel–distancia (2D, eje x logarítmico) ----------
const cv = $('pgChart'), cx = cv.getContext('2d'), tip = $('pgTip');
const CH = {r0: 1, r1: 110, padL: 46, padR: 118, padT: 14, padB: 34};
let hoverR = null;
function chartGeom() {
  const w = cv.clientWidth, h = cv.clientHeight;
  const X = r => CH.padL + (Math.log10(r / CH.r0) / Math.log10(CH.r1 / CH.r0)) * (w - CH.padL - CH.padR);
  const Y = L => CH.padT + (1 - (L - M.lMin) / (M.lMax - M.lMin)) * (h - CH.padT - CH.padB);
  const R = px => CH.r0 * 10 ** (((px - CH.padL) / (w - CH.padL - CH.padR)) * Math.log10(CH.r1 / CH.r0));
  return {w, h, X, Y, R};
}
function drawChart() {
  const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  CH.padR = w < 560 ? 92 : 118;
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, w, h);
  const {X, Y} = chartGeom();
  cx.font = '11px JetBrains Mono, monospace'; cx.textBaseline = 'middle';
  // rejilla recesiva
  for (let L = 75; L <= 120; L += 5) { cx.strokeStyle = '#2c354880'; cx.beginPath(); cx.moveTo(CH.padL, Y(L)); cx.lineTo(w - CH.padR, Y(L)); cx.stroke(); cx.fillStyle = '#a1acc3'; cx.textAlign = 'right'; cx.fillText(L, CH.padL - 6, Y(L)); }
  for (const r of (w < 560 ? [1, 10, 100] : [1, 2, 5, 10, 20, 50, 100])) { cx.strokeStyle = r === 10 ? '#3c496099' : '#2c354880'; cx.beginPath(); cx.moveTo(X(r), CH.padT); cx.lineTo(X(r), h - CH.padB); cx.stroke(); cx.fillStyle = '#a1acc3'; cx.textAlign = 'center'; cx.fillText(r + ' m', X(r), h - CH.padB + 14); }
  cx.save(); cx.translate(12, (h - CH.padB + CH.padT) / 2); cx.rotate(-Math.PI / 2); cx.textAlign = 'center'; cx.fillStyle = '#a1acc3'; cx.fillText('dB SPL', 0, 0); cx.restore();
  // curvas
  const series = [['point', '#338ced', 'Puntual · −6 dB al doblar'], ['line', '#e76624', 'Lineal · −3 dB al doblar']];
  for (const [s, col, lab] of series) {
    const active = s === st.source;
    cx.globalAlpha = active ? 1 : 0.4; cx.strokeStyle = col; cx.lineWidth = 2; cx.beginPath();
    for (let i = 0; i <= 160; i++) { const r = CH.r0 * (CH.r1 / CH.r0) ** (i / 160), y = Y(levelAt(s, r)); i ? cx.lineTo(X(r), y) : cx.moveTo(X(r), y); }
    cx.stroke();
    cx.fillStyle = '#f1f3fc'; cx.textAlign = 'left'; cx.fillText(lab.split(' · ')[0], X(CH.r1) + 8, Y(levelAt(s, CH.r1)) - (w >= 560 ? 7 : 0));
    if (w >= 560) cx.fillStyle = '#a1acc3', cx.fillText(lab.split(' · ')[1], X(CH.r1) + 8, Y(levelAt(s, CH.r1)) + 7);
    cx.globalAlpha = 1;
  }
  // memorias y sonómetro
  for (const [k, m] of [['A', st.memA], ['B', st.memB]]) if (m) {
    const px = X(m.r), py = Y(levelAt(m.source, m.r));
    cx.strokeStyle = '#f1f3fc'; cx.lineWidth = 2; cx.fillStyle = '#141f2e'; cx.beginPath(); cx.arc(px, py, 6, 0, 7); cx.fill(); cx.stroke();
    cx.fillStyle = '#f1f3fc'; cx.textAlign = 'center'; cx.fillText(k, px, py - 14);
  }
  const r = meterR(), px = X(Math.min(r, CH.r1)), py = Y(levelAt(st.source, r));
  cx.setLineDash([3, 4]); cx.strokeStyle = '#b4bfd2aa'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(px, CH.padT); cx.lineTo(px, h - CH.padB); cx.stroke(); cx.setLineDash([]);
  cx.fillStyle = st.source === 'point' ? '#338ced' : '#e76624'; cx.strokeStyle = '#141f2e'; cx.lineWidth = 2; cx.beginPath(); cx.arc(px, py, 5, 0, 7); cx.fill(); cx.stroke();
  // cruz de lectura (hover)
  if (hoverR) {
    const hx = X(hoverR); cx.strokeStyle = '#f1f3fc55'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(hx, CH.padT); cx.lineTo(hx, h - CH.padB); cx.stroke();
    for (const [s, col] of series) { cx.fillStyle = col; cx.beginPath(); cx.arc(hx, Y(levelAt(s, hoverR)), 4, 0, 7); cx.fill(); }
  }
}
cv.addEventListener('pointermove', e => {
  const {R, X, w} = chartGeom(), rect = cv.getBoundingClientRect(), x = e.clientX - rect.left;
  if (x < CH.padL || x > w - CH.padR) { hoverR = null; tip.hidden = true; drawChart(); return; }
  hoverR = R(x);
  tip.innerHTML = 'r = ' + fmt(hoverR) + ' m<br>puntual ' + fmt(levelAt('point', hoverR)) + ' dB<br>lineal ' + fmt(levelAt('line', hoverR)) + ' dB';
  tip.hidden = false; tip.style.left = Math.min(x + 12, w - 150) + 'px'; tip.style.top = '8px';
  drawChart();
});
cv.addEventListener('pointerleave', () => { hoverR = null; tip.hidden = true; drawChart(); });

// ---------- Bucle: solo se dibuja cuando algo cambia o hay frentes en marcha ----------
function resize() {
  if (has3D) { const w = host.clientWidth, h = host.clientHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); needs = true; }
  drawChart();
}
window.addEventListener('resize', resize);
const t0 = performance.now();
function loop(now) {
  requestAnimationFrame(loop);
  if (!has3D) return;
  if (tween) {
    const k = Math.min(1, (now - tween.t0) / 650), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
    camera.position.lerpVectors(tween.p0, tween.p1, e); controls.target.lerpVectors(tween.q0, tween.q1, e);
    if (k === 1) tween = null; needs = true;
  }
  controls.update();
  if (st.fronts && !document.hidden) { updateFronts((now - t0) / 1000); needs = true; }
  else if (needs) updateFronts(0);
  if (needs) { renderer.render(scene, camera); needs = false; }
}

// Para las capturas automáticas: congela la animación en un instante concreto.
window.PG = {st, setView, setMeter, saveMem, freeze(t) { updateFronts(t); needs = true; }, render() { if (has3D) renderer.render(scene, camera); }};

setView('persp', true); applyExp(); applySource(); setMeter(st.meter.x, st.meter.z); resize();
requestAnimationFrame(loop);
