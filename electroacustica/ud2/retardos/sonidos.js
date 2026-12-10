/* SoundLab · Retardos · Sonidos del «Golpe», sintetizados (sin grabaciones de terceros).
   Por defecto, en todos los casos: un diapasón golpeado (La 440 Hz). Ataque metálico claro, para oír
   cuándo llega cada copia, y un tono puro que se mantiene y se apaga en unos 3 s, para oír además cómo
   se suman las dos llegadas. Alternativas secas: 'bombo', 'caja' y 'palmada'.
   Uso: golpeBuffer(ctx, caso, tipo = 'diapason') → AudioBuffer mono (en caché por tipo y frecuencia
   de muestreo). golpeMuestras(sr, caso, tipo) → Float32Array, para pruebas o para generar archivos. */

const cache = new Map();

export function golpeBuffer(ctx, caso, tipo = 'diapason') {
  const clave = caso + '|' + tipo + '|' + ctx.sampleRate;
  if (cache.has(clave)) return cache.get(clave);
  const x = golpeMuestras(ctx.sampleRate, caso, tipo), b = ctx.createBuffer(1, x.length, ctx.sampleRate);
  b.getChannelData(0).set(x); cache.set(clave, b); return b;
}

export function golpeMuestras(sr, caso, tipo = 'diapason') {
  if (tipo === 'seco') tipo = caso === 'micros' ? 'bombo' : caso === 'torre' || caso === 'calle' || caso === 'medida' ? 'caja' : 'palmada';
  const x = tipo === 'diapason' ? diapason(sr) : tipo === 'bombo' ? bombo(sr) : tipo === 'caja' ? caja(sr) : palmada(sr);
  // Mismo nivel eficaz en los primeros 80 ms para los tres y pico por debajo de −1 dBFS
  let e = 0; const m = Math.min(x.length, Math.round(0.08 * sr)); for (let i = 0; i < m; i++) e += x[i] * x[i];
  let k = 0.25 / Math.sqrt(e / m), p = 0; for (let i = 0; i < x.length; i++) p = Math.max(p, Math.abs(x[i] * k));
  if (p > 0.89) k *= 0.89 / p;
  for (let i = 0; i < x.length; i++) x[i] *= k;
  x[0] = 0; return x;
}

// ---------- utilidades ----------
function ruido(n, semilla) { let s = semilla; const x = new Float32Array(n); for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; x[i] = s / 1073741823.5 - 1; } return x; }
// Biquad RBJ (paso alto, paso bajo o paso banda) aplicado en el sitio
function filtrar(x, sr, tipo, f0, q = 0.707) {
  const w = 2 * Math.PI * f0 / sr, c = Math.cos(w), al = Math.sin(w) / (2 * q);
  let b0, b1, b2; const a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
  if (tipo === 'bajo') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; }
  else if (tipo === 'alto') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; }
  else { b0 = al; b1 = 0; b2 = -al; }
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i], y = (b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = v; y2 = y1; y1 = y; x[i] = y; }
  return x;
}

// Diapasón: fundamental pura que se apaga despacio, más el «clang» del golpe (el modo inarmónico de un
// diapasón está hacia 6,25 veces la fundamental y se apaga enseguida) y un clic metálico muy corto.
function diapason(sr, f = 440) {
  const n = Math.round(3.2 * sr), x = new Float32Array(n), clic = filtrar(ruido(Math.round(0.01 * sr), 53), sr, 'alto', 3000);
  for (let i = 0; i < n; i++) {
    const t = i / sr, ataque = Math.min(1, t / 0.0015), final = Math.min(1, (n - 1 - i) / (0.05 * sr));
    x[i] = final * ataque * (Math.sin(2 * Math.PI * f * t) * Math.exp(-t / 0.75)
      + 0.45 * Math.sin(2 * Math.PI * f * 6.25 * t) * Math.exp(-t / 0.035)
      + 0.15 * Math.sin(2 * Math.PI * f * 2.01 * t) * Math.exp(-t / 0.2))
      + (i < clic.length ? 0.35 * clic[i] * Math.exp(-t / 0.0015) : 0);
  }
  return x;
}

// Bombo: membrana grave con caída de tono, clic de la maza y algo de cuerpo
function bombo(sr) {
  const n = Math.round(0.5 * sr), x = new Float32Array(n), clic = filtrar(ruido(n, 11), sr, 'alto', 2500);
  let fase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr, f = 52 + 95 * Math.exp(-t / 0.028);
    fase += 2 * Math.PI * f / sr;
    const cuerpo = Math.sin(fase) * Math.exp(-t / 0.22) + 0.25 * Math.sin(2.3 * fase) * Math.exp(-t / 0.05);
    const ataque = Math.min(1, t / 0.0006);
    x[i] = Math.tanh(1.4 * ataque * cuerpo) + 0.55 * clic[i] * Math.exp(-t / 0.0035);
  }
  return x;
}

// Caja: dos modos de la membrana más el bordonero (ruido brillante) y un ataque seco
function caja(sr) {
  const n = Math.round(0.35 * sr), x = new Float32Array(n);
  const bord = filtrar(filtrar(ruido(n, 23), sr, 'alto', 1800), sr, 'bajo', 9000);
  for (let i = 0; i < n; i++) {
    const t = i / sr, ataque = Math.min(1, t / 0.0005);
    const tono = 0.55 * Math.sin(2 * Math.PI * 185 * t) * Math.exp(-t / 0.07) + 0.3 * Math.sin(2 * Math.PI * 330 * t) * Math.exp(-t / 0.04);
    x[i] = ataque * (tono + 0.8 * bord[i] * Math.exp(-t / 0.11) + 0.6 * bord[i] * Math.exp(-t / 0.006));
  }
  return x;
}

// Palmada: varias ráfagas muy cortas de ruido en la banda de 1-2,5 kHz (las manos no chocan a la vez)
// y una cola breve de la última
function palmada(sr) {
  const n = Math.round(0.25 * sr), x = new Float32Array(n);
  const banda = filtrar(filtrar(ruido(n, 37), sr, 'banda', 1500, 0.9), sr, 'alto', 600);
  const golpes = [0, 0.0085, 0.017, 0.024];
  for (let i = 0; i < n; i++) {
    const t = i / sr; let env = 0;
    golpes.forEach((g, k) => { if (t >= g) env += (k === golpes.length - 1 ? 1 : 0.7) * Math.exp(-(t - g) / (k === golpes.length - 1 ? 0.045 : 0.0028)); });
    x[i] = banda[i] * env * Math.min(1, t / 0.0003);
  }
  return x;
}
