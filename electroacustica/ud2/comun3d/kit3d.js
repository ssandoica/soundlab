/* SoundLab · kit 3D común (Claude) · usado por Propagación y, más adelante, por Retardos.
   Solo dibuja: no calcula tiempos ni niveles. Cada laboratorio pasa sus datos desde su motor.
   Contenido: visor (render bajo demanda), materiales, terreno, tubos/truss instanciados, escenario,
   cajas acústicas, carpa de control, público, sonómetro, etiquetas y frentes de onda. */
import * as T from './vendor/three-soundlab.js';
export {T};

// ---------- Paleta de materiales (sobria; el brillo queda para las ondas) ----------
export const COLOR = {
  onda: '#36e2e8', caja: '#23272e', rejilla: '#3a4049', acero: '#9aa3ad', aceroOsc: '#5b636d',
  tarima: '#4a3f36', lona: '#1d232b', telon: '#262a31', hierba: '#2f4a2c', tierra: '#3b3a31',
};
const _mats = new Map();
export function mat(color, rough = 0.8, metal = 0.05) {
  const k = color + rough + metal;
  if (!_mats.has(k)) _mats.set(k, new T.MeshStandardMaterial({color, roughness: rough, metalness: metal}));
  return _mats.get(k);
}
export function caja(w, h, d, m, x = 0, y = 0, z = 0, padre) {
  const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true; if (padre) padre.add(o); return o;
}

// ---------- Visor ----------
export function crearVisor(host, {fondo = '#0c151d', niebla = [160, 360], sombras = true} = {}) {
  let renderer;
  try { renderer = new T.WebGLRenderer({antialias: true}); } catch (e) { return null; }
  const pocos = Math.min(window.innerWidth, window.innerHeight) < 600;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, pocos ? 1.5 : 1.75));
  renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = sombras && !pocos; renderer.shadowMap.type = T.PCFShadowMap;
  host.appendChild(renderer.domElement);
  const scene = new T.Scene(); scene.background = new T.Color(fondo); scene.fog = new T.Fog(fondo, niebla[0], niebla[1]);
  const camera = new T.PerspectiveCamera(42, 1, 0.3, 900);
  const controls = new T.OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08; controls.maxPolarAngle = Math.PI / 2 - 0.03;
  controls.minDistance = 4; controls.maxDistance = 280;

  // Luz de atardecer: cielo frío, rebote cálido del suelo, sol bajo con sombras y un relleno desde el público
  scene.add(new T.HemisphereLight('#c3d3ea', '#4a4032', 1.5));
  const sol = new T.DirectionalLight('#ffe2bd', 2.2); sol.position.set(70, 75, 45);
  sol.castShadow = renderer.shadowMap.enabled; sol.shadow.mapSize.set(2048, 2048);
  Object.assign(sol.shadow.camera, {left: -70, right: 70, top: 70, bottom: -70, near: 10, far: 260}); sol.shadow.bias = -0.0004;
  sol.target.position.set(20, 0, 0); scene.add(sol, sol.target);
  const relleno = new T.DirectionalLight('#9fb6d6', 0.7); relleno.position.set(120, 30, -40); scene.add(relleno);

  const v = {renderer, scene, camera, controls, sol, necesita: true, hooks: [], vistas: {}, tween: null}; _visor = v;
  controls.addEventListener('change', () => { v.necesita = true; });
  v.pedir = () => { v.necesita = true; };
  v.render = () => renderer.render(scene, camera);
  v.ajustar = () => { const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); v.necesita = true; };
  v.definirVistas = vistas => { v.vistas = vistas; };
  v.vista = (nombre, inmediata) => {
    const to0 = v.vistas[nombre]; if (!to0) return;
    // En pantallas estrechas (móvil en vertical) la cámara se aleja para que el escenario entre entero
    const k = camera.aspect < 1.25 ? Math.pow(1.25 / camera.aspect, v.alejarMovil ?? 0.85) : 1;
    const to = {tgt: to0.tgt, pos: to0.pos.map((p, i) => to0.tgt[i] + (p - to0.tgt[i]) * k)};
    if (inmediata) { camera.position.set(...to.pos); controls.target.set(...to.tgt); controls.update(); v.necesita = true; return; }
    v.tween = {t0: performance.now(), p0: camera.position.clone(), q0: controls.target.clone(), p1: new T.Vector3(...to.pos), q1: new T.Vector3(...to.tgt)};
  };
  const ray = new T.Raycaster(), ndc = new T.Vector2();
  v.rayo = e => { const r = renderer.domElement.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera); return ray; };
  let raf = 0, vivo = true;
  function bucle(ahora) {
    if (!vivo) return;
    raf = requestAnimationFrame(bucle);
    if (v.tween) {
      const k = Math.min(1, (ahora - v.tween.t0) / 650), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2;
      camera.position.lerpVectors(v.tween.p0, v.tween.p1, e); controls.target.lerpVectors(v.tween.q0, v.tween.q1, e);
      if (k === 1) v.tween = null; v.necesita = true;
    }
    controls.update();
    for (const h of v.hooks) if (h(ahora)) v.necesita = true;   // un hook devuelve true si ha movido algo
    if (v.necesita && !document.hidden) { renderer.render(scene, camera); v.necesita = false; }
  }
  window.addEventListener('resize', v.ajustar);
  // El contenedor puede cambiar de tamaño sin que cambie la ventana (hoja de estilos que llega tarde,
  // rejilla que se recoloca): se vigila el propio contenedor.
  const ro = new ResizeObserver(() => v.ajustar()); ro.observe(host);
  raf = requestAnimationFrame(bucle);
  // Libera la GPU al salir del laboratorio: bucle, oyentes, geometrías, materiales, texturas y contexto
  v.destruir = () => {
    vivo = false; cancelAnimationFrame(raf); ro.disconnect(); window.removeEventListener('resize', v.ajustar); controls.dispose();
    const vistos = new Set();
    scene.traverse(o => {
      if (o.geometry && !vistos.has(o.geometry)) { vistos.add(o.geometry); o.geometry.dispose(); }
      for (const m of [].concat(o.material || [])) if (!vistos.has(m)) { vistos.add(m); for (const k of ['map']) if (m[k]) m[k].dispose(); m.dispose(); }
    });
    _mats.clear(); _rejilla = null;
    renderer.dispose(); renderer.forceContextLoss(); renderer.domElement.remove();
    if (_visor === v) _visor = null;
  };
  return v;
}

// ---------- Texturas: las de comun3d/texturas/ (GPT) si existen; si no, la procedural ----------
const BASE_TEX = new URL('./texturas/', import.meta.url);
export function texturaOpcional(nombre, respaldo, {repetir = null} = {}) {
  // Devuelve el respaldo al momento y lo sustituye en el material cuando llega la imagen.
  const destino = {tex: respaldo, materiales: []};
  const img = new Image();
  img.onload = () => {
    const t = new T.CanvasTexture(img); t.colorSpace = T.SRGBColorSpace;
    if (repetir) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.copy(respaldo.repeat); }
    destino.tex = t; for (const m of destino.materiales) { m.map = t; m.needsUpdate = true; }
    if (_visor) _visor.pedir();
  };
  img.onerror = () => {};                      // sin imagen: se queda la procedural
  // Solo se piden las que figuran en texturas/manifest.json (lo mantiene GPT): sin errores 404 en consola
  manifiesto.then(lista => { const f = lista.find(x => x === nombre + '_color.webp' || x.startsWith(nombre + '_color.')); if (f) img.src = new URL(f, BASE_TEX).href; });
  return destino;
}
const manifiesto = fetch(new URL('manifest.json', BASE_TEX)).then(r => r.ok ? r.json() : []).then(j => Array.isArray(j) ? j : (j.texturas || [])).catch(() => []);
let _visor = null;
// Material con textura de color de texturas/ (si está en el manifiesto). Mientras no llega, o si no
// existe, usa el color plano de respaldo. rep: repeticiones [u, v] sobre la cara (1 = la textura una vez).
const _imgs = new Map();
function imagen(nombre) {
  if (!_imgs.has(nombre)) _imgs.set(nombre, manifiesto.then(lista => new Promise(ok => {
    const f = lista.find(x => x === nombre + '_color.webp' || x.startsWith(nombre + '_color.')); if (!f) return ok(null);
    const img = new Image(); img.onload = () => ok(img); img.onerror = () => ok(null); img.src = new URL(f, BASE_TEX).href;
  })));
  return _imgs.get(nombre);
}
export function matTex(nombre, {color = '#888', rough = 0.85, metal = 0, rep = [1, 1], lado = T.FrontSide} = {}) {
  const m = new T.MeshStandardMaterial({color, roughness: rough, metalness: metal, side: lado});
  imagen(nombre).then(img => {
    if (!img) return;
    const t = new T.CanvasTexture(img); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(...rep);
    t.anisotropy = _visor ? _visor.renderer.capabilities.getMaxAnisotropy() : 1;
    m.map = t; m.color.set('#ffffff'); m.needsUpdate = true; if (_visor) _visor.pedir();
  });
  return m;
}

// ---------- Texturas procedurales (respaldo; sin imágenes externas) ----------
function lienzo(w, h, pintar) { const c = document.createElement('canvas'); c.width = w; c.height = h; pintar(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }
let _semilla = 11; const azar = () => (_semilla = (_semilla * 16807) % 2147483647) / 2147483647;
export function semilla(s) { _semilla = s; }

export function terreno(v, {tam = 700, centro = [40, 0]} = {}) {
  const tex = lienzo(512, 512, (c, w, h) => {
    c.fillStyle = COLOR.hierba; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) { const l = 30 + azar() * 28, s = 22 + azar() * 18; c.fillStyle = `hsl(${95 + azar() * 25} ${s}% ${l * 0.55}%)`; c.fillRect(azar() * w, azar() * h, 2 + azar() * 3, 2 + azar() * 3); }
    for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(70,62,45,.25)'; c.beginPath(); c.ellipse(azar() * w, azar() * h, 10 + azar() * 30, 6 + azar() * 16, azar() * 3, 0, 7); c.fill(); }
  });
  tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.repeat.set(tam / 8, tam / 8);   // una repetición cada 8 m
  const op = texturaOpcional('hierba', tex, {repetir: true});
  const m = new T.MeshStandardMaterial({map: tex, roughness: 1}); op.materiales.push(m);
  const suelo = new T.Mesh(new T.PlaneGeometry(tam, tam), m); suelo.rotation.x = -Math.PI / 2; suelo.position.set(centro[0], -0.01, centro[1]);
  suelo.receiveShadow = true; v.scene.add(suelo); return suelo;
}
const texRejilla = () => lienzo(64, 64, (c, w, h) => { c.fillStyle = '#2c3138'; c.fillRect(0, 0, w, h); c.fillStyle = '#1a1d22'; for (let y = 2; y < h; y += 4) for (let x = (y % 8 ? 2 : 4); x < w; x += 4) c.fillRect(x, y, 2, 2); });
let _rejilla; const matRejilla = () => (_rejilla ||= matTex('rejilla', {color: '#2a2e35', rough: 0.95, rep: [3, 1]}));

// ---------- Tubos instanciados (truss, barandillas, patas): una sola llamada de dibujo ----------
export class Tubos {
  constructor(radio = 0.025, color = COLOR.acero) { this.segs = []; this.radio = radio; this.m = mat(color, 0.4, 0.75); }
  seg(a, b, r) { this.segs.push([a, b, r || this.radio]); return this; }
  truss(a, b, ancho = 0.3, paso = 0.5) {   // truss cuadrado: 4 cordones + diagonales en zigzag por cara
    const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), L = d.length(); d.normalize();
    const ref = Math.abs(d.y) > 0.9 ? new T.Vector3(1, 0, 0) : new T.Vector3(0, 1, 0);
    const u = new T.Vector3().crossVectors(d, ref).normalize().multiplyScalar(ancho / 2), w = new T.Vector3().crossVectors(d, u).normalize().multiplyScalar(ancho / 2);
    const esq = [u.clone().add(w), u.clone().sub(w), u.clone().negate().sub(w), u.clone().negate().add(w)];
    for (const e of esq) this.seg(A.clone().add(e).toArray(), B.clone().add(e).toArray(), this.radio * 1.4);
    const n = Math.max(1, Math.round(L / paso));
    for (let f = 0; f < 4; f++) { const e1 = esq[f], e2 = esq[(f + 1) % 4];
      for (let i = 0; i < n; i++) { const p0 = A.clone().addScaledVector(d, L * i / n), p1 = A.clone().addScaledVector(d, L * (i + 1) / n);
        const [x, y] = i % 2 ? [e1, e2] : [e2, e1]; this.seg(p0.clone().add(x).toArray(), p1.clone().add(y).toArray()); } }
    return this;
  }
  construir(padre) {
    const geo = new T.CylinderGeometry(1, 1, 1, 6), im = new T.InstancedMesh(geo, this.m, this.segs.length);
    const o = new T.Object3D(), up = new T.Vector3(0, 1, 0);
    this.segs.forEach(([a, b, r], i) => {
      const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), L = d.length();
      o.position.copy(A).addScaledVector(d, 0.5); o.quaternion.setFromUnitVectors(up, d.normalize()); o.scale.set(r, L, r); o.updateMatrix(); im.setMatrixAt(i, o.matrix);
    });
    im.castShadow = true; padre.add(im); return im;
  }
}

// ---------- Escenario con cubierta de truss (frente mirando a +x) ----------
export function escenario(v, {ancho = 20, fondo = 11, altoTarima = 1.5, altoCubierta = 13, x = -5.5} = {}) {
  const g = new T.Group(), tub = new Tubos(0.03);
  const x0 = x - fondo / 2, x1 = x + fondo / 2, z0 = -ancho / 2, z1 = ancho / 2, top = altoCubierta;
  caja(fondo, altoTarima, ancho, mat(COLOR.tarima, 0.9), x, altoTarima / 2, 0, g);
  caja(fondo + 0.2, 0.08, ancho + 0.2, matTex('tarima', {color: '#2a2522', rough: 0.7, rep: [fondo / 2, ancho / 2]}), x, altoTarima + 0.04, 0, g);   // suelo de escenario
  caja(0.3, altoCubierta - 1, ancho - 1, matTex('telon', {color: COLOR.telon, rough: 1, rep: [ancho / 8, 1]}), x - fondo / 2 + 0.4, altoTarima + (altoCubierta - 1) / 2, 0, g); // telón de fondo
  for (const s of [-1, 1]) caja(2.2, altoCubierta - 4, 0.06, mat('#262b33', 1), x1 - 1.4, altoCubierta / 2 + 0.5, s * (ancho / 2 - 0.6), g); // patas de telón laterales
  for (const [xx, zz] of [[x0, z0], [x0, z1], [x1, z0], [x1, z1]]) tub.truss([xx, 0, zz], [xx, top, zz], 0.4, 0.5);   // torres
  tub.truss([x0, top, z0], [x1, top, z0], 0.4).truss([x0, top, z1], [x1, top, z1], 0.4)
     .truss([x1, top, z0], [x1, top, z1], 0.4).truss([x0, top, z0], [x0, top, z1], 0.4)
     .truss([x - 1, top - 0.1, z0], [x - 1, top - 0.1, z1], 0.3);                                     // cubierta y barra intermedia
  tub.construir(g);
  const lona = new T.Mesh(new T.BoxGeometry(fondo + 1.6, 0.12, ancho + 1.6), matTex('lona', {color: COLOR.lona, rough: 0.95, rep: [4, 7]}));
  lona.position.set(x - 0.2, top + 0.6, 0); lona.rotation.z = -0.06; lona.castShadow = true; g.add(lona);
  for (const s of [-1, 1]) { const pl = caja(1.6, 0.1, 1.6, mat(COLOR.aceroOsc, 0.6, 0.5), x1, 0.05, s * ancho / 2, g); pl.castShadow = false; }  // bases
  v.scene.add(g);
  return {grupo: g, frente: x1, colgado: [x1 - 0.6, top - 0.4, 0], altoTarima};
}

// ---------- Cajas acústicas ----------
function modulo(w, h, d, padre, giro = 0) {   // caja con rejilla frontal y herrajes laterales
  const g = new T.Group(); g.rotation.z = -giro;
  caja(d, h, w, mat(COLOR.caja, 0.75), 0, 0, 0, g);
  const rej = new T.Mesh(new T.PlaneGeometry(w * 0.94, h * 0.84), matRejilla()); rej.position.set(d / 2 + 0.003, 0, 0); rej.rotation.y = Math.PI / 2; g.add(rej);
  for (const s of [-1, 1]) caja(d * 0.5, h * 0.7, 0.02, mat(COLOR.aceroOsc, 0.5, 0.6), -d * 0.15, 0, s * (w / 2 + 0.01), g);
  padre.add(g); return g;
}
export function lineArray({n = 14, altoCaja = 0.42, ancho = 1.3, curva = [0, 0, .5, .5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 7, 8]} = {}) {
  const g = new T.Group(), tub = new Tubos(0.02, COLOR.aceroOsc);
  caja(0.8, 0.1, ancho + 0.2, mat(COLOR.aceroOsc, 0.5, 0.6), 0, 0.05, 0, g);         // bumper
  tub.seg([0, 0.1, -0.4], [0, 1.2, 0]).seg([0, 0.1, 0.4], [0, 1.2, 0]).construir(g);   // eslingas
  let y = 0, x = 0, ang = 0;
  for (let i = 0; i < n; i++) {
    ang += (curva[i] || 0) * Math.PI / 180;
    const m = modulo(ancho, altoCaja - 0.02, 0.62, g, ang);
    // Cada caja apunta más hacia abajo que la anterior: la columna se curva hacia atrás (J vista de lado)
    m.position.set(x - Math.sin(ang) * altoCaja / 2, y - Math.cos(ang) * altoCaja / 2, 0);
    y -= Math.cos(ang) * altoCaja; x -= Math.sin(ang) * altoCaja;
  }
  g.userData.longitud = -y; return g;          // la longitud L del modelo ideal la decide el laboratorio
}
export function cajaPuntual() {
  const g = new T.Group(), tub = new Tubos(0.022, COLOR.aceroOsc);
  tub.seg([0, 0, 0], [0, 1.9, 0], 0.025);
  for (let i = 0; i < 3; i++) { const a = i * 2.094; tub.seg([0, 0.55, 0], [Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6]); }
  tub.construir(g);
  const c = modulo(0.62, 0.95, 0.55, g); c.position.y = 2.35;
  g.userData.centro = 2.35; return g;
}

// ---------- Carpa de control (sin altavoces: no simulamos refuerzo) ----------
export function carpaControl(v, x, z) {
  const g = new T.Group(), tub = new Tubos(0.04, COLOR.acero);
  for (const a of [-2.2, 2.2]) for (const b of [-2.2, 2.2]) tub.seg([a, 0, b], [a, 2.6, b]);
  tub.construir(g);
  const techo = new T.Mesh(new T.ConeGeometry(3.4, 1.2, 4, 1), mat('#d9d6cf', 0.95)); techo.position.y = 3.2; techo.rotation.y = Math.PI / 4; techo.castShadow = true; g.add(techo);
  caja(4.6, 0.9, 1.0, mat('#24282e', 0.7), 0, 0.45, 1.6, g);                                // valla frontal
  caja(1.0, 0.85, 2.2, mat('#1c1f24', 0.6), -0.2, 0.42, 0, g);                              // mesa
  caja(0.9, 0.04, 2.0, mat('#3a4552', 0.35, 0.3), -0.2, 0.87, 0, g);                        // superficie de control
  g.position.set(x, 0, z); g.rotation.y = -Math.PI / 2; v.scene.add(g); return g;
}

// ---------- Público ----------
export function publico(v, {n = 900, dentro, semilla: s = 7} = {}) {
  semilla(s);
  const ropa = ['#5d6b7c', '#7a5c4e', '#4f6152', '#8a8170', '#6a5a78', '#3f4a5c', '#9a6b4f', '#56636b', '#b7ab94', '#384150'];
  const piel = ['#c9a185', '#a7795b', '#e0bea2', '#7d5640', '#d6ad8e'];
  const cuerpo = new T.InstancedMesh(new T.CapsuleGeometry(0.2, 0.85, 2, 6), new T.MeshStandardMaterial({roughness: 0.9}), n);   // poco detalle: se ven de lejos y son miles
  const cabeza = new T.InstancedMesh(new T.SphereGeometry(0.12, 7, 5), new T.MeshStandardMaterial({roughness: 0.8}), n);
  const o = new T.Object3D(), c = new T.Color(); let k = 0, intentos = 0;
  while (k < n && intentos++ < n * 20) {
    const p = dentro(azar, azar); if (!p) continue;
    const alto = 0.88 + azar() * 0.2;
    o.position.set(p[0], 0.62 * alto, p[1]); o.rotation.set(0, azar() * 6.28, (azar() - 0.5) * 0.08); o.scale.set(1, alto, 1); o.updateMatrix();
    cuerpo.setMatrixAt(k, o.matrix); c.set(ropa[Math.floor(azar() * ropa.length)]); cuerpo.setColorAt(k, c);
    o.position.y = 1.32 * alto + 0.12; o.scale.set(1, 1, 1); o.updateMatrix(); cabeza.setMatrixAt(k, o.matrix); c.set(piel[Math.floor(azar() * piel.length)]); cabeza.setColorAt(k, c);
    k++;
  }
  cuerpo.count = cabeza.count = k; cuerpo.castShadow = true; cuerpo.receiveShadow = true;
  v.scene.add(cuerpo, cabeza); return {cuerpo, cabeza};
}

// Personas de baja resolución con forma humana (piernas, tronco, brazos y cabeza) en un solo InstancedMesh.
// Unas ~150 caras por persona: miles caben sin problema también en el móvil. El color de cada persona va en el
// color de instancia; el sombreado de piernas, brazos y cabeza va en el color de vértice.
function fundir(partes) {
  const pos = [], nor = [], col = [], idx = []; let base = 0;
  for (const [geo, matriz, gris] of partes) {
    const g = geo; g.applyMatrix4(matriz);
    const P = g.attributes.position, N = g.attributes.normal;
    for (let i = 0; i < P.count; i++) { pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(N.getX(i), N.getY(i), N.getZ(i)); col.push(gris, gris, gris); }
    if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) idx.push(base + i);
    base += P.count; g.dispose();
  }
  const r = new T.BufferGeometry();
  r.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); r.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
  r.setAttribute('color', new T.Float32BufferAttribute(col, 3)); r.setIndex(idx); return r;
}
function figura(brazosArriba, sentado = false) {
  const M = (x, y, z, rz = 0, rx = 0) => new T.Matrix4().makeRotationZ(rz).multiply(new T.Matrix4().makeRotationX(rx)).setPosition(x, y, z);
  if (sentado) {                                                               // mira hacia +x, cadera sobre el asiento
    const partes = [];
    for (const s of [-1, 1]) partes.push(
      [new T.BoxGeometry(0.44, 0.14, 0.14), M(0.2, 0.57, s * 0.085), 0.55],      // muslos
      [new T.BoxGeometry(0.13, 0.5, 0.13), M(0.4, 0.25, s * 0.085), 0.55],       // piernas
      [new T.BoxGeometry(0.085, 0.42, 0.085), M(0.1, 0.83, s * 0.24, -0.5), 0.9]); // brazos
    partes.push([new T.CylinderGeometry(0.19, 0.15, 0.6, 8), M(-0.02, 0.93, 0), 1], [new T.SphereGeometry(0.115, 8, 6), M(-0.02, 1.38, 0), 1.45]);
    return fundir(partes);
  }
  const partes = [
    [new T.BoxGeometry(0.13, 0.82, 0.14), M(0, 0.41, -0.085), 0.55],            // piernas
    [new T.BoxGeometry(0.13, 0.82, 0.14), M(0, 0.41, 0.085), 0.55],
    [new T.CylinderGeometry(0.19, 0.15, 0.62, 8), M(0, 1.12, 0), 1],            // tronco
    [new T.SphereGeometry(0.115, 8, 6), M(0, 1.59, 0), 1.45],                   // cabeza
  ];
  for (const s of [-1, 1]) partes.push(brazosArriba
    ? [new T.BoxGeometry(0.085, 0.6, 0.085), M(0, 1.66, s * 0.3, 0, -s * 0.35), 0.9]
    : [new T.BoxGeometry(0.085, 0.6, 0.085), M(0, 1.1, s * 0.25, 0, s * 0.08), 0.9]);
  return fundir(partes);
}
// v: visor; dentro(azar) → [x, z] o null; mira: punto [x, z] hacia el que miran; arriba(x, z) → probabilidad de brazos en alto
export function gente(v, {n = 1500, dentro, puntos, sentado = false, giro = 0.7, mira = [0, 0], arriba = () => 0, colores = ['#6f8293', '#7c8ea0', '#62758a', '#8797a6', '#5a6b7c', '#7a8592'], semilla: s = 5} = {}) {
  semilla(s);
  const mat = new T.MeshStandardMaterial({roughness: 0.85, vertexColors: true});
  if (puntos) n = puntos.length;
  const tipos = [new T.InstancedMesh(figura(false, sentado), mat, n), new T.InstancedMesh(figura(!sentado, sentado), mat, n)];
  const cuenta = [0, 0], o = new T.Object3D(), c = new T.Color(); let intentos = 0;
  while (cuenta[0] + cuenta[1] < n && intentos < (puntos ? n : n * 30)) {
    const p = puntos ? puntos[intentos++] : (intentos++, dentro(azar)); if (!p) continue;
    const t = azar() < arriba(p[0], p[1]) ? 1 : 0, alto = 0.9 + azar() * 0.18;
    o.position.set(p[0], 0, p[1]); o.rotation.set(0, Math.atan2(-(mira[1] - p[1]), mira[0] - p[0]) + (azar() - 0.5) * giro, 0); o.scale.set(alto, alto, alto); o.updateMatrix();
    const im = tipos[t], k = cuenta[t]++; im.setMatrixAt(k, o.matrix);
    c.set(colores[Math.floor(azar() * colores.length)]); im.setColorAt(k, c);
  }
  tipos.forEach((im, t) => { im.count = cuenta[t]; im.castShadow = false; im.receiveShadow = true; v.scene.add(im); });
  return tipos;
}

// Pantalla con el logotipo de SoundLab (tipografía de la web) y un subtítulo
export function pantallaLogo(v, subtitulo) {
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
    c.fillText(subtitulo, 800, 560);
    tex.needsUpdate = true; v.pedir();
  };
  pintar(); if (document.fonts) document.fonts.load('800 230px Manrope').then(pintar, () => {});
  return new T.MeshStandardMaterial({map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.55, roughness: 0.6});
}

// Haces de luz de escenario: conos aditivos muy tenues (decoración, no forman parte del modelo acústico)
export function focos(v, {origenes, direccion, largo = 34, radio = 4, color = '#d8ecff', opacidad = 0.07}) {
  const g = new T.Group(), geo = new T.ConeGeometry(radio, largo, 20, 1, true); geo.translate(0, -largo / 2, 0);
  const m = new T.MeshBasicMaterial({color, transparent: true, opacity: opacidad, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false});
  origenes.forEach((p, i) => {
    const h = new T.Mesh(geo, m), d = new T.Vector3(...direccion(i)).normalize();
    h.position.set(...p); h.quaternion.setFromUnitVectors(new T.Vector3(0, -1, 0), d); h.renderOrder = 2; g.add(h);
  });
  v.scene.add(g); return g;
}

// ---------- Etiquetas y sonómetro ----------
export function etiqueta({ancho = 256, alto = 96, escala = 0.12} = {}) {
  const cv = document.createElement('canvas'); cv.width = ancho; cv.height = alto;
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  const s = new T.Sprite(new T.SpriteMaterial({map: tex, toneMapped: false, depthTest: false, sizeAttenuation: false}));
  s.scale.set(escala, escala * alto / ancho, 1); s.center.set(0.5, 0); s.renderOrder = 20;
  s.userData.pintar = (texto, {fondo = '#10161ceb', borde = '#f2d36b', tinta = '#f6f1dc'} = {}) => {
    const c = cv.getContext('2d'); c.clearRect(0, 0, ancho, alto);
    c.fillStyle = fondo; c.strokeStyle = borde; c.lineWidth = 4; c.beginPath(); c.roundRect(4, 4, ancho - 8, alto - 28, 12); c.fill(); c.stroke();
    c.fillStyle = borde; c.beginPath(); c.moveTo(ancho / 2 - 12, alto - 24); c.lineTo(ancho / 2, alto - 4); c.lineTo(ancho / 2 + 12, alto - 24); c.fill();
    c.fillStyle = tinta; c.font = '700 40px JetBrains Mono, monospace'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(texto, ancho / 2, (alto - 24) / 2 + 2);
    tex.needsUpdate = true;
  };
  return s;
}
export function letra(txt) {
  const tex = lienzo(64, 64, (c) => { c.fillStyle = '#f6f1dc'; c.beginPath(); c.arc(32, 32, 28, 0, 7); c.fill(); c.fillStyle = '#10131e'; c.font = '700 36px Manrope, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(txt, 32, 34); });
  const s = new T.Sprite(new T.SpriteMaterial({map: tex, toneMapped: false, depthTest: false, sizeAttenuation: false})); s.scale.set(0.035, 0.035, 1); s.renderOrder = 19; return s;
}
export function sonometro() {
  const g = new T.Group(), tub = new Tubos(0.016, '#c8ced6');
  for (let i = 0; i < 3; i++) { const a = i * 2.094; tub.seg([0, 1.05, 0], [Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38]); }
  tub.seg([0, 1.05, 0], [0, 1.45, 0], 0.02).construir(g);
  const cab = new T.Group(); cab.position.y = 1.62; g.add(cab);
  caja(0.1, 0.36, 0.09, mat('#e8c547', 0.5), 0, 0, 0, cab);                                // cuerpo amarillo: se distingue del público
  const mic = new T.Mesh(new T.CylinderGeometry(0.018, 0.03, 0.22, 12), mat('#b8bec6', 0.35, 0.7)); mic.position.y = 0.29; cab.add(mic);
  const bola = new T.Mesh(new T.SphereGeometry(0.05, 14, 10), mat('#e9ecef', 0.95)); bola.position.y = 0.42; cab.add(bola);
  const anillo = new T.Mesh(new T.RingGeometry(1.0, 1.25, 56), new T.MeshBasicMaterial({color: '#f2d36b', transparent: true, opacity: 0.95, toneMapped: false, depthWrite: false}));
  anillo.rotation.x = -Math.PI / 2; anillo.position.y = 0.05; anillo.renderOrder = 5; g.add(anillo);
  const zona = new T.Mesh(new T.CylinderGeometry(2.2, 2.2, 3, 8), new T.MeshBasicMaterial({visible: false})); zona.position.y = 1.5; g.add(zona);
  const tag = etiqueta(); tag.position.y = 2.4; g.add(tag);
  return {grupo: g, cabeza: cab, zona, tag};
}

// ---------- Frentes de onda: esfera (puntual) y cilindro (lineal ideal) ----------
// Se distinguen por su forma en 3D: la esfera lleva meridianos y paralelos; el cilindro, generatrices verticales y aros.
function alambreEsfera() {
  const p = [], seg = 64;
  for (const lat of [-60, -30, 0, 30, 60]) { const y = Math.sin(lat * Math.PI / 180), r = Math.cos(lat * Math.PI / 180);
    for (let i = 0; i < seg; i++) { const a = i / seg * 6.283, b = (i + 1) / seg * 6.283; p.push(r * Math.cos(a), y, r * Math.sin(a), r * Math.cos(b), y, r * Math.sin(b)); } }
  for (let m = 0; m < 12; m++) { const a = m / 12 * 6.283;
    for (let i = 0; i < seg / 2; i++) { const t0 = -Math.PI / 2 + i / (seg / 2) * Math.PI, t1 = -Math.PI / 2 + (i + 1) / (seg / 2) * Math.PI;
      p.push(Math.cos(t0) * Math.cos(a), Math.sin(t0), Math.cos(t0) * Math.sin(a), Math.cos(t1) * Math.cos(a), Math.sin(t1), Math.cos(t1) * Math.sin(a)); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); return g;
}
function alambreCilindro() {
  const p = [], seg = 72;
  for (const y of [-0.5, -0.25, 0, 0.25, 0.5]) for (let i = 0; i < seg; i++) { const a = i / seg * 6.283, b = (i + 1) / seg * 6.283; p.push(Math.cos(a), y, Math.sin(a), Math.cos(b), y, Math.sin(b)); }
  for (let m = 0; m < 24; m++) { const a = m / 24 * 6.283; p.push(Math.cos(a), -0.5, Math.sin(a), Math.cos(a), 0.5, Math.sin(a)); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); return g;
}
// lineas / superficie: opacidad máxima del alambre y de la superficie (cada laboratorio decide cuánta presencia)
export function crearFrentes(v, {n = 4, lineas = 0.45, superficie = 0.1, huella = 0.01} = {}) {
  const lin = () => new T.LineBasicMaterial({color: COLOR.onda, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false});
  const sup = () => new T.MeshBasicMaterial({color: COLOR.onda, transparent: true, opacity: 0.06, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false});
  const gE = alambreEsfera(), gC = alambreCilindro(), sE = new T.SphereGeometry(1, 40, 20), sC = new T.CylinderGeometry(1, 1, 1, 64, 1, true);
  const lista = [];
  for (let i = 0; i < n; i++) {
    const esfera = new T.Group(); esfera.add(new T.LineSegments(gE, lin()), new T.Mesh(sE, sup()));
    const cilindro = new T.Group(); cilindro.add(new T.LineSegments(gC, lin()), new T.Mesh(sC, sup()));
    // La huella en el suelo va con mezcla normal y un cian más claro, para que destaque también sobre el mapa azul
    const ancho = huella, aro = new T.Mesh(new T.RingGeometry(1 - ancho, 1, 160), new T.MeshBasicMaterial({color: '#9ff8f9', transparent: true, opacity: 0.6, depthWrite: false, side: T.DoubleSide, toneMapped: false}));
    aro.rotation.x = -Math.PI / 2; aro.renderOrder = 4;   // ancho: fracción del radio
    v.scene.add(esfera, cilindro, aro); lista.push({esfera, cilindro, huella: aro, fase: i / n});
  }
  // tipo: 'esfera' | 'cilindro'; centro [x,y,z]; largo (cilindro); r(t) lo decide quien llama; opacidad 0..1
  return {
    poner(i, {tipo, centro, largo = 1, r, opacidad, visible}) {
      const f = lista[i], e = tipo === 'esfera';
      f.esfera.visible = visible && e; f.cilindro.visible = visible && !e; f.huella.visible = visible;
      const obj = e ? f.esfera : f.cilindro;
      obj.position.set(...centro); obj.scale.set(r, e ? r : largo, r);
      obj.children[0].material.opacity = Math.min(lineas, opacidad * lineas); obj.children[1].material.opacity = Math.min(superficie, opacidad * superficie);
      const rs = e ? Math.sqrt(Math.max(0, r * r - centro[1] * centro[1])) : r;          // corte con el suelo
      f.huella.position.set(centro[0], 0.08, centro[2]); f.huella.scale.setScalar(Math.max(0.01, rs)); f.huella.material.opacity = Math.min(0.9, opacidad);
    },
    get n() { return lista.length; }, fase: i => lista[i].fase,
  };
}
