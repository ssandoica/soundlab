/* SoundLab · UD2 · El decibelio y los medidores. Cálculo científico sin truncado intermedio.
   Las presentaciones y ejercicios deciden cómo mostrar los decimales. */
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

const finito = Number.isFinite;
const nivelValido = x => finito(x) || x === -Infinity || x === Infinity;
const LN10 = Math.LN10;
export const factorDeUnidad = u => ['W', 'W/m²', 'mW'].includes(u) ? 10 : ['V', 'Pa', 'FS'].includes(u) ? 20 : NaN;
const referenciaValida = (r, f) => finito(r) && r > 0 && (f === 10 || f === 20);
export function aDb(x, ref, f) {
  if (!referenciaValida(ref,f) || !nivelValido(x) || x < 0) return NaN;
  if (x === 0) return -Infinity;
  const cociente = x/ref;
  return f * ((cociente > 0 && finito(cociente)) ? Math.log10(cociente) : Math.log10(x)-Math.log10(ref));
}
export function aValor(db, ref, f) {
  if (!referenciaValida(ref,f) || !nivelValido(db)) return NaN;
  const fac = 10 ** (db/f), resultado = ref * fac;
  return fac > 0 && finito(fac) ? resultado : 10 ** (Math.log10(ref)+db/f);
}
export const nivel = (id,x) => REFS[id] ? aDb(x,REFS[id].ref,REFS[id].factor) : NaN;
export const valorDeNivel = (id,L) => REFS[id] ? aValor(L,REFS[id].ref,REFS[id].factor) : NaN;
export const DBU_A_DBV = 20 * Math.log10(0.775);
export const DBW_A_DBM = 30;
const deltaR = R => finito(R) && R > 0 ? DBU_A_DBV + 30 - 10*Math.log10(R) : NaN;
export const dbuADbm = (dbu,R) => nivelValido(dbu) ? dbu + deltaR(R) : NaN;
export const dbmADbu = (dbm,R) => nivelValido(dbm) ? dbm - deltaR(R) : NaN;
// Alineaciones convencionales de este simulador, nunca equivalencias universales.
export const ALINEACIONES = {
  ebu:   {id: 'ebu',   nombre: 'Europa (EBU R68)', txt: '−18 dBFS = 0 dBu',  dbfs: -18, dbu: 0},
  smpte: {id: 'smpte', nombre: 'EE. UU. (SMPTE)',  txt: '−20 dBFS = +4 dBu', dbfs: -20, dbu: 4}
};
export const dbfsADbu = (dbfs,al='ebu') => ALINEACIONES[al] && nivelValido(dbfs) ? dbfs-ALINEACIONES[al].dbfs+ALINEACIONES[al].dbu : NaN;
export const dbuADbfs = (dbu,al='ebu') => ALINEACIONES[al] && nivelValido(dbu) ? dbu-ALINEACIONES[al].dbu+ALINEACIONES[al].dbfs : NaN;
export const nivelADistancia = (Lw,r,exacto=true) => nivelValido(Lw) && finito(r) && r>0 ? Lw-20*Math.log10(r)-(exacto ? 10*Math.log10(4*Math.PI) : 11) : NaN;
export const energia = L => nivelValido(L) ? 10 ** (L/10) : NaN;
export function sumaNoCoherente(niveles) {
  if (!Array.isArray(niveles) || !niveles.every(nivelValido)) return NaN;
  let max = -Infinity;
  for (const L of niveles) max = Math.max(max,L);
  if (!finito(max)) return max;
  let s = 0;
  for (const L of niveles) s += 10 ** ((L-max)/10);
  return max+10*Math.log10(s);
}
export function sumaIguales(L,N) {
  if (!nivelValido(L) || !Number.isSafeInteger(N) || N<0) return NaN;
  return N===0 ? -Infinity : L+10*Math.log10(N);
}
export function sumaCoherente(L1,L2,faseGrados=0) {
  if (!nivelValido(L1) || !nivelValido(L2) || !finito(faseGrados)) return NaN;
  const mayor=Math.max(L1,L2), menor=Math.min(L1,L2);
  if (menor===-Infinity) return mayor;
  if (mayor===Infinity) return menor===Infinity ? NaN : Infinity;
  const phi=Math.abs(faseGrados%360), ang=Math.min(phi,360-phi);
  const x=(menor-mayor)*LN10/20, a=Math.exp(x);
  // Forma estable incluso cerca de la cancelación: |A-B|² + 4AB cos²(φ/2).
  const res=Math.hypot(-Math.expm1(x),2*Math.sqrt(a)*Math.sin((180-ang)*Math.PI/360));
  return mayor+20*Math.log10(res);
}
export function restaFondo(Ltotal,Lfondo) {
  if (!finito(Ltotal) || !(finito(Lfondo) || Lfondo===-Infinity)) return {ok:false,motivo:'faltan-datos'};
  if (Lfondo>Ltotal) return {ok:false,motivo:'incompatible'};
  if (Lfondo===Ltotal) return {ok:false,motivo:'iguales'};
  const diferencia=Ltotal-Lfondo;
  return {ok:true,valor:Ltotal+10*Math.log10(-Math.expm1(-diferencia*LN10/10)),diferencia,sensible:diferencia<3};
}
export const TABLA_CABEZA = [[0,3],[1,2.5],[2,2.1],[3,1.8],[4,1.5],[6,1],[10,0.4]];
export const incrementoExacto = d => nivelValido(d) ? 10/LN10*Math.log1p(10 ** (-Math.abs(d)/10)) : NaN;
export const lecturas = (dbu, al = 'ebu') => ({
  vu: dbu - 4,                    // 0 VU = +4 dBu (equipo profesional)
  bbc: 4 + dbu / 4,               // marca 4 = 0 dBu, 4 dB por marca
  ebu: dbu,                       // TEST = 0 dBu
  dbfs: dbuADbfs(dbu, al),
  dbv: dbu + DBU_A_DBV,
  voltios: valorDeNivel('dbu', dbu)
});
export const dbuDeBbc = marca => (marca - 4) * 4;

