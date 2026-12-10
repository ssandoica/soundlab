/* SoundLab · UD2 · Propagación · Festival en 3D (Claude)
   Escena con el kit común (../comun3d/kit3d.js), sonómetro, memorias A/B, mapa de nivel y gráfica.
   Toda la física sale de fisica.js (GPT): levelAtDistance (igual nivel a 10 m) e
   intensityAt + intensityToLevelDb (igual potencia). En campo libre el nivel de intensidad y el de
   presión coinciden en la práctica (diap. 175, EJ. 32).
   Se monta con crearFestival(raiz) y se libera con desmontar() (audio, GPU y oyentes). */
import {T, crearVisor, mat, caja, lineArray, cajaPuntual, sonometro, letra, etiqueta, crearFrentes, gente, pantallaLogo, focos} from '../comun3d/kit3d.js';
import {levelAtDistance, intensityAt, intensityToLevelDb} from './fisica.js';
import {montarEjercicios} from './ejercicios-ui.js';
import {montarPracticas} from './practicas.js';
import {MotorAudio, DESPLAZAMIENTO, ESCUCHA_INICIAL, UMBRAL_LIMITADOR, CREDITO_MUSICA} from './audio.js';

// ---------- Modelo (solo datos; las fórmulas están en fisica.js) ----------
const M = {refLevel: 100, refDist: 10, powerW: 10, lineL: 6, rMin: 1, lMin: 75, lMax: 120};
const FIELD = {x0: -2, x1: 120, z0: -50, z1: 50};
const SRC = {x: -0.3, z: 0};
const NOMBRE = {point: 'puntual', line: 'lineal ideal'};

const rOf = (x, z) => Math.hypot(x - SRC.x, z - SRC.z);
// Coma decimal, signo menos tipográfico y sin «−0,0»
const fmt = (v, d = 1) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d}).replace('-', '−');
const $ = id => document.getElementById(id);

// ---------- Escala de color fija (un solo tono, azul OKLCH h = 250, L 0,20 → 0,92) ----------
const RAMP = ['#03172c', '#042d50', '#0b4475', '#1c5d98', '#3578b8', '#5594d2', '#79b0e7', '#a2ccf8', '#cce8ff'];
const RAMP_RGB = RAMP.map(h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)));
function rampColor(L) {
  const t = Math.min(1, Math.max(0, (L - M.lMin) / (M.lMax - M.lMin))) * (RAMP.length - 1);
  const i = Math.min(RAMP.length - 2, Math.floor(t)), f = t - i, a = RAMP_RGB[i], b = RAMP_RGB[i + 1];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}

const PLANTILLA = `<section class="lab on pg-lab" id="lab-prop">
<div class="labhead"><span class="kicker">PARTE 02 · PROPAGACIÓN</span><h2>Propagación al aire libre</h2><p>La misma potencia se reparte en una superficie cada vez mayor. Mueve el sonómetro por el festival y compara una fuente puntual con una fuente lineal ideal.</p></div>
<details class="how"><summary><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>Las fórmulas</summary><div class="in">
<div class="box2"><h4>Intensidad (fuente puntual)</h4><p class="f">I = W / (4 · π · r²)</p><p>Doblar distancia = ¼ de intensidad: −6 dB.</p></div>
<div class="box2"><h4>Intensidad (fuente lineal)</h4><p class="f">I = W / (2 · π · r · L)</p><p>Doblar distancia = ½ de intensidad: −3 dB. Es un modelo ideal.</p></div>
<div class="box2"><h4>Al doblar la distancia</h4><p class="f">Puntual: −6 dB · lineal: −3 dB</p><p>Si dan 100 dB SPL a 10 m: a 20, 40 y 80 m la puntual da 94, 88 y 82 dB; la lineal, 97, 94 y 91 dB.</p></div>
<div class="box2"><h4>Potencia e intensidad</h4><p class="f">I = W / S</p><p>La potencia (W) describe la fuente y no depende de dónde estés. La intensidad (W/m²) sí: la misma potencia se reparte en más superficie cuanto más lejos.</p></div>
</div></details>
<div id="pgGuide"></div>
<div class="panel"><h3>Banco de simulación · Festival al aire libre</h3>
<div class="pg-stagegrid">
  <div class="pg-view">
    <div class="pg-canvas" id="pgCanvas" aria-label="Escena 3D del festival. Arrastra el sonómetro o usa el control de distancia."></div>
    <div class="pg-viewbar">
      <div class="pg-seg" id="pgViews" role="group" aria-label="Cámara"><button data-v="persp" aria-pressed="true">Perspectiva</button><button data-v="planta" aria-pressed="false">Planta</button><button data-v="corte" aria-pressed="false">Corte</button></div>
      <label class="pg-chk"><input type="checkbox" id="pgMap" checked> Mapa de nivel</label>
      <label class="pg-chk"><input type="checkbox" id="pgFronts" checked> Frentes de onda <small>(ralentizados)</small></label>
    </div>
    <div class="pg-legend" id="pgLegend" aria-hidden="true"><span class="pg-legend-t">dB SPL · escala fija · isolíneas cada 3 dB</span><div class="pg-legend-bar" id="pgLegendBar"></div><div class="pg-legend-ticks" id="pgLegendTicks"></div></div>
    <p class="pg-nogl" id="pgNoGL" hidden>Este navegador no puede mostrar la escena 3D. La gráfica, el sonómetro y el audio siguen funcionando.</p>
  </div>
  <aside class="pg-side">
    <div class="pg-block"><h3>Fuente</h3><div class="pg-seg" id="pgSource" role="group" aria-label="Tipo de fuente"><button data-s="point" aria-pressed="true">Puntual</button><button data-s="line" aria-pressed="false">Lineal ideal</button></div></div>
    <div class="pg-block"><h3>Experimento</h3><div class="pg-seg" id="pgExp" role="group" aria-label="Experimento"><button data-e="nivel" aria-pressed="true">Igual nivel a 10 m</button><button data-e="potencia" aria-pressed="false">Igual potencia</button></div><p class="pg-note" id="pgExpNote"></p></div>
    <div class="pg-meter" aria-live="polite">
      <div class="pg-meter-head"><span>Sonómetro</span><span class="pg-meter-r" id="pgMeterR"></span></div>
      <div class="pg-meter-lcd"><b id="pgMeterL">--</b><small>dB SPL</small></div>
      <label class="pg-range">Distancia a la fuente<input type="range" id="pgDist" min="1" max="110" step="0.5" value="25" aria-describedby="pgMeterR"></label>
      <div class="pg-mem"><button class="pg-btn" id="pgSaveA">Guardar en A</button><button class="pg-btn" id="pgSaveB">Guardar en B</button></div>
      <div class="pg-memout" id="pgMemOut">Guarda dos medidas para compararlas.</div>
    </div>
    <div class="pg-block pg-audio"><h3>Escuchar</h3>
      <button class="pg-btn pg-play" id="pgPlay" aria-pressed="false">▶ Escuchar</button><div class="pg-audio-row"><div class="pg-seg" id="pgFuente" role="group" aria-label="Señal"><button data-f="musica" aria-pressed="true">Música</button><button data-f="rosa" aria-pressed="false">Ruido rosa</button></div><div class="pg-seg" id="pgAire" role="group" aria-label="Aire" title="Real: así suena al aire libre. Ideal: solo baja el nivel."><button data-a="real" aria-pressed="true">Aire real</button><button data-a="ideal" aria-pressed="false">Ideal</button></div></div>
      <label class="pg-range">Volumen de escucha <b id="pgVolV">+18 dB</b><input type="range" id="pgVol" min="-30" max="36" step="1" value="18"></label>
      <p class="pg-note">Oyes el nivel del sonómetro: lejos suena de verdad más bajo. Cada vez que duplicas la distancia baja 6 dB (3 dB con el line array): de 5 a 80 m son 24 dB menos. Si al fondo oyes poco, sube el volumen de escucha; afecta igual a todo el recinto.</p>
      <p class="pg-clip" id="pgClip" hidden>Aquí suena tan fuerte que actúa el limitador y los dB ya no son exactos. Baja el volumen de escucha.</p>
    </div>
    <div class="pg-warn" id="pgLineWarn" hidden><b>Ojo</b> La propagación cilíndrica es un modelo ideal. Un line array real tiene longitud finita y tiende al comportamiento puntual a suficiente distancia.</div>
  </aside>
<div class="pg-chartbox">
  <div class="pg-chart-head"><h3>Nivel frente a distancia</h3><div class="pg-chart-legend" id="pgChartLegend"></div></div>
  <div class="pg-chart-wrap"><canvas id="pgChart" role="img" aria-label="Gráfica de nivel frente a distancia para fuente puntual y lineal ideal"></canvas><div class="pg-tip" id="pgTip" hidden></div></div>
  <p class="pg-caveat">Modelo ideal en campo libre, sin reflexiones. Distancia medida en horizontal desde la fuente. Eje de distancia en escala logarítmica: cada duplicación ocupa lo mismo.</p>
</div>
</div>
</div>
<h3 style="margin:4px 0 -4px;letter-spacing:.8px">EJERCICIOS</h3>
<div id="pgEx"></div>
<p class="safety">Escucha segura: empieza con el volumen físico bajo. Cerca de la fuente el nivel es mucho mayor que al fondo.</p>
<p class="pg-credit">${CREDITO_MUSICA}</p>
</section>`;

export function crearFestival(raiz) {
const st = {source: 'point', exp: 'nivel', meter: {x: 25, z: 7}, memA: null, memB: null, fronts: true, mapa: true, view: 'persp'};
function levelAt(source, r) {
  r = Math.max(M.rMin, r);
  if (st.exp === 'nivel') return levelAtDistance(source, M.refLevel, M.refDist, r);
  return intensityToLevelDb(intensityAt(source, M.powerW, r, M.lineL));
}
// ---------- Escena ----------
raiz.innerHTML = PLANTILLA;
const host = $('pgCanvas');
const v = crearVisor(host);
const has3D = !!v;
const S = {};
if (has3D) {
  // Estilo de simulador técnico: base uniforme con retícula, volúmenes mate y sin intento de realismo.
  // El color de cada fuente es el de su curva en la gráfica (puntual azul, lineal ideal naranja).
  v.scene.background = new T.Color('#0e161d'); v.scene.fog = new T.Fog('#0e161d', 220, 420);
  const base = new T.Mesh(new T.PlaneGeometry(700, 700), new T.MeshStandardMaterial({color: '#1a242c', roughness: 1}));
  base.rotation.x = -Math.PI / 2; base.position.set(50, -0.02, 0); base.receiveShadow = true; v.scene.add(base);
  {   // retícula cada 10 m
    const p = [];
    for (let x = -20; x <= 130; x += 10) p.push(x, 0.01, -60, x, 0.01, 60);
    for (let z = -60; z <= 60; z += 10) p.push(-20, 0.01, z, 130, 0.01, z);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    v.scene.add(new T.LineSegments(g, new T.LineBasicMaterial({color: '#2b3945', transparent: true, opacity: 0.8})));
  }
  // Anillos de distancia que se doblan (5, 10, 20, 40, 80 m) con su etiqueta: la idea de la diapositiva 57
  S.anillos = new T.Group(); v.scene.add(S.anillos);
  for (const r of [5, 10, 20, 40, 80]) {
    const pts = []; for (let i = 0; i <= 180; i++) { const a = -Math.PI / 2 + i / 180 * Math.PI; pts.push(new T.Vector3(SRC.x + r * Math.cos(a), 0.05, SRC.z + r * Math.sin(a))); }
    const l = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineDashedMaterial({color: '#a9bccb', dashSize: 0.6, gapSize: 0.5, transparent: true, opacity: 0.55, toneMapped: false}));
    l.computeLineDistances(); l.renderOrder = 3; S.anillos.add(l);
    const t = etiqueta({ancho: 128, alto: 64, escala: 0.045}); t.position.set(SRC.x + r * Math.cos(-0.95), 0.1, SRC.z + r * Math.sin(-0.95));
    t.userData.pintar(r + ' m', {fondo: '#0e161dd9', borde: '#a9bccb', tinta: '#e6eef4'}); S.anillos.add(t);
  }
  // Escenario: plataforma, cubierta fina sobre cuatro pilares y fondo oscuro
  const claro = mat('#d7dee4', 0.75), medio = mat('#8e9aa5', 0.8), oscuro = mat('#2c3640', 0.9);
  caja(14, 1.5, 26, claro, -7, 0.75, 0, v.scene);
  caja(0.4, 12, 26, oscuro, -13.8, 7.5, 0, v.scene);
  for (const z of [-12.6, 12.6]) for (const x of [-13.4, -0.6]) caja(0.5, 13.5, 0.5, medio, x, 7.5, z, v.scene);
  caja(14.6, 0.35, 26.6, medio, -7, 14.4, 0, v.scene);
  const tinta = (g, color) => { const m = mat(color, 0.55, 0.05); g.traverse(o => { if (o.isMesh && !o.isInstancedMesh) o.material = m; }); };
  S.linea = lineArray(); tinta(S.linea, '#e76624'); S.linea.position.set(-0.7, 14.0, 0); v.scene.add(S.linea);
  S.lineaCentro = 14.0 - S.linea.userData.longitud / 2;
  S.puntual = cajaPuntual(); tinta(S.puntual, '#338ced'); S.puntual.position.set(-0.7, 1.5, 0); v.scene.add(S.puntual);
  S.puntualCentro = 1.5 + S.puntual.userData.centro;
  // Público: figuras sencillas con forma de persona mirando al escenario, más densas delante.
  // Cerca del escenario hay más gente con los brazos en alto. Tonos apagados para que el mapa siga mandando.
  {
    const narrow = Math.min(window.innerWidth, window.innerHeight) < 600;
    gente(v, {
      n: narrow ? 1200 : 2200, mira: [-2, 0], semilla: 5,
      dentro: rnd => { const x = 5 + Math.pow(rnd(), 1.6) * 85, z = (rnd() * 2 - 1) * Math.min(44, 14 + x * 0.42); return Math.abs(z) < 1.2 ? null : [x, z]; },
      arriba: x => x < 30 ? 0.3 : x < 55 ? 0.1 : 0.03,
    });
  }
  // Pantalla de fondo con el logotipo y haces de luz desde la cubierta (decoración)
  caja(0.08, 6.2, 11, pantallaLogo(v, 'Electroacústica · UD2 · Propagación'), -13.55, 8.2, 0, v.scene);
  focos(v, {origenes: [-11, -6.5, -2, 2, 6.5, 11].map(z => [-1.5, 14.2, z]), direccion: i => [0.9, 1.25, [-0.55, -0.3, -0.1, 0.1, 0.3, 0.55][i]], largo: 38, radio: 3.6});
  buildMap();
  S.meter = sonometro(); v.scene.add(S.meter.grupo);
  S.pins = {}; for (const k of ['A', 'B']) {
    const g = new T.Group(), poste = new T.Mesh(new T.CylinderGeometry(0.04, 0.04, 2.6), new T.MeshStandardMaterial({color: '#f6f1dc', roughness: 0.6}));
    poste.position.y = 1.3; g.add(poste); const s = letra(k); s.position.y = 2.9; g.add(s); g.visible = false; v.scene.add(g); S.pins[k] = g;
  }
  S.fr = crearFrentes(v, {lineas: 0.62, superficie: 0.1, huella: 0.022});   // más presencia en el suelo, donde se mide
  v.definirVistas({
    persp: {pos: [96, 50, 74], tgt: [34, 2, 0]},
    planta: {pos: [45, 165, 0.01], tgt: [45, 0, 0]},
    corte: {pos: [26, 9, 62], tgt: [26, 7, 0]},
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
  const m = new T.MeshBasicMaterial({map: S.map.tex, toneMapped: false, transparent: true, opacity: 0.9, depthWrite: false});
  const plane = new T.Mesh(new T.PlaneGeometry(W, D), m);
  plane.rotation.x = -Math.PI / 2; plane.position.set((FIELD.x0 + FIELD.x1) / 2, 0.03, (FIELD.z0 + FIELD.z1) / 2); plane.renderOrder = 1;
  v.scene.add(plane); S.map.mesh = plane; plane.visible = st.mapa;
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
    // Se siguen apagando con la intensidad relativa (1/r² o 1/r), pero sin desaparecer: un suelo del 22 %
    // deja verlas hasta el fondo y la puntual se sigue apagando antes que la lineal.
    const rel = 0.22 + 0.78 * Math.min(1, point ? (10 / r) ** 2 : 10 / r);
    S.fr.poner(i, {tipo: point ? 'esfera' : 'cilindro', centro: [SRC.x, point ? S.puntualCentro : S.lineaCentro, SRC.z], largo: M.lineL,
      r, opacidad: rel, visible: st.fronts});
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
  audio.distanciaAire(r); audio.niveles(L); comprobarPractica();
}
function memText(k, m) {
  if (!m) return k + ': sin medida';
  return k + ': ' + fmt(m.L) + ' dB a ' + fmt(m.r) + ' m (' + NOMBRE[m.source] + ', ' + (m.exp === 'nivel' ? 'igual nivel' : 'igual potencia') + ')';
}
function renderMem() {
  const a = st.memA, b = st.memB, out = $('pgMemOut');
  if (!a && !b) { out.textContent = 'Guarda dos medidas para compararlas.'; return; }
  let h = memText('A', a) + '<br>' + memText('B', b);
  if (a && b) {
    const dL = b.L - a.L;
    h += '<br><span class="d">B − A = ' + (dL >= 0 ? '+' : '') + fmt(dL) + ' dB · distancia ×' + fmt(b.r / a.r, 2) + '</span>';
  }
  out.innerHTML = h;
}
function saveMem(k) {
  // Una medida guardada no cambia después: se guardan el nivel leído y las condiciones de ese momento
  const r = meterR(), m = {r, x: st.meter.x, z: st.meter.z, source: st.source, exp: st.exp, L: levelAt(st.source, r)};
  if (k === 'A') st.memA = m; else st.memB = m;
  if (has3D) { S.pins[k].visible = true; S.pins[k].position.set(m.x, 0, m.z); v.pedir(); }
  renderMem(); drawChart(); comprobarPractica();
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
    const px = X(m.r), py = Y(m.L);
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
const roGraf = new ResizeObserver(() => drawChart()); roGraf.observe(cv);
window.addEventListener('resize', resize);
const audio = new MotorAudio({escuchaDb: ESCUCHA_INICIAL.festival, offsetDb: DESPLAZAMIENTO.festival, fuente: 'musica', aire: true});
const parar = [];

// ---------- Audio: el nivel del sonómetro, sin normalizar ----------
$('pgPlay').addEventListener('click', async () => {
  const b = $('pgPlay');
  if (audio.sonando) { audio.stop(); b.textContent = '▶ Escuchar'; b.setAttribute('aria-pressed', 'false'); return; }
  b.textContent = 'Cargando…'; try { const ok = await audio.play(); if (!b.isConnected) return; b.textContent = ok ? '■ Parar' : '▶ Escuchar'; b.setAttribute('aria-pressed', String(ok)); } catch (e) { if (!b.isConnected) return; b.textContent = '▶ Escuchar'; $('pgClip').hidden = false; $('pgClip').textContent = 'No se ha podido cargar el audio.'; }
});
seg('pgFuente', 'f', x => audio.fuente(x));
seg('pgAire', 'a', x => audio.absorcionAire(x === 'real'));
$('pgVol').addEventListener('input', e => { const d = +e.target.value; $('pgVolV').textContent = (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d) + ' dB'; audio.volumenEscucha(d); });
let clipHasta = 0;
audio.avisoPico = p => { const ahora = performance.now(); if (p > UMBRAL_LIMITADOR) clipHasta = ahora + 1500; $('pgClip').hidden = ahora > clipHasta; };

// ---------- Prácticas guiadas: se comprueban con las medidas guardadas, no con clics ----------
const near = (a, b, t) => Math.abs(a - b) <= t;
const par = (m, f) => m.memA && m.memB && m.memA.source === f && m.memB.source === f && m.memA.exp === m.memB.exp;
const dif = e => e.memB.L - e.memA.L;
const practicas = montarPracticas($('pgGuide'), [
  {titulo: 'Doble distancia, ¿cuántos dB?', objetivo: 'Con la fuente puntual, guarda en A una medida a 5 m o más y en B otra al doble de distancia (±5 %). ¿Cuánto baja?',
    ok: e => par(e, 'point') && e.memA.r >= 5 && near(e.memB.r / e.memA.r, 2, 0.1),
    resultado: e => 'B − A = ' + fmt(dif(e)) + ' dB. Cada vez que doblas la distancia, la puntual pierde 6 dB.'},
  {titulo: 'Lo mismo con la lineal ideal', objetivo: 'Repite la medida doble con la fuente lineal ideal: A a 5 m o más y B al doble (±5 %).',
    ok: e => par(e, 'line') && e.memA.r >= 5 && near(e.memB.r / e.memA.r, 2, 0.1),
    resultado: e => 'B − A = ' + fmt(dif(e)) + ' dB: la mitad que la puntual. La lineal ideal pierde 3 dB por duplicación.'},
  {titulo: 'Tres duplicaciones', objetivo: 'Fuente puntual: guarda A a 10 m y B a 80 m (±2 %). ¿Cuántas veces has doblado la distancia y cuánto ha bajado?',
    ok: e => par(e, 'point') && near(e.memA.r, 10, 0.2) && near(e.memB.r, 80, 1.6),
    resultado: e => 'B − A = ' + fmt(dif(e)) + ' dB. De 10 a 80 m doblas tres veces (20, 40, 80): 3 × 6 = 18 dB, como en la tabla de la diapositiva 57.'},
  {titulo: 'Al fondo del festival', objetivo: 'Igual nivel a 10 m. Guarda en A la puntual y en B la lineal ideal, las dos a 80 m (±2 m). ¿Cuánto gana la lineal al fondo?',
    empezar: () => { if (st.exp !== 'nivel') $('pgExp').querySelector('[data-e=nivel]').click(); },
    ok: e => e.memA && e.memB && e.memA.exp === 'nivel' && e.memB.exp === 'nivel' && e.memA.source === 'point' && e.memB.source === 'line' && near(e.memA.r, 80, 2) && near(e.memB.r, 80, 2),
    resultado: e => 'La lineal ideal da ' + fmt(dif(e)) + ' dB más a 80 m, como la tabla de la diapositiva 57.'},
  {titulo: 'Igual potencia: ¿dónde empatan?', objetivo: 'Igual potencia (10 W, L = 6 m). Busca con el sonómetro la distancia a la que la puntual y la lineal ideal dan el mismo nivel (±0,3 dB). Usa la gráfica.',
    empezar: () => { if (st.exp !== 'potencia') $('pgExp').querySelector('[data-e=potencia]').click(); },
    ok: e => e.exp === 'potencia' && near(levelAt('point', e.r), levelAt('line', e.r), 0.3),
    resultado: e => 'A unos ' + fmt(e.r) + ' m empatan. Más cerca da más la puntual; más lejos, la lineal ideal reparte la potencia en menos superficie.'},
]);
function comprobarPractica() { practicas.comprobar({memA: st.memA, memB: st.memB, exp: st.exp, source: st.source, r: meterR()}); }

// Para las capturas automáticas: congela los frentes en un instante concreto.
window.PG = {info: () => has3D ? {...v.renderer.info.render, geometrias: v.renderer.info.memory.geometries, texturas: v.renderer.info.memory.textures} : null, st, setView, setMeter, saveMem, audio, freeze(t) { st.fronts = true; updateFronts(t); v && v.pedir(); },
  cam(p, q) { v.camera.position.set(...p); v.controls.target.set(...q); v.controls.update(); v.pedir(); }};

resize(); setView('persp', true); applyExp(); applySource(); setMeter(st.meter.x, st.meter.z);
montarEjercicios($('pgEx'), 'prop');

return {
  desmontar() {
    audio.cerrar(); roGraf.disconnect(); window.removeEventListener('resize', resize);
    if (has3D) v.destruir();
    if (window.PG && window.PG.st === st) delete window.PG;
  },
};
}
