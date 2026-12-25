/* SoundLab · UD2 · Síntesis · Studio: modelo de proyecto, validación, guardado y ejemplos (Claude).
   Proyecto (v: 1):
   {v, nombre, bpm 60..180, compases 4|8, escala {on, tonica 0..11, tipo},
    pistas: [6 × {nombre, tipo: 'percusion'|'melodica', instr, notas: [{p, l, m, vel, eco, rev}],
                  vol (dB), pan, mute, solo, eco, rev}],
    eco {sub, fb, filtro, retorno}, muelle {retorno}, master (dB; −60 = cerrado), filtro {tipo, hz} (filtro general)}
   p: paso de inicio (semicorcheas desde el principio), l: duración en pasos, m: nota MIDI
   (en percusión, null = la nota propia del instrumento). eco/rev: envío de ese golpe (0..1). */
import * as D from './datos.js';

export const VERSION = 1, PASOS = 16, PISTAS = 6, BPM_MIN = 60, BPM_MAX = 180;
export const ESCALAS = {mayor: [0, 2, 4, 5, 7, 9, 11], menor: [0, 2, 3, 5, 7, 8, 10], 'pentatónica mayor': [0, 2, 4, 7, 9], 'pentatónica menor': [0, 3, 5, 7, 10]};
export const TONICAS = ['Do', 'Do♯', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
export const enEscala = (m, esc) => !esc || !esc.on || (ESCALAS[esc.tipo] || ESCALAS.mayor).includes(((m - esc.tonica) % 12 + 12) % 12);

const N = (x, def, a, b) => { const v = Number(x); return Number.isFinite(v) ? Math.max(a, Math.min(b, v)) : def; };
const preset = id => D.copia(D.SINTETICOS.find(x => x.id === 'preset-' + id));
const real = id => D.copia(D.REALES.find(x => x.id === 'real-' + id));

function pista(nombre, tipo, instr, notas = [], extra = {}) {
  return {nombre, tipo, instr, notas, vol: 0, pan: 0, mute: false, solo: false, eco: 0, rev: 0, ...extra};
}
export function nuevo(nombre = 'Mi proyecto') {
  return {v: VERSION, nombre, bpm: 90, compases: 4, escala: {on: false, tonica: 0, tipo: 'menor'},
    // proyecto vacío: instrumentos preparados en cada pista, pero ninguna nota
    pistas: [pista('Bombo', 'percusion', real('bombo')), pista('Caja', 'percusion', real('caja-kit')), pista('Charles', 'percusion', real('charles')),
      pista('Bajo', 'melodica', real('bajo-electrico')), pista('Teclado', 'melodica', real('rhodes')), pista('Melodía', 'melodica', preset('lead'))],
    eco: {sub: '1/4', fb: 0.43, filtro: 4300, retorno: -12}, muelle: {retorno: -15}, master: 0, filtro: {tipo: 'off', hz: 800}};
}

export function normalizar(o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.pistas)) return null;
  const b = nuevo();
  const r = {v: VERSION, nombre: typeof o.nombre === 'string' && o.nombre.trim() ? o.nombre.trim().slice(0, 50) : 'Sin título',
    bpm: Math.round(N(o.bpm, 90, BPM_MIN, BPM_MAX)), compases: N(o.compases, 4, 1, 8) > 4 ? 8 : 4,
    escala: {on: !!(o.escala && o.escala.on === true), tonica: Math.round(N(o.escala && o.escala.tonica, 0, 0, 11)), tipo: o.escala && ESCALAS[o.escala.tipo] ? o.escala.tipo : 'menor'},
    eco: {sub: ['1/16', '1/8', '1/8.', '1/4', '1/4.', '1/2'].includes(o.eco && o.eco.sub) ? o.eco.sub : '1/4', fb: N(o.eco && o.eco.fb, .43, 0, .95), filtro: N(o.eco && o.eco.filtro, 4300, 200, 12000), retorno: N(o.eco && o.eco.retorno, -12, -60, 6)},
    muelle: {retorno: N(o.muelle && o.muelle.retorno, -15, -60, 6)}, master: N(o.master, 0, -60, 6),
    filtro: {tipo: ['off', 'paso-bajo', 'paso-alto'].includes(o.filtro && o.filtro.tipo) ? o.filtro.tipo : 'off', hz: N(o.filtro && o.filtro.hz, 800, 60, 12000)}};
  const total = r.compases * PASOS;
  r.pistas = Array.from({length: PISTAS}, (_, i) => {
    const p = o.pistas[i], d = b.pistas[i];
    if (!p || typeof p !== 'object') return d;
    const instr = D.normalizar(p.instr) || d.instr, tipo = p.tipo === 'percusion' ? 'percusion' : 'melodica';
    const notas = (Array.isArray(p.notas) ? p.notas : []).slice(0, 2000).filter(n => n && typeof n === 'object').map(n => ({
      p: Math.round(N(n.p, 0, 0, total - 1)), l: Math.round(N(n.l, 1, 1, total)),
      m: tipo === 'percusion' && (n.m == null) ? null : Math.round(N(n.m, 60, 12, 120)),
      vel: N(n.vel, 1, 0.1, 1), eco: N(n.eco, 0, 0, 1), rev: N(n.rev, 0, 0, 1)}))
      .filter(n => Number.isFinite(n.p) && n.p < total);
    return {nombre: typeof p.nombre === 'string' && p.nombre.trim() ? p.nombre.trim().slice(0, 24) : d.nombre, tipo, instr, notas,
      vol: N(p.vol, 0, -60, 6), pan: N(p.pan, 0, -1, 1), mute: p.mute === true, solo: p.solo === true, eco: N(p.eco, 0, 0, 1), rev: N(p.rev, 0, 0, 1)};
  });
  return r;
}

// ---------- guardado ----------
const CLAVE = 'soundlab.studio.proyecto', CLAVE_ENVIO = 'soundlab.studio.envio';
export function guardarActual(p) { try { localStorage.setItem(CLAVE, JSON.stringify(p)); return true; } catch (e) { return false; } }
export function leerActual() { try { return normalizar(JSON.parse(localStorage.getItem(CLAVE))); } catch (e) { return null; } }
export function exportarJSON(p) { return JSON.stringify({app: 'SoundLab Studio', ...p}, null, 1); }
export function importarJSON(txt) {
  if (typeof txt !== 'string' || txt.length > 3e6) throw new Error('archivo demasiado grande');
  const p = normalizar(JSON.parse(txt)); if (!p) throw new Error('no es un proyecto'); return p;
}
// Instrumento enviado desde Timbre o Envolvente
export function enviarInstrumento(instr) { try { localStorage.setItem(CLAVE_ENVIO, JSON.stringify(instr)); } catch (e) {} }
export function recogerInstrumento() {
  let o = null; try { o = JSON.parse(localStorage.getItem(CLAVE_ENVIO)); localStorage.removeItem(CLAVE_ENVIO); } catch (e) {}
  return D.normalizar(o);
}

// Historial para deshacer y rehacer
export function historial(max = 60) {
  const atras = [], adelante = [];
  return {
    apuntar(p) { atras.push(JSON.stringify(p)); if (atras.length > max) atras.shift(); adelante.length = 0; },
    deshacer(p) { if (!atras.length) return null; adelante.push(JSON.stringify(p)); return JSON.parse(atras.pop()); },
    rehacer(p) { if (!adelante.length) return null; atras.push(JSON.stringify(p)); return JSON.parse(adelante.pop()); },
    get puedeDeshacer() { return atras.length > 0; }, get puedeRehacer() { return adelante.length > 0; }
  };
}

// ---------- proyectos de ejemplo (composiciones originales para SoundLab) ----------
const NOMBRES = {C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11};
export function midi(s) { const m = /^([A-G])([#b]?)(-?\d)$/.exec(s); return 12 * (+m[3] + 1) + NOMBRES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); }
const golpes = (lista, extra = {}) => lista.map(p => ({p, l: 1, m: null, vel: 1, eco: 0, rev: 0, ...extra}));
// "C4:0:4 E4:4:2" → notas en un compás desplazado c compases
function frase(txt, c = 0, extra = {}) {
  return txt.trim().split(/\s+/).map(t => { const [n, p, l] = t.split(':'); return {p: c * PASOS + +p, l: +l, m: midi(n), vel: 1, eco: 0, rev: 0, ...extra}; });
}
function acorde(notas, p, l, c = 0, extra = {}) { return notas.split(' ').map(n => ({p: c * PASOS + p, l, m: midi(n), vel: 1, eco: 0, rev: 0, ...extra})); }
const repetir = (f, compases) => Array.from({length: compases}, (_, c) => f(c)).flat();

function ejemploDub() {
  // Dub original en La menor: one drop (bombo y aro en el tercer tiempo), bajo eléctrico con espacio,
  // Rhodes a contratiempo. La pista 6 (sirena) va vacía: se lanza a mano en Dub en directo.
  const p = nuevo('Dub en La menor'); p.bpm = 74; p.escala = {on: true, tonica: 9, tipo: 'menor'};
  p.eco = {sub: '1/8.', fb: 0.5, filtro: 2500, retorno: -8}; p.muelle = {retorno: -10}; p.master = 6;
  const [bombo, aro, charles, bajo, skank, sirena] = p.pistas;
  bombo.notas = repetir(c => golpes([c * 16 + 8]), 4);
  aro.nombre = 'Aro'; aro.instr = real('aro'); aro.rev = 0.3;
  aro.notas = [...repetir(c => golpes([c * 16 + 8]), 4), ...golpes([31], {vel: 0.45}), ...golpes([60], {vel: 0.7}), ...golpes([62], {vel: 0.8, eco: 0.9})];
  charles.notas = repetir(c => [0, 2, 4, 6, 8, 10, 12, 14].map(x => ({p: c * 16 + x, l: 1, m: null, vel: x % 4 ? 0.45 : 0.75, eco: 0, rev: 0})), 4);
  bajo.vol = 3; bajo.instr = real('bajo-electrico');
  bajo.notas = [...frase('A1:2:2 C2:6:2 E2:8:4 D2:12:2 C2:14:2', 0), ...frase('A1:2:3 G1:6:2 A1:8:6', 1),
    ...frase('D2:2:2 F2:6:2 A2:8:4 G2:12:2 F2:14:2', 2), ...frase('E2:2:3 G2:6:2 E2:8:4 D2:12:2 C2:14:2', 3)];
  skank.nombre = 'Skank'; skank.vol = -4; skank.rev = 0.15;
  const ac = ['A3 C4 E4', 'A3 C4 E4', 'D4 F4 A4', 'E4 G4 B4'];
  skank.notas = repetir(c => [...acorde(ac[c], 4, 2, c), ...acorde(ac[c], 12, 2, c, c === 3 ? {eco: 0.7} : {})], 4);
  sirena.nombre = 'Sirena'; sirena.instr = preset('sirena'); sirena.eco = 0.6; sirena.vol = -6;
  return p;
}
function ejemploDnb() {
  const p = nuevo('Drum and bass en La menor'); p.bpm = 172; p.escala = {on: true, tonica: 9, tipo: 'menor'};
  p.eco = {sub: '1/8', fb: 0.35, filtro: 5000, retorno: -16};
  const [bombo, caja, charles, bajo, pad, lead] = p.pistas;
  bajo.instr = preset('bajo');
  bombo.notas = repetir(c => golpes([0, 10].map(x => c * 16 + x)), 4);
  caja.notas = repetir(c => [...golpes([4, 12].map(x => c * 16 + x)), ...(c % 2 ? golpes([c * 16 + 15], {vel: 0.45}) : [])], 4);
  charles.notas = repetir(c => golpes([0, 2, 4, 6, 7, 8, 10, 12, 14, 15].map(x => c * 16 + x), {vel: 0.6}), 4);
  bajo.instr.env = {a: 8, h: 0, hold: false, d: 600, s: 70, r: 120};
  bajo.notas = [...frase('A2:0:12 G2:12:4', 0), ...frase('F2:0:16', 1), ...frase('C3:0:12 B2:12:4', 2), ...frase('E2:0:8 G2:8:8', 3)];
  pad.nombre = 'Pad'; pad.instr = preset('pad'); pad.vol = -4; pad.rev = 0.3;
  pad.notas = ['A3 C4 E4', 'F3 A3 C4', 'C4 E4 G4', 'E3 G3 B3'].flatMap((a, c) => acorde(a, 0, 16, c));
  lead.vol = -6; lead.eco = 0.35;
  lead.notas = [...frase('E5:0:2 D5:2:2 C5:4:4 A4:8:6', 1), ...frase('G5:0:2 E5:2:2 D5:4:4 E5:8:6', 3)];
  return p;
}
function ejemploElectronica() {
  const p = nuevo('Electrónica en Re menor'); p.bpm = 124; p.escala = {on: true, tonica: 2, tipo: 'menor'};
  p.eco = {sub: '1/8.', fb: 0.4, filtro: 3800, retorno: -15};
  const [bombo, caja, charles, bajo, acordes, arpegio] = p.pistas;
  bombo.instr = preset('bombo'); caja.instr = preset('caja'); charles.instr = preset('charles'); bajo.instr = preset('bajo');
  bombo.notas = repetir(c => golpes([0, 4, 8, 12].map(x => c * 16 + x)), 4);
  caja.notas = repetir(c => golpes([4, 12].map(x => c * 16 + x)), 4);
  charles.notas = repetir(c => golpes([2, 6, 10, 14].map(x => c * 16 + x)), 4);
  const raiz = ['D2', 'D2', 'Bb1', 'C2'];
  bajo.notas = repetir(c => [2, 6, 10, 14].map(x => ({p: c * 16 + x, l: 2, m: midi(raiz[c]) + 12, vel: 1, eco: 0, rev: 0})), 4);
  acordes.nombre = 'Acordes'; acordes.instr = preset('pad'); acordes.instr.env = {a: 5, h: 0, hold: false, d: 260, s: 20, r: 200}; acordes.eco = 0.3; acordes.vol = -3;
  const ac = ['D4 F4 A4', 'D4 F4 A4', 'D4 F4 Bb4', 'C4 E4 G4'];
  acordes.notas = repetir(c => [...acorde(ac[c], 0, 2, c), ...acorde(ac[c], 7, 2, c), ...acorde(ac[c], 10, 3, c)], 4);
  arpegio.nombre = 'Arpegio'; arpegio.instr = preset('campana'); arpegio.instr.env = {a: 2, h: 0, hold: false, d: 300, s: 0, r: 150}; arpegio.vol = -8; arpegio.eco = 0.4;
  const arp = ['D5 F5 A5 F5', 'D5 F5 A5 F5', 'Bb4 D5 F5 D5', 'C5 E5 G5 E5'];
  arpegio.notas = [2, 3].flatMap(c => Array.from({length: 16}, (_, k) => ({p: c * 16 + k, l: 1, m: midi(arp[c].split(' ')[k % 4]), vel: k % 4 ? .7 : 1, eco: 0, rev: 0})));
  return p;
}
function ejemploClasica() {
  const p = nuevo('Pieza para piano y violín'); p.bpm = 80; p.escala = {on: true, tonica: 0, tipo: 'mayor'};
  p.eco = {sub: '1/4', fb: 0.2, filtro: 3000, retorno: -40}; p.muelle = {retorno: -20}; p.master = 5;
  p.pistas = [
    pista('Bajo', 'melodica', real('piano'), [...frase('C3:0:16', 0), ...frase('A2:0:16', 1), ...frase('F2:0:16', 2), ...frase('G2:0:16', 3)], {vol: 0, rev: .3}),
    pista('Arpegio', 'melodica', real('piano'), repetir(c => {
      const a = [['C4', 'E4', 'G4', 'E4'], ['A3', 'C4', 'E4', 'C4'], ['F3', 'A3', 'C4', 'A3'], ['G3', 'B3', 'D4', 'B3']][c];
      return Array.from({length: 8}, (_, k) => ({p: c * 16 + k * 2, l: 2, m: midi(a[k % 4]), vel: k % 4 ? .7 : .9, eco: 0, rev: 0}));
    }, 4), {vol: -3, rev: .3}),
    pista('Violín', 'melodica', real('violin'), [...frase('G4:0:6 A4:6:2 G4:8:4 E4:12:4', 0), ...frase('C5:0:6 B4:6:2 A4:8:8', 1),
      ...frase('A4:0:4 C5:4:4 F5:8:4 E5:12:4', 2), ...frase('D5:0:8 B4:8:4 G4:12:4', 3)], {vol: 3, rev: .35}),
    pista('Campana', 'melodica', preset('campana'), frase('C6:0:4', 3, {rev: .5}), {vol: -14}),
    pista('Pad', 'melodica', preset('pad'), [], {vol: -10}),
    pista('Percusión', 'percusion', real('caja'), [], {vol: -10})
  ];
  return p;
}
export const EJEMPLOS = [['dub', 'Dub', ejemploDub], ['dnb', 'Drum and bass', ejemploDnb], ['electronica', 'Electrónica', ejemploElectronica], ['clasica', 'Piano y violín', ejemploClasica]];
export const ejemplo = id => { const e = EJEMPLOS.find(x => x[0] === id); return e ? normalizar(e[2]()) : null; };
