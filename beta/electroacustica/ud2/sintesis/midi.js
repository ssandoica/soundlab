/* SoundLab · UD2 · Síntesis · entrada MIDI común a las pantallas con teclado (Claude).
   Un solo acceso MIDI para todo el laboratorio: al cambiar de pantalla sigue conectado.
   Se lee nota (con su fuerza) y pedal de sostenido. Los teclados se pueden enchufar o quitar en marcha. */
import {esc} from './ui.js';

let acceso = null, estado = 'off', pidiendo = null;      // off · pidiendo · ok · denegado · no
const oyentes = new Set();
export const hayMidi = () => typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
const entradas = () => acceso ? [...acceso.inputs.values()].filter(x => x.state !== 'disconnected') : [];
const avisar = (tipo, ...a) => oyentes.forEach(o => { if (o[tipo]) o[tipo](...a); });

// [estado, dato1, dato2] → acción, sin depender del navegador
export function leerMensaje(d) {
  if (!d || d.length < 3) return null;
  const orden = d[0] & 0xf0;
  if (orden === 0x90 && d[2] > 0) return {tipo: 'nota', m: d[1], vel: d[2] / 127};
  if (orden === 0x80 || orden === 0x90) return {tipo: 'suelta', m: d[1]};
  if (orden === 0xb0 && d[1] === 64) return {tipo: 'pedal', on: d[2] >= 64};
  if (orden === 0xb0 && (d[1] === 120 || d[1] === 123)) return {tipo: 'callar'};
  return null;
}
function alMensaje(e) {
  const x = leerMensaje(e.data); if (!x) return;
  if (x.tipo === 'nota') avisar('nota', x.m, x.vel); else if (x.tipo === 'suelta') avisar('suelta', x.m);
  else if (x.tipo === 'pedal') avisar('pedal', x.on); else avisar('callar');
}
let conocidas = '';
function enganchar() {
  for (const i of entradas()) if (i.onmidimessage !== alMensaje) i.onmidimessage = alMensaje;
  const ahora = entradas().map(i => i.id).join('|');
  if (ahora !== conocidas) { conocidas = ahora; avisar('callar'); }     // teclado desenchufado con notas pulsadas
  avisar('estado');
}
export function conectar() {
  if (acceso) return Promise.resolve(true);
  if (!hayMidi()) { estado = 'no'; avisar('estado'); return Promise.resolve(false); }
  if (pidiendo) return pidiendo;
  estado = 'pidiendo'; avisar('estado');
  return (pidiendo = navigator.requestMIDIAccess().then(a => { acceso = a; estado = 'ok'; a.onstatechange = enganchar; enganchar(); return true; },
    () => { estado = 'denegado'; avisar('estado'); return false; }).finally(() => { pidiendo = null; }));
}
// Si ya se dio permiso otro día, se conecta sin volver a preguntar.
async function reconectar() {
  if (acceso || !hayMidi() || !navigator.permissions) return;
  try { if ((await navigator.permissions.query({name: 'midi'})).state === 'granted') await conectar(); } catch (e) {}
}

/* Une el MIDI con un teclado de pantalla y pone el botón en su barra.
   op.activar: arranca el audio con el clic. Devuelve {destruir}. */
export function unirMidi(barra, kb, op = {}) {
  const b = document.createElement('button'), info = document.createElement('span');
  b.type = 'button'; b.className = 'sn-btn sm sn-midi'; info.className = 'sn-note sn-midi-i'; info.setAttribute('role', 'status');
  barra.append(b, info);
  const sostenidas = new Set(); let pedal = false;
  const callar = () => { pedal = false; sostenidas.clear(); kb.soltarMidi(); };
  function pintar() {
    const ent = entradas(), n = ent.map(i => i.name || 'teclado MIDI');
    b.classList.toggle('on', estado === 'ok' && ent.length > 0);
    b.innerHTML = '<i></i>' + (estado === 'ok' ? (n.length ? 'MIDI: ' + esc(n[0]) + (n.length > 1 ? ' +' + (n.length - 1) : '') : 'MIDI: sin teclado') : estado === 'pidiendo' ? 'Esperando permiso…' : 'Conectar MIDI');
    b.disabled = estado === 'pidiendo';
    info.textContent = {no: 'Este navegador no admite MIDI. Prueba con Chrome, Edge o Firefox en un ordenador.',
      denegado: 'El navegador no ha dado permiso para usar MIDI. Actívalo en los permisos de la página y vuelve a pulsar.',
      ok: n.length ? '' : 'Enchufa el teclado y aparecerá aquí.'}[estado] || '';
  }
  const o = {estado: pintar, callar,
    nota(m, vel) { sostenidas.delete(m); kb.pulsarMidi(m, vel); },
    suelta(m) { if (pedal) sostenidas.add(m); else kb.soltarNotaMidi(m); },
    pedal(on) { pedal = on; if (!on) { sostenidas.forEach(m => kb.soltarNotaMidi(m)); sostenidas.clear(); } }};
  oyentes.add(o);
  b.addEventListener('click', () => { if (op.activar) op.activar(); conectar(); });
  pintar(); reconectar();
  return {destruir() { oyentes.delete(o); callar(); b.remove(); info.remove(); }};
}
