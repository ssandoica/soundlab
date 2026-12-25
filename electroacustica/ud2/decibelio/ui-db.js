/* SoundLab · UD2 · El decibelio y los medidores · utilidades de interfaz (Claude) */
export {$, $$, esc, lienzo, segmento, marcarSeg} from '../sintesis/ui.js';

// Truncado a d decimales, con coma (criterio de SoundLab)
export function num(x, d = 2) {
  if (!isFinite(x)) return x === -Infinity ? '−∞' : x === Infinity ? '∞' : '—';
  const f = 10 ** d, t = Math.trunc(x * f + (x >= 0 ? 1e-9 : -1e-9)) / f;
  let s = t.toFixed(d); if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  if (s === '-0') s = '0';
  return s.replace('-', '−').replace('.', ',');
}
export const signo = (x, d = 2) => (x > 0 ? '+' : '') + num(x, d);
const SUP = {'-': '⁻', '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹'};
// Magnitudes físicas: notación científica cuando son muy pequeñas o muy grandes, sin truncar a cero
export function mag(x, cifras = 3) {
  if (!isFinite(x)) return '—';
  if (x === 0) return '0';
  const a = Math.abs(x);
  if (a >= 0.001 && a < 1e6) {
    const e = Math.floor(Math.log10(a)), d = Math.max(0, cifras - 1 - e);
    return num(x, Math.min(6, d)).replace(/\B(?=(\d{3})+(?!\d))(?=[^,]*$)/g, '.');
  }
  const e = Math.floor(Math.log10(a)), m = x / 10 ** e;
  return num(m, cifras - 1) + ' × 10' + String(e).split('').map(c => SUP[c]).join('');
}
// Lectura de números escritos por el alumno: 0,00002 · 2e-5 · 2·10^-5 · 2x10-5 · 2 × 10⁻⁵
export function leer(s) {
  s = String(s ?? '').trim().replace(/\s/g, '').replace(/−/g, '-');
  if (!s) return NaN;
  const sup = {'⁻': '-', '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9'};
  s = s.replace(/[⁻⁰¹²³⁴⁵⁶⁷⁸⁹]/g, c => sup[c]);
  const m = /^([+-]?[\d.,]+)(?:[·x×*]10\^?([+-]?\d+))?$/i.exec(s);
  let base, exp = 0;
  if (m) { base = m[1]; exp = m[2] ? +m[2] : 0; }
  else { const e = /^([+-]?[\d.,]+)e([+-]?\d+)$/i.exec(s); if (!e) return NaN; base = e[1]; exp = +e[2]; }
  if (base.includes(',')) base = base.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.');
  else if (/^[+-]?\d{1,3}(\.\d{3})+$/.test(base)) base = base.replace(/\./g, '');   // 1.000 = mil, como en castellano
  const v = Number(base) * 10 ** exp;
  return isFinite(v) ? v : NaN;
}

export function pestanas(activa) {
  const t = [['decibelio', '01', 'El decibelio'], ['suma', '02', 'Suma y resta de niveles'], ['medidores', '03', 'Medidores']];
  return '<nav class="db-tabs" aria-label="Pantallas del laboratorio">' + t.map(([id, n, nom]) =>
    `<a href="#${id}"${id === activa ? ' aria-current="page"' : ''}><b>${n}</b>${nom}</a>`).join('') + '</nav>';
}
export const cabecera = (n, titulo, texto, id) => `<div class="labhead"><span class="kicker">EL DECIBELIO Y LOS MEDIDORES · ${n} DE 3</span><h2>${titulo}</h2><p>${texto}</p></div>${pestanas(id)}`;
