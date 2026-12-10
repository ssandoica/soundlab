/* SoundLab · Propagación · Absorción del aire (solo para el audio del festival).
   Coeficiente de atenuación por absorción atmosférica de ISO 9613-1:1993 para tonos puros, a 101,325 kPa.
   No se muestra al alumnado ni entra en el sonómetro ni en las leyes de −6/−3 dB: solo hace que, al
   alejarse, la música llegue más apagada, como en la realidad. Condiciones fijas: 20 °C y 50 % HR. */

import {TABLAS} from './aire-tabla.js';

export const CONDICIONES = {temperaturaC: 20, humedad: 50};

// α en dB/m para la frecuencia f (Hz), temperatura en °C y humedad relativa en %
export function alfaAire(f, temperaturaC = CONDICIONES.temperaturaC, humedad = CONDICIONES.humedad) {
  const T = 273.15 + temperaturaC, T0 = 293.15, T01 = 273.16;
  const psat = Math.pow(10, -6.8346 * Math.pow(T01 / T, 1.261) + 4.6151);      // psat / pr
  const h = humedad * psat;                                                       // concentración molar de vapor, %
  const frO = 24 + 4.04e4 * h * (0.02 + h) / (0.391 + h);
  const frN = Math.pow(T / T0, -0.5) * (9 + 280 * h * Math.exp(-4.170 * (Math.pow(T / T0, -1 / 3) - 1)));
  const f2 = f * f;
  return 8.686 * f2 * (1.84e-11 * Math.pow(T / T0, 0.5) + Math.pow(T / T0, -2.5) * (
    0.01275 * Math.exp(-2239.1 / T) / (frO + f2 / frO) +
    0.1068 * Math.exp(-3352.0 / T) / (frN + f2 / frN)));
}

// Pérdida en dB a la distancia r (m) para la frecuencia f
export const perdidaAire = (f, r) => alfaAire(f) * r;

// ---------- Aproximación con filtros de Web Audio ----------
// La pérdida crece con f² y no se parece a un paso bajo. Se aproxima con una cascada de highshelf (la
// pendiente fija S = 1 de Web Audio) cuyas ganancias se ajustan por mínimos cuadrados, en dB, sobre una
// rejilla logarítmica de 100 Hz a 16 kHz (más peso hasta 10 kHz, el rango de la norma).
export const ESTANTES = [1200, 3000, 6000, 10000, 16000];

// Módulo (dB) de un highshelf de Web Audio (especificación W3C, S = 1) a la frecuencia f
export function dbEstante(f0, g, f, sr) {
  const A = Math.pow(10, g / 40), w0 = 2 * Math.PI * f0 / sr, c = Math.cos(w0), al = Math.sin(w0) / 2 * Math.SQRT2, rA = 2 * Math.sqrt(A) * al;
  const b0 = A * ((A + 1) + (A - 1) * c + rA), b1 = -2 * A * ((A - 1) + (A + 1) * c), b2 = A * ((A + 1) + (A - 1) * c - rA);
  const a0 = (A + 1) - (A - 1) * c + rA, a1 = 2 * ((A - 1) - (A + 1) * c), a2 = (A + 1) - (A - 1) * c - rA;
  const w = 2 * Math.PI * f / sr, cw = Math.cos(w), sw = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
  const nr = b0 + b1 * cw + b2 * c2, ni = -(b1 * sw + b2 * s2), dr = a0 + a1 * cw + a2 * c2, di = -(a1 * sw + a2 * s2);
  return 10 * Math.log10((nr * nr + ni * ni) / (dr * dr + di * di));
}

const REJILLA = Array.from({length: 48}, (_, i) => 100 * Math.pow(160, i / 47));   // 100 Hz … 16 kHz
const PESO = f => f <= 10000 ? 1 : 0.3;

// Ganancias (dB, ≤ 0) de los estantes que mejor reproducen −α(f)·r. Gauss-Newton con jacobiano numérico.
export function ajustarEstantes(r, sr, inicio) {
  const obj = REJILLA.map(f => -perdidaAire(f, r));
  let g = inicio ? inicio.slice() : ESTANTES.map(() => 0);
  if (r <= 0) return g.map(() => 0);
  const resp = gg => REJILLA.map(f => gg.reduce((s, gi, k) => s + dbEstante(ESTANTES[k], gi, f, sr), 0));
  for (let it = 0; it < 40; it++) {
    const y = resp(g), res = y.map((v, i) => obj[i] - v), J = ESTANTES.map((_, k) => { const h = g.slice(); h[k] += 0.01; const yk = resp(h); return yk.map((v, i) => (v - y[i]) / 0.01); });
    const n = g.length, M = Array.from({length: n}, () => new Array(n).fill(0)), b = new Array(n).fill(0);
    for (let i = 0; i < REJILLA.length; i++) { const w = PESO(REJILLA[i]); for (let a = 0; a < n; a++) { b[a] += w * J[a][i] * res[i]; for (let c = 0; c < n; c++) M[a][c] += w * J[a][i] * J[c][i]; } }
    for (let a = 0; a < n; a++) M[a][a] *= 1.05, M[a][a] += 1e-6;         // amortiguado (Levenberg-Marquardt)
    const d = resolver(M, b).map(x => Math.max(-3, Math.min(3, x)));          // pasos de 3 dB como máximo
    g = g.map((v, k) => Math.max(-48, Math.min(6, v + d[k])));
    if (Math.max(...d.map(Math.abs)) < 1e-4) break;
  }
  return g;
}
function resolver(M, b) {
  const n = b.length, A = M.map((f, i) => [...f, b[i]]);
  for (let i = 0; i < n; i++) {
    let p = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[p][i])) p = k;
    [A[i], A[p]] = [A[p], A[i]];
    for (let k = i + 1; k < n; k++) { const m = A[k][i] / A[i][i]; for (let j = i; j <= n; j++) A[k][j] -= m * A[i][j]; }
  }
  const x = new Array(n).fill(0);
  for (let i = n - 1; i >= 0; i--) { let s = A[i][n]; for (let j = i + 1; j < n; j++) s -= A[i][j] * x[j]; x[i] = s / A[i][i]; }
  return x;
}

// Tabla de ganancias cada 0,5 m hasta 140 m para una frecuencia de muestreo (se calcula una vez)
const tablas = {};
export function tablaEstantes(sr, recalcular = false) {
  if (tablas[sr]) return tablas[sr];
  if (TABLAS[sr] && !recalcular) return (tablas[sr] = TABLAS[sr]);
  const t = []; let g = null;
  for (let i = 0; i <= 280; i++) { g = ajustarEstantes(i * 0.5, sr, g); t.push(g); }
  return (tablas[sr] = t);
}
export function estantesA(r, sr) {
  const t = tablaEstantes(sr), x = Math.max(0, Math.min(280, r * 2)), i = Math.floor(x), u = x - i, a = t[i], b = t[Math.min(280, i + 1)];
  return a.map((v, k) => v + (b[k] - v) * u);
}
