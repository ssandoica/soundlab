/* SoundLab · UD2 · Síntesis · motor de audio común (Claude).
   Un único AudioContext para las tres tarjetas. Las voces se construyen con la misma función
   en tiempo real y en OfflineAudioContext, así lo que se dibuja es exactamente lo que suena.

   Envolvente (AHDSR) que usan audio y dibujo:
   - Ataque: rampa lineal de 0 a 1.
   - Mantenimiento (opcional): se queda en 1.
   - Decaimiento: aproximación exponencial al nivel de sostenimiento (constante de tiempo = D/5,
     a los D ms ha recorrido el 99,3 % del camino).
   - Relajación: curva exponencial desde el nivel que haya al soltar, en la fase que sea,
     hasta 0 exacto en R ms.
*/
import {muestraPara, bancoListo, cargarBanco} from './muestras.js';

export const VOCES_MAX = 24;
const K = 5;                       // forma de las curvas exponenciales
const NIVEL_VOZ = 0.32;            // margen para polifonía; el limitador protege la salida
const A_MIN = 0.002, R_MIN = 0.005;

const S = {ctx: null, entrada: null, vol: null, lim: null, ana: null, voces: []};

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
export function reduccionLimitador() { return S.lim ? S.lim.reduction : 0; }
export function setVolumen(v) { contexto(); S.vol.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), S.ctx.currentTime, 0.02); }
export function volumen() { return S.vol ? S.vol.gain.value : 0.5; }

export const hzDeMidi = m => 440 * Math.pow(2, (m - 69) / 12);
export const midiDeHz = f => 69 + 12 * Math.log2(f / 440);

// ---------- Envolvente ----------
export function tiempos(env) {
  return {a: Math.max(env.a, A_MIN * 1000) / 1000, h: env.hold ? Math.max(0, env.h) / 1000 : 0,
    d: Math.max(env.d, 1) / 1000, s: Math.max(0, Math.min(100, env.s)) / 100, r: Math.max(env.r, R_MIN * 1000) / 1000};
}
export function nivelEnv(env, t) {            // nota pulsada, t en s desde que empieza
  const {a, h, d, s} = tiempos(env);
  if (t <= 0) return 0;
  if (t < a) return t / a;
  if (t < a + h) return 1;
  return s + (1 - s) * Math.exp(-(t - a - h) / (d / K));
}
const curvaRel = x => (Math.exp(-K * x) - Math.exp(-K)) / (1 - Math.exp(-K));
export function nivelConSuelta(env, t, tOff) { // con la nota soltada en tOff
  if (tOff == null || t < tOff) return nivelEnv(env, t);
  const {r} = tiempos(env), x = (t - tOff) / r;
  return x >= 1 ? 0 : nivelEnv(env, tOff) * curvaRel(x);
}
export function duracionConSuelta(env, tOff) { return tOff + tiempos(env).r; }

function curvaSuelta(v) { const n = 128, c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = v * curvaRel(i / (n - 1)); return c; }

function programarEnv(g, env, t0, dur) {      // dur = null: nota mantenida hasta soltar()
  const {a, h, d, s, r} = tiempos(env);
  g.cancelScheduledValues(t0); g.setValueAtTime(0, t0);
  if (dur != null && dur < a) {
    g.linearRampToValueAtTime(nivelEnv(env, dur), t0 + dur);
  } else {
    g.linearRampToValueAtTime(1, t0 + a);
    if (dur == null || dur > a + h) {
      if (h > 0) g.setValueAtTime(1, t0 + a + h);
      g.setTargetAtTime(s, t0 + a + h, d / K);
    }
  }
  if (dur != null) g.setValueCurveAtTime(curvaSuelta(nivelEnv(env, dur)), t0 + dur + 1e-4, r);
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
function bufferRuido(c) {
  let b = cacheRuido.get(c); if (b) return b;
  b = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
  const d = b.getChannelData(0); let x = 22222;
  for (let i = 0; i < d.length; i++) { x = (x * 16807) % 2147483647; d[i] = (x / 1073741823.5 - 1) * 0.7; }
  cacheRuido.set(c, b); return b;
}
const cacheClic = new WeakMap();
function bufferClic(c) {
  let b = cacheClic.get(c); if (b) return b;
  const n = Math.round(c.sampleRate * 0.004); b = c.createBuffer(1, n, c.sampleRate);
  const d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (i < 2 ? 1 : -0.6) * Math.exp(-i / (n / 6));
  cacheClic.set(c, b); return b;
}

// ---------- Voces ----------
function parar(nodo, t) { try { nodo.stop(t); } catch (e) {} }

/* crearVoz(c, destino, instr, freq, t0, {dur, vel})
   Devuelve {soltar(t), cortar(), fin}. dur en s (null: mantenida). */
export function crearVoz(c, destino, instr, freq, t0, op = {}) {
  const env = instr.env, dur = op.dur == null ? null : Math.max(0, op.dur), vel = op.vel == null ? 1 : op.vel;
  const fuentes = [], salida = c.createGain();
  salida.gain.value = NIVEL_VOZ * (instr.nivel == null ? 0.8 : instr.nivel) * vel;
  salida.connect(destino);
  const g = c.createGain(); g.connect(salida);
  let finNatural = Infinity;

  if (instr.tipo === 'muestra') {
    const m = muestraPara(instr.banco, midiDeHz(freq));
    if (m) {
      const src = c.createBufferSource(); src.buffer = m.buffer; src.playbackRate.value = m.rate;
      src.connect(g); src.start(t0); fuentes.push(src);
      finNatural = t0 + m.buffer.duration / m.rate;
    }
  } else {
    const mezcla = c.createGain(); mezcla.connect(g);
    // modulación de tono común: envolvente de tono + LFO, en cents, sumados al detune
    const tonos = [];
    let cTono = null, lfo = null;
    if (instr.tono && instr.tono.on && instr.tono.st) {
      cTono = c.createConstantSource(); cTono.offset.setValueAtTime(instr.tono.st * 100, t0);
      cTono.offset.setTargetAtTime(0, t0, Math.max(1, instr.tono.ms) / 1000 / K); cTono.start(t0); fuentes.push(cTono);
    }
    if (instr.lfo && instr.lfo.on && instr.lfo.st) {
      lfo = c.createOscillator(); lfo.type = instr.lfo.forma || 'sine'; lfo.frequency.value = instr.lfo.hz;
      const p = c.createGain(); p.gain.value = instr.lfo.st * 100; lfo.connect(p); lfo.start(t0); fuentes.push(lfo); lfo = p;
    }
    const modular = osc => { if (cTono) cTono.connect(osc.detune); if (lfo) lfo.connect(osc.detune); };
    if (instr.modo === 'inarmonico') {
      const ps = instr.parciales.filter(p => p.a > 0), suma = ps.reduce((s, p) => s + p.a, 0), k = suma > 1 ? 1 / suma : 1;
      ps.forEach(p => {
        const o = c.createOscillator(); o.frequency.value = Math.min(c.sampleRate / 2 - 100, freq * p.r);
        const gp = c.createGain(); gp.gain.value = p.a * k; o.connect(gp); gp.connect(mezcla); modular(o); o.start(t0); fuentes.push(o);
      });
    } else if (instr.armonicos.some(h => h.a > 0)) {
      const o = c.createOscillator(); o.setPeriodicWave(ondaPeriodica(c, instr.armonicos)); o.frequency.value = freq;
      const gp = c.createGain(); gp.gain.value = ajustePico(pico(instr.armonicos)); o.connect(gp); gp.connect(mezcla); modular(o); o.start(t0); fuentes.push(o);
    }
    if (instr.ruido > 0) {
      const n = c.createBufferSource(); n.buffer = bufferRuido(c); n.loop = true;
      const gn = c.createGain(); gn.gain.value = instr.ruido; n.connect(gn); gn.connect(mezcla);
      n.start(t0, Math.random() * 1.5); fuentes.push(n);
    }
    const tr = instr.transitorio;
    if (tr && tr.on && tr.nivel > 0) {           // el transitorio va dentro del ataque, pero no lo frena un ataque lento
      const gt = c.createGain(), ms = Math.max(2, tr.ms) / 1000; gt.connect(salida);
      gt.gain.setValueAtTime(0, t0); gt.gain.linearRampToValueAtTime(tr.nivel, t0 + 0.0008);
      gt.gain.setTargetAtTime(0, t0 + 0.0008, ms / K);
      let s;
      if (tr.tipo === 'clic') { s = c.createBufferSource(); s.buffer = bufferClic(c); gt.gain.cancelScheduledValues(t0); gt.gain.setValueAtTime(tr.nivel, t0); }
      else if (tr.tipo === 'tonal') { s = c.createOscillator(); s.type = 'triangle'; s.frequency.value = Math.min(6000, freq * 4); }
      else { s = c.createBufferSource(); s.buffer = bufferRuido(c); s.loop = true; }
      s.connect(gt); s.start(t0); parar(s, t0 + ms * 1.6 + 0.01); fuentes.push(s);
    }
  }

  programarEnv(g.gain, env, t0, dur);
  let tFin = dur == null ? Infinity : Math.min(finNatural, t0 + dur + tiempos(env).r + 0.02);
  if (tFin < Infinity) fuentes.forEach(f => parar(f, tFin));
  const voz = {t0, soltada: dur != null, fin: tFin, c,
    soltar(t) {
      if (voz.soltada) return; voz.soltada = true;
      t = Math.max(t == null ? c.currentTime : t, t0);
      const fin = Math.min(finNatural, soltarEnv(g.gain, env, t0, t) + 0.02);
      voz.fin = fin; fuentes.forEach(f => parar(f, fin));
    },
    cortar() {                                   // robo de voz o parada general: fundido corto
      const t = c.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t);
      g.gain.linearRampToValueAtTime(0, t + 0.012); voz.soltada = true; voz.fin = t + 0.015; fuentes.forEach(f => parar(f, t + 0.015));
    }};
  const ultimo = fuentes[0];
  if (ultimo) ultimo.addEventListener('ended', () => { try { salida.disconnect(); } catch (e) {} quitar(voz); });
  else { voz.fin = c.currentTime; }
  return voz;
}
function quitar(v) { const i = S.voces.indexOf(v); if (i >= 0) S.voces.splice(i, 1); }

// Toca en el contexto real con límite de polifonía.
export function tocar(instr, freq, op = {}) {
  const c = contexto();
  if (instr.tipo === 'muestra' && !bancoListo(instr.banco)) { cargarBanco(instr.banco); return null; }
  const ahora = c.currentTime;
  S.voces = S.voces.filter(v => v.fin > ahora);
  while (S.voces.length >= VOCES_MAX) S.voces.shift().cortar();
  const v = crearVoz(c, op.destino || S.entrada, instr, freq, op.t0 == null ? ahora + 0.005 : op.t0, op);
  S.voces.push(v); return v;
}
export function silenciarTodo() { S.voces.forEach(v => v.cortar()); S.voces = []; }
export function vocesActivas() { const t = S.ctx ? S.ctx.currentTime : 0; return S.voces.filter(v => v.fin > t).length; }

// Render fuera de tiempo real para dibujar la señal que de verdad sale.
export async function renderizar(instr, freq, dur, total, sr = 22050) {
  if (instr.tipo === 'muestra') await cargarBanco(instr.banco);
  const n = Math.max(1, Math.ceil(total * sr));
  const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const c = new OAC(1, n, sr);
  crearVoz(c, c.destination, instr, freq, 0, {dur});
  const b = await c.startRendering();
  return {datos: b.getChannelData(0), sr};
}

/* Dron para la tarjeta de armónicos: tono continuo que se actualiza al momento.
   solo: índice del componente que se escucha aislado (o null). */
export function crearDron(instr, freq) {
  const c = contexto(), salida = c.createGain(), mezcla = c.createGain();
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
        const suma = ins.parciales.reduce((s, p) => s + p.a, 0), k = solo != null ? 1 : (suma > 1 ? 1 / suma : 1);
        parc.forEach((p, i) => {
          const q = ins.parciales[i], on = q && (solo == null || solo === i);
          if (q) p.o.frequency.setTargetAtTime(Math.min(c.sampleRate / 2 - 100, f * q.r), t, tc);
          p.gp.gain.setTargetAtTime(on ? q.a * k : 0, t, tc);
        });
      } else {
        parc.forEach(p => p.gp.gain.setTargetAtTime(0, t, tc));
        const arm = solo == null ? ins.armonicos : ins.armonicos.map((h, i) => i === solo ? {a: h.a || 0, f: h.f} : {a: 0, f: 0});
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
      [osc, n, ...parc.map(p => p.o)].forEach(x => parar(x, t + 0.06));
      setTimeout(() => { try { salida.disconnect(); } catch (e) {} }, 200);
    }};
  d.actualizar(instr, freq);
  return d;
}
