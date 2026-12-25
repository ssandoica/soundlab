/* SoundLab · UD2 · El decibelio y los medidores · motor de medida y señales de prueba.
   VERSIÓN PROVISIONAL (Claude), solo para montar la interfaz. GPT la sustituye por la suya (balística del VU de
   segundo orden, integración de 10 ms del PPM, pico de muestra exacto con AudioWorklet, ruido rosa verificado),
   manteniendo esta interfaz:
     crearEstacion(ctx) → {entrada, analizador, leer(dt) → {vuDbu, ppmDbu, picoV, picoMaxV, clip}, reiniciar(), destruir()}
     crearFuente(ctx, tipo, opciones) → {salida, parar()}   tipo: 'tono' | 'rafagas' | 'bateria' | 'ruido'
   Unidades: la señal interna está en voltios (valor instantáneo). Un tono de +4 dBu tiene 1,228 V eficaces,
   es decir, 1,737 V de pico. Aquí la balística es aproximada: suavizado de primer orden para el VU (99 % en unos
   300 ms) y subida instantánea con caída de 24 dB en 2,8 s para el PPM. */
import {ruidoRosa} from './audio-db.js';
const V0 = 0.775, R2 = Math.SQRT2;

export function crearEstacion(ctx) {
  const entrada = ctx.createGain(), an = ctx.createAnalyser();
  an.fftSize = 2048; entrada.connect(an);
  const buf = new Float32Array(an.fftSize);
  let vu = 0, ppm = 0, picoMax = 0, tPico = 0, clipHasta = 0;
  const TAU_VU = 0.065, CAIDA_PPM = 24 / 2.8;                    // dB/s
  return {
    entrada, analizador: an, buffer: buf,
    leer(dt, fondoV = Infinity) {
      an.getFloatTimeDomainData(buf);
      let s = 0, p = 0; for (let i = 0; i < buf.length; i++) { const a = Math.abs(buf[i]); s += a; if (a > p) p = a; }
      const media = s / buf.length;
      vu += (media - vu) * (1 - Math.exp(-dt / TAU_VU));
      const ppmDb = ppm > 0 ? 20 * Math.log10(ppm) : -200, pDb = p > 0 ? 20 * Math.log10(p) : -200;
      ppm = pDb >= ppmDb - CAIDA_PPM * dt ? p : Math.pow(10, (ppmDb - CAIDA_PPM * dt) / 20);
      const t = ctx.currentTime;
      if (p >= picoMax || t - tPico > 2) { picoMax = p; tPico = t; }
      if (p >= fondoV) clipHasta = t + 2;
      return {
        vuDbu: vu > 0 ? 20 * Math.log10(vu * Math.PI / (2 * R2) / V0) : -Infinity,   // media rectificada calibrada con un seno
        ppmDbu: ppm > 0 ? 20 * Math.log10(ppm / R2 / V0) : -Infinity,                  // cuasi pico calibrado con un seno
        picoV: p, picoMaxV: picoMax, clip: t < clipHasta
      };
    },
    reiniciar() { vu = 0; ppm = 0; picoMax = 0; clipHasta = 0; },
    destruir() { entrada.disconnect(); an.disconnect(); }
  };
}

// Señales de prueba con pico 1 (el nivel lo pone la ganancia de entrada, como un tono del mismo pico)
let cacheBateria = null;
async function bateria(ctx) {
  if (cacheBateria && cacheBateria.sampleRate === ctx.sampleRate) return cacheBateria;
  const base = new URL('../sintesis/audio/bateria/', import.meta.url).href;
  const cargar = async n => ctx.decodeAudioData(await (await fetch(base + n)).arrayBuffer());
  const [k, s, h] = await Promise.all(['bombo/g1.mp3', 'caja/g1.mp3', 'charles/g1.mp3'].map(cargar));
  const bpm = 100, paso = 60 / bpm / 4, n = Math.round(16 * paso * ctx.sampleRate);
  const out = ctx.createBuffer(1, n, ctx.sampleRate), d = out.getChannelData(0);
  const pegar = (b, t, g) => { const x = b.getChannelData(0), o = Math.round(t * ctx.sampleRate); for (let i = 0; i < x.length && o + i < n; i++) d[o + i] += x[i] * g; };
  for (let i = 0; i < 16; i++) { pegar(h, i * paso, i % 2 ? 0.35 : 0.55); if (i === 0 || i === 7 || i === 10) pegar(k, i * paso, 1); if (i === 4 || i === 12) pegar(s, i * paso, 0.9); }
  let p = 0; for (const v of d) p = Math.max(p, Math.abs(v)); for (let i = 0; i < n; i++) d[i] /= p;
  return (cacheBateria = out);
}
function rafagas(ctx, ms) {
  const n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), d = b.getChannelData(0), m = Math.round(ms / 1000 * n), f = 5000;
  for (let i = 0; i < m; i++) d[i] = Math.sin(2 * Math.PI * f * i / n);
  return b;
}
export async function crearFuente(ctx, tipo, op = {}) {
  const salida = ctx.createGain(); let nodo;
  if (tipo === 'tono') { nodo = ctx.createOscillator(); nodo.frequency.value = op.hz || 1000; }
  else {
    nodo = ctx.createBufferSource(); nodo.loop = true;
    if (tipo === 'rafagas') nodo.buffer = rafagas(ctx, op.ms || 10);
    else if (tipo === 'bateria') nodo.buffer = await bateria(ctx);
    else { const r = ruidoRosa(ctx, 4, 3, 1); const d = r.getChannelData(0); let p = 0; for (const v of d) p = Math.max(p, Math.abs(v)); for (let i = 0; i < d.length; i++) d[i] /= p; nodo.buffer = r; }
  }
  nodo.connect(salida); nodo.start();
  return {salida, parar() { try { nodo.stop(); } catch {} nodo.disconnect(); salida.disconnect(); }};
}
