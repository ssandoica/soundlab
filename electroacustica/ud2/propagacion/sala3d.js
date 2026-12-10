/* SoundLab · UD2 · Distancia crítica · Sala de actos en 3D (Claude)
   Modelo de los apuntes (diap. 74–77): el directo baja 6 dB al doblar la distancia, el reverberante
   es igual en toda la sala, el total es su suma energética y la distancia crítica es donde se cruzan.
   Toda la física sale de fisica.js (GPT): roomAt, levelAtDistance, sumEnergyLevelsDb.
   Los niveles de cada acondicionamiento son DATOS DIDÁCTICOS, no mediciones.
   Se monta con crearSala(raiz) y se libera con desmontar() (audio, GPU y oyentes). */
import {T, crearVisor, caja, mat, matTex, Tubos, cajaPuntual, sonometro, etiqueta} from '../comun3d/kit3d.js';
import {roomAt} from './fisica.js';
import {montarEjercicios} from './ejercicios-ui.js';
import {montarPracticas} from './practicas.js';
import {MotorAudio, DESPLAZAMIENTO, ESCUCHA_INICIAL, UMBRAL_LIMITADOR, CREDITO_VOZ} from './audio.js';

// ---------- Datos didácticos (Sergio decide los definitivos) ----------
// directo1m: nivel del directo a 1 m con el altavoz omnidireccional y el volumen en 0 dB.
// rev: nivel reverberante (igual en toda la sala). tr: tiempo de reverberación orientativo (solo informativo).
// Sala de actos de 26 × 20 × 9 m (unos 4.700 m³, 420 butacas). Los TR son valores orientativos para una
// sala de este tamaño; los niveles reverberantes se han elegido para que la distancia crítica sea verosímil
// para un altavoz omnidireccional en esa sala (2,2 / 2,8 / 3,5 m) y el doble con uno directivo.
const SALA = {nombre: 'Sala de actos', ancho: 26, fondo: 20, alto: 9, directo1m: 80,
  tratamientos: {
    sin: {nombre: 'Sin tratar', rev: 73, tr: 2.2},
    cortinas: {nombre: 'Con cortinas', rev: 71, tr: 1.5},
    tratada: {nombre: 'Tratada', rev: 69, tr: 0.9},
  }};
const DIRECTIVIDAD = {omni: {nombre: 'Omnidireccional', db: 0}, directivo: {nombre: 'Directivo', db: 6}};
const SRC = {x: 5.9, z: -7.2, y: 3.1};
// Coma decimal, signo menos tipográfico y sin «−0,0»
const fmt = (v, d = 1) => (Math.abs(v) < 0.5 * 10 ** -d ? 0 : v).toLocaleString('es-ES', {minimumFractionDigits: d, maximumFractionDigits: d}).replace('-', '−');
const $ = id => document.getElementById(id);
const rOf = (x, z) => Math.max(0.3, Math.hypot(x - SRC.x, z - SRC.z));
const PLANTILLA = `<section class="lab on pg-lab" id="lab-dc">
<div class="labhead"><span class="kicker">PARTE 02 · PROPAGACIÓN</span><h2>Distancia crítica</h2><p>En una sala llegan el sonido directo y el reverberante. Cerca manda el directo; lejos, la sala. Sonoriza una conferencia y busca dónde se igualan.</p></div>
<details class="how"><summary><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>Las fórmulas</summary><div class="in">
<div class="box2"><h4>Distancia</h4><p class="f">ΔL = 20 · log (d₂ / d₁)</p><p>El directo pierde 6 dB al doblar la distancia. El reverberante es casi igual en toda la sala.</p></div>
<div class="box2"><h4>Distancia (al revés)</h4><p class="f">d₂ = d₁ · 10^(ΔL / 20)</p><p>Sirve para encontrar dónde el directo baja hasta el nivel de la sala.</p></div>
<div class="box2"><h4>Suma de niveles</h4><p class="f">L = 10 · log (10^(L₁/10) + 10^(L₂/10))</p><p>Directo y reverberante no son coherentes: dos iguales suman +3 dB.</p></div>
<div class="box2"><h4>Distancia crítica</h4><p class="f">Directo = reverberante</p><p>Ahí el total es 3 dB mayor que cada uno. Crece con más absorción y con un altavoz más directivo. Subir el volumen no la cambia.</p></div>
</div></details>
<div id="dcGuide"></div>
<div class="panel"><h3>Banco de simulación · Sala de actos</h3>
<div class="pg-stagegrid">
  <div class="pg-view">
    <div class="pg-canvas" id="pgCanvas" aria-label="Escena 3D de la sala de actos. Arrastra el sonómetro o usa el control de distancia."></div>
    <div class="pg-viewbar">
      <div class="pg-seg" id="pgViews" role="group" aria-label="Cámara"><button data-v="persp" aria-pressed="true">Perspectiva</button><button data-v="planta" aria-pressed="false">Planta</button><button data-v="corte" aria-pressed="false">Corte</button></div>
      <label class="pg-chk"><input type="checkbox" id="pgMap" checked> Mapa de nivel</label>
    </div>
    <div class="pg-legend" id="pgLegend" aria-hidden="true"><span class="pg-legend-t">Directo − reverberante (dB) · azul: manda el directo · naranja: manda la sala</span><div class="pg-legend-bar" id="pgLegendBar"></div><div class="pg-legend-ticks" id="pgLegendTicks"></div></div>
    <p class="pg-nogl" id="pgNoGL" hidden>Este navegador no puede mostrar la escena 3D. La gráfica, el sonómetro y el audio siguen funcionando.</p>
  </div>
  <aside class="pg-side">
    <div class="pg-block"><h3>Acondicionamiento</h3><div class="pg-seg" id="dcTrat" role="group" aria-label="Acondicionamiento"><button data-t="sin" aria-pressed="true">Sin tratar</button><button data-t="cortinas" aria-pressed="false">Cortinas</button><button data-t="tratada" aria-pressed="false">Tratada</button></div></div>
    <div class="pg-block"><h3>Altavoz</h3><div class="pg-seg" id="dcDirSel" role="group" aria-label="Directividad"><button data-d="omni" aria-pressed="true">Omnidireccional</button><button data-d="directivo" aria-pressed="false">Directivo</button></div><p class="pg-note">Apunta siempre al sonómetro. El directivo da 6 dB más de directo hacia él.</p></div>
    <div class="pg-block"><h3>Volumen del sistema</h3><label class="pg-range">Ganancia <b id="dcGainV">0 dB</b><input type="range" id="dcGain" min="-12" max="12" step="1" value="0"></label></div>
    <div class="pg-meter" aria-live="polite">
      <div class="pg-meter-head"><span>Sonómetro · total</span><span class="pg-meter-r" id="pgMeterR"></span></div>
      <div class="pg-meter-lcd"><b id="pgMeterL">--</b><small>dB SPL</small></div>
      <label class="pg-range">Distancia al altavoz<input type="range" id="pgDist" min="1.5" max="24" step="0.05" value="13" aria-describedby="pgMeterR"></label>
      <button class="pg-btn dc-ir" id="dcIr">Ir a la distancia crítica</button><p class="pg-note" id="dcIrNota"></p>
      <dl class="dc-read"><dt><i style="background:#338ced"></i>Directo</dt><dd id="dcDir"></dd><dt><i style="background:#e76624"></i>Reverberante</dt><dd id="dcRev"></dd><dt>Distancia crítica</dt><dd id="dcDc"></dd><dt>TR orientativo</dt><dd id="dcTr"></dd></dl>
      <p class="dc-quien" id="dcQuien"></p>
    </div>
    <div class="pg-block pg-audio"><h3>Escuchar</h3>
      <button class="pg-btn pg-play" id="pgPlay" aria-pressed="false">▶ Escuchar</button><div class="pg-audio-row"><div class="pg-seg" id="pgFuente" role="group" aria-label="Señal"><button data-f="voz" aria-pressed="true">Voz</button><button data-f="rosa" aria-pressed="false">Ruido rosa</button></div></div>
      <div class="pg-seg dc-modo" id="dcModo" role="group" aria-label="Qué escuchar"><button data-m="ambos" aria-pressed="true">Directo + sala</button><button data-m="directo" aria-pressed="false">Solo directo</button><button data-m="reverberante" aria-pressed="false">Solo sala</button></div>
      <label class="pg-range">Volumen de escucha <b id="pgVolV">0 dB</b><input type="range" id="pgVol" min="-30" max="36" step="1" value="0"></label>
      <p class="pg-note">Si lejos oyes poco, sube el volumen de escucha: afecta igual a toda la sala.</p>
      <p class="pg-clip" id="pgClip" hidden>Aquí suena tan fuerte que actúa el limitador y los dB ya no son exactos. Baja el volumen de escucha.</p>
    </div>
  </aside>
<div class="pg-chartbox">
  <div class="pg-chart-head"><h3>Directo, reverberante y total frente a distancia</h3><div class="pg-chart-legend" id="pgChartLegend"></div></div>
  <div class="pg-chart-wrap"><canvas id="pgChart" role="img" aria-label="Gráfica de nivel directo, reverberante y total frente a la distancia"></canvas><div class="pg-tip" id="pgTip" hidden></div></div>
  <p class="pg-caveat">El directo baja 6 dB al doblar la distancia y el reverberante es igual en toda la sala (diap. 74–75). Escala vertical fija: al subir el volumen todo sube y la distancia crítica no se mueve. <b>Datos didácticos:</b> los niveles de cada acondicionamiento son valores de ejemplo, no mediciones de una sala real.</p>
</div>
</div>
</div>
<h3 style="margin:4px 0 -4px;letter-spacing:.8px">EJERCICIOS</h3>
<div id="dcEx"></div>
<p class="safety">Escucha segura: empieza con el volumen físico bajo, sobre todo con el ruido rosa.</p>
<p class="pg-credit">${CREDITO_VOZ} Reverberación: respuesta al impulso sintética con el TR orientativo de cada acondicionamiento.</p>
</section>`;

export function crearSala(raiz) {
const st = {trat: 'sin', dir: 'omni', ganancia: 0, oyente: {x: 15.5, z: 1.4}, mapa: true};

function datos(r) {
  const t = SALA.tratamientos[st.trat];
  return roomAt({directAt1mDb: SALA.directo1m + DIRECTIVIDAD[st.dir].db + st.ganancia, reverberantLevelDb: t.rev + st.ganancia, distanceM: r});
}

// ---------- Escena: sala de actos / pequeño auditorio (26 × 20 × 9 m) ----------
raiz.innerHTML = PLANTILLA;
const host = $('pgCanvas');
const v = crearVisor(host, {fondo: '#0f151c', niebla: [90, 220]});
const has3D = !!v;
const S = {};
const W = SALA.ancho, D = SALA.fondo, H = SALA.alto;
const ESC = {fondo: 6.5, alto: 0.8};                       // escenario: de x = 0 a 6,5 m
const madera = () => mat('#6b4a33', 0.62);

// Cada pared es un grupo con su normal hacia dentro y se oculta cuando la cámara queda detrás
const PAREDES = [];
function grupoPared(punto, normal) { const g = new T.Group(); v.scene.add(g); PAREDES.push({g, p: new T.Vector3(...punto), n: new T.Vector3(...normal)}); return g; }
function plano(w, h, m, pos, rot, padre) { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(...pos); o.rotation.set(...rot); o.receiveShadow = true; padre.add(o); return o; }

// Pantalla con el logotipo de SoundLab (dibujado con la tipografía de la web)
function pantallaLogo() {
  const cv = document.createElement('canvas'); cv.width = 1600; cv.height = 800;
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  const pintar = () => {
    const c = cv.getContext('2d'), g = c.createLinearGradient(0, 0, 1600, 800);
    g.addColorStop(0, '#0b1a24'); g.addColorStop(1, '#123540'); c.fillStyle = g; c.fillRect(0, 0, 1600, 800);
    c.font = '800 230px Manrope, Avenir Next, system-ui, sans-serif'; c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    const w1 = c.measureText('Sound').width, w2 = c.measureText('Lab').width, x0 = (1600 - w1 - w2) / 2 - 90;
    c.fillStyle = '#f1f3fc'; c.fillText('Sound', x0, 440); c.fillStyle = '#36e2e8'; c.fillText('Lab', x0 + w1, 440);
    const alt = [40, 70, 55, 95, 120, 85, 140, 110, 90, 125, 70, 50], col = ['#2fbf71', '#2fbf71', '#58c96a', '#7fd164', '#a5d65c', '#c9d653', '#e3cc4a', '#efb443', '#f2963e', '#ef7639', '#e85a37', '#e04235'];
    alt.forEach((h, i) => { c.fillStyle = col[i]; c.fillRect(x0 + w1 + w2 + 40 + i * 16, 440 - h, 11, h); });
    c.font = '600 54px Manrope, system-ui, sans-serif'; c.fillStyle = '#b4bfd2'; c.textAlign = 'center';
    c.fillText('Electroacústica · UD2 · Distancia crítica', 800, 560);
    tex.needsUpdate = true; v.pedir();
  };
  pintar(); if (document.fonts) document.fonts.load('800 230px Manrope').then(pintar, () => {});
  return new T.MeshStandardMaterial({map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.6});
}

if (has3D) {
  v.alejarMovil = 0.45; v.controls.minDistance = 3; v.controls.maxDistance = 90;
  const suelo = new T.Mesh(new T.PlaneGeometry(W, D), matTex('moqueta', {color: '#3a3f4a', rough: 1, rep: [W / 2, D / 2]}));
  suelo.rotation.x = -Math.PI / 2; suelo.position.set(W / 2, 0, 0); suelo.receiveShadow = true; v.scene.add(suelo);
  const base = new T.Mesh(new T.BoxGeometry(W + 0.6, 0.5, D + 0.6), mat('#1d2228', 1)); base.position.set(W / 2, -0.26, 0); v.scene.add(base);

  // Paredes: frente oscuro (pantalla), laterales y fondo claros con zócalo alto de listones de madera
  const fr = grupoPared([0, H / 2, 0], [1, 0, 0]), fo = grupoPared([W, H / 2, 0], [-1, 0, 0]);
  const iz = grupoPared([W / 2, H / 2, -D / 2], [0, 0, 1]), de = grupoPared([W / 2, H / 2, D / 2], [0, 0, -1]);
  const te = grupoPared([W / 2, H, 0], [0, -1, 0]);
  const yeso = (w, h) => matTex('yeso', {color: '#bdb5a8', rough: 0.95, rep: [w / 3, h / 3]});
  plano(D, H, mat('#20252c', 0.95), [0, H / 2, 0], [0, Math.PI / 2, 0], fr);
  plano(D, H, yeso(D, H), [W, H / 2, 0], [0, -Math.PI / 2, 0], fo);
  plano(W, H, yeso(W, H), [W / 2, H / 2, -D / 2], [0, 0, 0], iz);
  plano(W, H, yeso(W, H), [W / 2, H / 2, D / 2], [0, Math.PI, 0], de);
  plano(W, D, mat('#262b32', 1), [W / 2, H, 0], [Math.PI / 2, 0, 0], te);
  const listones = largo => matTex('madera_listones', {color: '#6b4a33', rough: 0.6, rep: [largo / 1.5, 2]});
  const zocalo = (g, largo, pos, rotY) => { plano(largo, 2.6, listones(largo), pos, [0, rotY, 0], g);
    const r = caja(rotY === 0 || rotY === Math.PI ? largo : 0.08, 0.06, rotY === 0 || rotY === Math.PI ? 0.08 : largo, madera(), pos[0], 2.63, pos[2], g); r.castShadow = false; };
  zocalo(iz, W, [W / 2, 1.3, -D / 2 + 0.03], 0); zocalo(de, W, [W / 2, 1.3, D / 2 - 0.03], Math.PI); zocalo(fo, D, [W - 0.03, 1.3, 0], -Math.PI / 2);
  // Luminarias empotradas en el techo
  const luz = new T.MeshStandardMaterial({color: '#fff6e3', emissive: '#ffe8c0', emissiveIntensity: 1.3});
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) caja(0.5, 0.04, 0.5, luz, 4 + i * 3.8, H - 0.03, -7.5 + j * 5, te);

  // Escenario con atril y mesa, pantalla con el logotipo
  caja(ESC.fondo, ESC.alto, D - 2, mat('#15181c', 0.7), ESC.fondo / 2, ESC.alto / 2, 0, v.scene);
  caja(ESC.fondo + 0.02, 0.04, D - 1.98, matTex('tarima', {color: '#4a3526', rough: 0.45, rep: [ESC.fondo / 2, (D - 2) / 2]}), ESC.fondo / 2, ESC.alto + 0.02, 0, v.scene);
  caja(0.06, 4.6, 9.2, pantallaLogo(), 0.1, 4.9, 0, fr);
  caja(0.04, 4.9, 9.5, mat('#0d0f12', 0.6), 0.06, 4.9, 0, fr);
  const atril = new T.Group(); atril.position.set(4.6, ESC.alto, 3.2); atril.rotation.y = -0.2; v.scene.add(atril);
  caja(0.45, 1.05, 0.6, madera(), 0, 0.53, 0, atril);
  const tapa = caja(0.55, 0.04, 0.68, mat('#3a2a1e', 0.5), 0.05, 1.1, 0, atril); tapa.rotation.z = -0.3;
  new Tubos(0.008, '#1b1e22').seg([0.1, 1.1, 0.2], [0.35, 1.45, 0.15]).construir(atril);
  caja(0.8, 0.75, 2.4, mat('#2a2f36', 0.6), 3.2, ESC.alto + 0.38, -1.2, v.scene);
  caja(0.85, 0.04, 2.5, mat('#e8e8e4', 0.8), 3.2, ESC.alto + 0.77, -1.2, v.scene);

  // Patio de butacas: 15 filas con dos pasillos
  const filas = 15, porFila = 28, n = filas * porFila;
  const tapiz = matTex('tela_butaca', {color: '#5b2a33', rough: 0.95});
  const asiento = new T.InstancedMesh(new T.BoxGeometry(0.5, 0.1, 0.5), tapiz, n), respaldo = new T.InstancedMesh(new T.BoxGeometry(0.08, 0.66, 0.5), tapiz, n);
  const brazos = new T.InstancedMesh(new T.BoxGeometry(0.5, 0.06, 0.06), mat('#1f232a', 0.6, 0.3), n), pie = new T.InstancedMesh(new T.BoxGeometry(0.06, 0.42, 0.06), mat('#1f232a', 0.6, 0.3), n);
  const o = new T.Object3D(); let k = 0;
  const put = (im, i, px, py, pz) => { o.position.set(px, py, pz); o.updateMatrix(); im.setMatrixAt(i, o.matrix); };
  for (let f = 0; f < filas; f++) for (let c = 0; c < porFila; c++) {
    const x = 8 + f * 0.95, z = -D / 2 + 1.3 + c * 0.56 + (c >= 7 ? 1.3 : 0) + (c >= 21 ? 1.3 : 0);
    put(asiento, k, x, 0.45, z); put(respaldo, k, x + 0.27, 0.8, z); put(pie, k, x, 0.21, z); put(brazos, k, x, 0.65, z - 0.27); k++;
  }
  for (const im of [asiento, respaldo, brazos, pie]) { im.castShadow = im.receiveShadow = true; v.scene.add(im); }

  // Control técnico al fondo
  const ctl = new T.Group(); ctl.position.set(W - 1.6, 0, 0); v.scene.add(ctl);
  caja(0.12, 1.05, 5.2, madera(), -0.95, 0.53, 0, ctl);
  caja(0.9, 0.75, 4.4, mat('#202328', 0.7), 0, 0.38, 0, ctl);
  const consola = caja(0.7, 0.08, 2.2, mat('#2d343d', 0.4, 0.3), -0.05, 0.8, 0, ctl); consola.rotation.z = 0.12;
  for (const z of [-1.6, 1.6]) { caja(0.06, 0.34, 0.55, mat('#121417', 0.4), 0.3, 1.0, z, ctl); caja(0.01, 0.28, 0.48, new T.MeshStandardMaterial({color: '#20384a', emissive: '#2d5a78', emissiveIntensity: 0.5}), 0.26, 1.0, z, ctl); }

  // Acondicionamiento (solo visual; el nivel lo dan los datos): cortinas de terciopelo y paneles con grosor
  S.cortinas = []; S.paneles = [];
  const terciopelo = largo => matTex('terciopelo', {color: '#4a1d27', rough: 0.98, rep: [largo / 2.5, 1], lado: T.DoubleSide});
  for (const [g, z, rot] of [[iz, -D / 2 + 0.12, 0], [de, D / 2 - 0.12, Math.PI]]) { const c = new T.Group(); g.add(c); S.cortinas.push(c); plano(W - 8, H - 3, terciopelo(W - 8), [W / 2 + 3.5, 2.8 + (H - 3) / 2, z], [0, rot, 0], c); }
  { const c = new T.Group(); fo.add(c); S.cortinas.push(c); plano(D - 0.6, H - 3, terciopelo(D - 0.6), [W - 0.12, 2.8 + (H - 3) / 2, 0], [0, -Math.PI / 2, 0], c); }
  const tejido = matTex('tela_panel', {color: '#5d6d7e', rough: 1}), marco = mat('#1e2329', 0.7);
  const panel = (g, x, y, z, rotY) => { const p = new T.Group(); p.position.set(x, y, z); p.rotation.y = rotY; caja(1.6, 3.2, 0.12, marco, 0, 0, 0, p); caja(1.5, 3.1, 0.13, tejido, 0, 0, 0.01, p); g.add(p); S.paneles.push(p); };
  for (let i = 0; i < 9; i++) { panel(iz, 6 + i * 2.2, 5, -D / 2 + 0.1, 0); panel(de, 6 + i * 2.2, 5, D / 2 - 0.1, Math.PI); }
  for (let i = 0; i < 7; i++) panel(fo, W - 0.1, 5, -7.2 + i * 2.4, -Math.PI / 2);
  S.setTrat = t => { S.cortinas.forEach(c => c.visible = t === 'cortinas'); S.paneles.forEach(p => p.visible = t === 'tratada'); v.pedir(); };

  // Altavoz en pie en el borde del escenario; apunta siempre al sonómetro
  S.fuente = cajaPuntual(); S.fuente.position.set(SRC.x, ESC.alto, SRC.z); v.scene.add(S.fuente);
  S.oy = sonometro(); S.oy.grupo.scale.setScalar(0.8); v.scene.add(S.oy.grupo);
  const pts = []; for (let i = 0; i <= 200; i++) { const a = i / 200 * 6.2832; pts.push(new T.Vector3(Math.cos(a), 0, Math.sin(a))); }
  S.dc = new T.Line(new T.BufferGeometry().setFromPoints(pts), new T.LineDashedMaterial({color: '#f6ecd6', dashSize: 0.08, gapSize: 0.05, toneMapped: false}));
  S.dc.computeLineDistances(); S.dc.position.set(SRC.x, 0.06, SRC.z); v.scene.add(S.dc);
  S.dcTag = etiqueta({escala: 0.1}); v.scene.add(S.dcTag);
  buildMap();
  v.definirVistas({
    persp: {pos: [W + 9, 15, 19], tgt: [W / 2 - 1, 1, 0]},
    planta: {pos: [W / 2, 34, 0.01], tgt: [W / 2, 0, 0]},
    corte: {pos: [W / 2, 3, 27], tgt: [W / 2, 2.5, 0]},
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
const ZONA = {x0: 7.4, x1: W - 3.2, z0: -D / 2 + 0.6, z1: D / 2 - 0.6};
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
  audio.niveles(q.directLevelDb, q.reverberantLevelDb); comprobarPractica(q, r);
}

const cv = $('pgChart'), cx = cv.getContext('2d'), tip = $('pgTip');
const CH = {r0: 0.5, r1: 32, l0: 45, l1: 100, padL: 46, padR: 130, padT: 14, padB: 34};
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
  for (const r of [0.5, 1, 2, 4, 8, 16, 32]) { cx.strokeStyle = '#2c354880'; cx.beginPath(); cx.moveTo(X(r), CH.padT); cx.lineTo(X(r), h - CH.padB); cx.stroke(); }
  cx.restore();
  cx.fillStyle = '#a1acc3'; cx.textAlign = 'right'; for (let l = 50; l <= 100; l += 10) cx.fillText(l, CH.padL - 6, Y(l));
  cx.textAlign = 'center'; for (const r of (w < 560 ? [0.5, 2, 8, 32] : [0.5, 1, 2, 4, 8, 16, 32])) cx.fillText(fmt(r, r < 1 ? 2 : 0).replace(/,?0+$/, '') + ' m', X(r), h - CH.padB + 14);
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
function aplicarTrat() { if (has3D) S.setTrat(st.trat); audio.tiempoReverberacion(SALA.tratamientos[st.trat].tr); paintMap(); actualizar(); }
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
const alRedimensionar = () => { if (has3D) v.ajustar(); dibujar(); };
window.addEventListener('resize', alRedimensionar);
const roGraf = new ResizeObserver(() => dibujar()); roGraf.observe(cv);

// ---------- Audio: voz seca, directo y reverberante con las mismas reglas de nivel ----------
const audio = new MotorAudio({escuchaDb: ESCUCHA_INICIAL, offsetDb: DESPLAZAMIENTO.sala, fuente: 'voz', conSala: true});
audio.tiempoReverberacion(SALA.tratamientos[st.trat].tr);
$('pgPlay').addEventListener('click', async () => {
  const b = $('pgPlay');
  if (audio.sonando) { audio.stop(); b.textContent = '▶ Escuchar'; b.setAttribute('aria-pressed', 'false'); return; }
  b.textContent = 'Cargando…';
  try { const ok = await audio.play(); if (!b.isConnected) return; actualizar(); b.textContent = ok ? '■ Parar' : '▶ Escuchar'; b.setAttribute('aria-pressed', String(ok)); }
  catch (e) { if (!b.isConnected) return; b.textContent = '▶ Escuchar'; $('pgClip').hidden = false; $('pgClip').textContent = 'No se ha podido cargar el audio.'; }
});
seg('pgFuente', 'f', x => audio.fuente(x));
seg('dcModo', 'm', x => audio.modoEscucha(x));
$('pgVol').addEventListener('input', e => { const d = +e.target.value; $('pgVolV').textContent = (d > 0 ? '+' : d < 0 ? '−' : '') + Math.abs(d) + ' dB'; audio.volumenEscucha(d); });
let clipHasta = 0;
audio.avisoPico = p => { const ahora = performance.now(); if (p > UMBRAL_LIMITADOR) clipHasta = ahora + 1500; $('pgClip').hidden = ahora > clipHasta; };

// ---------- Prácticas guiadas: se comprueban con el estado del simulador ----------
// Butaca de la zona central a 6,4 m del altavoz: solo llega el directo con sala tratada y altavoz directivo (Dc = 7,08 m)
const BUTACA = (() => { const dx = W / 2 + 1 - SRC.x, dz = 0 - SRC.z, l = Math.hypot(dx, dz); return {x: SRC.x + 6.4 * dx / l, z: SRC.z + 6.4 * dz / l}; })();
let usoIr = false, g0 = 0;
$('dcIr').addEventListener('click', () => { usoIr = true; });
const practicas = montarPracticas($('dcGuide'), [
  {titulo: 'Encuentra la distancia crítica', objetivo: 'Sin usar «Ir a la distancia crítica», mueve el sonómetro hasta que el directo y el reverberante se igualen (±0,5 dB). Mira cuánto marca el total.',
    empezar: () => { usoIr = false; },
    ok: e => !usoIr && Math.abs(e.dr) < 0.5,
    resultado: e => 'A ' + fmt(e.r, 2) + ' m directo y sala valen lo mismo y el total marca 3 dB más que cada uno.'},
  {titulo: 'Más volumen no es la solución', objetivo: 'Colócate en la distancia crítica y sube la ganancia al menos 6 dB. ¿Se mueve la distancia crítica? ¿Cambia la diferencia entre directo y sala?',
    empezar: () => { g0 = st.ganancia; },
    ok: e => e.g >= g0 + 6 && Math.abs(e.dr) < 0.5,
    resultado: e => 'Todo ha subido ' + (e.g - g0) + ' dB, pero directo − sala sigue en ' + fmt(e.dr) + ' dB y Dc sigue en ' + fmt(e.dc, 2) + ' m. Suena más fuerte e igual de confuso.'},
  {titulo: 'Que el centro del patio entienda la charla', objetivo: 'El sonómetro está en una butaca del centro del patio. Sin tocar el volumen, consigue que allí mande el directo (directo ≥ sala) cambiando el acondicionamiento y el altavoz.',
    empezar: () => { setOyente(BUTACA.x, BUTACA.z); },
    ok: e => Math.hypot(e.x - BUTACA.x, e.z - BUTACA.z) < 0.7 && e.dr >= 0,
    resultado: e => 'Con la sala ' + SALA.tratamientos[st.trat].nombre.toLowerCase() + ' y el altavoz ' + DIRECTIVIDAD[st.dir].nombre.toLowerCase() + ', Dc = ' + fmt(e.dc, 2) + ' m llega hasta esa butaca.'},
  {titulo: 'Micrófono para grabar la charla', objetivo: 'Busca un sitio en el público donde el directo supere a la sala en 6 dB o más: ahí un micrófono capta la charla y no la sala. Puedes cambiar el acondicionamiento y el altavoz.',
    ok: e => e.dr >= 6,
    resultado: e => 'A ' + fmt(e.r, 2) + ' m el directo va ' + fmt(e.dr) + ' dB por encima. Con 6 dB estás a la mitad de la distancia crítica (' + fmt(e.dc, 2) + ' m): el directo pierde 6 dB al doblar la distancia.'},
]);
function comprobarPractica(q, r) { practicas.comprobar({dr: q.directLevelDb - q.reverberantLevelDb, dc: q.criticalDistanceM, r, g: st.ganancia, x: st.oyente.x, z: st.oyente.z}); }

window.PG = {info: () => has3D ? {...v.renderer.info.render, geometrias: v.renderer.info.memory.geometries, texturas: v.renderer.info.memory.textures} : null, st, setView, setOyente, audio, cam(p, q) { v.camera.position.set(...p); v.controls.target.set(...q); v.controls.update(); v.pedir(); }};

montarEjercicios($('dcEx'), 'dc');
if (has3D) { v.ajustar(); setView('persp', true); }
aplicarTrat(); setOyente(st.oyente.x, st.oyente.z);

return {
  desmontar() {
    audio.cerrar(); roGraf.disconnect(); window.removeEventListener('resize', alRedimensionar);
    if (has3D) v.destruir();
    if (window.PG && window.PG.st === st) delete window.PG;
  },
};
}
