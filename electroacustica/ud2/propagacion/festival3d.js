/* SoundLab · UD2 · Propagación · Festival en 3D (Claude)
   Escena con el kit común (../comun3d/kit3d.js), sonómetro, memorias A/B, mapa de nivel y gráfica.
   Toda la física sale de fisica.js (GPT): levelAtDistance (igual nivel a 10 m) e
   intensityAt + intensityToLevelDb (igual potencia). En campo libre el nivel de intensidad y el de
   presión coinciden en la práctica (diap. 175, EJ. 32). Audio: pendiente. */
import {T, crearVisor, terreno, escenario, mat, caja, Tubos, lineArray, cajaPuntual, carpaControl, publico, sonometro, letra, crearFrentes} from '../comun3d/kit3d.js';
import {levelAtDistance, intensityAt, intensityToLevelDb} from './fisica.js';
import {montarEjercicios} from './ejercicios-ui.js';

// ---------- Modelo (solo datos; las fórmulas están en fisica.js) ----------
const M = {refLevel: 100, refDist: 10, powerW: 10, lineL: 6, rMin: 1, lMin: 75, lMax: 120};
const FIELD = {x0: -2, x1: 120, z0: -50, z1: 50};
const SRC = {x: -0.3, z: 0};
const st = {source: 'point', exp: 'nivel', meter: {x: 25, z: 7}, memA: null, memB: null, fronts: true, mapa: true, view: 'persp'};
const NOMBRE = {point: 'puntual', line: 'lineal ideal'};

const rOf = (x, z) => Math.hypot(x - SRC.x, z - SRC.z);
function levelAt(source, r) {
  r = Math.max(M.rMin, r);
  if (st.exp === 'nivel') return levelAtDistance(source, M.refLevel, M.refDist, r);
  return intensityToLevelDb(intensityAt(source, M.powerW, r, M.lineL));
}
const fmt = (v, d = 1) => v.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d});
const $ = id => document.getElementById(id);

// ---------- Escala de color fija (un solo tono, azul OKLCH h = 250, L 0,20 → 0,92) ----------
const RAMP = ['#03172c', '#042d50', '#0b4475', '#1c5d98', '#3578b8', '#5594d2', '#79b0e7', '#a2ccf8', '#cce8ff'];
const RAMP_RGB = RAMP.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
function rampColor(L) {
  const t = Math.min(1, Math.max(0, (L - M.lMin) / (M.lMax - M.lMin))) * (RAMP.length - 1);
  const i = Math.min(RAMP.length - 2, Math.floor(t)), f = t - i, a = RAMP_RGB[i], b = RAMP_RGB[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

// ---------- Escena ----------
const host = $('pgCanvas');
const v = crearVisor(host);
const has3D = !!v;
const S = {};
if (has3D) {
  terreno(v);
  // Acabado propio de un gran festival: escenario ancho, tarima negra y césped continuo.
  // Se conserva x=0 como frente de escenario y no se añaden fuentes acústicas.
  const esc = escenario(v, {x: -7, ancho: 26, fondo: 14, altoCubierta: 15});
  const blackDeck = mat('#191b1d', 0.94, 0.02);
  // Los dos primeros objetos del kit son el cuerpo y el tablero de la tarima.
  for (const deck of esc.grupo.children.slice(0, 2)) {
    if (deck.isMesh) deck.material = blackDeck;
  }
  // Faldón frontal de escenario y divisiones discretas de los módulos de tarima.
  caja(0.06, esc.altoTarima, 26.1, mat('#111316', 0.97), 0.13, esc.altoTarima/2, 0, esc.grupo);
  const tr = new Tubos(0.025, '#7b8289');
  // Valla de seguridad delante del escenario: no representa una fuente ni un obstáculo acústico.
  tr.seg([3,0.12,-14],[3,0.12,14]).seg([3,1.1,-14],[3,1.1,14]);
  for(let z=-14;z<=14;z+=2) tr.seg([3,0,z],[3,1.1,z]);
  tr.construir(esc.grupo);
  // Iluminación escénica y equipos de producción, puramente visuales.
  const fixture = mat('#202329', 0.8), lens = mat('#c4c6bf', 0.35);
  for(let z=-11;z<=11;z+=2.2){
    caja(0.48,0.5,0.54,fixture,-0.5,14.25,z,esc.grupo);
    caja(0.06,0.28,0.32,lens,-0.23,14.25,z,esc.grupo);
  }
  for(const z of [-11.4,11.4]) {
    caja(1.05,0.82,1.25,fixture,-8,esc.altoTarima+0.41,z,esc.grupo);
    caja(1.05,0.06,1.25,mat('#686b6d',0.5,0.35),-8,esc.altoTarima+0.84,z,esc.grupo);
  }
  S.linea = lineArray(); S.linea.position.set(esc.colgado[0], esc.colgado[1], 0); v.scene.add(S.linea);
  S.lineaCentro = esc.colgado[1] - S.linea.userData.longitud / 2;
  S.puntual = cajaPuntual(); S.puntual.position.set(-0.7, esc.altoTarima, 0); v.scene.add(S.puntual);
  S.puntualCentro = esc.altoTarima + S.puntual.userData.centro;
  carpaControl(v, 34, 0);
  const narrow = Math.min(window.innerWidth,window.innerHeight) < 600;
  // Densidad alta en pista, menor hacia el fondo; una cuadrícula con separación mínima
  // evita que las figuras se superpongan. Sigue usando solo dos InstancedMesh del kit.
  const occupied = new Map(), spacing = 0.56;
  const crowd = publico(v, {n: narrow ? 2200 : 4400, dentro: (a, b) => {
    const x = 5 + Math.pow(a(), 1.5) * 95;
    const z = (b() * 2 - 1) * Math.min(46, 15 + x * 0.48);
    if (Math.abs(x - 34) < 4.8 && Math.abs(z) < 4.8) return null;
    if (Math.abs(z) < 1.3 && x > 15 && x < 34) return null;
    if (Math.abs(x - 25) < 0.8 || Math.abs(x - 63) < 1) return null;
    const ix = Math.floor(x/spacing), iz = Math.floor(z/spacing);
    for(let i=ix-1;i<=ix+1;i++)for(let j=iz-1;j<=iz+1;j++){
      const q=occupied.get(i+','+j);
      if(q && Math.hypot(q[0]-x,q[1]-z)<spacing)return null;
    }
    const key=ix+','+iz;
    if(occupied.has(key))return null;
    occupied.set(key,[x,z]);return [x,z];
  }});
  // Evitar miles de sombras individuales: el césped y el escenario conservan las suyas.
  crowd.cuerpo.castShadow = false; crowd.cabeza.castShadow = false;
  buildMap();
  S.meter = sonometro(); v.scene.add(S.meter.grupo);
  S.pins = {}; for (const k of ['A', 'B']) {
    const g = new T.Group(), poste = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 2.4), new T.MeshStandardMaterial({color: '#e8e4d8', roughness: 0.6}));
    poste.position.y = 1.2; g.add(poste); const s = letra(k); s.position.y = 2.7; g.add(s); g.visible = false; v.scene.add(g); S.pins[k] = g;
  }
  S.fr = crearFrentes(v);
  v.definirVistas({
    persp: {pos: [100, 46, 72], tgt: [39, 3, 0]},
    planta: {pos: [55, 170, 0.01], tgt: [55, 0, 0]},
    corte: {pos: [24, 8, 58], tgt: [24, 6.5, 0]},
  });
  v.hooks.push(ahora => { if (!st.fronts) return false; updateFronts((ahora - t0) / 1000); return true; });
} else {
  $('pgNoGL').hidden = false;
}
const t0 = performance.now();

function buildMap() {
  const W = FIELD.x1 - FIELD.x0, D = FIELD.z1 - FIELD.z0, cv = document.createElement('canvas'); cv.width = 732; cv.height = 600;
  S.map = {cv, ctx: cv.getContext('2d'), tex: new T.CanvasTexture(cv)};
  S.map.tex.colorSpace = T.SRGBColorSpace; S.map.tex.anisotropy = v.renderer.capabilities.getMaxAnisotropy();
  const m = new T.MeshBasicMaterial({map: S.map.tex, toneMapped: false, transparent: true, opacity: 0.38, depthWrite: false});
  const plane = new T.Mesh(new T.PlaneGeometry(W, D), m);
  plane.rotation.x = -Math.PI / 2; plane.position.set((FIELD.x0 + FIELD.x1) / 2, 0.03, (FIELD.z0 + FIELD.z1) / 2); plane.renderOrder = 1;
  v.scene.add(plane); S.map.mesh = plane;
}
function paintGround() {
  if (!has3D) return;
  const {cv, ctx} = S.map, w = cv.width, h = cv.height, img = ctx.createImageData(w, h), d = img.data;
  const sx = (FIELD.x1 - FIELD.x0) / w, sz = (FIELD.z1 - FIELD.z0) / h, band = new Int16Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = FIELD.x0 + (i + 0.5) * sx, z = FIELD.z0 + (j + 0.5) * sz, L = levelAt(st.source, rOf(x, z)), k = j * w + i, c = rampColor(L);
    band[k] = Math.floor(L / 3); d[k * 4] = c[0]; d[k * 4 + 1] = c[1]; d[k * 4 + 2] = c[2]; d[k * 4 + 3] = 255;
  }
  // Isolíneas cada 3 dB en blanco cálido, fijas: no se confunden con los frentes (cian, en movimiento)
  for (let j = 0; j < h - 1; j++) for (let i = 0; i < w - 1; i++) {
    const k = j * w + i;
    if (band[k] !== band[k + 1] || band[k] !== band[k + w]) {
      const a = Math.max(band[k], band[k + 1], band[k + w]) % 4 === 0 ? 0.85 : 0.58;
      d[k * 4] = d[k * 4] * (1 - a) + 246 * a; d[k * 4 + 1] = d[k * 4 + 1] * (1 - a) + 236 * a; d[k * 4 + 2] = d[k * 4 + 2] * (1 - a) + 214 * a;
    }
  }
  ctx.putImageData(img, 0, 0); S.map.tex.needsUpdate = true; v.pedir();
}

const FRONT = {speed: 22, rMax: 100};   // m/s de la animación: mucho más lento que 340 m/s, a propósito
function updateFronts(t) {
  const point = st.source === 'point';
  for (let i = 0; i < S.fr.n; i++) {
    const r = ((t * FRONT.speed / FRONT.rMax + S.fr.fase(i)) % 1) * FRONT.rMax + 1.5;
    // La opacidad sigue a la intensidad relativa: 1/r² en la esfera, 1/r en el cilindro (a 10 m vale la base)
    const rel = point ? (10 / r) ** 2 : 10 / r;
    S.fr.poner(i, {tipo: point ? 'esfera' : 'cilindro', centro: [SRC.x, point ? S.puntualCentro : S.lineaCentro, SRC.z], largo: M.lineL,
      r, opacidad: Math.min(0.8, 0.32 * rel), visible: st.fronts});
  }
}

// ---------- Sonómetro: arrastre en la escena ----------
const floor = new T.Plane(new T.Vector3(0, 1, 0), 0), hitP = new T.Vector3();
let drag = false, downAt = null;
function moveMeterToRay(ray) {
  if (!ray.ray.intersectPlane(floor, hitP)) return;
  setMeter(Math.min(FIELD.x1 - 2, Math.max(SRC.x + 1, hitP.x)), Math.min(FIELD.z1 - 2, Math.max(FIELD.z0 + 2, hitP.z)));
}
if (has3D) {
  const el = v.renderer.domElement;
  el.addEventListener('pointerdown', e => {
    downAt = {x: e.clientX, y: e.clientY};
    if (v.rayo(e).intersectObject(S.meter.zona).length) { drag = true; v.controls.enabled = false; host.classList.add('dragging'); el.setPointerCapture(e.pointerId); }
  });
  el.addEventListener('pointermove', e => { if (drag) moveMeterToRay(v.rayo(e)); });
  el.addEventListener('pointerup', e => {
    if (drag) { drag = false; v.controls.enabled = true; host.classList.remove('dragging'); return; }
    if (downAt && Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) < 5) moveMeterToRay(v.rayo(e));   // toque corto: llevar el sonómetro ahí
    downAt = null;
  });
}

function setMeter(x, z) {
  st.meter = {x, z};
  if (has3D) { S.meter.grupo.position.set(x, 0, z); S.meter.cabeza.rotation.y = -Math.atan2(z - SRC.z, x - SRC.x); v.pedir(); }
  updateReadout();
}
function meterR() { return Math.max(M.rMin, rOf(st.meter.x, st.meter.z)); }
function updateReadout() {
  const r = meterR(), L = levelAt(st.source, r);
  $('pgMeterL').textContent = fmt(L);
  $('pgMeterR').textContent = 'r = ' + fmt(r) + ' m';
  if (has3D) { S.meter.tag.userData.pintar(fmt(L) + ' dB'); v.pedir(); }
  const slider = $('pgDist'); if (document.activeElement !== slider) slider.value = Math.min(110, r).toFixed(1);
  renderMem(); drawChart();
}
function memText(k, m) {
  if (!m) return k + ': sin medida';
  return k + ': ' + fmt(levelAt(m.source, m.r)) + ' dB a ' + fmt(m.r) + ' m (' + NOMBRE[m.source] + ')';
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
  if (has3D) { S.pins[k].visible = true; S.pins[k].position.set(m.x, 0, m.z); v.pedir(); }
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
function setView(name, inst) {
  st.view = name; for (const b of $('pgViews').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === name);
  if (has3D) v.vista(name, inst);
}
seg('pgSource', 's', x => { st.source = x; applySource(); });
seg('pgExp', 'e', x => { st.exp = x; applyExp(); });
seg('pgViews', 'v', x => setView(x));
$('pgFronts').addEventListener('change', e => { st.fronts = e.target.checked; if (has3D && !st.fronts) { updateFronts(0); v.pedir(); } });
$('pgMap').addEventListener('change', e => { st.mapa = e.target.checked; if (has3D) { S.map.mesh.visible = st.mapa; v.pedir(); } $('pgLegend').hidden = !st.mapa; });
$('pgSaveA').addEventListener('click', () => saveMem('A'));
$('pgSaveB').addEventListener('click', () => saveMem('B'));
$('pgDist').addEventListener('input', e => {
  const r = +e.target.value, a = Math.atan2(st.meter.z - SRC.z, st.meter.x - SRC.x);
  setMeter(SRC.x + r * Math.cos(a), SRC.z + r * Math.sin(a));
});
function applySource() {
  if (has3D) { S.puntual.visible = st.source === 'point'; S.linea.visible = st.source === 'line'; paintGround(); }
  $('pgLineWarn').hidden = st.source !== 'line';
  updateReadout();
}
function applyExp() {
  $('pgExpNote').textContent = st.exp === 'nivel'
    ? 'Las dos fuentes dan ' + M.refLevel + ' dB SPL a ' + M.refDist + ' m (como en la diapositiva 57 y el EJ. 15).'
    : 'Las dos emiten ' + fmt(M.powerW, 0) + ' W acústicos; la lineal ideal mide L = ' + fmt(M.lineL, 0) + ' m (como en el EJ. 14).';
  paintGround(); updateReadout();
}
(function legend() {
  $('pgLegendBar').style.background = 'linear-gradient(90deg,' + RAMP.join(',') + ')';
  let h = ''; for (let L = 80; L <= 120; L += 10) h += '<span style="left:' + ((L - M.lMin) / (M.lMax - M.lMin) * 100) + '%">' + L + '</span>';
  $('pgLegendTicks').innerHTML = h;
  $('pgChartLegend').innerHTML = '<span><i style="background:var(--s-point)"></i>Puntual</span><span><i style="background:var(--s-line)"></i>Lineal ideal</span>';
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
  const series = [['point', '#338ced', 'Puntual · −6 dB al doblar'], ['line', '#e76624', 'Lineal ideal · −3 dB al doblar']];
  for (const [s, col, lab] of series) {
    const active = s === st.source;
    cx.globalAlpha = active ? 1 : 0.75; cx.strokeStyle = col; cx.lineWidth = active ? 2.5 : 2; cx.setLineDash(active ? [] : [6, 4]); cx.beginPath();
    for (let i = 0; i <= 160; i++) { const r = CH.r0 * (CH.r1 / CH.r0) ** (i / 160), y = Y(levelAt(s, r)); i ? cx.lineTo(X(r), y) : cx.moveTo(X(r), y); }
    cx.stroke(); cx.setLineDash([]);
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
  tip.innerHTML = 'r = ' + fmt(hoverR) + ' m<br>puntual ' + fmt(levelAt('point', hoverR)) + ' dB<br>lineal ideal ' + fmt(levelAt('line', hoverR)) + ' dB';
  tip.hidden = false; tip.style.left = Math.min(x + 12, w - 150) + 'px'; tip.style.top = '8px';
  drawChart();
});
cv.addEventListener('pointerleave', () => { hoverR = null; tip.hidden = true; drawChart(); });


function resize() { if (has3D) v.ajustar(); drawChart(); }
window.addEventListener('resize', resize);

// Para las capturas automáticas: congela los frentes en un instante concreto.
window.PG = {st, setView, setMeter, saveMem, freeze(t) { st.fronts = true; updateFronts(t); v && v.pedir(); },
  cam(p, q) { v.camera.position.set(...p); v.controls.target.set(...q); v.controls.update(); v.pedir(); }};

resize(); setView('persp', true); applyExp(); applySource(); setMeter(st.meter.x, st.meter.z);
montarEjercicios($('pgEx'), 'prop');
