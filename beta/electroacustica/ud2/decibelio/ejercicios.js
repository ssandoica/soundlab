/* SoundLab · UD2 · El decibelio y los medidores · generador de ejercicios (Claude).
   Cada ejercicio: {title, statement, fields:[{id,label,unit,exact,tol,rel?,kind?,options?}], solution:{datos,formula,sustituimos,resultado,porQue}}
   Los resultados salen de formulas.js (los mismos cálculos que los simuladores). En los pasos se trunca a dos
   decimales, como en los apuntes. Tolerancias: ±0,1 dB con fórmula, ±0,3 dB cuando se admite la tabla de
   cabeza, ±2 % en magnitudes lineales (Pa, V, W, W/m²). */
import * as F from './formulas.js';
import {num, signo, mag, leer} from './ui-db.js';

export const NIVELES = {
  decibelio: [{id: 1, label: 'Comparar dos valores'}, {id: 2, label: 'Niveles con apellido'}, {id: 3, label: 'Potencia, distancia y unidades'}],
  suma: [{id: 1, label: 'Fuentes iguales'}, {id: 2, label: 'Fuentes distintas y ruido de fondo'}, {id: 3, label: 'Coherentes y varias fuentes'}],
  medidores: [{id: 1, label: 'Vúmetro y PPM'}, {id: 2, label: 'Medidores digitales y dBV'}, {id: 3, label: 'La misma señal en todos'}]
};
const pick = a => a[Math.floor(Math.random() * a.length)];
const dB = (id, label, exact, unit = 'dB', tol = 0.1) => ({id, label, unit, exact, tol});
const lin = (id, label, exact, unit) => ({id, label, unit, exact, rel: 0.02});
const choice = (id, label, options, exact) => ({id, label, kind: 'choice', options, exact});
const ej = (title, statement, fields, formula, sustituimos, porQue) => ({title, statement, fields, solution: {datos: statement, formula, sustituimos,
  resultado: fields.map(f => f.label + ' = ' + (f.kind === 'choice' ? f.exact : (f.unit && f.unit.startsWith('dB') || f.unit === 'VU' || f.unit === 'marca') ? (f.unit === 'marca' ? num(f.exact, 2) : signoU(f)) : mag(f.exact) + ' ' + f.unit)).join(' · '), porQue}});
const signoU = f => (f.unit === 'dB' ? signo(f.exact) : num(f.exact)) + ' ' + f.unit;
const log = x => num(Math.log10(x), 3);

// ---------------- 01 · El decibelio ----------------
const GEN_DB = {
  1: [
    () => { const [a, b] = pick([[2, 0.02], [50, 5], [100, 1], [0.5, 2], [8, 2], [400, 100], [3, 0.3], [1, 4]]);
      const x = F.aDb(a, b, 10);
      return ej('Comparar dos potencias', `Un amplificador A entrega ${mag(a)} W y otro B, ${mag(b)} W. ¿Cuántos dB tiene A respecto a B?`,
        [dB('d', 'A respecto a B', x)], 'X (dB) = 10 · log (P₁ / P₂)', `X = 10 · log (${mag(a)} / ${mag(b)}) = 10 · log ${mag(a / b)} = 10 × ${log(a / b)}`,
        'Son vatios, potencia: factor 10. Si sale negativo, A tiene menos que B; no es un error.'); },
    () => { const [a, b] = pick([[2, 0.5], [1, 0.1], [4, 1], [0.2, 2], [1.228, 0.775], [10, 0.5], [3, 1.5]]);
      const x = F.aDb(a, b, 20);
      return ej('Comparar dos tensiones', `A la entrada de un previo llegan ${mag(b)} V y a la salida hay ${mag(a)} V. ¿Qué ganancia tiene, en dB?`,
        [dB('g', 'Ganancia', x)], 'G (dB) = 20 · log (V_sal / V_ent)', `G = 20 · log (${mag(a)} / ${mag(b)}) = 20 · log ${mag(a / b)} = 20 × ${log(a / b)}`,
        'Son voltios: factor 20. La potencia va con la tensión al cuadrado y ese cuadrado convierte el 10 en 20.'); },
    () => { const c = pick([['dobla su tensión', 2, 20], ['dobla su potencia', 2, 10], ['multiplica por 10 su tensión', 10, 20], ['multiplica por 10 su potencia', 10, 10], ['reduce su tensión a la mitad', 0.5, 20], ['reduce su potencia a la mitad', 0.5, 10], ['multiplica por 4 su potencia', 4, 10]]);
      const x = F.aDb(c[1], 1, c[2]);
      return ej('La regla de oro', `Una señal ${c[0]}. ¿Cuántos dB cambia su nivel? (Puedes hacerlo de cabeza.)`,
        [dB('d', 'Cambio de nivel', x, 'dB', 0.1)], c[2] === 20 ? 'ΔL = 20 · log (V₂ / V₁)' : 'ΔL = 10 · log (P₂ / P₁)',
        `ΔL = ${c[2]} · log ${mag(c[1])} = ${c[2]} × ${log(c[1])} = ${signo(x)} dB`,
        `Regla de oro: ×2 son +6 dB en tensión y +3 dB en potencia; ×10, +20 y +10 dB. El valor exacto (${signo(x)} dB) y el de cabeza solo se diferencian en centésimas.`); }
  ],
  2: [
    () => { const p = pick([0.002, 0.02, 0.05, 0.2, 0.3, 0.63, 1, 2, 5, 6.3, 20]); const L = F.nivel('spl', p);
      return ej('Nivel de presión sonora', `Un sonómetro mide una presión eficaz de ${mag(p)} Pa. ¿Qué nivel es, en dB SPL?`,
        [dB('l', 'Lp', L, 'dB SPL')], 'Lp = 20 · log (P / P₀), con P₀ = 0,00002 Pa', `Lp = 20 · log (${mag(p)} / 0,00002) = 20 · log ${mag(p / 2e-5)} = 20 × ${log(p / 2e-5)}`,
        'Es presión: factor 20, y la referencia es el umbral de audición. Para comprobar: 1 Pa son 94 dB SPL.'); },
    () => { const L = pick([40, 54, 60, 74, 85, 94, 100, 106, 114, 120]); const p = F.valorDeNivel('spl', L);
      return ej('De decibelios a pascales', `En un concierto se miden ${L} dB SPL. ¿Qué presión eficaz es, en pascales?`,
        [lin('p', 'P', p, 'Pa')], 'P = P₀ · 10^(Lp / 20)', `P = 0,00002 × 10^(${L} / 20) = 0,00002 × 10^${num(L / 20, 2)}`,
        'Camino de vuelta: dividimos entre 20 (es presión), tecla 10ˣ y multiplicamos por la referencia.'); },
    () => { const v = pick([0.1, 0.245, 0.316, 0.5, 0.775, 1, 1.228, 2, 3.1, 4]); const u = F.nivel('dbu', v), V = F.nivel('dbv', v);
      return ej('Una tensión en dBu y en dBV', `La salida de una mesa da ${mag(v)} V. Exprésalo en dBu y en dBV.`,
        [dB('u', 'Nivel', u, 'dBu'), dB('v', 'Nivel', V, 'dBV')], 'dBu = 20 · log (V / 0,775) · dBV = 20 · log (V / 1)',
        `dBu = 20 · log (${mag(v)} / 0,775) = 20 × ${log(v / 0.775)} · dBV = 20 · log ${mag(v)} = 20 × ${log(v)}`,
        'Las dos referencias son fijas, así que la diferencia entre ambas siempre es la misma: dBV = dBu − 2,2.'); },
    () => { const u = pick([-10, -6, 0, 4, 8, 12, 18, 22]); const v = F.valorDeNivel('dbu', u);
      return ej('De dBu a voltios', `Una señal tiene ${signo(u)} dBu. ¿Qué tensión eficaz es?`,
        [lin('v', 'V', v, 'V')], 'V = 0,775 · 10^(dBu / 20)', `V = 0,775 × 10^(${num(u)} / 20) = 0,775 × ${mag(10 ** (u / 20))}`,
        'Tensión: dividimos entre 20. Un nivel negativo no es una señal negativa: es menos tensión que 0,775 V.'); }
  ],
  3: [
    () => { const p = pick([0.001, 0.01, 0.1, 0.5, 2, 10, 100, 250, 1000]); const m = F.nivel('dbm', p), w = F.nivel('dbw', p);
      return ej('Una potencia en dBm y en dBW', `Un equipo entrega ${mag(p)} W. ¿Cuánto es en dBm y en dBW?`,
        [dB('m', 'Nivel', m, 'dBm'), dB('w', 'Nivel', w, 'dBW')], 'dBm = 10 · log (P / 0,001) · dBW = 10 · log (P / 1)',
        `dBm = 10 · log (${mag(p)} / 0,001) = 10 × ${log(p / 0.001)} · dBW = 10 × ${log(p)}`, 'Potencia: factor 10. Siempre dBm = dBW + 30, porque 1 W son 1.000 mW.'); },
    () => { const W = pick([0.01, 0.1, 0.5, 1, 2, 10]), r = pick([2, 5, 10, 20, 40, 50]); const Lw = F.nivel('swl', W), L = Lw - 20 * Math.log10(r) - 11;
      return ej('De la potencia al nivel a una distancia', `Una fuente puntual emite ${mag(W)} W acústicos en campo libre. Calcula su nivel de potencia y el nivel a ${r} m.`,
        [dB('lw', 'Lw', Lw, 'dB SWL'), dB('l', 'L', L, 'dB', 0.2)], 'Lw = 10 · log (W / 10⁻¹²) · L = Lw − 20 · log r − 11',
        `Lw = 10 · log (${mag(W)} / 10⁻¹²) = 10 × ${log(W / 1e-12)} = ${num(Lw)} dB SWL · L = ${num(Lw)} − 20 × ${log(r)} − 11`,
        'Lw es un dato de la fuente, no depende de dónde estés. El 11 sale de 10 · log (4 · π) y el 20 · log r, de repartir la potencia en una esfera.'); },
    () => { const L = pick([60, 70, 80, 90, 94, 100, 110]); const I = F.valorDeNivel('sil', L);
      return ej('De dB SIL a W/m²', `En un punto hay un nivel de intensidad de ${L} dB SIL. ¿Qué intensidad es, en W/m²?`,
        [lin('i', 'I', I, 'W/m²')], 'I = 10⁻¹² · 10^(LI / 10)', `I = 10⁻¹² × 10^(${L} / 10) = 10⁻¹² × 10^${num(L / 10)}`,
        'Intensidad es potencia por superficie: factor 10. Usa notación científica; con tantos ceros es fácil equivocarse.'); },
    () => { const u = pick([-10, 0, 4, 8, -20]); const c = pick(['dbv', 'dbm']);
      const x = c === 'dbv' ? u + F.DBU_A_DBV : F.dbuADbm(u, 600);
      return ej(c === 'dbv' ? 'De dBu a dBV' : 'dBu y dBm en una línea de 600 Ω', c === 'dbv' ? `Un nivel de ${signo(u)} dBu, ¿cuántos dBV son?` : `En una línea de 600 Ω hay ${signo(u)} dBu. ¿Cuántos dBm son?`,
        [dB('x', 'Nivel', x, c === 'dbv' ? 'dBV' : 'dBm')], c === 'dbv' ? 'dBV = dBu − 2,2' : 'Sobre 600 Ω, 0 dBm = 0,775 V = 0 dBu',
        c === 'dbv' ? `dBV = ${num(u)} − 2,2 = ${num(u - 2.2)}` : `P = V² / R = ${mag(F.valorDeNivel('dbu', u))}² / 600 → dBm ≈ dBu = ${num(x)}`,
        c === 'dbv' ? 'La diferencia exacta es 2,21 dB; para el cálculo se redondea a 2,2.' : 'Solo coinciden sobre 600 Ω. Sin conocer la impedancia, no se puede pasar de dBu (tensión) a dBm (potencia).'); }
  ]
};

// ---------------- 02 · Suma y resta ----------------
const GEN_SUMA = {
  1: [
    () => { const L = pick([75, 80, 85, 88, 90, 94, 100]);
      return ej('Dos fuentes iguales', `Dos altavoces dan cada uno ${L} dB SPL en el punto del oyente, con señales no coherentes. ¿Qué nivel total hay?`,
        [dB('t', 'L total', F.sumaIguales(L, 2), 'dB SPL', 0.1)], 'Dos fuentes iguales no coherentes: nivel de una + 3 dB', `L = ${L} + 10 · log 2 = ${L} + 3,01`,
        `Doblamos la energía, no el nivel: no son ${2 * L}, sino ${num(F.sumaIguales(L, 2))}.`); },
    () => { const L = pick([70, 80, 85, 90]), N = pick([3, 4, 5, 8, 10, 16, 20]);
      return ej('Varias fuentes iguales', `En una nave hay ${N} máquinas iguales y no coherentes. Cada una da ${L} dB en el punto de medida. ¿Qué nivel dan todas juntas?`,
        [dB('t', 'L total', F.sumaIguales(L, N), 'dB', 0.1)], 'L total = L₁ + 10 · log N', `L = ${L} + 10 · log ${N} = ${L} + 10 × ${log(N)}`,
        'La energía se multiplica por N. Para subir 10 dB hacen falta diez fuentes iguales.'); },
    () => { const L = pick([80, 90, 96, 100]), target = pick([3, 6, 10]); const N = Math.round(10 ** (target / 10));
      return ej('¿Cuántas fuentes hacen falta?', `Una fuente da ${L} dB. ¿Cuántas fuentes iguales y no coherentes hacen falta para llegar a unos ${L + target} dB?`,
        [{id: 'n', label: 'N', unit: 'fuentes', exact: N, tol: 0.01}], 'L total = L₁ + 10 · log N → N = 10^(ΔL / 10)', `N = 10^(${target} / 10) = ${num(10 ** (target / 10))} → ${N}`,
        '+3 dB son 2 fuentes, +6 dB son 4 y +10 dB son 10.'); }
  ],
  2: [
    () => { const a = pick([60, 65, 70, 80, 85, 90]), d = pick([1, 2, 3, 4, 6, 10]), b = a - d;
      const t = F.sumaNoCoherente([a, b]);
      return ej('Dos fuentes de distinto nivel', `Dos fuentes no coherentes dan ${a} dB y ${b} dB en el mismo punto. ¿Qué nivel total hay? Vale la fórmula o la tabla de cabeza.`,
        [dB('t', 'L total', t, 'dB', 0.3)], 'L = 10 · log (10^(L₁/10) + 10^(L₂/10))', `L = 10 · log (10^${num(a / 10)} + 10^${num(b / 10)}) · De cabeza: diferencia ${d} dB → ${a} + ${num(F.TABLA_CABEZA.find(x => x[0] === d)[1], 1)}`,
        'Se suman energías. Si una fuente es 10 dB más floja, apenas cambia el total.'); },
    () => { const t = pick([80, 85, 88, 90, 94]), d = pick([1, 2, 3, 5, 6, 10]), f = t - d; const r = F.restaFondo(t, f);
      return ej('La máquina y el ruido de fondo', `Con la máquina encendida se miden ${t} dB; apagada, ${f} dB (solo ruido de fondo). ¿Qué nivel hace la máquina sola?`,
        [dB('m', 'L máquina', r.valor, 'dB', 0.1)], 'L₁ = 10 · log (10^(L_total/10) − 10^(L₂/10))', `L₁ = 10 · log (10^${num(t / 10)} − 10^${num(f / 10)})`,
        `Se restan energías, no decibelios: la máquina no hace ${d} dB.${d < 3 ? ' Con tan poca diferencia, un pequeño error al medir cambia mucho el resultado.' : ''}`); },
    () => { const a = pick([70, 80, 90]), b = a - pick([0, 2, 5]), c = a - pick([3, 6, 8]); const t = F.sumaNoCoherente([a, b, c]);
      return ej('Tres fuentes distintas', `Tres fuentes no coherentes dan ${a}, ${b} y ${c} dB en un punto. ¿Qué nivel dan juntas?`,
        [dB('t', 'L total', t, 'dB', 0.15)], 'L = 10 · log (10^(L₁/10) + 10^(L₂/10) + 10^(L₃/10))', `L = 10 · log (10^${num(a / 10)} + 10^${num(b / 10)} + 10^${num(c / 10)})`,
        'Con la fórmula se suman las tres a la vez. De cabeza, suma dos y luego la tercera al resultado.'); }
  ],
  3: [
    () => { const L = pick([94, 100, 103, 106]);
      return ej('Coherentes, no coherentes y en contrafase', `Dos subgraves iguales dan cada uno ${L} dB SPL en un punto. Calcula el total si a) reproducen la misma señal en fase, b) señales distintas, c) la misma señal en contrafase.`,
        [dB('a', 'a) En fase', F.sumaCoherente(L, L, 0), 'dB SPL'), dB('b', 'b) No coherentes', F.sumaNoCoherente([L, L]), 'dB SPL'), choice('c', 'c) En contrafase', ['+3 dB', '+6 dB', 'Cancelación', 'No cambia'], 'Cancelación')],
        'En fase: L + 20 · log 2 · No coherentes: L + 10 · log 2 · Contrafase: se cancelan', `a) ${L} + 6,02 · b) ${L} + 3,01 · c) cada subida de presión de uno coincide con una bajada del otro`,
        'En fase se suman presiones (factor 20); sin coherencia, energías (factor 10). En la práctica la contrafase nunca cancela del todo.'); },
    () => { const L = pick([90, 95, 100]), d = pick([2, 3, 6]);
      return ej('Dos señales coherentes distintas', `Dos altavoces reproducen la misma señal y llegan en fase al oyente, uno con ${L} dB y otro con ${L - d} dB. ¿Qué nivel total hay?`,
        [dB('t', 'L total', F.sumaCoherente(L, L - d, 0), 'dB', 0.1)], 'En fase se suman presiones: L = 20 · log (10^(L₁/20) + 10^(L₂/20))', `L = 20 · log (10^${num(L / 20)} + 10^${num((L - d) / 20)})`,
        'Coherentes y en fase: se suman presiones, por eso el resultado sube más que con fuentes no coherentes.'); }
  ]
};

// ---------------- 03 · Medidores ----------------
const pasos = (escala, cero, traduce, balistica) => `1. Escala: ${escala}. 2. Su cero: ${cero}. 3. Traduce: ${traduce}. 4. Balística: ${balistica}`;
const GEN_MED = {
  1: [
    () => { const vu = pick([-7, -5, -3, -1, 0, 1, 2, 3]); const u = vu + 4, v = F.valorDeNivel('dbu', u);
      return ej('Leer un vúmetro profesional', `El vúmetro de la salida de una mesa profesional marca ${signo(vu, 0)} VU. ¿Qué nivel hay en dBu y qué tensión es?`,
        [dB('u', 'Nivel', u, 'dBu'), lin('v', 'V', v, 'V')], 'dBu = VU + 4 · V = 0,775 · 10^(dBu / 20)', `dBu = ${num(vu)} + 4 = ${signo(u)} · V = 0,775 × 10^(${num(u)} / 20)`,
        pasos('vúmetro', '0 VU = +4 dBu', `${signo(vu, 0)} + 4 = ${signo(u)} dBu`, 'enseña la media; los picos irán 6-10 dB más arriba')); },
    () => { const m = pick([1, 2, 3, 4.5, 5, 6, 7]); const u = F.dbuDeBbc(m);
      return ej('Leer un PPM británico', `Un PPM británico (BBC) marca ${num(m, 1)}. ¿Qué nivel hay en dBu?`,
        [dB('u', 'Nivel', u, 'dBu')], 'dBu = (marca − 4) × 4', `dBu = (${num(m, 1)} − 4) × 4 = ${signo(u)}`,
        pasos('PPM BBC', 'la marca 4 = 0 dBu, 4 dB por marca', `(${num(m, 1)} − 4) × 4`, 'enseña picos: sube en unos 10 ms y cae despacio')); },
    () => { const e = pick([-8, -4, 0, 2, 4, 6, 9]);
      return ej('Leer un PPM europeo', `Un PPM EBU marca ${e === 0 ? 'TEST' : signo(e, 0) + ' dB'}. ¿Qué nivel hay en dBu?`,
        [dB('u', 'Nivel', e, 'dBu')], 'PPM EBU: dBu = lectura', `TEST = 0 dBu → ${signo(e)} dBu`,
        pasos('PPM EBU', 'TEST = 0 dBu', 'la lectura ya está en dBu', 'picos; el máximo para el programa es +9 dBu')); }
  ],
  2: [
    () => { const fs = pick([-30, -24, -18, -12, -10, -6, -3]), al = pick(['ebu', 'smpte']); const u = F.dbfsADbu(fs, al), A = F.ALINEACIONES[al];
      return ej('Leer un medidor digital', `En una mesa digital con alineación ${A.nombre} (${A.txt}) una señal marca ${num(fs)} dBFS. ¿Qué nivel tendrá en la salida analógica, en dBu?`,
        [dB('u', 'Nivel', u, 'dBu')], `dBu = dBFS − (${num(A.dbfs)}) + ${num(A.dbu)}`, `dBu = ${num(fs)} + ${-A.dbfs} ${A.dbu ? '+ ' + A.dbu : ''} = ${signo(u)}`,
        pasos('dBFS', A.txt, `${num(fs)} dBFS → ${signo(u)} dBu`, 'pico de muestra; 0 dBFS es el techo, no un punto de trabajo')); },
    () => { const vu = pick([-6, -3, 0, 2]); const v = vu - 10;
      return ej('Vúmetro de un equipo de −10 dBV', `Un grabador doméstico tiene el vúmetro calibrado con 0 VU = −10 dBV. Marca ${signo(vu, 0)} VU. ¿Cuántos dBV y cuántos dBu son?`,
        [dB('v', 'Nivel', v, 'dBV'), dB('u', 'Nivel', v - F.DBU_A_DBV, 'dBu')], 'dBV = VU − 10 · dBu = dBV + 2,2', `dBV = ${num(vu)} − 10 = ${num(v)} · dBu = ${num(v)} + 2,2 = ${num(v + 2.2)}`,
        pasos('vúmetro doméstico', '0 VU = −10 dBV (mira el manual)', `${signo(vu, 0)} − 10 = ${num(v)} dBV`, 'media')); }
  ],
  3: [
    () => { const u = pick([-6, 0, 4, 8]); const r = F.lecturas(u, 'ebu');
      return ej('La misma señal en todos los medidores', `Enviamos un tono estable de ${signo(u, 0)} dBu por una instalación con un vúmetro profesional, un PPM británico, un PPM europeo, una DAW con alineación EBU y un medidor en dBV. ¿Qué marca cada uno?`,
        [dB('vu', 'Vúmetro', r.vu, 'VU'), {id: 'bbc', label: 'PPM BBC', unit: 'marca', exact: r.bbc, tol: 0.05}, dB('ebu', 'PPM EBU', r.ebu, 'dBu'), dB('fs', 'DAW', r.dbfs, 'dBFS'), dB('dbv', 'Medidor', r.dbv, 'dBV', 0.05)],
        'VU = dBu − 4 · marca BBC = 4 + dBu / 4 · EBU = dBu · dBFS = dBu − 18 · dBV = dBu − 2,2',
        `VU = ${num(u)} − 4 · BBC = 4 + ${num(u)} / 4 · EBU = ${signo(u)} · dBFS = ${num(u)} − 18 · dBV = ${num(u)} − 2,2`,
        `Cinco números para la misma tensión (${mag(r.voltios)} V). Ninguno está mal: cada medidor cuenta desde su propio cero. Con un tono estable coinciden; con batería o voz cambiarían por la balística.`); }
  ]
};

const GEN = {decibelio: GEN_DB, suma: GEN_SUMA, medidores: GEN_MED};
export const generar = (lab, nivel) => pick(GEN[lab][nivel])();

export function comprobar(e, resp) {
  const fields = e.fields.map(f => {
    if (f.kind === 'choice') { const ok = resp[f.id] === f.exact; return {id: f.id, ok, feedback: ok ? '' : resp[f.id] ? 'Esa opción no es.' : 'Elige una opción.'}; }
    const v = leer(resp[f.id]);
    if (!isFinite(v)) return {id: f.id, ok: false, feedback: 'Escribe un número (vale con coma y con notación científica, por ejemplo 2·10^-5).'};
    const ok = f.rel ? Math.abs(v - f.exact) <= Math.abs(f.exact) * f.rel : Math.abs(v - f.exact) <= f.tol + 1e-9;
    let fb = '';
    if (!ok && /^\s*[+-−]?\d{1,3}\.\d{3}\s*$/.test(String(resp[f.id])) && Math.abs(v / 1000 - f.exact) <= (f.rel ? Math.abs(f.exact) * f.rel : f.tol)) return {id: f.id, ok: false, feedback: 'Para los decimales usa la coma (1,228): con punto se lee como miles.'};
    if (!ok && !f.rel && Math.abs(Math.abs(v) - Math.abs(f.exact)) <= f.tol) fb = 'Revisa el signo.';
    else if (!ok && !f.rel && f.unit && f.unit.startsWith('dB')) {
      if (Math.abs(v * 2 - f.exact) <= 0.2 || Math.abs(v / 2 - f.exact) <= 0.2) fb = '¿Factor 10 o 20? Mira la unidad: vatios, 10; voltios o pascales, 20.';
      else fb = 'No coincide.';
    } else if (!ok) fb = 'No coincide. Revisa las unidades y la referencia.';
    return {id: f.id, ok, feedback: fb};
  });
  return {ok: fields.every(f => f.ok), fields};
}
