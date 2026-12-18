/* SoundLab · UD2 · Síntesis · motor de audio común (Claude).
   Un único AudioContext para las tres tarjetas. Las voces se construyen con la misma función
   en tiempo real y en OfflineAudioContext, así lo que se dibuja es exactamente lo que suena.

   Envolvente (AHDSR) que usan audio y dibujo:
   - Ataque: rampa lineal de 0 a 1 (mínimo 2 ms para evitar chasquidos).
   - Mantenimiento (opcional): se queda en 1.
   - Decaimiento: curva exponencial que llega exactamente al sostenimiento a los D ms.
   - Relajación: curva exponencial desde el nivel que haya al soltar, en la fase que sea,
     hasta 0 exacto a los R ms.
   Cadena de cada voz: fuentes → g (ADSR) → corte (fundido de emergencia) → salida (nivel) → destino.
*/
import {muestraPara, bancoListo, cargarBanco, siguienteMuestra} from './muestras.js';

export const VOCES_MAX = 24;
export const A_MIN_MS = 2;
const K = 5;                       // forma de las curvas exponenciales
const EK = Math.exp(-K);
const NIVEL_VOZ = 0.32;            // margen para polifonía; el limitador protege la salida
const R_MIN = 0.005;

const S = {ctx: null, entrada: null, vol: null, lim: null, ana: null, semilla: 1};

export function contexto() {
  if (!S.ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    const c = new AC({latencyHint: 'interactive'});
    S.ctx = c;
    S.entrada = c.createGain();
    S.vol = c.createGain(); S.vol.gain.value = 0.5;
    S.lim = c.createDynamicsCompressor();      // protección de salida, no es un efecto
    S.lim.threshold.value = -3; S.lim.knee.value = 0; S.lim.ratio.value = 20;
    S.lim.attack.value = 0.002; S.lim.release.value = 0.12;
    S.ana = c.createAnalyser(); S.ana.fftSize = 8192; S.ana.smoothingTimeConstant = 0.6;
    S.entrada.connect(S.vol); S.vol.connect(S.lim); S.lim.connect(c.destination); S.lim.connect(S.ana);
  }
  return S.ctx;
}
export async function activar() { const c = contexto(); if (c.state !== 'running') { try { await c.resume(); } catch (e) {} } return c; }
export function bus() { contexto(); return S.entrada; }
export function analizador() { contexto(); return S.ana; }
export function frecuenciaMuestreo() { return contexto().sampleRate; }
export function reduccionLimitador() { return S.lim ? S.lim.reduction : 0; }
export function setVolumen(v) { contexto(); S.vol.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), S.ctx.currentTime, 0.02); }
export function volumen() { return S.vol ? S.vol.gain.value : 0.5; }

export const hzDeMidi = m => 440 * Math.pow(2, (m - 69) / 12);
export const midiDeHz = f => 69 + 12 * Math.log2(f / 440);

// ---------- Envolvente ----------
export function tiempos(env) {
  return {a: Math.max(env.a, A_MIN_MS) / 1000, h: env.hold ? Math.max(0, env.h) / 1000 : 0,
    d: Math.max(env.d, 1) / 1000, s: Math.max(0, Math.min(100, env.s)) / 100, r: Math.max(env.r, R_MIN * 1000) / 1000};
}
// Objetivo desplazado para que la exponencial llegue justo a s en el tiempo D
const objetivoD = s => (s - EK) / (1 - EK);
export function nivelEnv(env, t) {            // nota pulsada, t en s desde que empieza
  const {a, h, d, s} = tiempos(env);
  if (t <= 0) return 0;
  if (t < a) return t / a;
  if (t < a + h) return 1;
  if (t < a + h + d) { const o = objetivoD(s); return o + (1 - o) * Math.exp(-K * (t - a - h) / d); }
  return s;
}
const curvaRel = x => (Math.exp(-K * x) - EK) / (1 - EK);
export function nivelConSuelta(env, t, tOff) { // con la nota soltada en tOff
  if (tOff == null || t < tOff) return nivelEnv(env, t);
  const {r} = tiempos(env), x = (t - tOff) / r;
  return x >= 1 ? 0 : nivelEnv(env, tOff) * curvaRel(x);
}
export function duracionConSuelta(env, tOff) { return tOff + tiempos(env).r; }

function curvaSuelta(v) { const n = 128, c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = v * curvaRel(i / (n - 1)); return c; }

// Solo eventos puntuales (setValue, rampa, setTarget) antes de soltar: así cancelar es seguro en cualquier fase.
function programarEnv(g, env, t0, dur) {      // dur = null: nota mantenida hasta soltar()
  const {a, h, d, s, r} = tiempos(env), fin = dur == null ? Infinity : dur;
  g.cancelScheduledValues(t0); g.setValueAtTime(0, t0);
  if (fin < a) g.linearRampToValueAtTime(nivelEnv(env, fin), t0 + fin);
  else {
    g.linearRampToValueAtTime(1, t0 + a);
    if (fin > a + h) {
      if (h > 0) g.setValueAtTime(1, t0 + a + h);
      g.setTargetAtTime(objetivoD(s), t0 + a + h, d / K);
      if (fin > a + h + d) g.setValueAtTime(s, t0 + a + h + d);
    }
  }
  if (dur != null) { g.setValueAtTime(nivelEnv(env, dur), t0 + dur); g.setValueCurveAtTime(curvaSuelta(nivelEnv(env, dur)), t0 + dur + 1e-4, r); }
}
function soltarEnv(g, env, t0, tOff) {
  const v = nivelEnv(env, tOff - t0), {r} = tiempos(env);
  g.cancelScheduledValues(tOff); g.setValueAtTime(v, tOff);
  g.setValueCurveAtTime(curvaSuelta(v), tOff + 1e-4, r);
  return tOff + r;
}

// ---------- Formas de onda ----------
// Cada armónico: {a: amplitud 0..1, f: fase en grados}. Componente n: a·sin(n·ωt + f).
export function periodo(armonicos, n = 512) {
  const y = new Float32Array(n);
  armonicos.forEach((h, i) => {
    if (!h.a) return; const k = i + 1, ph = h.f * Math.PI / 180;
    for (let j = 0; j < n; j++) y[j] += h.a * Math.sin(2 * Math.PI * k * j / n + ph);
  });
  return y;
}
export function pico(armonicos) { let p = 0; for (const v of periodo(armonicos, 2048)) p = Math.max(p, Math.abs(v)); return p; }
// Ganancia que se aplica: sin normalización automática del navegador; solo se reduce si el pico pasa de 1.
export const ajustePico = p => p > 1 ? 1 / p : 1;
// Armónicos que de verdad se sintetizan: los que quedan por debajo de la mitad de la frecuencia de muestreo.
export function armonicosEfectivos(armonicos, f0, sr) { return armonicos.map((h, i) => (i + 1) * f0 < sr / 2 ? h : {a: 0, f: h.f}); }
export const suenaComponente = (f, sr) => f > 0 && f < sr / 2;

const cacheOndas = new WeakMap();
function ondaPeriodica(c, armonicos) {
  let m = cacheOndas.get(c); if (!m) cacheOndas.set(c, m = new Map());
  const clave = armonicos.map(h => h.a.toFixed(4) + '@' + Math.round(h.f)).join('|');
  if (m.has(clave)) return m.get(clave);
  const n = armonicos.length + 1, re = new Float32Array(n), im = new Float32Array(n);
  armonicos.forEach((h, i) => { const ph = h.f * Math.PI / 180; im[i + 1] = h.a * Math.cos(ph); re[i + 1] = h.a * Math.sin(ph); });
  const w = c.createPeriodicWave(re, im, {disableNormalization: true});
  if (m.size > 200) m.clear(); m.set(clave, w); return w;
}

const cacheRuido = new WeakMap();
const RUIDO_S = 2;
function bufferRuido(c) {
  let b = cacheRuido.get(c); if (b) return b;
  b = c.createBuffer(1, c.sampleRate * RUIDO_S, c.sampleRate);
  const d = b.getChannelData(0); let x = 22222;
  for (let i = 0; i < d.length; i++) { x = (x * 16807) % 2147483647; d[i] = (x / 1073741823.5 - 1) * 0.7; }
  cacheRuido.set(c, b); return b;
}
// Desplazamiento del ruido a partir de una semilla: el mismo evento siempre usa el mismo tramo.
const desplRuido = semilla => ((Math.imul(semilla >>> 0 || 1, 2654435761) >>> 0) / 4294967296) * (RUIDO_S - 0.5);
export function nuevaSemilla() { S.semilla = (S.semilla * 48271) % 2147483647; return S.semilla; }

const cacheClic = new WeakMap();
function bufferClic(c) {
  let b = cacheClic.get(c); if (b) return b;
  const n = Math.round(c.sampleRate * 0.004); b = c.createBuffer(1, n, c.sampleRate);
  const d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (i < 2 ? 1 : -0.6) * Math.exp(-i / (n / 6));
  cacheClic.set(c, b); return b;
}

// ---------- Voces ----------
// Cada fuente guarda su propio final (p. ej. el transitorio); stop() se llama con el menor de los dos.
function parar(f, t) { const fin = Math.min(t, f._fin == null ? Infinity : f._fin); try { f.stop(fin); } catch (e) {} }

/* crearVoz(c, destino, instr, freq, t0, {dur, vel, muestra, semilla})
   muestra: identificador de la grabación elegida (se conserva en dibujo, A/B y exportación).
   semilla: tramo de ruido. Devuelve {t0, fin, env, muestra, semilla, soltar(t), cortar(t)}. */
export function crearVoz(c, destino, instr, freq, t0, op = {}) {
  const env = {...instr.env}, dur = op.dur == null ? null : Math.max(0, op.dur), vel = op.vel == null ? 1 : op.vel;
  const nyq = c.sampleRate / 2, semilla = op.semilla || 1;
  const fuentes = [], salida = c.createGain(), corte = c.createGain(), g = c.createGain();
  salida.gain.value = NIVEL_VOZ * (instr.nivel == null ? 0.8 : instr.nivel) * vel;
  g.connect(corte); corte.connect(salida); salida.connect(destino);
  let finNatural = Infinity, muestra = null;

  if (instr.tipo === 'muestra') {
    const m = muestraPara(instr.banco, midiDeHz(freq), op.muestra);
    if (m) {
      muestra = m.id;
      const src = c.createBufferSource(); src.buffer = m.buffer; src.playbackRate.value = m.rate;
      src.connect(g); src.start(t0); fuentes.push(src);
      finNatural = t0 + m.buffer.duration / m.rate;
    }
  } else {
    const mezcla = c.createGain(); mezcla.connect(g);
    let cTono = null, lfo = null;
    if (instr.tono && instr.tono.on && instr.tono.st) {
      cTono = c.createConstantSource(); cTono.offset.setValueAtTime(instr.tono.st * 100, t0);
      cTono.offset.setTargetAtTime(0, t0, Math.max(1, instr.tono.ms) / 1000 / K); cTono.start(t0); fuentes.push(cTono);
    }
    if (instr.lfo && instr.lfo.on && instr.lfo.st) {
      const o = c.createOscillator(); o.type = instr.lfo.forma || 'sine'; o.frequency.value = instr.lfo.hz;
      lfo = c.createGain(); lfo.gain.value = instr.lfo.st * 100; o.connect(lfo); o.start(t0); fuentes.push(o);
    }
    const modular = osc => { if (cTono) cTono.connect(osc.detune); if (lfo) lfo.connect(osc.detune); };
    if (instr.modo === 'inarmonico') {
      // los componentes por encima de la mitad de la frecuencia de muestreo no se sintetizan
      const ps = instr.parciales.filter(p => p.a > 0 && suenaComponente(freq * p.r, c.sampleRate)), suma = ps.reduce((s, p) => s + p.a, 0), k = suma > 1 ? 1 / suma : 1;
      ps.forEach(p => {
        const o = c.createOscillator(); o.frequency.value = freq * p.r;
        const gp = c.createGain(); gp.gain.value = p.a * k; o.connect(gp); gp.connect(mezcla); modular(o); o.start(t0); fuentes.push(o);
      });
    } else {
      const arm = armonicosEfectivos(instr.armonicos, freq, c.sampleRate);
      if (arm.some(h => h.a > 0)) {
        const o = c.createOscillator(); o.setPeriodicWave(ondaPeriodica(c, arm)); o.frequency.value = freq;
        const gp = c.createGain(); gp.gain.value = ajustePico(pico(arm)); o.connect(gp); gp.connect(mezcla); modular(o); o.start(t0); fuentes.push(o);
      }
    }
    if (instr.ruido > 0) {
      const n = c.createBufferSource(); n.buffer = bufferRuido(c); n.loop = true;
      const gn = c.createGain(); gn.gain.value = instr.ruido; n.connect(gn); gn.connect(mezcla);
      n.start(t0, desplRuido(semilla)); fuentes.push(n);
    }
    const tr = instr.transitorio;
    if (tr && tr.on && tr.nivel > 0) {           // el transitorio va dentro del ataque, pero no lo frena un ataque lento
      const gt = c.createGain(), ms = Math.max(2, tr.ms) / 1000; gt.connect(corte);
      let s;
      if (tr.tipo === 'clic') { s = c.createBufferSource(); s.buffer = bufferClic(c); gt.gain.value = tr.nivel; }
      else {
        gt.gain.setValueAtTime(0, t0); gt.gain.linearRampToValueAtTime(tr.nivel, t0 + 0.0008); gt.gain.setTargetAtTime(0, t0 + 0.0008, ms / K);
        if (tr.tipo === 'tonal') { s = c.createOscillator(); s.type = 'triangle'; s.frequency.value = Math.min(6000, freq * 4, nyq * 0.9); }
        else { s = c.createBufferSource(); s.buffer = bufferRuido(c); s.loop = true; }
      }
      s._fin = t0 + ms * 1.6 + 0.01;
      s.connect(gt); if (s.loop) s.start(t0, desplRuido(semilla + 7)); else s.start(t0); s.stop(s._fin); fuentes.push(s);
    }
  }

  programarEnv(g.gain, env, t0, dur);
  const tFin = dur == null ? Infinity : Math.min(finNatural, t0 + dur + tiempos(env).r + 0.02);
  if (tFin < Infinity) fuentes.forEach(f => parar(f, tFin));
  const avisar = () => { if (op.alCambiarFin) op.alCambiarFin(voz.fin); };
  const voz = {t0, fin: tFin, env, muestra, semilla, soltada: dur != null, cortada: false, tCorte: Infinity, c, tOff: dur == null ? null : dur,
    // ¿está ya en relajación en el instante t? (no basta con tenerla programada)
    enRelajacion(t) { return voz.tOff != null && t0 + voz.tOff <= t; },
    soltar(t) {
      if (voz.soltada) return; voz.soltada = true;
      t = Math.max(t == null ? c.currentTime : t, t0);
      voz.tOff = t - t0;
      const fin = Math.min(finNatural, soltarEnv(g.gain, env, t0, t) + 0.02);
      voz.fin = fin; fuentes.forEach(f => parar(f, fin)); avisar();
    },
    cortar(t) {                                  // robo de voz o parada general: fundido corto en su propio nodo
      const ta = Math.max(t == null ? c.currentTime : t, c.currentTime);
      if (ta >= voz.tCorte || ta >= voz.fin) return;   // ya hay un corte igual o más temprano
      voz.cortada = true; voz.soltada = true; voz.tCorte = ta;
      corte.gain.cancelScheduledValues(ta); corte.gain.setValueAtTime(ta <= c.currentTime ? corte.gain.value : 1, ta); corte.gain.linearRampToValueAtTime(0, ta + 0.012);
      voz.fin = ta + 0.015; fuentes.forEach(f => { try { f.stop(ta + 0.015); } catch (e) {} }); avisar();
    }};
  // limpiar cuando acabe la fuente que más dura
  let vivas = fuentes.length;
  fuentes.forEach(f => f.addEventListener('ended', () => { if (--vivas === 0) { try { salida.disconnect(); } catch (e) {} } }));
  if (!fuentes.length) voz.fin = t0;
  return voz;
}
/* Gestor de polifonía por contexto: las mismas reglas en directo y al exportar.
   Las voces programadas para el futuro no cuentan ni se roban: solo las que suenan en t0.
   Si hay que robar, primero la que ya está en relajación y antes termine; después, la más antigua.
   En offline hay que pedir las notas en orden cronológico. */
export function crearPolifonia(max = VOCES_MAX) {
  let voces = [];
  return {
    tocar(c, destino, instr, freq, op = {}) {
      const t0 = op.t0 == null ? c.currentTime + 0.005 : Math.max(op.t0, c.currentTime);
      const limite = typeof c.startRendering === 'function' ? t0 : c.currentTime;   // offline: notas en orden cronológico
      voces = voces.filter(v => v.fin > limite);
      const sonando = voces.filter(v => v.t0 <= t0 && v.fin > t0 && !v.cortada);
      if (sonando.length >= max) {
        const enRel = sonando.filter(v => v.enRelajacion(t0)).sort((a, b) => a.fin - b.fin)[0];
        (enRel || sonando.sort((a, b) => a.t0 - b.t0)[0]).cortar(t0);
      }
      const v = crearVoz(c, destino, instr, freq, t0, op); voces.push(v); return v;
    },
    silenciar(t) { voces.forEach(v => v.cortar(t)); voces = []; },
    activas(t) { return voces.filter(v => v.t0 <= t && v.fin > t).length; }
  };
}
const VIVO = crearPolifonia();

// Toca en el contexto real con el gestor de polifonía común.
export function tocar(instr, freq, op = {}) {
  const c = contexto();
  if (instr.tipo === 'muestra' && !bancoListo(instr.banco)) { cargarBanco(instr.banco); return null; }
  const muestra = op.muestra != null ? op.muestra : instr.tipo === 'muestra' ? siguienteMuestra(instr.banco) : null;
  return VIVO.tocar(c, op.destino || S.entrada, instr, freq, {...op, muestra, semilla: op.semilla || nuevaSemilla()});
}
export function silenciarTodo() { if (S.ctx) VIVO.silenciar(S.ctx.currentTime); }
export function vocesActivas() { return S.ctx ? VIVO.activas(S.ctx.currentTime) : 0; }

// Render fuera de tiempo real para dibujar la señal que de verdad sale (misma frecuencia de muestreo).
export async function renderizar(instr, freq, dur, total, op = {}) {
  if (instr.tipo === 'muestra') await cargarBanco(instr.banco);
  const sr = op.sr || contexto().sampleRate;
  const n = Math.max(1, Math.ceil(total * sr));
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const c = new OAC(1, n, sr);
  const v = crearVoz(c, c.destination, instr, freq, 0, {dur, muestra: op.muestra, semilla: op.semilla || 1});
  const b = await c.startRendering();
  return {datos: b.getChannelData(0), sr, muestra: v.muestra};
}
// Reduce una señal a pares mín./máx. por columna para dibujarla
export function reducir(datos, sr, t0, t1, columnas) {
  const out = new Float32Array(columnas * 2), n = datos.length;
  for (let x = 0; x < columnas; x++) {
    const i0 = Math.floor((t0 + (t1 - t0) * x / columnas) * sr), i1 = Math.min(n, Math.max(i0 + 1, Math.floor((t0 + (t1 - t0) * (x + 1) / columnas) * sr)));
    let mn = 0, mx = 0; for (let i = i0; i < i1 && i < n; i++) { const v = datos[i]; if (v < mn) mn = v; if (v > mx) mx = v; }
    out[2 * x] = mn; out[2 * x + 1] = mx;
  }
  return out;
}

/* Tono continuo para la tarjeta de armónicos: solo el oscilador (sin envolvente, transitorio
   ni modulación de tono), que se actualiza al momento. solo: componente aislado (o null). */
export function crearDron(instr, freq) {
  const c = contexto(), salida = c.createGain(), mezcla = c.createGain(), sr = c.sampleRate;
  salida.gain.setValueAtTime(0, c.currentTime); salida.gain.linearRampToValueAtTime(NIVEL_VOZ * (instr.nivel ?? 0.8), c.currentTime + 0.04);
  mezcla.connect(salida); salida.connect(S.entrada);
  const osc = c.createOscillator(), gO = c.createGain(); osc.connect(gO); gO.connect(mezcla); osc.start();
  const parc = Array.from({length: 16}, () => { const o = c.createOscillator(), gp = c.createGain(); gp.gain.value = 0; o.connect(gp); gp.connect(mezcla); o.start(); return {o, gp}; });
  const n = c.createBufferSource(); n.buffer = bufferRuido(c); n.loop = true; const gN = c.createGain(); gN.gain.value = 0; n.connect(gN); gN.connect(mezcla); n.start();
  let vivo = true;
  const d = {
    actualizar(ins, f, solo = null) {
      if (!vivo) return; const t = c.currentTime, tc = 0.015;
      salida.gain.setTargetAtTime(NIVEL_VOZ * (ins.nivel ?? 0.8), t, tc);
      if (ins.modo === 'inarmonico') {
        gO.gain.setTargetAtTime(0, t, tc);
        const vale = (q, i) => q && q.a > 0 && suenaComponente(f * q.r, sr) && (solo == null || solo === i);
        const suma = ins.parciales.reduce((s, q, i) => s + (vale(q, i) ? q.a : 0), 0), k = suma > 1 ? 1 / suma : 1;
        parc.forEach((p, i) => {
          const q = ins.parciales[i], on = vale(q, i);
          if (q && suenaComponente(f * q.r, sr)) p.o.frequency.setTargetAtTime(f * q.r, t, tc);
          p.gp.gain.setTargetAtTime(on ? q.a * k : 0, t, tc);
        });
      } else {
        parc.forEach(p => p.gp.gain.setTargetAtTime(0, t, tc));
        let arm = armonicosEfectivos(ins.armonicos, f, sr);
        if (solo != null) arm = arm.map((h, i) => i === solo ? h : {a: 0, f: 0});
        const hay = arm.some(h => h.a > 0);
        if (hay) osc.setPeriodicWave(ondaPeriodica(c, arm));
        osc.frequency.setTargetAtTime(f, t, tc);
        gO.gain.setTargetAtTime(hay ? ajustePico(pico(arm)) : 0, t, tc);
      }
      gN.gain.setTargetAtTime(solo == null ? (ins.ruido || 0) : 0, t, tc);
    },
    parar() {
      if (!vivo) return; vivo = false; const t = c.currentTime;
      salida.gain.cancelScheduledValues(t); salida.gain.setValueAtTime(salida.gain.value, t); salida.gain.linearRampToValueAtTime(0, t + 0.05);
      [osc, n, ...parc.map(p => p.o)].forEach(x => { try { x.stop(t + 0.06); } catch (e) {} });
      setTimeout(() => { try { salida.disconnect(); } catch (e) {} }, 200);
    }};
  d.actualizar(instr, freq);
  return d;
}
