// SoundLab · UD2 · Propagación y distancia crítica
// Referencia docente: Tema2.1_Sonido_y_medida_rev10.pptx, diap. 52–65, 75–78,
// 123–144 y formulario 292–294. SI, log decimal, precisión completa.
// point: fuente puntual ideal; line: fuente lineal ideal. Sin Q, R ni Sabine.
// distanceLossDb: positivo al alejarse. powerChangeDb: positivo al aumentar.
// Los niveles de sala son datos didácticos, no predicciones de salas reales.
// sumEnergyLevelsDb: contribuciones no coherentes; forma estable de la misma suma energética.
const I0=1e-12, W0=1e-12, P0=20e-6;

function positive(x,label){if(!Number.isFinite(x)||x<=0)throw new RangeError(label+" debe ser finito y mayor que cero");return x}

function nonnegative(x,label){if(!Number.isFinite(x)||x<0)throw new RangeError(label+" debe ser finito y no negativo");return x}

function validLevel(x){if(!Number.isFinite(x)&&x!==-Infinity)throw new RangeError("Nivel inválido");return x}

function coefficient(source){if(source==="point")return 20;if(source==="line")return 10;throw new RangeError("Modelo de fuente desconocido")}

export function surfaceArea(source,distanceM,lineLengthM){coefficient(source);positive(distanceM,"Distancia");return source==="point"?4*Math.PI*distanceM**2:2*Math.PI*distanceM*positive(lineLengthM,"Longitud")}

export function intensityAt(source,powerW,distanceM,lineLengthM){return nonnegative(powerW,"Potencia acústica")/surfaceArea(source,distanceM,lineLengthM)}

export function distanceLossDb(source,fromM,toM){return coefficient(source)*Math.log10(positive(toM,"Distancia final")/positive(fromM,"Distancia inicial"))}

export function levelAtDistance(source,referenceLevelDb,referenceDistanceM,distanceM){return validLevel(referenceLevelDb)-distanceLossDb(source,referenceDistanceM,distanceM)}

export function distanceForLevel(referenceLevelDb,referenceDistanceM,targetLevelDb){if(!Number.isFinite(referenceLevelDb)||!Number.isFinite(targetLevelDb))throw new RangeError("Se requieren dos niveles finitos");return positive(referenceDistanceM,"Distancia de referencia")*10**((referenceLevelDb-targetLevelDb)/20)}

export function intensityToLevelDb(intensityWm2){return 10*Math.log10(nonnegative(intensityWm2,"Intensidad")/I0)}

export function levelDbToIntensity(levelDb){return I0*10**(validLevel(levelDb)/10)}

export function powerToLevelDb(powerW){return 10*Math.log10(nonnegative(powerW,"Potencia acústica")/W0)}

export function levelDbToPower(levelDb){return W0*10**(validLevel(levelDb)/10)}

export function pressureToLevelDb(pressureRmsPa){return 20*Math.log10(nonnegative(pressureRmsPa,"Presión eficaz")/P0)}

export function levelDbToPressure(levelDb){return P0*10**(validLevel(levelDb)/20)}

export function powerChangeDb(fromW,toW){return 10*Math.log10(nonnegative(toW,"Potencia final")/positive(fromW,"Potencia inicial"))}

export function powerForLevelChange(initialPowerW,deltaDb){return nonnegative(initialPowerW,"Potencia inicial")*10**(validLevel(deltaDb)/10)}

export function sumEnergyLevelsDb(levelsDb){if(!Array.isArray(levelsDb))throw new TypeError("Se requiere una lista de niveles");let max=-Infinity;for(const l of levelsDb)max=Math.max(max,validLevel(l));if(max===-Infinity)return -Infinity;return max+10*Math.log10(levelsDb.reduce((sum,l)=>sum+10**((l-max)/10),0))}

export function dbToAmplitudeRatio(deltaDb){return 10**(validLevel(deltaDb)/20)}

export function roomAt({directAt1mDb,reverberantLevelDb,distanceM}){if(!Number.isFinite(directAt1mDb)||!Number.isFinite(reverberantLevelDb))throw new RangeError("La sala requiere niveles de referencia finitos");const directLevelDb=levelAtDistance("point",directAt1mDb,1,distanceM);return {directLevelDb,reverberantLevelDb,totalLevelDb:sumEnergyLevelsDb([directLevelDb,reverberantLevelDb]),criticalDistanceM:distanceForLevel(directAt1mDb,1,reverberantLevelDb)}}

// REV10, EJ. 33: atajo de campo libre puntual; 11 dB literal de los apuntes.
// No sustituye al cálculo geométrico exacto mediante I y SIL.
export function levelFromSwlDb(lwDb,distanceM){return validLevel(lwDb)-20*Math.log10(positive(distanceM,"Distancia"))-11}

export function swlForLevelDb(levelDb,distanceM){return validLevel(levelDb)+20*Math.log10(positive(distanceM,"Distancia"))+11}

// EJ. 62: fuentes iguales no coherentes. EJ. 64: restar energías, no dB.
// La resta usa expm1 para conservar precisión cuando los niveles son próximos.
export function equalSourcesLevelDb(levelDb,n){validLevel(levelDb);if(!Number.isSafeInteger(n)||n<1)throw new RangeError("Número de fuentes: entero positivo");return levelDb+10*Math.log10(n)}

export function subtractEnergyLevelsDb(totalDb,knownDb){validLevel(totalDb);validLevel(knownDb);if(knownDb>totalDb)throw new RangeError("La contribución conocida supera el total");if(knownDb===totalDb)return -Infinity;if(knownDb===-Infinity)return totalDb;return totalDb+10*Math.log10(-Math.expm1((knownDb-totalDb)*Math.LN10/10))}
