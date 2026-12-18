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
let turno = 0;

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
// Muestra más cercana a la nota pedida y velocidad de reproducción para transponerla.
export function muestraPara(id, midi) {
  const l = listos[id], b = BANCOS[id]; if (!l) return null;
  if (!b.transpone) return {buffer: l[(turno++) % l.length].buffer, rate: 1};
  let mejor = l[0];
  for (const x of l) if (Math.abs(x.midi - midi) < Math.abs(mejor.midi - midi)) mejor = x;
  return {buffer: mejor.buffer, rate: Math.pow(2, (midi - mejor.midi) / 12)};
}
export function duracionOriginal(id, midi) { const m = muestraPara(id, midi); return m ? m.buffer.duration / m.rate : 0; }
