/* SoundLab · UD2 · Síntesis · grabaciones reales (Claude).
   Se cargan bajo demanda, la primera vez que se usan. Créditos y licencias en audio/CREDITOS.md. */
import {contexto} from './motor.js';

const BASE = new URL('./audio/', import.meta.url).href;
export const BANCOS = {
  piano: {nombre: 'Piano de cola', carpeta: 'piano', transpone: true, familia: 'Instrumentos reales',
    notas: {C3: 48, Ds3: 51, Fs3: 54, A3: 57, C4: 60, Ds4: 63, Fs4: 66, A4: 69, C5: 72},
    credito: 'Salamander Grand Piano V3 · Alexander Holm · CC BY 3.0'},
  violin: {nombre: 'Violín con arco', carpeta: 'violin', transpone: true, familia: 'Instrumentos reales',
    notas: {G3: 55, A3: 57, C4: 60, E4: 64, G4: 67, A4: 69, C5: 72, E5: 76, G5: 79},
    credito: 'VSCO 2 Community Edition · Versilian Studios · CC0'},
  caja: {nombre: 'Golpe de caja', carpeta: 'caja', transpone: false, familia: 'Batería real',
    notas: {golpe1: 0, golpe2: 0, golpe3: 0, golpe4: 0},
    credito: 'VSCO 2 Community Edition · Versilian Studios · CC0'},
  'bombo': {nombre: 'Bombo', carpeta: 'bateria/bombo', transpone: false, familia: 'Batería real', notas: {g1: 0, g2: 0, g3: 0, g4: 0}, credito: 'Gogodze Phu Vol II · Karoryfer Samples · CC0'},
  'caja-kit': {nombre: 'Caja', carpeta: 'bateria/caja', transpone: false, familia: 'Batería real', notas: {g1: 0, g2: 0, g3: 0, g4: 0}, credito: 'Gogodze Phu Vol II · Karoryfer Samples · CC0'},
  'aro': {nombre: 'Aro (caja con baqueta cruzada)', carpeta: 'bateria/aro', transpone: false, familia: 'Batería real', notas: {g1: 0, g2: 0, g3: 0, g4: 0}, credito: 'Gogodze Phu Vol II · Karoryfer Samples · CC0'},
  'charles': {nombre: 'Charles cerrado', carpeta: 'bateria/charles', transpone: false, familia: 'Batería real', notas: {g1: 0, g2: 0, g3: 0, g4: 0}, credito: 'Gogodze Phu Vol II · Karoryfer Samples · CC0'},
  'charles-abierto': {nombre: 'Charles abierto', carpeta: 'bateria/charles-abierto', transpone: false, familia: 'Batería real', notas: {g1: 0, g2: 0, g3: 0}, credito: 'Gogodze Phu Vol II · Karoryfer Samples · CC0'},
  'charles-pie': {nombre: 'Charles con el pie', carpeta: 'bateria/charles-pie', transpone: false, familia: 'Batería real', notas: {g1: 0, g2: 0, g3: 0, g4: 0}, credito: 'Gogodze Phu Vol II · Karoryfer Samples · CC0'},
  'tom-agudo': {nombre: 'Tom agudo', carpeta: 'bateria/tom-agudo', transpone: false, familia: 'Batería real', notas: {g1: 0, g2: 0, g3: 0, g4: 0}, credito: 'Gogodze Phu Vol II · Karoryfer Samples · CC0'},
  'tom-medio': {nombre: 'Tom medio', carpeta: 'bateria/tom-medio', transpone: false, familia: 'Batería real', notas: {g1: 0, g2: 0, g3: 0, g4: 0}, credito: 'Gogodze Phu Vol II · Karoryfer Samples · CC0'},
  'tom-grave': {nombre: 'Tom grave', carpeta: 'bateria/tom-grave', transpone: false, familia: 'Batería real', notas: {g1: 0, g2: 0, g3: 0, g4: 0}, credito: 'Gogodze Phu Vol II · Karoryfer Samples · CC0'},
  'shaker': {nombre: 'Shaker', carpeta: 'percusion/shaker', transpone: false, familia: 'Percusión real', notas: {g1: 0, g2: 0, g3: 0, g4: 0}, credito: 'VCSL · Versilian Studios · CC0'},
  'claves': {nombre: 'Claves', carpeta: 'percusion/claves', transpone: false, familia: 'Percusión real', notas: {g1: 0, g2: 0}, credito: 'VCSL · Versilian Studios · CC0'},
  'cencerro': {nombre: 'Cencerro', carpeta: 'percusion/cencerro', transpone: false, familia: 'Percusión real', notas: {g1: 0, g2: 0}, credito: 'VCSL · Versilian Studios · CC0'},
  'pandereta': {nombre: 'Pandereta', carpeta: 'percusion/pandereta', transpone: false, familia: 'Percusión real', notas: {g1: 0, g2: 0}, credito: 'VCSL · Versilian Studios · CC0'},
  'sirena-silbato': {nombre: 'Sirena de silbato (acústica)', carpeta: 'percusion/sirena', transpone: false, familia: 'Percusión real', notas: {g1: 0, g2: 0}, credito: 'VCSL · Versilian Studios · CC0'},
  rhodes: {nombre: 'Piano eléctrico Rhodes', carpeta: 'rhodes', transpone: true, familia: 'Instrumentos reales', notas: {E2: 40, A2: 45, D3: 50, G3: 55, B3: 59, D4: 62, F4: 65, B4: 71, E5: 76, A5: 81}, credito: 'jRhodes3d · Jeffrey Learman · CC BY 4.0 · github.com/sfzinstruments/jlearman.jRhodes3d'},
  'bajo-electrico': {nombre: 'Bajo eléctrico (cuerdas planas)', carpeta: 'bajo', transpone: true, familia: 'Instrumentos reales', notas: {C1: 24, Eb1: 27, Gb1: 30, A1: 33, C2: 36, Eb2: 39, Gb2: 42, A2: 45, C3: 48}, credito: 'Swagbass · Karoryfer Samples · CC0'},
  contrabajo: {nombre: 'Contrabajo (pizzicato)', carpeta: 'contrabajo', transpone: true, familia: 'Instrumentos reales', notas: {C1: 24, Eb1: 27, G1: 31, Bb1: 34, D2: 38, F2: 41, A2: 45, C3: 48, E3: 52, G3: 55}, credito: 'Otto Rubner double bass · D. Smolken · CC0'},
};
const listos = {}, cargando = {};

export function bancoListo(id) { return !!listos[id]; }
export function cargarBanco(id) {
  if (listos[id]) return Promise.resolve(listos[id]);
  if (cargando[id]) return cargando[id];
  const b = BANCOS[id]; if (!b) return Promise.reject(new Error('Banco desconocido: ' + id));
  const c = contexto();
  cargando[id] = Promise.all(Object.entries(b.notas).map(([n, m]) =>
    fetch(BASE + b.carpeta + '/' + n + '.mp3').then(r => { if (!r.ok) throw new Error(r.status + ' ' + n); return r.arrayBuffer(); })
      .then(ab => new Promise((ok, ko) => c.decodeAudioData(ab, ok, ko))).then(buffer => ({nota: n, midi: m, buffer}))))
    .then(lista => (listos[id] = lista))
    .finally(() => { delete cargando[id]; });
  return cargando[id];
}
// Muestra más cercana a la nota pedida (o la indicada por su identificador) y velocidad para transponerla.
// No tiene efectos secundarios: consultar para dibujar no cambia qué grabación suena.
export function muestraPara(id, midi, muestraId) {
  const l = listos[id], b = BANCOS[id]; if (!l) return null;
  let m = muestraId != null ? l.find(x => x.nota === muestraId) : null;
  if (!m && !b.transpone) m = l[0];
  if (!m) { m = l[0]; for (const x of l) if (Math.abs(x.midi - midi) < Math.abs(m.midi - midi)) m = x; }
  return {id: m.nota, buffer: m.buffer, rate: b.transpone ? Math.pow(2, (midi - m.midi) / 12) : 1};
}
// Para bancos sin altura (caja): elige la grabación de cada golpe nuevo, alternando. Se llama al crear el evento.
const turnos = {};
export function siguienteMuestra(id) {
  const b = BANCOS[id]; if (!b || b.transpone) return null;
  const ids = Object.keys(b.notas); turnos[id] = ((turnos[id] ?? -1) + 1) % ids.length; return ids[turnos[id]];
}
export function duracionOriginal(id, midi, muestraId) { const m = muestraPara(id, midi, muestraId); return m ? m.buffer.duration / m.rate : 0; }
export const bancoValido = id => Object.prototype.hasOwnProperty.call(BANCOS, id);
