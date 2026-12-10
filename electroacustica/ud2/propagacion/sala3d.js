/* SoundLab · UD2 · Distancia crítica · Sala en 3D (Claude)
   Modelo de los apuntes (diap. 74–77): el directo baja 6 dB al doblar la distancia, el reverberante
   es igual en toda la sala, el total es su suma energética y la distancia crítica es donde se cruzan.
   Toda la física sale de fisica.js (GPT): roomAt, levelAtDistance, sumEnergyLevelsDb.
   Los niveles de cada sala son DATOS DIDÁCTICOS, no mediciones. Audio: pendiente. */
import {T, crearVisor, caja, mat, Tubos, cajaPuntual, sonometro, etiqueta} from '../comun3d/kit3d.js';
import {roomAt} from './fisica.js';
import {montarEjercicios} from './ejercicios-ui.js';

// ---------- Datos didácticos (Sergio decide los definitivos) ----------
// directo1m: nivel del directo a 1 m con el altavoz omnidireccional y el volumen en 0 dB.
// rev: nivel reverberante (igual en toda la sala). tr: tiempo de reverberación orientativo (solo informativo).
const SALA = {nombre: 'Aula', ancho: 9, fondo: 7, alto: 3, directo1m: 80,
  tratamientos: {
    sin: {nombre: 'Sin tratar', rev: 80, tr: 1.2},
    cortinas: {nombre: 'Con cortinas', rev: 76, tr: 0.9},
    tratada: {nombre: 'Tratada', rev: 71, tr: 0.5},
  }};
const DIRECTIVIDAD = {omni: {nombre: 'Omnidireccional', db: 0}, directivo: {nombre: 'Directivo', db: 6}};
const SRC = {x: 0.9, z: 0, y: 1.45};
const st = {trat: 'sin', dir: 'omni', ganancia: 0, oyente: {x: 4.5, z: 1.2}, mapa: true};

const fmt = (v, d = 1) => v.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d});
const $ = id => document.getElementById(id);
const rOf = (x, z) => Math.max(0.3, Math.hypot(x - SRC.x, z - SRC.z));
function datos(r) {
  const t = SALA.tratamientos[st.trat];
  return roomAt({directAt1mDb: SALA.directo1m + DIRECTIVIDAD[st.dir].db + st.ganancia, reverberantLevelDb: t.rev + st.ganancia, distanceM: r});
}

// ---------- Escena ----------
const host = $('pgCanvas');
const v = crearVisor(host, {fondo: '#10161d', niebla: [60, 140]});
const has3D = !!v;
const S = {};
const W = SALA.ancho, D = SALA.fondo, H = SALA.alto;

function pared(w, h, m, pos, rotY) {          // plano que mira hacia dentro: desde fuera no se ve y deja ver el interior
  const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(...pos); o.rotation.y = rotY; o.receiveShadow = true; v.scene.add(o); return o;
}
if (has3D) {
  const yeso = new T.MeshStandardMaterial({color: '#cfc8bb', roughness: 0.95});
  const suelo = new T.Mesh(new T.PlaneGeometry(W, D), new T.MeshStandardMaterial({color: '#7d776c', roughness: 0.85}));
  suelo.rotation.x = -Math.PI / 2; suelo.position.set(W / 2, 0, 0); suelo.receiveShadow = true; v.scene.add(suelo);
  pared(D, H, yeso, [0, H / 2, 0], Math.PI / 2);                 // frontal (pizarra)
  pared(D, H, yeso, [W, H / 2, 0], -Math.PI / 2);                // fondo
  pared(W, H, yeso, [W / 2, H / 2, -D / 2], 0);                  // ventanas
  pared(W, H, yeso, [W / 2, H / 2, D / 2], Math.PI);             // pasillo
  const techo = new T.Mesh(new T.PlaneGeometry(W, D), new T.MeshStandardMaterial({color: '#e4e0d8', roughness: 1}));
  techo.rotation.x = Math.PI / 2; techo.position.set(W / 2, H, 0); v.scene.add(techo);
  const base = new T.Mesh(new T.BoxGeometry(W + 0.4, 0.3, D + 0.4), mat('#2a2f36', 1)); base.position.set(W / 2, -0.16, 0); v.scene.add(base);

  // Pizarra, mesa del profesor, ventanas y pupitres
  caja(0.05, 1.2, 3.6, mat('#29413a', 0.6), 0.03, 1.6, 0.6, v.scene);
  caja(0.8, 0.75, 1.6, mat('#7a6048', 0.7), 1.7, 0.375, -1.8, v.scene);
  for (let i = 0; i < 3; i++) {
    const vid = new T.Mesh(new T.PlaneGeometry(1.8, 1.4), new T.MeshStandardMaterial({color: '#bcd6ea', emissive: '#7da3c2', emissiveIntensity: 0.6, roughness: 0.2}));
    vid.position.set(2.2 + i * 2.6, 1.75, -D / 2 + 0.01); v.scene.add(vid);
  }
  const mesas = new T.InstancedMesh(new T.BoxGeometry(0.55, 0.05, 1.2), mat('#a58a68', 0.7), 30);
  const sillas = new T.InstancedMesh(new T.BoxGeometry(0.42, 0.45, 0.42), mat('#3d4a5a', 0.8), 60);
  const o = new T.Object3D(); let km = 0, ks = 0;
  for (let f = 0; f < 5; f++) for (let c = 0; c < 3; c++) {
    const x = 3.1 + f * 1.15, z = -2.2 + c * 2.1;
    if (km < 30) { o.position.set(x, 0.74, z); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); o.updateMatrix(); mesas.setMatrixAt(km++, o.matrix); }
    for (const dz of [-0.3, 0.3]) { o.position.set(x + 0.45, 0.23, z + dz); o.updateMatrix(); sillas.setMatrixAt(ks++, o.matrix); }
  }
  mesas.count = km; sillas.count = ks; mesas.castShadow = sillas.castShadow = true; v.scene.add(mesas, sillas);
  const patas = new Tubos(0.018, '#6b737d');
  for (let f = 0; f < 5; f++) for (let c = 0; c < 3; c++) { const x = 3.1 + f * 1.15, z = -2.2 + c * 2.1;
    for (const a of [-0.22, 0.22]) for (const b of [-0.55, 0.55]) patas.seg([x + a, 0, z + b], [x + a, 0.72, z + b]); }
  patas.construir(v.scene);

  // Acondicionamiento: cortinas y paneles absorbentes (solo visual; el nivel lo dan los datos de la sala).
  // Son planos de una cara que miran hacia dentro, como las paredes: desde fuera desaparecen con su pared.
  const plano = (w, h, m, pos, rot, padre) => { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(...pos); o.rotation.set(...rot); padre.add(o); return o; };
  S.cortinas = new T.Group();
  const tela = new T.MeshStandardMaterial({color: '#6d3a3d', roughness: 0.98}), tela2 = new T.MeshStandardMaterial({color: '#5a2f32', roughness: 0.98});
  for (let i = 0; i < 64; i++) plano(0.14, 2.5, i % 2 ? tela : tela2, [0.55 + i * 0.13, 1.4, -D / 2 + 0.1 + (i % 2) * 0.05], [0, 0, 0], S.cortinas);
  for (let i = 0; i < 52; i++) plano(0.14, 2.5, i % 2 ? tela : tela2, [W - 0.1 - (i % 2) * 0.05, 1.4, -D / 2 + 0.2 + i * 0.13], [0, -Math.PI / 2, 0], S.cortinas);
  v.scene.add(S.cortinas);
  S.paneles = new T.Group();
  const panel = new T.MeshStandardMaterial({color: '#4b5f6e', roughness: 1});
  for (let i = 0; i < 4; i++) plano(1.4, 1.1, panel, [1.6 + i * 2, 1.7, D / 2 - 0.05], [0, Math.PI, 0], S.paneles);       // pared del pasillo
  for (const x of [0.75, 3.5, 6.1, 8.65]) plano(0.6, 2.2, panel, [x, 1.5, -D / 2 + 0.03], [0, 0, 0], S.paneles);            // entre ventanas
  plano(W - 0.4, 0.75, panel, [W / 2, 0.55, -D / 2 + 0.03], [0, 0, 0], S.paneles);                                          // zócalo bajo las ventanas
  for (const z of [-2.6, 3.0]) plano(1.2, 1.6, panel, [0.03, 1.6, z], [0, Math.PI / 2, 0], S.paneles);                         // a los lados de la pizarra
  for (let i = 0; i < 3; i++) plano(1.6, 1.1, panel, [W - 0.05, 1.7, -2.2 + i * 2.2], [0, -Math.PI / 2, 0], S.paneles);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) plano(1.6, 1.6, panel, [2.6 + i * 2.2, H - 0.3, -1.4 + j * 2.8], [Math.PI / 2, 0, 0], S.paneles);
  v.scene.add(S.paneles);

  // Fuente: caja en pie que siempre apunta al oyente
  S.fuente = cajaPuntual(); S.fuente.scale.setScalar(0.62); S.fuente.position.set(SRC.x, 0, SRC.z); v.scene.add(S.fuente);
  // Oyente: el sonómetro amarillo del kit
  S.oy = sonometro(); S.oy.grupo.scale.setScalar(0.7); v.scene.add(S.oy.grupo);
  // Círculo de la distancia crítica y su etiqueta
  const pts = []; for (let i = 0; i <= 128; i++) { const a = i / 128 * 6.2832; pts.push(new T.Vector3(Math.cos(a), 0, Math.sin(a))); }
  S.dc = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineDashedMaterial({color: '#f6ecd6', dashSize: 0.05, gapSize: 0.035, toneMapped: false}));
  S.dc.computeLineDistances(); S.dc.position.set(SRC.x, 0.04, SRC.z); v.scene.add(S.dc);
  S.dcTag = etiqueta({escala: 0.1}); v.scene.add(S.dcTag);
  buildMap();
  v.definirVistas({
    persp: {pos: [11.5, 8.5, 9.5], tgt: [4.2, 0.6, 0]},
    planta: {pos: [W / 2, 15, 0.01], tgt: [W / 2, 0, 0]},
    corte: {pos: [W / 2, 1.6, 12], tgt: [W / 2, 1.3, 0]},
  });
  v.controls.minDistance = 2; v.controls.maxDistance = 40; v.alejarMovil = 0.45;
} else {
  $('pgNoGL').hidden = false;
}

// ---------- Suelo: quién manda (directo − reverberante), escala divergente fija ±12 dB ----------
// Azul = manda el directo · gris neutro en la distancia crítica · naranja = manda la sala
const DIV = {fri: ['#1b4f8c', '#2f6bb2', '#5b8fcf', '#97b6dd'], neutro: '#3a3d42', cal: ['#e8b48c', '#d98a55', '#c0652e', '#8f4620'], rango: 12};
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const RAMPA = [...DIV.fri, DIV.neutro, ...DIV.cal].map(hex);
function divColor(dr) {    // dr > 0: manda el directo
  const t = (1 - Math.max(-1, Math.min(1, dr / DIV.rango))) / 2 * (RAMPA.length - 1);
  const i = Math.min(RAMPA.length - 2, Math.floor(t)), f = t - i, a = RAMPA[i], b = RAMPA[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
function buildMap() {
  const cv = document.createElement('canvas'); cv.width = 360; cv.height = 280;
  S.map = {cv, ctx: cv.getContext('2d'), tex: new T.CanvasTexture(cv)}; S.map.tex.colorSpace = T.SRGBColorSpace;
  const m = new T.MeshBasicMaterial({map: S.map.tex, toneMapped: false, transparent: true, opacity: 0.8, depthWrite: false});
  const p = new T.Mesh(new T.PlaneGeometry(W, D), m); p.rotation.x = -Math.PI / 2; p.position.set(W / 2, 0.02, 0); p.renderOrder = 1; v.scene.add(p); S.map.mesh = p;
}
function paintMap() {
  if (!has3D) return;
  const {cv, ctx} = S.map, w = cv.width, h = cv.height, img = ctx.createImageData(w, h), d = img.data;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = (i + 0.5) / w * W, z = -D / 2 + (j + 0.5) / h * D, q = datos(rOf(x, z)), c = divColor(q.directLevelDb - q.reverberantLevelDb), k = (j * w + i) * 4;
    d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = 255;
  }
  ctx.putImageData(img, 0, 0); S.map.tex.needsUpdate = true; v.pedir();
}

// ---------- Oyente: arrastre ----------
const floor = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3();
let drag = false, down = null;
function aRayo(ray) { if (!ray.ray.intersectPlane(floor, hit)) return; setOyente(Math.min(W - 0.3, Math.max(SRC.x + 0.3, hit.x)), Math.min(D / 2 - 0.3, Math.max(-D / 2 + 0.3, hit.z))); }
if (has3D) {
  const el = v.renderer.domElement;
  el.addEventListener('pointerdown', e => { down = {x: e.clientX, y: e.clientY}; if (v.rayo(e).intersectObject(S.oy.zona).length) { drag = true; v.controls.enabled = false; host.classList.add('dragging'); el.setPointerCapture(e.pointerId); } });
  el.addEventListener('pointermove', e => { if (drag) aRayo(v.rayo(e)); });
  el.addEventListener('pointerup', e => { if (drag) { drag = false; v.controls.enabled = true; host.classList.remove('dragging'); return; } if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 5) aRayo(v.rayo(e)); down = null; });
}
function setOyente(x, z) {
  st.oyente = {x, z};
  if (has3D) {
    S.oy.grupo.position.set(x, 0, z);
    S.fuente.rotation.y = -Math.atan2(z - SRC.z, x - SRC.x);       // el altavoz apunta al oyente
    v.pedir();
  }
  actualizar();
}

// ---------- Lectura, círculo y gráfica ----------
function actualizar() {
  const r = rOf(st.oyente.x, st.oyente.z), q = datos(r), dr = q.directLevelDb - q.reverberantLevelDb, t = SALA.tratamientos[st.trat];
  $('pgMeterL').textContent = fmt(q.totalLevelDb);
  $('pgMeterR').textContent = 'r = ' + fmt(r, 2) + ' m';
  $('dcDir').textContent = fmt(q.directLevelDb) + ' dB';
  $('dcRev').textContent = fmt(q.reverberantLevelDb) + ' dB';
  $('dcDc').textContent = fmt(q.criticalDistanceM, 2) + ' m';
  $('dcTr').textContent = fmt(t.tr, 1) + ' s';
  $('dcQuien').textContent = Math.abs(dr) < 0.5 ? 'Estás en la distancia crítica: directo y sala igualados (+3 dB en el total).'
    : dr > 0 ? 'Dentro de la distancia crítica: manda el directo (' + fmt(dr) + ' dB por encima).'
    : 'Fuera de la distancia crítica: manda la sala (directo ' + fmt(-dr) + ' dB por debajo).';
  const slider = $('pgDist'); if (document.activeElement !== slider) slider.value = Math.min(8, r).toFixed(2);
  if (has3D) {
    const dc = q.criticalDistanceM; S.dc.scale.set(dc, 1, dc); S.dc.computeLineDistances();
    const a = Math.atan2(st.oyente.z - SRC.z, st.oyente.x - SRC.x) + 0.6;
    S.dcTag.position.set(SRC.x + Math.cos(a) * dc, 0.1, SRC.z + Math.sin(a) * dc);
    S.dcTag.userData.pintar('Dc ' + fmt(dc, 2) + ' m', {borde: '#f6ecd6', tinta: '#f6ecd6'});
    S.oy.tag.userData.pintar(fmt(q.totalLevelDb) + ' dB');
    v.pedir();
  }
  dibujar();
}

const cv = $('pgChart'), cx = cv.getContext('2d'), tip = $('pgTip');
const CH = {r0: 0.25, r1: 10, l0: 55, l1: 110, padL: 46, padR: 130, padT: 14, padB: 34};
const COL = {dir: '#338ced', rev: '#e76624', tot: '#00a888'};
let hoverR = null;
function geom() {
  const w = cv.clientWidth, h = cv.clientHeight, L = Math.log10(CH.r1 / CH.r0);
  return {w, h, X: r => CH.padL + Math.log10(r / CH.r0) / L * (w - CH.padL - CH.padR), Y: l => CH.padT + (1 - (l - CH.l0) / (CH.l1 - CH.l0)) * (h - CH.padT - CH.padB),
    R: px => CH.r0 * 10 ** ((px - CH.padL) / (w - CH.padL - CH.padR) * L)};
}
function dibujar() {
  const dpr = window.devicePixelRatio || 1, w = cv.clientWidth, h = cv.clientHeight;
  CH.padR = w < 560 ? 96 : 130;
  if (cv.width !== Math.round(w * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
  cx.setTransform(dpr, 0, 0, dpr, 0, 0); cx.clearRect(0, 0, w, h);
  const {X, Y} = geom(); cx.font = '11px JetBrains Mono, monospace'; cx.textBaseline = 'middle';
  cx.save(); cx.beginPath(); cx.rect(CH.padL, CH.padT, w - CH.padL - CH.padR, h - CH.padT - CH.padB);
  for (let l = 60; l <= 110; l += 10) { cx.strokeStyle = '#2c354880'; cx.beginPath(); cx.moveTo(CH.padL, Y(l)); cx.lineTo(w - CH.padR, Y(l)); cx.stroke(); }
  for (const r of [0.25, 0.5, 1, 2, 4, 8]) { cx.strokeStyle = '#2c354880'; cx.beginPath(); cx.moveTo(X(r), CH.padT); cx.lineTo(X(r), h - CH.padB); cx.stroke(); }
  cx.restore();
  cx.fillStyle = '#a1acc3'; cx.textAlign = 'right'; for (let l = 60; l <= 110; l += 10) cx.fillText(l, CH.padL - 6, Y(l));
  cx.textAlign = 'center'; for (const r of (w < 560 ? [0.25, 1, 4] : [0.25, 0.5, 1, 2, 4, 8])) cx.fillText(fmt(r, r < 1 ? 2 : 0).replace(/,?0+$/, '') + ' m', X(r), h - CH.padB + 14);
  cx.save(); cx.translate(12, (h - CH.padB + CH.padT) / 2); cx.rotate(-Math.PI / 2); cx.fillText('dB SPL', 0, 0); cx.restore();
  // zona de la distancia crítica
  const dc = datos(1).criticalDistanceM, xdc = X(Math.min(CH.r1, Math.max(CH.r0, dc)));
  cx.setLineDash([4, 4]); cx.strokeStyle = '#f6ecd6aa'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(xdc, CH.padT); cx.lineTo(xdc, h - CH.padB); cx.stroke(); cx.setLineDash([]);
  cx.fillStyle = '#f6ecd6'; cx.textAlign = 'left'; cx.fillText('Dc = ' + fmt(dc, 2) + ' m', xdc + 6, CH.padT + 8);
  // curvas
  const curva = (fn, col, ancho, dash) => { cx.strokeStyle = col; cx.lineWidth = ancho; cx.setLineDash(dash || []); cx.beginPath();
    for (let i = 0; i <= 140; i++) { const r = CH.r0 * (CH.r1 / CH.r0) ** (i / 140), y = Math.max(CH.padT, Y(fn(datos(r)))); i ? cx.lineTo(X(r), y) : cx.moveTo(X(r), y); } cx.stroke(); cx.setLineDash([]); };
  curva(q => q.directLevelDb, COL.dir, 2);
  curva(q => q.reverberantLevelDb, COL.rev, 2);
  curva(q => q.totalLevelDb, COL.tot, 2.5);
  const fin = datos(CH.r1), etq = [['Total', COL.tot, fin.totalLevelDb], ['Reverberante', COL.rev, fin.reverberantLevelDb], ['Directo', COL.dir, fin.directLevelDb]];
  let lastY = -99; etq.sort((a, b) => a[2] - b[2]).reverse();
  for (const [t, c, l] of etq) { let y = Y(l); if (y - lastY < 13) y = lastY + 13; lastY = y; cx.fillStyle = c; cx.fillRect(X(CH.r1) + 6, y - 1, 8, 2); cx.fillStyle = '#f1f3fc'; cx.textAlign = 'left'; cx.fillText(t, X(CH.r1) + 18, y); }
  // oyente
  const r = rOf(st.oyente.x, st.oyente.z), q = datos(r), px = X(r);
  cx.setLineDash([3, 4]); cx.strokeStyle = '#b4bfd2aa'; cx.beginPath(); cx.moveTo(px, CH.padT); cx.lineTo(px, h - CH.padB); cx.stroke(); cx.setLineDash([]);
  for (const [l, c] of [[q.directLevelDb, COL.dir], [q.reverberantLevelDb, COL.rev], [q.totalLevelDb, COL.tot]]) { cx.fillStyle = c; cx.strokeStyle = '#141f2e'; cx.lineWidth = 2; cx.beginPath(); cx.arc(px, Y(l), 4.5, 0, 7); cx.fill(); cx.stroke(); }
  if (hoverR) { const hx = X(hoverR); cx.strokeStyle = '#f1f3fc55'; cx.lineWidth = 1; cx.beginPath(); cx.moveTo(hx, CH.padT); cx.lineTo(hx, h - CH.padB); cx.stroke(); }
}
cv.addEventListener('pointermove', e => {
  const {R, w} = geom(), x = e.clientX - cv.getBoundingClientRect().left;
  if (x < CH.padL || x > w - CH.padR) { hoverR = null; tip.hidden = true; dibujar(); return; }
  hoverR = R(x); const q = datos(hoverR);
  tip.innerHTML = 'r = ' + fmt(hoverR, 2) + ' m<br>directo ' + fmt(q.directLevelDb) + ' dB<br>reverberante ' + fmt(q.reverberantLevelDb) + ' dB<br>total ' + fmt(q.totalLevelDb) + ' dB';
  tip.hidden = false; tip.style.left = Math.min(x + 12, w - 170) + 'px'; tip.style.top = '8px'; dibujar();
});
cv.addEventListener('pointerleave', () => { hoverR = null; tip.hidden = true; dibujar(); });

// ---------- Controles ----------
function seg(id, attr, fn) { $(id).addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; for (const x of $(id).querySelectorAll('button')) x.setAttribute('aria-pressed', x === b); fn(b.dataset[attr]); }); }
function setView(n, inst) { for (const b of $('pgViews').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.v === n); if (has3D) v.vista(n, inst); }
function aplicarTrat() { if (has3D) { S.cortinas.visible = st.trat === 'cortinas'; S.paneles.visible = st.trat === 'tratada'; } paintMap(); actualizar(); }
seg('dcTrat', 't', x => { st.trat = x; aplicarTrat(); });
seg('dcDirSel', 'd', x => { st.dir = x; paintMap(); actualizar(); });
seg('pgViews', 'v', x => setView(x));
$('dcGain').addEventListener('input', e => { st.ganancia = +e.target.value; $('dcGainV').textContent = (st.ganancia > 0 ? '+' : st.ganancia < 0 ? '−' : '') + Math.abs(st.ganancia) + ' dB'; paintMap(); actualizar(); });
$('pgMap').addEventListener('change', e => { if (has3D) { S.map.mesh.visible = e.target.checked; v.pedir(); } $('pgLegend').hidden = !e.target.checked; });
$('pgDist').addEventListener('input', e => { const r = +e.target.value, a = Math.atan2(st.oyente.z - SRC.z, st.oyente.x - SRC.x); setOyente(SRC.x + r * Math.cos(a), SRC.z + r * Math.sin(a)); });
(function leyenda() {
  $('pgLegendBar').style.background = 'linear-gradient(90deg,' + [...DIV.fri, DIV.neutro, ...DIV.cal].join(',') + ')';
  $('pgLegendTicks').innerHTML = '<span style="left:0%;transform:none">+12</span><span style="left:50%">0</span><span style="left:100%;transform:translateX(-100%)">−12</span>';
  $('pgChartLegend').innerHTML = `<span><i style="background:${COL.dir}"></i>Directo</span><span><i style="background:${COL.rev}"></i>Reverberante</span><span><i style="background:${COL.tot}"></i>Total</span>`;
})();
window.addEventListener('resize', () => { if (has3D) v.ajustar(); dibujar(); });
window.PG = {st, setView, setOyente, cam(p, q) { v.camera.position.set(...p); v.controls.target.set(...q); v.controls.update(); v.pedir(); }};

montarEjercicios($('dcEx'), 'dc');
if (has3D) { v.ajustar(); setView('persp', true); }
aplicarTrat(); setOyente(st.oyente.x, st.oyente.z);
