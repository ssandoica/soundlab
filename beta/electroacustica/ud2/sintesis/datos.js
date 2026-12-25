/* SoundLab · UD2 · Síntesis · datos de instrumentos, presets y guardado (Claude).
   Un instrumento es el mismo objeto en las tres tarjetas. Estructura versionada (v: 1):
   {v, id, nombre, tipo: 'sintesis'|'muestra', modo: 'armonico'|'inarmonico',
    armonicos: [{a, f}] (16, a 0..1, f fase en grados), parciales: [{r, a}] (hasta 16, r = f/f0),
    ruido 0..1, transitorio {on, tipo: 'ruido'|'clic'|'tonal', nivel, ms},
    tono {on, st, ms}, lfo {on, hz, st, forma}, env {a, h, hold, d, s, r} (ms y %), nivel 0..1,
    banco (solo tipo 'muestra'), nota (MIDI sugerida para escucharlo)} */
import {bancoValido, BANCOS} from './muestras.js';
import {A_MIN_MS} from './motor.js';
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
// Convierte cualquier objeto (guardado, importado o recibido) en un instrumento válido, o null si no lo es.
const N = (x, def, a, b) => { const v = typeof x === 'number' ? x : typeof x === 'string' && x.trim() !== '' ? Number(x) : NaN; return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : def; };
const UNO = (x, lista, def) => lista.includes(x) ? x : def;
const ID_OK = /^[A-Za-z0-9_-]{1,48}$/;
export function normalizar(o) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const b = nuevo(typeof o.nombre === 'string' && o.nombre.trim() ? o.nombre.trim().slice(0, 40) : 'Sin título');
  const tipo = UNO(o.tipo, ['sintesis', 'muestra'], 'sintesis');
  if (tipo === 'muestra' && !bancoValido(o.banco)) return null;
  const r = {...b, v: VERSION, tipo, modo: UNO(o.modo, ['armonico', 'inarmonico'], 'armonico')};
  r.id = typeof o.id === 'string' && ID_OK.test(o.id) ? o.id : uid();
  if (tipo === 'muestra') r.banco = o.banco;
  const arm = Array.isArray(o.armonicos) ? o.armonicos : [];
  r.armonicos = Array.from({length: N_ARM}, (_, i) => { const h = arm[i] && typeof arm[i] === 'object' ? arm[i] : {}; return {a: N(h.a, 0, 0, 1), f: ((N(h.f, 0, -3600, 3600) % 360) + 360) % 360}; });
  if (!Array.isArray(o.armonicos)) r.armonicos = b.armonicos;
  const ps = (Array.isArray(o.parciales) ? o.parciales : b.parciales).slice(0, N_ARM).filter(p => p && typeof p === 'object').map(p => ({r: N(p.r, 1, 0.1, 40), a: N(p.a, 0, 0, 1)}));
  r.parciales = ps.length ? ps : b.parciales;
  const tr = o.transitorio || {}, to = o.tono || {}, lf = o.lfo || {}, e = o.env || {};
  r.transitorio = {on: tr.on === true, tipo: UNO(tr.tipo, ['ruido', 'clic', 'tonal'], 'ruido'), nivel: N(tr.nivel, .5, 0, 1), ms: N(tr.ms, 20, 2, 80)};
  r.tono = {on: to.on === true, st: N(to.st, 12, -24, 36), ms: N(to.ms, 80, 5, 1000)};
  r.lfo = {on: lf.on === true, hz: N(lf.hz, 5, 0.1, 12), st: N(lf.st, .3, 0, 12), forma: UNO(lf.forma, ['sine', 'triangle', 'square', 'sawtooth'], 'sine')};
  r.env = {a: N(e.a, ENV_DEFECTO.a, A_MIN_MS, 10000), h: N(e.h, 0, 0, 5000), hold: e.hold === true, d: N(e.d, ENV_DEFECTO.d, 1, 10000), s: N(e.s, ENV_DEFECTO.s, 0, 100), r: N(e.r, ENV_DEFECTO.r, 5, 10000)};
  r.ruido = N(o.ruido, 0, 0, 1); r.nivel = N(o.nivel, 0.8, 0, 1); r.nota = Math.round(N(o.nota, 57, 12, 120));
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
  sint('subgrave', 'Subgrave', i => { i.armonicos = arm([1, .25, .06]); i.env = {a: 14, h: 0, hold: false, d: 500, s: 85, r: 160}; i.nota = 31; i.nivel = 1; }),
  sint('bajo', 'Bajo electrónico', i => { i.armonicos = armonicosDe('sierra').map((h, k) => ({a: k < 8 ? h.a : 0, f: h.f})); i.env = {a: 5, h: 0, hold: false, d: 350, s: 55, r: 120}; i.nota = 36; i.transitorio = {on: true, tipo: 'clic', nivel: .25, ms: 4}; }),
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
const NOTA_REAL = {piano: 60, violin: 67, rhodes: 60, contrabajo: 36, 'bajo-electrico': 33};
const NOMBRE_REAL = {caja: 'Golpe de caja', piano: 'Nota de piano', violin: 'Cuerda frotada con arco'};
// Todas las grabaciones, con su envolvente propia abierta (no cambia la grabación mientras se mantiene la nota)
export const REALES = Object.entries(BANCOS).map(([id, b]) => instrumentoMuestra(id, NOMBRE_REAL[id] || b.nombre,
  {...ENV_ABIERTA, r: b.transpone ? 250 : 60}, NOTA_REAL[id] || 60));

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

export function misInstrumentos() { const d = leer(CLAVE); return d && Array.isArray(d.lista) ? d.lista.map(normalizar).filter(Boolean) : []; }
function guardarLista(l) { return escribir(CLAVE, {v: VERSION, lista: l}); }
export function guardar(instr) {
  const l = misInstrumentos(), o = normalizar(copia(instr)); if (!o) return null; const i = l.findIndex(x => x.id === o.id);
  if (i >= 0) l[i] = o; else l.push(o);
  return guardarLista(l) ? o : null;
}
export function duplicar(id) {
  const l = misInstrumentos(), o = l.find(x => x.id === id); if (!o) return null;
  const n = {...copia(o), id: uid(), nombre: (o.nombre + ' (copia)').slice(0, 40)}; l.push(n); guardarLista(l); return n;
}
export function eliminar(id) { guardarLista(misInstrumentos().filter(x => x.id !== id)); }
export function nombreLibre(nombre) { return !misInstrumentos().some(x => x.nombre.trim().toLowerCase() === nombre.trim().toLowerCase()); }
export function exportarJSON() { return JSON.stringify({app: 'SoundLab · Síntesis', v: VERSION, instrumentos: misInstrumentos()}, null, 1); }
// Devuelve {n, descartados}. Lanza error si el archivo no es JSON o no tiene la forma esperada.
export function importarJSON(txt) {
  if (typeof txt !== 'string' || txt.length > 2e6) throw new Error('archivo demasiado grande');
  const d = JSON.parse(txt);
  const lista = Array.isArray(d) ? d : d && Array.isArray(d.instrumentos) ? d.instrumentos : d && d.armonicos ? [d] : null;
  if (!lista) throw new Error('sin instrumentos');
  const l = misInstrumentos(); let n = 0, descartados = 0;
  for (const o of lista.slice(0, 200)) { const x = normalizar(o); if (!x) { descartados++; continue; } if (l.some(y => y.id === x.id)) x.id = uid(); l.push(x); n++; }
  guardarLista(l); return {n, descartados};
}
export function guardarActual(instr) { escribir(CLAVE_ACTUAL, instr); }
export function leerActual() { return normalizar(leer(CLAVE_ACTUAL)); }
export function enviar(instr) { escribir(CLAVE_ENVIO, normalizar(copia(instr))); }
export function recogerEnvio() { const d = leer(CLAVE_ENVIO); try { localStorage.removeItem(CLAVE_ENVIO); } catch (e) {} return normalizar(d); }

// Todas las fuentes que puede usar la tarjeta de envolvente / el estudio
export function catalogo() {
  const fam = f => REALES.filter(x => (BANCOS[x.banco].familia || 'Instrumentos reales') === f).map(copia);
  return [
    {grupo: 'Mis instrumentos', items: misInstrumentos()},
    {grupo: 'Batería real', items: fam('Batería real')},
    {grupo: 'Percusión real', items: fam('Percusión real')},
    {grupo: 'Instrumentos reales', items: fam('Instrumentos reales')},
    {grupo: 'Instrumentos sintetizados', items: SINTETICOS.map(copia)},
    {grupo: 'Formas de onda básicas', items: Object.keys(FORMAS).map(instrumentoForma)}
  ];
}
export {copia, uid};
