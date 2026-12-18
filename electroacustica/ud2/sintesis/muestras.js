/* SoundLab · UD2 · Síntesis · grabaciones reales (Claude).
   Se cargan bajo demanda, la primera vez que se usan. Créditos y licencias en audio/CREDITOS.md. */
import {contexto} from './motor.js';

const BASE = new URL('./audio/', import.meta.url).href;
export const BANCOS = {
  piano: {nombre: 'Piano de cola', carpeta: 'piano', transpone: true,
    notas: {C3: 48, Ds3: 51, Fs3: 54, A3: 57, C4: 60, Ds4: 63, Fs4: 66, A4: 69, C5: 72},
    credito: 'Salamander Grand Piano V3 · Alexander Holm · CC BY 3.0'},
  violin: {nombre: 'Violín con arco', carpeta: 'violin', transpone: true,
    notas: {G3: 55, A3: 57, C4: 60, E4: 64, G4: 67, A4: 69, C5: 72, E5: 76, G5: 79},
    credito: 'VSCO 2 Community Edition · Versilian Studios · CC0'},
  caja: {nombre: 'Golpe de caja', carpeta: 'caja', transpone: false,
    notas: {golpe1: 0, golpe2: 0, golpe3: 0, golpe4: 0},
    credito: 'VSCO 2 Community Edition · Versilian Studios · CC0'}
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
