/* SoundLab · UD2 · Síntesis · Studio: secuenciador y transporte (Claude).
   El reloj musical es AudioContext.currentTime. Un temporizador corto solo despierta al
   programador, que deja preparadas las notas de los próximos ~120 ms (planificación anticipada).
   Pistas de percusión: cada golpe es de disparo único y suena entero (su envolvente o la grabación
   completa), aunque el paso sea corto. Pistas melódicas: la nota dura lo que mida en la rejilla. */
import * as M from './motor.js';
import {BANCOS, cargarBanco, duracionOriginal} from './muestras.js';
import {PASOS} from './proyecto.js';

const ANTICIPO = 0.12, DESPERTAR = 25;

export const duracionPaso = bpm => 60 / bpm / 4;
export function duracionDisparo(instr, freq) {
  if (instr.tipo === 'muestra') return Math.max(0.02, duracionOriginal(instr.banco, M.midiDeHz(freq)) || 1);
  const T = M.tiempos(instr.env); return T.a + T.h + T.d;
}
const freqNota = (pista, n) => M.hzDeMidi(n.m != null ? n.m : (pista.instr.nota || 60));
// Semilla y grabación fijas para cada nota: lo mismo en directo y al exportar.
const semillaNota = (i, n) => 1 + i * 7919 + n.p * 31 + (n.m || 0) * 3;
function muestraNota(pista, n) {
  const b = pista.instr.tipo === 'muestra' && BANCOS[pista.instr.banco];
  if (!b || b.transpone) return null; const ids = Object.keys(b.notas); return ids[n.p % ids.length];
}

/* Programa una nota en cualquier contexto (tiempo real u offline) a través del mezclador. */
export function programarNota(ctx, mezcla, proyecto, i, n, t, enVivo = true) {
  const pista = proyecto.pistas[i], f = freqNota(pista, n), paso = duracionPaso(proyecto.bpm);
  const dur = pista.tipo === 'percusion' ? duracionDisparo(pista.instr, f) : Math.max(paso * 0.5, n.l * paso - 0.004);
  const finEstimado = t + dur + M.tiempos(pista.instr.env).r + 0.05;
  const nodo = mezcla.nodoEvento(i, {eco: n.eco || 0, rev: n.rev || 0}, finEstimado);
  const op = {t0: t, dur, destino: nodo, vel: n.vel, muestra: muestraNota(pista, n), semilla: semillaNota(i, n)};
  const voz = enVivo ? M.tocar(pista.instr, f, op) : M.crearVoz(ctx, nodo, pista.instr, f, t, op);
  mezcla.finalizarEvento(nodo, voz ? voz.fin : ctx.currentTime);
  return voz;
}

export function crearSecuenciador({proyecto, mezcla, alCambiar}) {
  const st = {corriendo: false, paso: 0, tPaso: 0, timer: 0, cola: [], voces: [], desde: 0};
  const total = () => proyecto().compases * PASOS;
  function precargar() { return Promise.all(proyecto().pistas.filter(p => p.instr.tipo === 'muestra').map(p => cargarBanco(p.instr.banco).catch(() => null))); }
  function programar() {
    const c = M.contexto(), p = proyecto(), mz = mezcla();
    while (st.tPaso < c.currentTime + ANTICIPO) {
      const k = st.paso % total();
      p.pistas.forEach((pista, i) => {
        for (const n of pista.notas) if (n.p === k) { const v = programarNota(c, mz, p, i, n, st.tPaso); if (v) st.voces.push(v); }
      });
      st.cola.push({k, t: st.tPaso});
      st.tPaso += duracionPaso(p.bpm); st.paso = (k + 1) % total();
    }
    const ahora = c.currentTime;
    st.cola = st.cola.filter(x => x.t > ahora - 1); st.voces = st.voces.filter(v => v.fin > ahora);
    st.timer = setTimeout(programar, DESPERTAR);
  }
  const s = {
    get corriendo() { return st.corriendo; },
    async iniciar(desde = st.desde) {
      if (st.corriendo) return; await M.activar(); await precargar();
      st.corriendo = true; st.paso = desde % total(); st.tPaso = M.contexto().currentTime + 0.06; st.cola = [];
      programar(); alCambiar && alCambiar();
    },
    pausar() {
      if (!st.corriendo) return; clearTimeout(st.timer); st.corriendo = false;
      const k = s.pasoActual(); st.desde = k == null ? st.paso : k; s.callar(); alCambiar && alCambiar();
    },
    detener() { clearTimeout(st.timer); st.corriendo = false; st.desde = 0; s.callar(); st.cola = []; alCambiar && alCambiar(); },
    situar(k) { const corr = st.corriendo; if (corr) { clearTimeout(st.timer); st.corriendo = false; s.callar(); } st.desde = Math.max(0, k) % total(); if (corr) s.iniciar(st.desde); else alCambiar && alCambiar(); },
    // Corta lo que aún no ha empezado y suelta lo que suena; las colas de eco y reverb siguen.
    callar() { const t = M.contexto().currentTime; st.voces.forEach(v => { if (v.t0 > t) v.cortar(); else v.soltar(); }); st.voces = []; },
    pasoActual() { const t = M.contexto().currentTime; let k = null; for (const x of st.cola) if (x.t <= t) k = x.k; return k; },
    get desde() { return st.desde; },
    destruir() { s.detener(); }
  };
  return s;
}

/* Exportación: renderiza el bucle completo (vueltas) con sus colas en un OfflineAudioContext. */
export async function renderizarProyecto(proyecto, crearMezclador, aplicarMezcla, {vueltas = 1, sr} = {}) {
  await Promise.all(proyecto.pistas.filter(p => p.instr.tipo === 'muestra').map(p => cargarBanco(p.instr.banco)));
  sr = sr || M.frecuenciaMuestreo();
  const paso = duracionPaso(proyecto.bpm), largo = proyecto.compases * PASOS * paso * vueltas;
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const sonda = new OAC(2, sr, sr), mzS = crearMezclador(sonda, sonda.destination, {canales: 6, proteccion: 'interna'});
  aplicarMezcla(mzS, proyecto, 0); const cola = Math.min(12, mzS.duracionCola(-60) + 0.5); mzS.destruir();
  const c = new OAC(2, Math.ceil((largo + cola) * sr), sr), mz = crearMezclador(c, c.destination, {canales: 6, proteccion: 'interna'});
  aplicarMezcla(mz, proyecto, 0);
  for (let v = 0; v < vueltas; v++) proyecto.pistas.forEach((pista, i) => pista.notas.forEach(n => programarNota(c, mz, proyecto, i, n, (v * proyecto.compases * PASOS + n.p) * paso, false)));
  const b = await c.startRendering();
  // fundido final de 0,5 s por si la cola del eco sigue sonando al cortar
  const nf = Math.round(0.5 * sr);
  for (let ch = 0; ch < b.numberOfChannels; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < nf; i++) d[d.length - 1 - i] *= i / nf; }
  return b;
}
export function wav(buffer) {
  const nc = buffer.numberOfChannels, n = buffer.length, sr = buffer.sampleRate, out = new DataView(new ArrayBuffer(44 + n * nc * 2));
  const txt = (o, s) => { for (let i = 0; i < s.length; i++) out.setUint8(o + i, s.charCodeAt(i)); };
  txt(0, 'RIFF'); out.setUint32(4, 36 + n * nc * 2, true); txt(8, 'WAVE'); txt(12, 'fmt '); out.setUint32(16, 16, true); out.setUint16(20, 1, true);
  out.setUint16(22, nc, true); out.setUint32(24, sr, true); out.setUint32(28, sr * nc * 2, true); out.setUint16(32, nc * 2, true); out.setUint16(34, 16, true);
  txt(36, 'data'); out.setUint32(40, n * nc * 2, true);
  const ch = Array.from({length: nc}, (_, i) => buffer.getChannelData(i)); let o = 44;
  for (let i = 0; i < n; i++) for (let k = 0; k < nc; k++) { const v = Math.max(-1, Math.min(1, ch[k][i])); out.setInt16(o, v < 0 ? v * 0x8000 : v * 0x7fff, true); o += 2; }
  return new Blob([out], {type: 'audio/wav'});
}
