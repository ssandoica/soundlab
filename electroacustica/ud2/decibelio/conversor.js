/* SoundLab · UD2 · El decibelio y los medidores · Pantalla 01: El decibelio (Claude) */
import * as F from './formulas.js';
import {$, $$, esc, lienzo, segmento, marcarSeg, num, signo, mag, leer, cabecera} from './ui-db.js';
import {montarEjercicios} from './ejercicios-ui.js';

const UNIDADES = [['W', 'vatios (W)', 'Potencia eléctrica o acústica'], ['W/m²', 'vatios por m² (W/m²)', 'Intensidad'], ['V', 'voltios (V)', 'Tensión'], ['Pa', 'pascales (Pa)', 'Presión sonora']];
// Marcas de cada escala (valores de los apuntes)
const MARCAS = {
  spl: [[0, 'Umbral de audición'], [20, 'Pisadas, hojas'], [40, 'Biblioteca'], [60, 'Conversación'], [80, 'Tráfico de una ciudad'], [100, 'Moto ruidosa'], [120, 'Umbral del dolor']],
  sil: [[0, 'Referencia 10⁻¹² W/m²'], [120, '1 W/m²']],
  swl: [[0, 'Referencia 10⁻¹² W'], [120, '1 W'], [130, '10 W']],
  dbu: [[-7.8, 'Nivel doméstico (−10 dBV)'], [0, '0,775 V'], [4, 'Nivel profesional (+4 dBu)'], [18, '0 dBFS en alineación EBU']],
  dbv: [[-10, 'Nivel doméstico'], [0, '1 V'], [1.8, '+4 dBu']],
  dbm: [[0, '1 mW'], [30, '1 W']],
  dbw: [[-30, '1 mW'], [0, '1 W'], [20, '100 W']],
  dbfs: [[-60, ''], [-18, 'Alineación EBU (0 dBu)'], [-6, 'Mitad de tensión'], [0, 'Techo de la escala']]
};
const RANGO = {spl: [-10, 140], sil: [-10, 140], swl: [-10, 150], dbu: [-40, 26], dbv: [-40, 24], dbm: [-40, 50], dbw: [-60, 30], dbfs: [-66, 3]};
const POR_DEFECTO = {spl: 0.2, sil: 1e-5, swl: 0.01, dbu: 1.228, dbv: 0.316, dbm: 0.001, dbw: 100, dbfs: 0.125};

export function crearConversor(raiz) {
  raiz.innerHTML = `<section class="lab on db-lab" id="lab-decibelio">
${cabecera(1, 'El decibelio', 'Un decibelio siempre compara dos valores. Aquí puedes comparar dos magnitudes entre sí o un valor con una referencia fija, y ver por qué unas veces se usa un 10 y otras un 20.', 'decibelio')}
<div class="panel db-p">
 <div class="db-ph"><h3>Comparar dos valores</h3><div class="db-seg" id="cvSentido" role="group" aria-label="Sentido"><button data-v="ida" aria-pressed="true">Valor → dB</button><button data-v="vuelta">dB → valor</button></div></div>
 <div class="db-grid2">
  <div class="db-col">
   <label class="db-f"><span>Qué comparas</span><select id="cvUnidad">${UNIDADES.map(([u, t, m]) => `<option value="${u}">${m} · ${t}</option>`).join('')}</select></label>
   <p class="db-factor" id="cvFactor"></p>
   <div class="db-pair">
    <label class="db-f" id="cvL1"><span>X₁, lo que expresas</span><span class="db-in"><input id="cvX1" type="text" inputmode="decimal" value="2"><em class="cvU"></em></span></label>
    <label class="db-f" id="cvLd" hidden><span>Diferencia</span><span class="db-in"><input id="cvD" type="text" inputmode="decimal" value="20"><em>dB</em></span></label>
    <label class="db-f"><span>X₂, la referencia</span><span class="db-in"><input id="cvX2" type="text" inputmode="decimal" value="0,02"><em class="cvU"></em></span></label>
   </div>
   <div class="db-big" aria-live="polite"><small id="cvResT">X₁ respecto a X₂</small><b id="cvRes"></b><span id="cvLee"></span></div>
   <ol class="db-steps" id="cvPasos"></ol>
  </div>
  <div class="db-col"><canvas id="cvRegla" class="db-cv" style="height:250px" role="img" aria-label="Regla de relaciones y decibelios con factor 10 y factor 20"></canvas>
   <p class="db-note">La misma relación entre dos valores da el doble de decibelios con factor 20 que con factor 10. La potencia va con la tensión al cuadrado, y por eso las dos cuentas acaban diciendo lo mismo.</p></div>
 </div>
</div>

<div class="panel db-p">
 <div class="db-ph"><h3>Niveles con referencia fija</h3><span class="db-sub">El apellido del decibelio dice con qué se compara.</span></div>
 <div class="db-chips" id="nvUnidades" role="group" aria-label="Unidad">${Object.values(F.REFS).map(r => `<button data-v="${r.id}" aria-pressed="false">${r.nombre}</button>`).join('')}</div>
 <div class="db-grid2">
  <div class="db-col">
   <p class="db-factor" id="nvInfo"></p>
   <div class="db-pair">
    <label class="db-f"><span id="nvValT">Valor</span><span class="db-in"><input id="nvVal" type="text" inputmode="decimal"><em id="nvValU"></em></span></label>
    <label class="db-f"><span>Nivel</span><span class="db-in"><input id="nvLvl" type="text" inputmode="decimal"><em id="nvLvlU"></em></span></label>
   </div>
   <p class="db-note">Escribe en cualquiera de las dos casillas. Valen la coma y la notación científica: 2·10^-5, 2e-5.</p>
   <ol class="db-steps" id="nvPasos"></ol>
  </div>
  <div class="db-col"><canvas id="nvEscala" class="db-cv" style="height:250px" role="img" aria-label="Escala de la unidad elegida con valores de referencia"></canvas></div>
 </div>
 <div class="db-cambio">
  <h4>Pasar de una unidad a otra</h4>
  <div class="db-row"><label class="db-f"><span>Desde</span><select id="cbDe"></select></label><span class="db-arrow">→</span><label class="db-f"><span>A</span><select id="cbA"></select></label>
   <label class="db-f" id="cbExtra" hidden><span id="cbExtraT"></span><span class="db-in"><input id="cbExtraV" type="text" inputmode="decimal"><em id="cbExtraU"></em></span></label>
   <div class="db-seg" id="cbAl" role="group" aria-label="Alineación" hidden>${Object.values(F.ALINEACIONES).map(a => `<button data-v="${a.id}" aria-pressed="${a.id === 'ebu'}">${a.txt}</button>`).join('')}</div></div>
  <div class="db-cbres" id="cbRes" aria-live="polite"></div>
 </div>
</div>

<div class="panel db-p">
 <div class="db-ph"><h3>La regla de oro</h3><span class="db-sub">Multiplica o divide y mira cuántos dB son en cada caso.</span></div>
 <div class="db-row db-oro-btns" id="oroBtns"><button class="btn" data-k="2">× 2</button><button class="btn" data-k="0.5">÷ 2</button><button class="btn" data-k="10">× 10</button><button class="btn" data-k="0.1">÷ 10</button><button class="btn ghost" data-k="0">Empezar de nuevo</button></div>
 <div class="db-oro" id="oro"></div>
</div>

<div class="panel db-p"><div class="db-ph"><h3>Ejercicios</h3></div><div id="cvEj"></div></div>
<details class="how"><summary>Hipótesis y límites</summary><p>Las presiones y tensiones son valores eficaces (RMS). El simulador calcula con todos los decimales y muestra el resultado truncado a dos; los atajos de cabeza (+3, +6, +10, +20 dB, dBV = dBu − 2,2) son aproximaciones de los valores exactos (3,01; 6,02; 2,21 dB). La equivalencia entre dBFS y dBu depende de cómo esté alineado cada equipo; las dos alineaciones son recomendaciones, no una conversión universal.</p></details>
</section>`;
  const R = raiz.firstElementChild, q = s => $(R, s);
  const st = {sentido: 'ida', unidad: 'W', nv: 'spl', nvVal: POR_DEFECTO.spl, oro: 1, cb: {de: 'dbu', a: 'dbv', al: 'ebu', extra: null}};

  // ---------- comparar ----------
  const fac = () => F.factorDeUnidad(st.unidad);
  let rel = 100;
  function calcularComparar() {
    const u = st.unidad, f = fac(), x2 = leer(q('#cvX2').value);
    $$(R, '.cvU').forEach(e => { e.textContent = u; });
    q('#cvFactor').innerHTML = f === 10 ? `<b>Factor 10.</b> Son ${u === 'W' ? 'vatios' : 'vatios por metro cuadrado'}: potencia o intensidad.` : `<b>Factor 20.</b> Son ${u === 'V' ? 'voltios' : 'pascales'}: ${u === 'V' ? 'tensión' : 'presión'}.`;
    const pasos = [];
    if (st.sentido === 'ida') {
      const x1 = leer(q('#cvX1').value), d = F.aDb(x1, x2, f);
      rel = x1 / x2;
      q('#cvRes').textContent = isFinite(d) ? signo(d) + ' dB' : '—';
      q('#cvResT').textContent = 'X₁ respecto a X₂';
      q('#cvLee').textContent = !isFinite(d) ? 'Los dos valores tienen que ser positivos y en la misma unidad.' : Math.abs(d) < 0.005 ? 'Son iguales: 0 dB no es silencio, es «igual que la referencia».' : d > 0 ? 'Positivo: X₁ es mayor que la referencia (una ganancia).' : 'Negativo: X₁ es menor que la referencia (una atenuación). No es un error.';
      if (isFinite(d)) pasos.push(`Misma unidad (${u}), dividimos: ${mag(x1)} / ${mag(x2)} = ${mag(rel)}`, `Logaritmo: log ${mag(rel)} = ${num(Math.log10(rel), 3)}`, `Por ${f}: ${f} × ${num(Math.log10(rel), 3)} = ${signo(d)} dB`);
    } else {
      const d = leer(q('#cvD').value), x1 = F.aValor(d, x2, f);
      rel = x1 / x2;
      q('#cvRes').textContent = isFinite(x1) ? mag(x1) + ' ' + u : '—';
      q('#cvResT').textContent = 'X₁';
      q('#cvLee').textContent = isFinite(x1) ? `${signo(d)} dB respecto a ${mag(x2)} ${u} son ${mag(rel)} veces la referencia.` : 'Escribe la diferencia en dB y la referencia.';
      if (isFinite(x1)) pasos.push(`Dividimos entre ${f}: ${num(d)} / ${f} = ${num(d / f, 3)}`, `Tecla 10ˣ: 10^${num(d / f, 3)} = ${mag(rel)}`, `Por la referencia: ${mag(rel)} × ${mag(x2)} = ${mag(x1)} ${u}`);
    }
    q('#cvPasos').innerHTML = pasos.map(p => `<li>${esc(p)}</li>`).join('');
    regla.repintar();
  }
  const regla = lienzo(q('#cvRegla'), (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const x0 = 26, x1 = w - 26, X = e => x0 + (e + 4) / 8 * (x1 - x0);       // de 10⁻⁴ a 10⁴
    const filas = [['Relación X₁ / X₂', null, 40], ['Factor 10 · potencia', 10, 112], ['Factor 20 · tensión, presión', 20, 184]];
    c.font = '600 11px Manrope, sans-serif';
    for (const [t, f, y] of filas) {
      c.fillStyle = '#a1acc3'; c.textAlign = 'left'; c.fillText(t, x0, y - 18);
      c.strokeStyle = '#2c3548'; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
      for (let e = -4; e <= 4; e++) {
        const x = X(e); c.strokeStyle = e === 0 ? '#5a6a86' : '#3a4760'; c.beginPath(); c.moveTo(x, y - 6); c.lineTo(x, y + 6); c.stroke();
        if (w > 420 || e % 2 === 0) { c.fillStyle = e === 0 ? '#f1f3fc' : '#a1acc3'; c.textAlign = 'center'; c.font = '500 10.5px JetBrains Mono, monospace';
          c.fillText(f ? signo(f * e, 0) : ['÷10.000', '÷1.000', '÷100', '÷10', '×1', '×10', '×100', '×1.000', '×10.000'][e + 4], x, y + 20); }
      }
    }
    const e = Math.log10(rel);
    if (isFinite(e)) {
      const ec = Math.max(-4, Math.min(4, e)), x = X(ec);
      c.strokeStyle = '#36e2e8'; c.lineWidth = 2; c.setLineDash([4, 4]); c.beginPath(); c.moveTo(x, 30); c.lineTo(x, 196); c.stroke(); c.setLineDash([]);
      for (const [, f, y] of filas) { c.fillStyle = (f || 20) === fac() || !f ? '#36e2e8' : '#7f8aa3'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); }
      c.font = '700 12px JetBrains Mono, monospace'; c.textBaseline = 'middle';
      const etiqueta = (t, y) => { const tw = c.measureText(t).width + 12, xx = Math.max(x0, Math.min(x1 - tw, x - tw / 2));
        c.fillStyle = '#0b1a24'; c.strokeStyle = '#36e2e888'; c.lineWidth = 1; c.beginPath(); c.roundRect(xx, y - 10, tw, 20, 6); c.fill(); c.stroke();
        c.fillStyle = '#f1f3fc'; c.textAlign = 'left'; c.fillText(t, xx + 6, y); };
      etiqueta('×' + mag(rel), 40 - 18); etiqueta(signo(10 * e) + ' dB', 112 - 18); etiqueta(signo(20 * e) + ' dB', 184 - 18); c.textBaseline = 'alphabetic';
      if (Math.abs(e) > 4) { c.fillStyle = '#ffd39d'; c.textAlign = 'center'; c.font = '600 11px Manrope, sans-serif'; c.fillText('Fuera de la regla', w / 2, h - 10); }
    }
  });
  segmento(q('#cvSentido'), v => { st.sentido = v; q('#cvL1').hidden = v !== 'ida'; q('#cvLd').hidden = v === 'ida'; calcularComparar(); });
  q('#cvUnidad').addEventListener('change', e => { st.unidad = e.target.value; calcularComparar(); });
  ['#cvX1', '#cvX2', '#cvD'].forEach(s => q(s).addEventListener('input', calcularComparar));

  // ---------- niveles con apellido ----------
  function pintarNivel(desde) {
    const r = F.REFS[st.nv];
    marcarSeg(q('#nvUnidades'), st.nv);
    q('#nvInfo').innerHTML = `<b>${r.nombre}</b> · ${r.mide}. Referencia: ${r.refTxt}. <b>Factor ${r.factor}</b> (${r.factor === 10 ? 'es potencia' : st.nv === 'dbfs' ? 'amplitud relativa a la escala completa' : 'presión o tensión'}). Lo verás en: ${r.donde.toLowerCase()}.`;
    q('#nvValT').textContent = st.nv === 'dbfs' ? 'Valor (1 = escala completa)' : 'Valor';
    q('#nvValU').textContent = st.nv === 'dbfs' ? '× FS' : r.unidad; q('#nvLvlU').textContent = r.nombre;
    const L = F.nivel(st.nv, st.nvVal);
    if (desde !== 'val') q('#nvVal').value = isFinite(st.nvVal) ? mag(st.nvVal, 4) : '';
    if (desde !== 'lvl') q('#nvLvl').value = isFinite(L) || L === -Infinity ? num(L) : '';
    const v = st.nvVal, refS = mag(r.ref), pasos = [];
    if (isFinite(L)) {
      pasos.push(`Fórmula: ${r.nombre} = ${r.factor} · log (${st.nv === 'dbfs' ? 'valor / escala completa' : 'X / ' + refS + ' ' + r.unidad})`);
      pasos.push(`Sustituimos: ${r.factor} · log (${mag(v)} / ${refS}) = ${r.factor} · log ${mag(v / r.ref)} = ${r.factor} × ${num(Math.log10(v / r.ref), 3)}`);
      pasos.push(`Resultado: ${signo(L)} ${r.nombre}`);
      pasos.push(`Vuelta: X = ${refS} · 10^(${num(L)} / ${r.factor}) = ${mag(v)} ${st.nv === 'dbfs' ? '× FS' : r.unidad}`);
      if (st.nv === 'dbfs' && L > 0) pasos.push('Por encima de 0 dBFS no hay nada: lo que intenta pasar del techo se recorta.');
    }
    if (L === -Infinity) { pasos.length = 0; pasos.push('Un valor de cero da −∞ dB: no hay nada que comparar con la referencia.');
    }
    q('#nvPasos').innerHTML = pasos.map(p => `<li>${esc(p)}</li>`).join('');
    escala.repintar();
  }
  const escala = lienzo(q('#nvEscala'), (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const [a, b] = RANGO[st.nv], y0 = 18, y1 = h - 18, Y = L => y1 - (L - a) / (b - a) * (y1 - y0), xb = 64;
    const g = c.createLinearGradient(0, y1, 0, y0); g.addColorStop(0, '#16324a'); g.addColorStop(1, st.nv === 'dbfs' ? '#5a2430' : '#1b4a5a');
    c.fillStyle = g; c.fillRect(xb, y0, 14, y1 - y0);
    if (st.nv === 'dbfs') { c.fillStyle = '#ff6b6b55'; c.fillRect(xb, y0, 14, Y(0) - y0); }
    c.font = '500 10.5px JetBrains Mono, monospace'; c.textAlign = 'right';
    const paso = (b - a) > 100 ? 20 : 10;
    for (let L = Math.ceil(a / paso) * paso; L <= b; L += paso) { const y = Y(L); c.fillStyle = '#7f8aa3'; c.fillText(signo(L, 0), xb - 8, y + 4); c.fillStyle = '#2c3548'; c.fillRect(xb - 4, y, 4, 1); }
    c.textAlign = 'left'; c.font = '500 11.5px Manrope, sans-serif';
    for (const [L, t] of MARCAS[st.nv]) { if (!t) continue; const y = Y(L); c.fillStyle = '#3a4760'; c.fillRect(xb + 14, y, 16, 1); c.fillStyle = '#b4bfd2'; c.fillText(t, xb + 36, y + 4); }
    const L = F.nivel(st.nv, st.nvVal);
    if (isFinite(L)) {
      const y = Y(Math.max(a, Math.min(b, L)));
      c.fillStyle = '#36e2e8'; c.beginPath(); c.moveTo(xb - 2, y); c.lineTo(xb - 12, y - 6); c.lineTo(xb - 12, y + 6); c.fill();
      c.fillRect(xb, y - 1.5, 30, 3);
      c.font = '700 12px JetBrains Mono, monospace'; c.textAlign = 'right'; c.fillText(signo(L) + ' ' + F.REFS[st.nv].nombre, w - 10, y - 6);
    }
  });
  segmento(q('#nvUnidades'), v => { st.nv = v; st.nvVal = POR_DEFECTO[v]; pintarNivel(); });
  q('#nvVal').addEventListener('input', e => { st.nvVal = leer(e.target.value); pintarNivel('val'); });
  q('#nvLvl').addEventListener('input', e => { const L = leer(e.target.value); st.nvVal = F.valorDeNivel(st.nv, L); pintarNivel('lvl'); });

  // ---------- pasar de una unidad a otra ----------
  const opc = Object.values(F.REFS).map(r => `<option value="${r.id}">${r.nombre}</option>`).join('');
  q('#cbDe').innerHTML = opc; q('#cbA').innerHTML = opc; q('#cbDe').value = 'dbu'; q('#cbA').value = 'dbv';
  const par = (a, b) => [a, b].sort().join('-');
  function cambio() {
    const de = q('#cbDe').value, a = q('#cbA').value, p = par(de, a);
    const ex = q('#cbExtra'), al = q('#cbAl'); ex.hidden = true; al.hidden = true;
    let html = '';
    const nDe = F.REFS[de].nombre, nA = F.REFS[a].nombre, L = st.cbL;
    if (de === a) html = 'Es la misma unidad.';
    else if (p === 'dbu-dbv') { const r = de === 'dbu' ? L + F.DBU_A_DBV : L - F.DBU_A_DBV; html = `${signo(L)} ${nDe} = <b>${signo(r)} ${nA}</b>. Las dos son tensiones con referencia fija: la diferencia siempre es la misma, ${num(-F.DBU_A_DBV)} dB (para el cálculo de cabeza, 2,2).`; }
    else if (p === 'dbm-dbw') { const r = de === 'dbw' ? L + 30 : L - 30; html = `${signo(L)} ${nDe} = <b>${signo(r)} ${nA}</b>. Las dos son potencias: 1 W son 1.000 mW, y ×1.000 en potencia son 30 dB.`; }
    else if (p === 'dbm-dbu') {
      ex.hidden = false; q('#cbExtraT').textContent = 'Impedancia'; q('#cbExtraU').textContent = 'Ω'; if (!q('#cbExtraV').value) q('#cbExtraV').value = '600';
      const Rr = leer(q('#cbExtraV').value), r = de === 'dbu' ? F.dbuADbm(L, Rr) : F.dbmADbu(L, Rr);
      html = isFinite(r) && Rr > 0 ? `Sobre ${num(Rr, 0)} Ω: ${signo(L)} ${nDe} = <b>${signo(r)} ${nA}</b>. dBu es tensión y dBm es potencia: sin conocer la impedancia (P = V² / R) no se pueden pasar de una a otra. Solo coinciden sobre 600 Ω.` : 'Escribe la impedancia de la línea.';
    }
    else if (p === 'dbfs-dbu') {
      al.hidden = false; const A = st.cb.al, r = de === 'dbfs' ? F.dbfsADbu(L, A) : F.dbuADbfs(L, A);
      html = `Con la alineación ${F.ALINEACIONES[A].txt}: ${signo(L)} ${nDe} = <b>${signo(r)} ${nA}</b>. No es una conversión universal: depende de cómo esté calibrado cada equipo.`;
    }
    else if (p === 'sil-spl') { html = `En campo libre, el nivel de intensidad y el de presión sonora salen prácticamente iguales: ${signo(L)} ${nDe} ≈ <b>${signo(L)} ${nA}</b>. Dentro de una sala o muy cerca de la fuente no tiene por qué ser así.`; }
    else if (p === 'spl-swl' || p === 'sil-swl') {
      ex.hidden = false; q('#cbExtraT').textContent = 'Distancia'; q('#cbExtraU').textContent = 'm'; if (!q('#cbExtraV').value || q('#cbExtraV').value === '600') q('#cbExtraV').value = '10';
      const r0 = leer(q('#cbExtraV').value), r = de === 'swl' ? L - 20 * Math.log10(r0) - 11 : L + 20 * Math.log10(r0) + 11;
      html = isFinite(r) && r0 > 0 ? `Solo para una fuente puntual en campo libre, a ${num(r0)} m: ${signo(L)} ${nDe} → <b>${num(r)} ${nA}</b> (L = Lw − 20 · log r − 11). Los dB SWL son lo que emite la fuente; los dB SPL, lo que llega a un punto.` : 'Escribe la distancia.';
    }
    else html = `No se puede pasar de ${nDe} a ${nA}: miden cosas distintas (${F.REFS[de].mide.toLowerCase()} y ${F.REFS[a].mide.toLowerCase()}). Antes de comparar dos niveles hay que ponerlos en la misma magnitud.`;
    q('#cbRes').innerHTML = `<label class="db-f db-cbin"><span>Nivel de partida</span><span class="db-in"><input id="cbL" type="text" inputmode="decimal" value="${num(L)}"><em>${nDe}</em></span></label><p>${html}</p>`;
    q('#cbL').addEventListener('change', e => { const v = leer(e.target.value); if (isFinite(v)) { st.cbL = v; cambio(); } });
  }
  st.cbL = 4;
  q('#cbDe').addEventListener('change', cambio); q('#cbA').addEventListener('change', cambio);
  q('#cbExtraV').addEventListener('input', cambio);
  segmento(q('#cbAl'), v => { st.cb.al = v; cambio(); });

  // ---------- regla de oro ----------
  function oro() {
    const k = st.oro, e = Math.log10(k), aprox = s => { // cuenta de cabeza: suma de saltos
      let n2 = Math.round(Math.log2(k / 10 ** Math.round(e))), n10 = Math.round(e); // descomposición en ×10 y ×2
      if (Math.abs(10 ** n10 * 2 ** n2 - k) > 1e-9) { n10 = 0; n2 = Math.round(Math.log2(k)); }
      return s === 20 ? n10 * 20 + n2 * 6 : n10 * 10 + n2 * 3;
    };
    q('#oro').innerHTML = `<div class="db-oro-k"><small>Factor acumulado</small><b>×${mag(k, 4)}</b></div>
      <div class="db-oro-c"><small>Presión o tensión · factor 20</small><b>${signo(20 * e)} dB</b><span>De cabeza: ${signo(aprox(20), 0)} dB</span></div>
      <div class="db-oro-c"><small>Potencia o intensidad · factor 10</small><b>${signo(10 * e)} dB</b><span>De cabeza: ${signo(aprox(10), 0)} dB</span></div>`;
  }
  q('#oroBtns').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const k = +b.dataset.k; st.oro = k ? Math.min(1e6, Math.max(1e-6, st.oro * k)) : 1; oro(); });

  const ej = montarEjercicios(q('#cvEj'), 'decibelio');
  calcularComparar(); pintarNivel(); cambio(); oro();
  return {parar() {}, desmontar() { regla.destruir(); escala.destruir(); }};
}
