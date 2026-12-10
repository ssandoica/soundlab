/* SoundLab · UD2 · Distancia crítica · Sala de conferencias en 3D (Claude)
   Modelo de los apuntes (diap. 74–77): el directo baja 6 dB al doblar la distancia, el reverberante
   es igual en toda la sala, el total es su suma energética y la distancia crítica es donde se cruzan.
   Toda la física sale de fisica.js (GPT): roomAt, levelAtDistance, sumEnergyLevelsDb.
   Los niveles de cada acondicionamiento son DATOS DIDÁCTICOS, no mediciones. Audio: pendiente. */
import {T, crearVisor, caja, mat, matTex, Tubos, cajaPuntual, sonometro, etiqueta} from '../comun3d/kit3d.js';
import {roomAt} from './fisica.js';
import {montarEjercicios} from './ejercicios-ui.js';

// ---------- Datos didácticos (Sergio decide los definitivos) ----------
// directo1m: nivel del directo a 1 m con el altavoz omnidireccional y el volumen en 0 dB.
// rev: nivel reverberante (igual en toda la sala). tr: tiempo de reverberación orientativo (solo informativo).
const SALA = {nombre: 'Sala de conferencias', ancho: 14, fondo: 10, alto: 5, directo1m: 80,
  tratamientos: {
    sin: {nombre: 'Sin tratar', rev: 77, tr: 1.6},
    cortinas: {nombre: 'Con cortinas', rev: 73, tr: 1.1},
    tratada: {nombre: 'Tratada', rev: 69, tr: 0.6},
  }};
const DIRECTIVIDAD = {omni: {nombre: 'Omnidireccional', db: 0}, directivo: {nombre: 'Directivo', db: 6}};
const SRC = {x: 2.9, z: -3.4, y: 2.3};
const st = {trat: 'sin', dir: 'omni', ganancia: 0, oyente: {x: 8.5, z: 0.6}, mapa: true};

const fmt = (v, d = 1) => v.toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d});
const $ = id => document.getElementById(id);
const rOf = (x, z) => Math.max(0.3, Math.hypot(x - SRC.x, z - SRC.z));
function datos(r) {
  const t = SALA.tratamientos[st.trat];
  return roomAt({directAt1mDb: SALA.directo1m + DIRECTIVIDAD[st.dir].db + st.ganancia, reverberantLevelDb: t.rev + st.ganancia, distanceM: r});
}

// ---------- Escena: sala de conferencias ----------
const host = $('pgCanvas');
const v = crearVisor(host, {fondo: '#10161d', niebla: [70, 160]});
const has3D = !!v;
const S = {};
const W = SALA.ancho, D = SALA.fondo, H = SALA.alto;
const madera = () => mat('#6b4a33', 0.62);
const yeso = (w, h) => matTex('yeso', {color: '#b9b2a6', rough: 0.95, rep: [w / 3, h / 3]});   // una repetición cada 3 m

// Cada pared es un grupo con su normal hacia dentro. Se oculta entero (con sus paneles, cortinas y
// zócalo) cuando la cámara queda detrás: así se ve el interior desde cualquier ángulo y los elementos
// pueden tener grosor real.
const PAREDES = [];
function grupoPared(punto, normal) { const g = new T.Group(); v.scene.add(g); PAREDES.push({g, p: new T.Vector3(...punto), n: new T.Vector3(...normal)}); return g; }
function plano(w, h, m, pos, rot, padre) { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(...pos); o.rotation.set(...rot); o.receiveShadow = true; padre.add(o); return o; }

if (has3D) {
  v.alejarMovil = 0.45; v.controls.minDistance = 2; v.controls.maxDistance = 60;
  // Suelo de madera (escenario) y moqueta (público)
  const moqueta = new T.Mesh(new T.PlaneGeometry(W, D), matTex('moqueta', {color: '#3a3f4a', rough: 1, rep: [W / 2, D / 2]})); moqueta.rotation.x = -Math.PI / 2; moqueta.position.set(W / 2, 0, 0); moqueta.receiveShadow = true; v.scene.add(moqueta);
  const base = new T.Mesh(new T.BoxGeometry(W + 0.5, 0.4, D + 0.5), mat('#22272e', 1)); base.position.set(W / 2, -0.21, 0); v.scene.add(base);

  // Paredes
  const fr = grupoPared([0, H / 2, 0], [1, 0, 0]), fo = grupoPared([W, H / 2, 0], [-1, 0, 0]);
  const iz = grupoPared([W / 2, H / 2, -D / 2], [0, 0, 1]), de = grupoPared([W / 2, H / 2, D / 2], [0, 0, -1]);
  const te = grupoPared([W / 2, H, 0], [0, -1, 0]);
  plano(D, H, mat('#2b3038', 0.9), [0, H / 2, 0], [0, Math.PI / 2, 0], fr);
  plano(D, H, yeso(D, H), [W, H / 2, 0], [0, -Math.PI / 2, 0], fo);
  plano(W, H, yeso(W, H), [W / 2, H / 2, -D / 2], [0, 0, 0], iz);
  plano(W, H, yeso(W, H), [W / 2, H / 2, D / 2], [0, Math.PI, 0], de);
  plano(W, D, mat('#2a2e35', 1), [W / 2, H, 0], [Math.PI / 2, 0, 0], te);
  // Zócalo de listones de madera (siempre presente: es la sala). Un plano con textura por pared y un remate.
  const zocalo = (g, largo, pos, rotY) => { plano(largo, 1.25, matTex('madera_listones', {color: '#6b4a33', rough: 0.6, rep: [largo / 1.5, 1]}), pos, [0, rotY, 0], g);
    const r = caja(rotY === 0 || rotY === Math.PI ? largo : 0.06, 0.05, rotY === 0 || rotY === Math.PI ? 0.06 : largo, madera(), pos[0], 1.27, pos[2], g); r.castShadow = false; };
  zocalo(iz, W - 3.2, [W / 2 + 1.6, 0.63, -D / 2 + 0.03], 0);
  zocalo(de, W - 3.2, [W / 2 + 1.6, 0.63, D / 2 - 0.03], Math.PI);
  zocalo(fo, D, [W - 0.03, 0.63, 0], -Math.PI / 2);
  // Pantalla de proyección en la pared frontal y luminarias en el techo
  caja(0.06, 2.6, 4.6, mat('#e9ecef', 0.5), 0.05, 2.6, 0.6, fr);
  caja(0.04, 2.8, 4.8, mat('#15181c', 0.6), 0.02, 2.6, 0.6, fr);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) caja(1.2, 0.05, 0.25, new T.MeshStandardMaterial({color: '#fff5e0', emissive: '#ffe9c4', emissiveIntensity: 1.2}), 4 + i * 3.5, H - 0.03, -2 + j * 4, te);

  // Escenario con atril
  caja(3.2, 0.5, D - 1, mat('#2a1d14', 0.6), 1.6, 0.25, 0, v.scene);
  caja(3.22, 0.04, D - 0.98, matTex('tarima', {color: '#4a3526', rough: 0.45, rep: [1.6, (D - 1) / 2]}), 1.6, 0.52, 0, v.scene);
  const atril = new T.Group(); atril.position.set(1.9, 0.5, -1.4); atril.rotation.y = -0.25; v.scene.add(atril);
  caja(0.45, 1.05, 0.6, madera(), 0, 0.53, 0, atril);
  const tapa = caja(0.55, 0.04, 0.68, mat('#3a2a1e', 0.5), 0.05, 1.1, 0, atril); tapa.rotation.z = -0.3;
  new Tubos(0.008, '#1b1e22').seg([0.1, 1.1, 0.2], [0.35, 1.45, 0.15]).construir(atril);
  const capsula = new T.Mesh(new T.CylinderGeometry(0.015, 0.012, 0.07, 10), mat('#1b1e22', 0.4, 0.6)); capsula.position.set(0.37, 1.47, 0.15); capsula.rotation.z = 1.2; atril.add(capsula);

  // Butacas en filas con pasillo central
  const n = 9 * 14, asiento = new T.InstancedMesh(new T.BoxGeometry(0.5, 0.1, 0.5), matTex('tela_butaca', {color: '#3b4a63', rough: 0.95}), n);
  const respaldo = new T.InstancedMesh(new T.BoxGeometry(0.08, 0.62, 0.5), matTex('tela_butaca', {color: '#3b4a63', rough: 0.95}), n);
  const brazos = new T.InstancedMesh(new T.BoxGeometry(0.5, 0.06, 0.06), mat('#1f232a', 0.6, 0.3), n * 2);
  const pie = new T.InstancedMesh(new T.BoxGeometry(0.06, 0.42, 0.06), mat('#1f232a', 0.6, 0.3), n);
  const o = new T.Object3D(); let k = 0;
  for (let f = 0; f < 9; f++) for (let c = 0; c < 14; c++) {
    const x = 4.6 + f * 0.95, z = -D / 2 + 0.9 + c * 0.56 + (c >= 7 ? 1.1 : 0);
    const put = (im, i, px, py, pz) => { o.position.set(px, py, pz); o.updateMatrix(); im.setMatrixAt(i, o.matrix); };
    put(asiento, k, x, 0.45, z); put(respaldo, k, x + 0.27, 0.78, z); put(pie, k, x, 0.21, z);
    put(brazos, 2 * k, x, 0.65, z - 0.27); put(brazos, 2 * k + 1, x, 0.65, z + 0.27); k++;
  }
  for (const im of [asiento, respaldo, brazos, pie]) { im.castShadow = im.receiveShadow = true; v.scene.add(im); }

  // Control técnico al fondo: murete, mesa, consola y dos monitores
  const ctl = new T.Group(); ctl.position.set(W - 1.3, 0, 2.6); v.scene.add(ctl);
  caja(0.12, 1.05, 3.2, madera(), -0.75, 0.53, 0, ctl);
  caja(0.8, 0.75, 2.6, mat('#202328', 0.7), 0, 0.38, 0, ctl);
  const consola = caja(0.6, 0.08, 1.4, mat('#2d343d', 0.4, 0.3), -0.05, 0.8, 0, ctl); consola.rotation.z = 0.12;
  for (const z of [-0.85, 0.85]) { caja(0.06, 0.32, 0.5, mat('#121417', 0.4), 0.25, 1.0, z, ctl); caja(0.01, 0.26, 0.44, new T.MeshStandardMaterial({color: '#20384a', emissive: '#2d5a78', emissiveIntensity: 0.5}), 0.21, 1.0, z, ctl); }

  // Acondicionamiento (solo visual; el nivel lo dan los datos): cortinas de terciopelo y paneles con grosor
  S.cortinas = []; S.paneles = [];   // listas (no grupos): cada objeto cuelga de su pared
  const terciopelo = largo => matTex('terciopelo', {color: '#4a1d27', rough: 0.98, rep: [largo / 2.5, 1], lado: T.DoubleSide});
  for (const [g, z, rot] of [[iz, -D / 2 + 0.12, 0], [de, D / 2 - 0.12, Math.PI]]) { const c = new T.Group(); g.add(c); S.cortinas.push(c); plano(W - 3.6, H - 1.5, terciopelo(W - 3.6), [W / 2 + 1.7, 1.35 + (H - 1.5) / 2, z], [0, rot, 0], c); }
  { const c = new T.Group(); fo.add(c); S.cortinas.push(c); plano(D - 0.4, H - 0.4, terciopelo(D - 0.4), [W - 0.12, (H - 0.4) / 2 + 0.2, 0], [0, -Math.PI / 2, 0], c); }
  const tejido = matTex('tela_panel', {color: '#5d6d7e', rough: 1}), marco = mat('#1e2329', 0.7);
  const panel = (g, x, y, z, rotY) => { const p = new T.Group(); p.position.set(x, y, z); p.rotation.y = rotY; caja(1.2, 1.5, 0.1, marco, 0, 0, 0, p); caja(1.12, 1.42, 0.11, tejido, 0, 0, 0.01, p); g.add(p); S.paneles.push(p); };
  for (let i = 0; i < 6; i++) { panel(iz, 3.6 + i * 1.7, 2.4, -D / 2 + 0.08, 0); panel(de, 3.6 + i * 1.7, 2.4, D / 2 - 0.08, Math.PI); }
  for (let i = 0; i < 4; i++) panel(fo, W - 0.08, 2.4, -3.6 + i * 2.4, -Math.PI / 2);
  S.setTrat = t => { S.cortinas.forEach(c => c.visible = t === 'cortinas'); S.paneles.forEach(p => p.visible = t === 'tratada'); v.pedir(); };

  // Altavoz profesional en pie a un lado del escenario; apunta siempre al sonómetro
  S.fuente = cajaPuntual(); S.fuente.scale.setScalar(0.8); S.fuente.position.set(SRC.x, 0.5, SRC.z); v.scene.add(S.fuente);
  S.oy = sonometro(); S.oy.grupo.scale.setScalar(0.75); v.scene.add(S.oy.grupo);
  const pts = []; for (let i = 0; i <= 160; i++) { const a = i / 160 * 6.2832; pts.push(new T.Vector3(Math.cos(a), 0, Math.sin(a))); }
  S.dc = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineDashedMaterial({color: '#f6ecd6', dashSize: 0.06, gapSize: 0.04, toneMapped: false}));
  S.dc.computeLineDistances(); S.dc.position.set(SRC.x, 0.06, SRC.z); v.scene.add(S.dc);
  S.dcTag = etiqueta({escala: 0.1}); v.scene.add(S.dcTag);
  buildMap();
  v.definirVistas({
    persp: {pos: [W + 6, 9.5, 11.5], tgt: [W / 2 - 0.5, 0.5, 0]},
    planta: {pos: [W / 2, 21, 0.01], tgt: [W / 2, 0, 0]},
    corte: {pos: [W / 2, 2.2, 17], tgt: [W / 2, 1.8, 0]},
  });
  const cam = new T.Vector3();
  v.hooks.push(() => { cam.copy(v.camera.position); let cambio = false;
    for (const w of PAREDES) { const ver = cam.clone().sub(w.p).dot(w.n) > 0; if (w.g.visible !== ver) { w.g.visible = ver; cambio = true; } } return cambio; });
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
  m.opacity = 0.62;   // más transparente que en el festival: deja ver la moqueta y las butacas debajo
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
// El sonómetro se mueve por la zona de público (delante del escenario y antes del control técnico)
const ZONA = {x0: 3.4, x1: W - 2.3, z0: -D / 2 + 0.4, z1: D / 2 - 0.4};
const enZona = (x, z) => [Math.min(ZONA.x1, Math.max(ZONA.x0, x)), Math.min(ZONA.z1, Math.max(ZONA.z0, z))];
function aRayo(ray) { if (!ray.ray.intersectPlane(floor, hit)) return; setOyente(...enZona(hit.x, hit.z)); }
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
  const slider = $('pgDist'); if (document.activeElement !== slider) slider.value = Math.min(12, r).toFixed(2);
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
const CH = {r0: 0.25, r1: 16, l0: 50, l1: 105, padL: 46, padR: 130, padT: 14, padB: 34};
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
  for (let l = 50; l <= 100; l += 10) { cx.strokeStyle = '#2c354880'; cx.beginPath(); cx.moveTo(CH.padL, Y(l)); cx.lineTo(w - CH.padR, Y(l)); cx.stroke(); }
  for (const r of [0.25, 0.5, 1, 2, 4, 8, 16]) { cx.strokeStyle = '#2c354880'; cx.beginPath(); cx.moveTo(X(r), CH.padT); cx.lineTo(X(r), h - CH.padB); cx.stroke(); }
  cx.restore();
  cx.fillStyle = '#a1acc3'; cx.textAlign = 'right'; for (let l = 50; l <= 100; l += 10) cx.fillText(l, CH.padL - 6, Y(l));
  cx.textAlign = 'center'; for (const r of (w < 560 ? [0.25, 1, 4, 16] : [0.25, 0.5, 1, 2, 4, 8, 16])) cx.fillText(fmt(r, r < 1 ? 2 : 0).replace(/,?0+$/, '') + ' m', X(r), h - CH.padB + 14);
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
function aplicarTrat() { if (has3D) S.setTrat(st.trat); paintMap(); actualizar(); }
seg('dcTrat', 't', x => { st.trat = x; aplicarTrat(); });
seg('dcDirSel', 'd', x => { st.dir = x; paintMap(); actualizar(); });
seg('pgViews', 'v', x => setView(x));
$('dcGain').addEventListener('input', e => { st.ganancia = +e.target.value; $('dcGainV').textContent = (st.ganancia > 0 ? '+' : st.ganancia < 0 ? '−' : '') + Math.abs(st.ganancia) + ' dB'; paintMap(); actualizar(); });
$('pgMap').addEventListener('change', e => { if (has3D) { S.map.mesh.visible = e.target.checked; v.pedir(); } $('pgLegend').hidden = !e.target.checked; });
$('pgDist').addEventListener('input', e => { const r = +e.target.value, a = Math.atan2(st.oyente.z - SRC.z, st.oyente.x - SRC.x); setOyente(...enZona(SRC.x + r * Math.cos(a), SRC.z + r * Math.sin(a))); });
// Ir a la distancia crítica: misma dirección, a Dc del altavoz (o lo más cerca posible dentro de la zona de público)
$('dcIr').addEventListener('click', () => {
  const dc = datos(1).criticalDistanceM; let a = Math.atan2(st.oyente.z - SRC.z, st.oyente.x - SRC.x);
  const p = enZona(SRC.x + dc * Math.cos(a), SRC.z + dc * Math.sin(a));
  if (Math.abs(rOf(...p) - dc) > 0.05) { a = 0.35; const q = enZona(SRC.x + dc * Math.cos(a), SRC.z + dc * Math.sin(a)); setOyente(...q); } else setOyente(...p);
  $('dcIrNota').textContent = Math.abs(rOf(st.oyente.x, st.oyente.z) - dc) > 0.05 ? 'La distancia crítica cae fuera de la zona de público: el sonómetro se queda en el punto más cercano.' : '';
});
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
