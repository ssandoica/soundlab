/* SoundLab · UD2 · Síntesis · Studio: secuenciador y transporte (Claude).
   El reloj musical es AudioContext.currentTime. Un temporizador corto solo despierta al
   programador, que deja preparadas las notas de los próximos ~120 ms (planificación anticipada).
   Si el navegador se queda parado un rato, los pasos vencidos se saltan y el transporte se resincroniza.
   Pistas de percusión: cada golpe es de disparo único y suena entero (su envolvente o la grabación
   completa), aunque el paso sea corto. Pistas melódicas: la nota dura lo que mida en la rejilla. */
import * as M from './motor.js';
import {BANCOS, cargarBanco, duracionOriginal} from './muestras.js';
import {PASOS, normalizar} from './proyecto.js';

const ANTICIPO = 0.12, DESPERTAR = 25, TOLERANCIA = 0.03;

export const duracionPaso = bpm => 60 / bpm / 4;
export const dbDsp = db => (db <= -60 ? -Infinity : db);        // −60 dB guardado = fader cerrado
// Estado inicial de la mesa (opción estadoInicial del mezclador), con los faders cerrados en −∞
export function estadoMesa(p) {
  const r = JSON.parse(JSON.stringify(p));
  r.pistas.forEach(x => { x.vol = dbDsp(x.vol); }); r.master = dbDsp(r.master);
  r.eco.retorno = dbDsp(r.eco.retorno); r.muelle.retorno = dbDsp(r.muelle.retorno);
  r.filtroMaster = p.filtro && p.filtro.tipo !== 'off' ? {tipo: p.filtro.tipo, hz: p.filtro.hz} : {tipo: 'off'};
  return r;
}

export function duracionDisparo(instr, freq, muestra) {
  if (instr.tipo === 'muestra') return Math.max(0.02, duracionOriginal(instr.banco, M.midiDeHz(freq), muestra) || 1);
  const T = M.tiempos(instr.env); return T.a + T.h + T.d;
}
const freqNota = (pista, n) => M.hzDeMidi(n.m != null ? n.m : (pista.instr.nota || 60));
const semillaNota = (i, n, vuelta) => 1 + i * 7919 + n.p * 31 + (n.m || 0) * 3 + vuelta * 104729;
// Grabación de cada golpe (bancos sin altura): según el orden del golpe en el patrón y la vuelta.
// Determinista: lo mismo en directo y al exportar.
function muestraNota(pista, n, vuelta) {
  const b = pista.instr.tipo === 'muestra' && BANCOS[pista.instr.banco];
  if (!b || b.transpone) return null;
  const ids = Object.keys(b.notas), orden = pista.notas.filter(x => x.p < n.p).length;
  return ids[(orden + vuelta) % ids.length];
}

/* Programa una nota en cualquier contexto a través del mezclador y del gestor de polifonía. */
export function programarNota(ctx, mezcla, poli, proyecto, i, n, t, vuelta = 0) {
  const pista = proyecto.pistas[i], f = freqNota(pista, n), paso = duracionPaso(proyecto.bpm);
  const muestra = muestraNota(pista, n, vuelta);
  const dur = pista.tipo === 'percusion' ? duracionDisparo(pista.instr, f, muestra) : Math.max(paso * 0.5, n.l * paso - 0.004);
  const nodo = mezcla.nodoEvento(i, {eco: n.eco || 0, rev: n.rev || 0}, t + dur + M.tiempos(pista.instr.env).r + 0.05);
  const op = {t0: t, dur, vel: n.vel, muestra, semilla: semillaNota(i, n, vuelta), alCambiarFin: fin => mezcla.finalizarEvento(nodo, fin)};
  let voz = null;
  if (poli) voz = poli.tocar(ctx, nodo, pista.instr, f, op);
  else voz = M.tocar(pista.instr, f, {...op, destino: nodo});
  mezcla.finalizarEvento(nodo, voz ? voz.fin : ctx.currentTime);
  return voz;
}

/* Nota tocada a mano sobre una pista, por su canal de la mesa. Las de golpes suenan enteras; las
   melódicas se mantienen hasta voz.soltar(). golpe: cuenta para alternar grabaciones. */
export function tocarEnVivo(mezcla, proyecto, i, m, vel, golpe = 0) {
  const c = M.contexto(), pista = proyecto.pistas[i], t = c.currentTime + 0.003;
  if (pista.tipo === 'percusion') return programarNota(c, mezcla, null, proyecto, i, {p: 0, l: 1, m: null, vel}, t, golpe);
  const nodo = mezcla.nodoEvento(i, {}, Infinity);
  const voz = M.tocar(pista.instr, M.hzDeMidi(m), {t0: t, vel, muestra: muestraNota(pista, {p: 0}, golpe), destino: nodo, alCambiarFin: fin => mezcla.finalizarEvento(nodo, fin)});
  // una grabación acaba sola aunque no se suelte la tecla
  const fin = !voz ? c.currentTime : pista.instr.tipo === 'muestra' ? t + duracionDisparo(pista.instr, M.hzDeMidi(m), voz.muestra) + 0.05 : Infinity;
  mezcla.finalizarEvento(nodo, fin);
  return voz;
}

export function crearSecuenciador({proyecto, mezcla, alCambiar}) {
  const st = {corriendo: false, gen: 0, paso: 0, vuelta: 0, tPaso: 0, timer: 0, cola: [], voces: [], desde: 0};
  const total = () => proyecto().compases * PASOS;
  const precargar = () => Promise.all(proyecto().pistas.filter(p => p.instr.tipo === 'muestra').map(p => cargarBanco(p.instr.banco).catch(() => null)));
  function avanzar(p) { st.tPaso += duracionPaso(p.bpm); st.paso += 1; if (st.paso >= total()) { st.paso = 0; st.vuelta++; } }
  function programar(gen) {
    if (gen !== st.gen) return;
    const c = M.contexto(), p = proyecto(), mz = mezcla(), ahora = c.currentTime;
    if (st.paso >= total()) { st.paso = 0; st.vuelta++; }
    // pasos vencidos (pestaña congelada, hilo bloqueado): se saltan sin sonar
    if (st.tPaso < ahora - TOLERANCIA) { while (st.tPaso < ahora + 0.01) avanzar(p); st.cola = []; }
    while (st.tPaso < ahora + ANTICIPO) {
      const k = st.paso;
      p.pistas.forEach((pista, i) => {
        for (const n of pista.notas) if (n.p === k) { const v = programarNota(c, mz, null, p, i, n, st.tPaso, st.vuelta); if (v) st.voces.push(v); }
      });
      st.cola.push({k, t: st.tPaso}); avanzar(p);
    }
    st.cola = st.cola.filter(x => x.t > ahora - 1); st.voces = st.voces.filter(v => v.fin > ahora);
    st.timer = setTimeout(() => programar(gen), DESPERTAR);
  }
  function parar() { st.gen++; clearTimeout(st.timer); st.corriendo = false; }
  const s = {
    get corriendo() { return st.corriendo; },
    async iniciar(desde = st.desde) {
      if (st.corriendo) return;
      const gen = ++st.gen; st.corriendo = true; alCambiar && alCambiar();      // marca de inmediato: un segundo clic no arranca otro
      await M.activar(); await precargar();
      if (gen !== st.gen) return;                                               // se detuvo durante la carga
      st.paso = desde % total(); st.vuelta = 0; st.tPaso = M.contexto().currentTime + 0.06; st.cola = [];
      programar(gen);
    },
    pausar() { if (!st.corriendo) return; const k = s.pasoActual(); parar(); st.desde = k == null ? st.paso : k; s.callar(); alCambiar && alCambiar(); },
    detener() { parar(); st.desde = 0; s.callar(); st.cola = []; alCambiar && alCambiar(); },
    situar(k) { const corr = st.corriendo; if (corr) { parar(); s.callar(); } st.desde = Math.max(0, k) % total(); if (corr) s.iniciar(st.desde); else alCambiar && alCambiar(); },
    // Fundido corto de todas las notas del secuenciador; las colas de eco y reverb siguen.
    callar() { const t = M.contexto().currentTime; st.voces.forEach(v => v.cortar(t)); st.voces = []; },
    pasoActual() { const t = M.contexto().currentTime; let k = null; for (const x of st.cola) if (x.t <= t) k = x.k; return k; },
    get desde() { return st.desde; },
    destruir() { s.detener(); }
  };
  return s;
}

/* Exportación del bucle: copia independiente del proyecto, eventos en orden cronológico,
   la misma polifonía que en directo, colas incluidas y fundido final si hay que cortarlas. */
export async function renderizarProyecto(original, crearMezclador, {vueltas = 1, sr, colaMax = 12} = {}) {
  const proyecto = normalizar(JSON.parse(JSON.stringify(original)));
  await Promise.all(proyecto.pistas.filter(p => p.instr.tipo === 'muestra').map(p => cargarBanco(p.instr.banco)));
  sr = sr || M.frecuenciaMuestreo();
  const paso = duracionPaso(proyecto.bpm), vuelta = proyecto.compases * PASOS * paso;
  const eventos = [];
  for (let v = 0; v < vueltas; v++) proyecto.pistas.forEach((pista, i) => pista.notas.forEach((n, j) => eventos.push({t: v * vuelta + n.p * paso, i, j, n, v})));
  eventos.sort((a, b) => a.t - b.t || a.i - b.i || a.j - b.j);              // desempate estable
  // final de la última voz (cota) y colas de los efectos
  let finVoces = vueltas * vuelta;
  for (const e of eventos) {
    const pista = proyecto.pistas[e.i], f = freqNota(pista, e.n);
    const dur = pista.tipo === 'percusion' ? duracionDisparo(pista.instr, f, muestraNota(pista, e.n, e.v)) : e.n.l * paso;
    finVoces = Math.max(finVoces, e.t + dur + M.tiempos(pista.instr.env).r + 0.05);
  }
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, estado = estadoMesa(proyecto);
  const sonda = new OAC(2, 128, sr), mzS = crearMezclador(sonda, sonda.destination, {canales: 6, proteccion: 'interna', estadoInicial: estado});
  const cola = Math.min(colaMax, mzS.duracionCola(-60)); mzS.destruir();
  const largo = finVoces + cola, c = new OAC(2, Math.ceil(largo * sr), sr);
  const mz = crearMezclador(c, c.destination, {canales: 6, proteccion: 'interna', estadoInicial: estado});
  try {
    const poli = M.crearPolifonia();
    for (const e of eventos) programarNota(c, mz, poli, proyecto, e.i, e.n, e.t, e.v);
    const b = await c.startRendering();
    if (mzS.duracionCola(-60) > colaMax) {                                     // cola recortada: fundido de 0,5 s
      const nf = Math.round(0.5 * sr);
      for (let ch = 0; ch < b.numberOfChannels; ch++) { const d = b.getChannelData(ch); for (let k = 0; k < nf; k++) d[d.length - 1 - k] *= k / nf; }
    }
    return b;
  } finally { mz.destruir(); }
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
