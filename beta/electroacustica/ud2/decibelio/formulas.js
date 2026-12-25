/* SoundLab · UD2 · El decibelio y los medidores · fórmulas comunes.
   VERSIÓN PROVISIONAL (Claude) para poder montar la interfaz. GPT la sustituye por la suya, verificada,
   manteniendo estos nombres y firmas: simuladores y ejercicios calculan siempre con este módulo.
   Precisión completa aquí; el truncado a dos decimales se aplica solo al mostrar. */

// Referencias de los niveles con apellido (bloque 5 del tema 2.1)
export const REFS = {
  spl:  {id: 'spl',  nombre: 'dB SPL', mide: 'Presión sonora',      unidad: 'Pa',   ref: 2e-5,  factor: 20, refTxt: '0,00002 Pa (20 µPa)', donde: 'Sonómetro, nivel en un punto'},
  sil:  {id: 'sil',  nombre: 'dB SIL', mide: 'Intensidad acústica', unidad: 'W/m²', ref: 1e-12, factor: 10, refTxt: '10⁻¹² W/m²',          donde: 'Propagación'},
  swl:  {id: 'swl',  nombre: 'dB SWL', mide: 'Potencia acústica',   unidad: 'W',    ref: 1e-12, factor: 10, refTxt: '10⁻¹² W',             donde: 'Ruido de fuentes'},
  dbu:  {id: 'dbu',  nombre: 'dBu',    mide: 'Tensión',             unidad: 'V',    ref: 0.775, factor: 20, refTxt: '0,775 V',             donde: 'Equipo profesional (+4 dBu)'},
  dbv:  {id: 'dbv',  nombre: 'dBV',    mide: 'Tensión',             unidad: 'V',    ref: 1,     factor: 20, refTxt: '1 V',                 donde: 'Equipo doméstico (−10 dBV)'},
  dbm:  {id: 'dbm',  nombre: 'dBm',    mide: 'Potencia eléctrica',  unidad: 'W',    ref: 1e-3,  factor: 10, refTxt: '1 mW',                donde: 'Equipos antiguos de 600 Ω'},
  dbw:  {id: 'dbw',  nombre: 'dBW',    mide: 'Potencia eléctrica',  unidad: 'W',    ref: 1,     factor: 10, refTxt: '1 W',                 donde: 'Amplificadores'},
  dbfs: {id: 'dbfs', nombre: 'dBFS',   mide: 'Nivel digital',       unidad: 'FS',   ref: 1,     factor: 20, refTxt: 'el máximo del sistema (escala completa)', donde: 'Grabadores, DAW'}
};

// Factor según la unidad: vatios (o W/m²) → 10; voltios o pascales → 20
export const factorDeUnidad = u => (u === 'W' || u === 'W/m²' || u === 'mW') ? 10 : 20;

// Ida y vuelta
export const aDb = (x, xRef, factor) => (x > 0 && xRef > 0) ? factor * Math.log10(x / xRef) : NaN;
export const aValor = (db, xRef, factor) => xRef * Math.pow(10, db / factor);
export const nivel = (id, x) => aDb(x, REFS[id].ref, REFS[id].factor);
export const valorDeNivel = (id, L) => aValor(L, REFS[id].ref, REFS[id].factor);

// Diferencias fijas entre referencias (exactas; los apuntes redondean a 2,2 dB y 30 dB)
export const DBU_A_DBV = 20 * Math.log10(0.775);        // −2,214… dB  (dBV = dBu + DBU_A_DBV)
export const DBW_A_DBM = 30;                             // dBm = dBW + 30
// dBm ↔ dBu solo con una impedancia conocida: P = V² / R
export const dbuADbm = (dbu, R) => nivel('dbm', Math.pow(valorDeNivel('dbu', dbu), 2) / R);
export const dbmADbu = (dbm, R) => nivel('dbu', Math.sqrt(valorDeNivel('dbm', dbm) * R));
// Alineación digital ↔ analógica (configuración del sistema, no una conversión universal)
export const ALINEACIONES = {
  ebu:   {id: 'ebu',   nombre: 'Europa (EBU R68)', txt: '−18 dBFS = 0 dBu',  dbfs: -18, dbu: 0},
  smpte: {id: 'smpte', nombre: 'EE. UU. (SMPTE)',  txt: '−20 dBFS = +4 dBu', dbfs: -20, dbu: 4}
};
export const dbfsADbu = (dbfs, al = 'ebu') => dbfs - ALINEACIONES[al].dbfs + ALINEACIONES[al].dbu;
export const dbuADbfs = (dbu, al = 'ebu') => dbu - ALINEACIONES[al].dbu + ALINEACIONES[al].dbfs;

// Atajo de fuente puntual en campo libre: L = Lw − 20 · log r − 11  (11 ≈ 10 · log 4π)
export const nivelADistancia = (Lw, r, exacto = true) => Lw - 20 * Math.log10(r) - (exacto ? 10 * Math.log10(4 * Math.PI) : 11);

// Suma y resta de niveles (apartado 8.4)
export const energia = L => Math.pow(10, L / 10);
export const sumaNoCoherente = niveles => { const e = niveles.reduce((s, L) => s + energia(L), 0); return e > 0 ? 10 * Math.log10(e) : -Infinity; };
export const sumaIguales = (L, N) => L + 10 * Math.log10(N);
// Dos señales coherentes con desfase φ (grados): se suman presiones (fasores)
export function sumaCoherente(L1, L2, faseGrados = 0) {
  const p1 = Math.pow(10, L1 / 20), p2 = Math.pow(10, L2 / 20), f = faseGrados * Math.PI / 180;
  const p2tot = p1 * p1 + p2 * p2 + 2 * p1 * p2 * Math.cos(f);
  return p2tot > 1e-24 ? 10 * Math.log10(p2tot) : -Infinity;   // −∞ = cancelación ideal
}
// Resta energética: lo que aporta una fuente cuando conocemos el total y el fondo
export function restaFondo(Ltotal, Lfondo) {
  if (!(isFinite(Ltotal) && isFinite(Lfondo))) return {ok: false, motivo: 'faltan-datos'};
  if (Lfondo > Ltotal) return {ok: false, motivo: 'incompatible'};
  if (Lfondo === Ltotal) return {ok: false, motivo: 'iguales'};
  const L = 10 * Math.log10(energia(Ltotal) - energia(Lfondo));
  return {ok: true, valor: L, diferencia: Ltotal - Lfondo, sensible: Ltotal - Lfondo < 3};
}
// Tabla de cabeza de los apuntes (diferencia → lo que se suma al mayor)
export const TABLA_CABEZA = [[0, 3], [1, 2.5], [2, 2.1], [3, 1.8], [4, 1.5], [6, 1], [10, 0.4]];
export const incrementoExacto = d => 10 * Math.log10(1 + Math.pow(10, -Math.abs(d) / 10));

// Lecturas de los medidores con un tono estable de nivel dBu (método de cuatro pasos)
export const lecturas = (dbu, al = 'ebu') => ({
  vu: dbu - 4,                    // 0 VU = +4 dBu (equipo profesional)
  bbc: 4 + dbu / 4,               // marca 4 = 0 dBu, 4 dB por marca
  ebu: dbu,                       // TEST = 0 dBu
  dbfs: dbuADbfs(dbu, al),
  dbv: dbu + DBU_A_DBV,
  voltios: valorDeNivel('dbu', dbu)
});
export const dbuDeBbc = marca => (marca - 4) * 4;
