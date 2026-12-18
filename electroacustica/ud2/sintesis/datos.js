/* SoundLab · UD2 · Síntesis · datos de instrumentos, presets y guardado (Claude).
   Un instrumento es el mismo objeto en las tres tarjetas. Estructura versionada (v: 1):
   {v, id, nombre, tipo: 'sintesis'|'muestra', modo: 'armonico'|'inarmonico',
    armonicos: [{a, f}] (16, a 0..1, f fase en grados), parciales: [{r, a}] (hasta 16, r = f/f0),
    ruido 0..1, transitorio {on, tipo: 'ruido'|'clic'|'tonal', nivel, ms},
    tono {on, st, ms}, lfo {on, hz, st, forma}, env {a, h, hold, d, s, r} (ms y %), nivel 0..1,
    banco (solo tipo 'muestra'), nota (MIDI sugerida para escucharlo)} */
export const VERSION = 1;
export const N_ARM = 16;

const uid = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const copia = o => JSON.parse(JSON.stringify(o));

export const ENV_DEFECTO = {a: 10, h: 0, hold: false, d: 150, s: 80, r: 250};
export function nuevo(nombre = 'Sin título') {
  return {v: VERSION, id: uid(), nombre, tipo: 'sintesis', modo: 'armonico',
    armonicos: Array.from({length: N_ARM}, (_, i) => ({a: i === 0 ? 1 : 0, f: 0})),
    parciales: [1, 2.76, 5.4, 8.93, 13.34].map((r, i) => ({r, a: [1, .6, .4, .25, .15][i]})),
    ruido: 0, transitorio: {on: false, tipo: 'ruido', nivel: 0.5, ms: 20},
    tono: {on: false, st: 12, ms: 80}, lfo: {on: false, hz: 5, st: 0.3, forma: 'sine'},
    env: {...ENV_DEFECTO}, nivel: 0.8, nota: 57};
}
export function normalizar(o) {
  const b = nuevo(o && o.nombre || 'Sin título');
  if (!o || typeof o !== 'object') return b;
  const r = {...b, ...o, v: VERSION};
  r.armonicos = Array.from({length: N_ARM}, (_, i) => {
    const h = (o.armonicos || [])[i] || {}; return {a: clamp(+h.a || 0, 0, 1), f: ((+h.f || 0) % 360 + 360) % 360};
  });
  r.parciales = (Array.isArray(o.parciales) ? o.parciales : b.parciales).slice(0, N_ARM).map(p => ({r: clamp(+p.r || 1, 0.1, 40), a: clamp(+p.a || 0, 0, 1)}));
  for (const k of ['transitorio', 'tono', 'lfo', 'env']) r[k] = {...b[k], ...(o[k] || {})};
  r.ruido = clamp(+r.ruido || 0, 0, 1); r.nivel = clamp(r.nivel == null ? 0.8 : +r.nivel, 0, 1);
  if (!r.id) r.id = uid();
  return r;
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

// ---------- Formas de onda básicas ----------
// Amplitudes y fases de la serie de Fourier de cada forma (16 primeros armónicos).
export const FORMAS = {
  senoidal: {nombre: 'Senoidal', arm: n => n === 1 ? {a: 1, f: 0} : {a: 0, f: 0}},
  cuadrada: {nombre: 'Cuadrada', arm: n => n % 2 ? {a: 1 / n, f: 0} : {a: 0, f: 0}},
  triangular: {nombre: 'Triangular', arm: n => n % 2 ? {a: 1 / (n * n), f: ((n - 1) / 2) % 2 ? 180 : 0} : {a: 0, f: 0}},
  sierra: {nombre: 'Diente de sierra', arm: n => ({a: 1 / n, f: n % 2 ? 0 : 180})}
};
export function armonicosDe(forma) { return Array.from({length: N_ARM}, (_, i) => ({...FORMAS[forma].arm(i + 1)})); }
export function formaQueCoincide(arm) {
  for (const [k, F] of Object.entries(FORMAS)) {
    if (arm.every((h, i) => { const r = F.arm(i + 1); return Math.abs(h.a - r.a) < 1e-3 && (r.a === 0 || Math.abs(h.f - r.f) < 1); })) return k;
  }
  return null;
}
export function instrumentoForma(forma) {
  const i = nuevo(FORMAS[forma].nombre); i.id = 'forma-' + forma; i.armonicos = armonicosDe(forma);
  i.env = {a: 10, h: 0, hold: false, d: 100, s: 100, r: 150}; return i;
}

// ---------- Instrumentos sintéticos de partida ----------
function sint(id, nombre, f) { const i = nuevo(nombre); i.id = 'preset-' + id; f(i); return i; }
const arm = (lista) => Array.from({length: N_ARM}, (_, i) => ({a: lista[i] || 0, f: 0}));
export const SINTETICOS = [
  sint('organo', 'Órgano', i => { i.armonicos = arm([.8, .6, .45, .3, 0, .2, 0, .15]); i.env = {a: 8, h: 0, hold: false, d: 60, s: 95, r: 80}; i.nota = 60; }),
  sint('bajo', 'Bajo', i => { i.armonicos = armonicosDe('sierra').map((h, k) => ({a: k < 8 ? h.a : 0, f: h.f})); i.env = {a: 5, h: 0, hold: false, d: 350, s: 55, r: 120}; i.nota = 36; i.transitorio = {on: true, tipo: 'clic', nivel: .25, ms: 4}; }),
  sint('lead', 'Lead', i => { i.armonicos = armonicosDe('cuadrada').map((h, k) => ({a: k === 1 ? .25 : h.a, f: h.f})); i.env = {a: 12, h: 0, hold: false, d: 200, s: 75, r: 220}; i.lfo = {on: true, hz: 5.5, st: .15, forma: 'sine'}; i.nota = 72; }),
  sint('pad', 'Pad', i => { i.armonicos = Array.from({length: N_ARM}, (_, k) => ({a: 1 / Math.pow(k + 1, 1.4), f: 0})); i.env = {a: 900, h: 0, hold: false, d: 900, s: 75, r: 1600}; i.lfo = {on: true, hz: 0.4, st: .08, forma: 'sine'}; i.nota = 57; }),
  sint('campana', 'Campana', i => { i.modo = 'inarmonico'; i.parciales = [[1, 1], [2.0, .5], [2.76, .6], [4.07, .35], [5.4, .3], [6.9, .15], [8.93, .12]].map(([r, a]) => ({r, a})); i.env = {a: 2, h: 0, hold: false, d: 2600, s: 0, r: 1800}; i.transitorio = {on: true, tipo: 'clic', nivel: .3, ms: 3}; i.nota = 72; }),
  sint('sirena', 'Sirena dub', i => { i.armonicos = arm([1, 0, .3, 0, .15]); i.env = {a: 30, h: 0, hold: false, d: 100, s: 90, r: 700}; i.lfo = {on: true, hz: 1.6, st: 6, forma: 'triangle'}; i.tono = {on: true, st: -7, ms: 300}; i.nota = 72; }),
  sint('bombo', 'Bombo', i => { i.armonicos = arm([1]); i.env = {a: 2, h: 0, hold: false, d: 380, s: 0, r: 80}; i.tono = {on: true, st: 24, ms: 70}; i.transitorio = {on: true, tipo: 'clic', nivel: .35, ms: 3}; i.nota = 33; i.nivel = 1; }),
  sint('caja', 'Caja', i => { i.armonicos = arm([.6, .2]); i.ruido = .75; i.env = {a: 1, h: 0, hold: false, d: 190, s: 0, r: 90}; i.tono = {on: true, st: 7, ms: 30}; i.transitorio = {on: true, tipo: 'ruido', nivel: .6, ms: 12}; i.nota = 52; }),
  sint('charles', 'Charles', i => { i.modo = 'inarmonico'; i.parciales = [[1, .3], [1.47, .3], [1.83, .25], [2.31, .25], [2.89, .2], [3.37, .2]].map(([r, a]) => ({r, a})); i.ruido = .7; i.env = {a: 1, h: 0, hold: false, d: 70, s: 0, r: 40}; i.transitorio = {on: true, tipo: 'clic', nivel: .2, ms: 2}; i.nota = 96; i.nivel = .6; }),
  sint('tom', 'Tom', i => { i.armonicos = arm([1, .1]); i.env = {a: 2, h: 0, hold: false, d: 520, s: 0, r: 150}; i.tono = {on: true, st: 10, ms: 130}; i.transitorio = {on: true, tipo: 'clic', nivel: .25, ms: 3}; i.nota = 43; })
];

// ---------- Grabaciones reales ----------
export function instrumentoMuestra(banco, nombre, env, nota) {
  const i = nuevo(nombre); i.id = 'real-' + banco; i.tipo = 'muestra'; i.banco = banco; i.env = env; i.nota = nota; return i;
}
// Envolvente "abierta": no cambia la grabación mientras se mantiene la nota.
export const ENV_ABIERTA = {a: 2, h: 0, hold: false, d: 10, s: 100, r: 60};
export const REALES = [
  instrumentoMuestra('caja', 'Golpe de caja', {...ENV_ABIERTA}, 60),
  instrumentoMuestra('piano', 'Nota de piano', {...ENV_ABIERTA, r: 300}, 60),
  instrumentoMuestra('violin', 'Cuerda frotada con arco', {...ENV_ABIERTA, r: 250}, 67)
];

// ---------- Presets de envolvente (aproximaciones didácticas) ----------
export const ENVOLVENTES = [
  ['percusiva', 'Percusiva', {a: 2, h: 0, hold: false, d: 250, s: 0, r: 100}],
  ['piano', 'Piano', {a: 3, h: 0, hold: false, d: 1800, s: 0, r: 400}],
  ['organo', 'Órgano', {a: 8, h: 0, hold: false, d: 40, s: 100, r: 60}],
  ['cuerda', 'Cuerda frotada', {a: 260, h: 0, hold: false, d: 220, s: 80, r: 420}],
  ['pad', 'Pad', {a: 900, h: 0, hold: false, d: 800, s: 75, r: 1600}],
  ['bajo', 'Bajo', {a: 5, h: 0, hold: false, d: 400, s: 55, r: 120}],
  ['corto', 'Corto', {a: 2, h: 0, hold: false, d: 80, s: 0, r: 40}],
  ['largo', 'Largo', {a: 40, h: 0, hold: false, d: 1500, s: 60, r: 2500}]
];

// ---------- Guardado local ----------
const CLAVE = 'soundlab.sintesis.instrumentos', CLAVE_ACTUAL = 'soundlab.sintesis.actual', CLAVE_ENVIO = 'soundlab.sintesis.envio';
function leer(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
function escribir(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }

export function misInstrumentos() { const d = leer(CLAVE); return d && Array.isArray(d.lista) ? d.lista.map(normalizar) : []; }
function guardarLista(l) { return escribir(CLAVE, {v: VERSION, lista: l}); }
export function guardar(instr) {
  const l = misInstrumentos(), i = l.findIndex(x => x.id === instr.id), o = normalizar(copia(instr));
  if (i >= 0) l[i] = o; else l.push(o);
  return guardarLista(l) ? o : null;
}
export function duplicar(id) {
  const l = misInstrumentos(), o = l.find(x => x.id === id); if (!o) return null;
  const n = {...copia(o), id: uid(), nombre: o.nombre + ' (copia)'}; l.push(n); guardarLista(l); return n;
}
export function eliminar(id) { guardarLista(misInstrumentos().filter(x => x.id !== id)); }
export function nombreLibre(nombre) { return !misInstrumentos().some(x => x.nombre.trim().toLowerCase() === nombre.trim().toLowerCase()); }
export function exportarJSON() { return JSON.stringify({app: 'SoundLab · Síntesis', v: VERSION, instrumentos: misInstrumentos()}, null, 1); }
export function importarJSON(txt) {
  const d = JSON.parse(txt), lista = Array.isArray(d) ? d : (d.instrumentos || (d.armonicos ? [d] : []));
  const l = misInstrumentos(); let n = 0;
  for (const o of lista) { const x = normalizar(o); if (l.some(y => y.id === x.id)) x.id = uid(); l.push(x); n++; }
  guardarLista(l); return n;
}
export function guardarActual(instr) { escribir(CLAVE_ACTUAL, instr); }
export function leerActual() { const d = leer(CLAVE_ACTUAL); return d ? normalizar(d) : null; }
export function enviar(instr) { escribir(CLAVE_ENVIO, normalizar(copia(instr))); }
export function recogerEnvio() { const d = leer(CLAVE_ENVIO); try { localStorage.removeItem(CLAVE_ENVIO); } catch (e) {} return d ? normalizar(d) : null; }

// Todas las fuentes que puede usar la tarjeta de envolvente / el estudio
export function catalogo() {
  return [
    {grupo: 'Mis instrumentos', items: misInstrumentos()},
    {grupo: 'Formas de onda básicas', items: Object.keys(FORMAS).map(instrumentoForma)},
    {grupo: 'Instrumentos sintetizados', items: SINTETICOS.map(copia)},
    {grupo: 'Grabaciones reales', items: REALES.map(copia)}
  ];
}
export {copia, uid};
