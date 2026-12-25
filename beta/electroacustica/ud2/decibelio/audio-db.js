/* SoundLab · UD2 · El decibelio y los medidores · audio.
   VERSIÓN PROVISIONAL (Claude). GPT la sustituye por su motor (ruido rosa verificado, señales de prueba),
   manteniendo estas funciones: contexto(), ruidoRosa(ctx, seg, semilla), crearEscucha(), pararTodo(). */
let ctx = null;
export function contexto() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
// Ruido rosa por filtrado de ruido blanco (aproximación de Paul Kellet), normalizado a un RMS fijo
export function ruidoRosa(c, seg = 4, semilla = 1, rms = 0.1) {
  const n = Math.round(seg * c.sampleRate), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  let s = semilla * 2654435761 >>> 0; const rnd = () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296 * 2 - 1; };
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < n; i++) {
    const w = rnd();
    b0 = 0.99886 * b0 + w * 0.0555179; b1 = 0.99332 * b1 + w * 0.0750759; b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856; b4 = 0.55 * b4 + w * 0.5329522; b5 = -0.7616 * b5 - w * 0.016898;
    d[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362; b6 = w * 0.115926;
  }
  let e = 0; for (let i = 0; i < n; i++) e += d[i] * d[i];
  const g = rms / Math.sqrt(e / n); for (let i = 0; i < n; i++) d[i] *= g;
  const f = Math.round(0.01 * c.sampleRate); for (let i = 0; i < f; i++) { d[i] *= i / f; d[n - 1 - i] *= i / f; }   // sin clics en el bucle
  return b;
}
const activos = new Set();
// Escucha de suma de fuentes: 'una' (A), 'distintas' (A + B, no coherentes, +3 dB), 'misma' (A + A, coherentes, +6 dB)
export function crearEscucha() {
  let nodos = null, bufA = null, bufB = null;
  function parar() {
    if (!nodos) return; const c = contexto(), t = c.currentTime;
    nodos.salida.gain.cancelScheduledValues(t); nodos.salida.gain.setTargetAtTime(0, t, 0.02);
    const n = nodos; setTimeout(() => { n.fuentes.forEach(f => { try { f.stop(); } catch {} f.disconnect(); }); n.salida.disconnect(); }, 150);
    activos.delete(api); nodos = null;
  }
  function tocar(modo, volumen = 0.5) {
    const c = contexto(); parar();
    bufA = bufA || ruidoRosa(c, 4, 1); bufB = bufB || ruidoRosa(c, 4, 7);
    const salida = c.createGain(); salida.gain.value = 0; salida.connect(c.destination);
    salida.gain.setTargetAtTime(0.35 * volumen, c.currentTime, 0.03);       // volumen de escucha, aparte de la medida y con margen
    const fuentes = [];
    const poner = buf => { const s = c.createBufferSource(); s.buffer = buf; s.loop = true; s.connect(salida); s.start(); fuentes.push(s); };
    poner(bufA); if (modo === 'distintas') poner(bufB); if (modo === 'misma') poner(bufA);
    nodos = {salida, fuentes}; activos.add(api);
  }
  const api = {tocar, parar, get sonando() { return !!nodos; }};
  return api;
}
export function pararTodo() { [...activos].forEach(a => a.parar()); }
