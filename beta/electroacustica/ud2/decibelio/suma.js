/* SoundLab · UD2 · El decibelio y los medidores · Pantalla 02: Suma y resta de niveles (Claude) */
import * as F from './formulas.js';
import {$, $$, esc, lienzo, segmento, marcarSeg, num, signo, leer, cabecera} from './ui-db.js';
import {montarEjercicios} from './ejercicios-ui.js';
import {crearEscucha} from './audio-db.js';

const COL = ['#36e2e8', '#ff9f43', '#a78bfa', '#7ee081'];

export function crearSuma(raiz) {
  raiz.innerHTML = `<section class="lab on db-lab" id="lab-suma">
${cabecera(2, 'Suma y resta de niveles', 'Dos niveles en decibelios no se suman tal cual: 85 dB y 85 dB no son 170 dB. Se suma la energía o, si las señales son coherentes, la presión. Prueba los cuatro casos.', 'suma')}
<div class="panel db-p">
 <div class="db-seg db-modos" id="smModo" role="group" aria-label="Caso">
  <button data-v="nocoh" aria-pressed="true">Fuentes no coherentes</button><button data-v="iguales">Varias fuentes iguales</button><button data-v="coh">Coherentes y contrafase</button><button data-v="fondo">Ruido de fondo</button></div>

 <div class="db-grid2" data-m="nocoh">
  <div class="db-col"><p class="db-factor">Fuentes distintas (dos guitarras, dos máquinas): se suman <b>energías</b>. L = 10 · log (10^(L₁/10) + 10^(L₂/10) + …)</p>
   <div class="db-fuentes" id="ncF"></div>
   <div class="db-row"><button class="btn ghost" id="ncMas">Añadir fuente</button></div>
   <div class="db-big" aria-live="polite"><small>Nivel total</small><b id="ncT"></b><span id="ncCab"></span></div>
   <ol class="db-steps" id="ncP"></ol></div>
  <div class="db-col"><canvas id="ncCv" class="db-cv" style="height:300px" role="img" aria-label="Energía de cada fuente y nivel total"></canvas>
   <p class="db-note">Arriba, la energía de cada fuente en escala lineal: una fuente 10 dB más floja aporta una décima parte. Abajo, los niveles en dB.</p></div>
 </div>

 <div class="db-grid2" data-m="iguales" hidden>
  <div class="db-col"><p class="db-factor">N fuentes iguales y no coherentes: la energía se multiplica por N. <b>L total = L₁ + 10 · log N</b></p>
   <label class="db-sl"><span>Nivel de una</span><input type="range" id="igL" min="40" max="110" step="1" value="85"><b id="igLv"></b></label>
   <label class="db-sl"><span>Número de fuentes</span><input type="range" id="igN" min="1" max="32" step="1" value="2"><b id="igNv"></b></label>
   <div class="db-big" aria-live="polite"><small>Nivel total</small><b id="igT"></b><span id="igS"></span></div></div>
  <div class="db-col"><canvas id="igCv" class="db-cv" style="height:300px" role="img" aria-label="Nivel total según el número de fuentes"></canvas>
   <p class="db-note">2 fuentes: +3 dB · 4 fuentes: +6 dB · 10 fuentes: +10 dB. Para subir 10 dB hacen falta diez fuentes iguales.</p></div>
 </div>

 <div class="db-grid2" data-m="coh" hidden>
  <div class="db-col">
   <div class="db-seg" id="chTipo" role="group" aria-label="Relación entre las señales"><button data-v="fase" aria-pressed="true">Misma señal, en fase</button><button data-v="contra">Misma señal, en contrafase</button><button data-v="nocoh">Señales distintas</button></div>
   <label class="db-sl"><span>Fuente A</span><input type="range" id="chA" min="60" max="110" step="1" value="90"><b id="chAv"></b></label>
   <label class="db-sl"><span>Fuente B</span><input type="range" id="chB" min="60" max="110" step="1" value="90"><b id="chBv"></b></label>
   <label class="db-sl" id="chFw"><span>Desfase</span><input type="range" id="chF" min="0" max="180" step="5" value="0"><b id="chFv"></b></label>
   <div class="db-big" aria-live="polite"><small>Nivel total</small><b id="chT"></b><span id="chS"></span></div>
   <ol class="db-steps" id="chP"></ol></div>
  <div class="db-col"><canvas id="chCv" class="db-cv" style="height:300px" role="img" aria-label="Las dos ondas y su suma"></canvas></div>
 </div>

 <div class="db-grid2" data-m="fondo" hidden>
  <div class="db-col"><p class="db-factor">Medimos con la máquina encendida (máquina + fondo) y apagada (solo fondo). Para saber lo que hace la máquina sola se <b>restan energías</b>. L₁ = 10 · log (10^(L_total/10) − 10^(L_fondo/10))</p>
   <div class="db-pair"><label class="db-f"><span>Con la máquina encendida</span><span class="db-in"><input id="fdT" type="text" inputmode="decimal" value="90"><em>dB</em></span></label>
    <label class="db-f"><span>Con la máquina apagada</span><span class="db-in"><input id="fdF" type="text" inputmode="decimal" value="85"><em>dB</em></span></label></div>
   <div class="db-big" aria-live="polite"><small>La máquina sola</small><b id="fdR"></b><span id="fdS"></span></div>
   <p class="db-alerta" id="fdA" hidden></p>
   <ol class="db-steps" id="fdP"></ol></div>
  <div class="db-col" style="align-items:center">
   <div class="db-seg" id="fdMaq" role="group" aria-label="Máquina"><button data-v="on" aria-pressed="true">Máquina encendida</button><button data-v="off">Máquina apagada</button></div>
   <div class="db-sonometro"><small>SONÓMETRO</small><div class="lcd" id="fdLcd">90,0</div><small id="fdLcdT">dB · máquina + fondo</small></div>
   <canvas id="fdCv" class="db-cv" style="height:130px" role="img" aria-label="Energía del fondo y de la máquina"></canvas></div>
 </div>

 <div class="db-escucha"><b>Escúchalo</b><span class="db-sub">Ruido rosa. Empieza con el volumen bajo; mejor con auriculares.</span>
  <button class="btn" data-esc="una" aria-pressed="false">Una fuente</button><button class="btn" data-esc="distintas" aria-pressed="false">Dos fuentes distintas · +3 dB</button><button class="btn" data-esc="misma" aria-pressed="false">La misma señal dos veces · +6 dB</button><button class="btn ghost" data-esc="stop">Parar</button></div>
</div>

<div class="panel db-p"><div class="db-ph"><h3>Ejercicios</h3></div><div id="smEj"></div></div>
<details class="how"><summary>Hipótesis y límites</summary><p>Fuentes no coherentes: señales independientes, cuya energía media se suma. Coherentes: la misma señal, con el desfase indicado en todas las frecuencias; en un caso real el desfase cambia con la frecuencia y con la posición, y la contrafase nunca cancela del todo. En la resta de ruido de fondo se supone que el fondo no cambia entre las dos medidas. En la escucha, las dos fuentes distintas son dos ruidos rosas independientes con el mismo nivel RMS; la mezcla no se normaliza, para que se oiga la diferencia.</p></details>
</section>`;
  const R = raiz.firstElementChild, q = s => $(R, s);
  const st = {modo: 'nocoh', fuentes: [85, 85], ig: {L: 85, N: 2}, ch: {tipo: 'fase', A: 90, B: 90, f: 0}, maq: 'on'};

  segmento(q('#smModo'), v => { st.modo = v; $$(R, '[data-m]').forEach(e => { e.hidden = e.dataset.m !== v; }); pintar(); });

  // ---------- A: no coherentes ----------
  function filas() {
    q('#ncF').innerHTML = st.fuentes.map((L, i) => `<div class="db-fuente"><span style="color:${COL[i]};font-weight:700">Fuente ${i + 1}</span><input type="range" min="40" max="110" step="1" value="${L}" data-i="${i}" aria-label="Nivel de la fuente ${i + 1}"><b>${num(L, 0)} dB</b>${st.fuentes.length > 2 ? `<button class="db-x" data-q="${i}" aria-label="Quitar la fuente ${i + 1}">×</button>` : '<span></span>'}</div>`).join('');
    q('#ncMas').hidden = st.fuentes.length >= 4;
  }
  q('#ncF').addEventListener('input', e => { const i = +e.target.dataset.i; if (isNaN(i)) return; st.fuentes[i] = +e.target.value; e.target.nextElementSibling.textContent = st.fuentes[i] + ' dB'; nocoh(); });
  q('#ncF').addEventListener('click', e => { const b = e.target.closest('[data-q]'); if (!b) return; st.fuentes.splice(+b.dataset.q, 1); filas(); nocoh(); });
  q('#ncMas').addEventListener('click', () => { st.fuentes.push(80); filas(); nocoh(); });
  function nocoh() {
    const t = F.sumaNoCoherente(st.fuentes);
    q('#ncT').textContent = num(t) + ' dB';
    if (st.fuentes.length === 2) {
      const [a, b] = [...st.fuentes].sort((x, y) => y - x), d = a - b, fila = F.TABLA_CABEZA.find(x => x[0] === d);
      q('#ncCab').textContent = fila ? `De cabeza: se diferencian ${d} dB → ${a} + ${num(fila[1], 1)} = ${num(a + fila[1], 1)} dB` : `Se diferencian ${d} dB: al mayor se le suman ${num(F.incrementoExacto(d))} dB.`;
    } else q('#ncCab').textContent = `${st.fuentes.length} fuentes: la fórmula las suma todas a la vez.`;
    q('#ncP').innerHTML = [`Energías: ${st.fuentes.map(L => '10^' + num(L / 10, 1)).join(' + ')}`, `Total = 10 · log (suma) = ${num(t)} dB`, `No son ${st.fuentes.reduce((s, L) => s + L, 0)} dB: los decibelios no se suman directamente.`].map(x => `<li>${esc(x)}</li>`).join('');
    cvNc.repintar();
  }
  const cvNc = lienzo(q('#ncCv'), (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const e = st.fuentes.map(F.energia), tot = e.reduce((s, x) => s + x, 0), x0 = 20, x1 = w - 20;
    c.font = '700 10.5px JetBrains Mono, monospace'; c.fillStyle = '#a1acc3'; c.textAlign = 'left'; c.fillText('ENERGÍA (LINEAL)', x0, 22);
    let x = x0; e.forEach((v, i) => { const ww = v / tot * (x1 - x0); c.fillStyle = COL[i]; c.globalAlpha = .85; c.fillRect(x, 34, Math.max(1, ww - 2), 46); c.globalAlpha = 1;
      if (ww > 40) { c.fillStyle = '#0b1a24'; c.fillText(num(v / tot * 100, 0) + ' %', x + 6, 62); } x += ww; });
    const Lmin = Math.min(...st.fuentes) - 10, Lmax = Math.max(F.sumaNoCoherente(st.fuentes), ...st.fuentes) + 6, X = L => x0 + (L - Lmin) / (Lmax - Lmin) * (x1 - x0), y = 190;
    c.fillStyle = '#a1acc3'; c.fillText('NIVELES (dB)', x0, 130);
    c.strokeStyle = '#2c3548'; c.lineWidth = 2; c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); c.stroke();
    c.textAlign = 'center'; c.font = '500 10px JetBrains Mono, monospace';
    for (let L = Math.ceil(Lmin / 5) * 5; L <= Lmax; L += 5) { c.fillStyle = '#7f8aa3'; c.fillText(L, X(L), y + 18); c.fillStyle = '#3a4760'; c.fillRect(X(L), y - 4, 1, 8); }
    st.fuentes.forEach((L, i) => { c.fillStyle = COL[i]; c.beginPath(); c.arc(X(L), y - 18 - i * 14, 5, 0, 7); c.fill(); c.fillRect(X(L) - .5, y - 18 - i * 14, 1, 18 + i * 14); });
    const t = F.sumaNoCoherente(st.fuentes); c.fillStyle = '#f1f3fc'; c.fillRect(X(t) - 1, y - 90, 2, 90);
    c.font = '700 12px JetBrains Mono, monospace'; c.fillText('Total ' + num(t) + ' dB', Math.min(x1 - 50, Math.max(x0 + 50, X(t))), y - 98);
    c.strokeStyle = '#ff9f9f88'; c.setLineDash([3, 4]); const ing = st.fuentes.reduce((s, L) => s + L, 0);
    c.fillStyle = '#ff9f9f'; c.textAlign = 'right'; c.font = '600 11px Manrope, sans-serif'; c.fillText(`Suma «a lo bruto»: ${ing} dB (fuera de escala, y es un error)`, x1, h - 14); c.setLineDash([]);
  });

  // ---------- B: iguales ----------
  function iguales() {
    const {L, N} = st.ig, t = F.sumaIguales(L, N);
    q('#igLv').textContent = L + ' dB'; q('#igNv').textContent = N + (N === 1 ? ' fuente' : ' fuentes');
    q('#igT').textContent = num(t) + ' dB'; q('#igS').textContent = `${L} + 10 · log ${N} = ${L} + ${num(10 * Math.log10(N))} dB`;
    cvIg.repintar();
  }
  const cvIg = lienzo(q('#igCv'), (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const x0 = 46, x1 = w - 16, y0 = 20, y1 = h - 34, X = n => x0 + Math.log2(n) / 5 * (x1 - x0), Y = d => y1 - d / 16 * (y1 - y0);
    c.font = '500 10px JetBrains Mono, monospace'; c.fillStyle = '#7f8aa3'; c.textAlign = 'right';
    for (let d = 0; d <= 15; d += 3) { c.fillText('+' + d + ' dB', x0 - 6, Y(d) + 3); c.fillStyle = '#1f2838'; c.fillRect(x0, Y(d), x1 - x0, 1); c.fillStyle = '#7f8aa3'; }
    c.textAlign = 'center'; [1, 2, 4, 8, 10, 16, 32].forEach(n => { c.fillText(n, X(n), y1 + 16); });
    c.fillText('número de fuentes', (x0 + x1) / 2, h - 4);
    c.strokeStyle = '#36e2e8'; c.lineWidth = 2; c.beginPath(); for (let n = 1; n <= 32; n += .25) { const x = X(n), y = Y(10 * Math.log10(n)); n === 1 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke();
    [[2, 3], [4, 6], [10, 10]].forEach(([n, d]) => { c.fillStyle = '#7f8aa3'; c.beginPath(); c.arc(X(n), Y(d), 3.5, 0, 7); c.fill(); });
    const n = st.ig.N, d = 10 * Math.log10(n); c.fillStyle = '#f1f3fc'; c.beginPath(); c.arc(X(n), Y(d), 7, 0, 7); c.fill();
    c.font = '700 12px JetBrains Mono, monospace'; c.textAlign = X(n) > w - 90 ? 'right' : 'left'; c.fillText(signo(d) + ' dB', X(n) + (X(n) > w - 90 ? -12 : 12), Y(d) - 8);
  });
  q('#igL').addEventListener('input', e => { st.ig.L = +e.target.value; iguales(); });
  q('#igN').addEventListener('input', e => { st.ig.N = +e.target.value; iguales(); });

  // ---------- C: coherentes ----------
  function coh() {
    const {tipo, A, B} = st.ch; q('#chAv').textContent = A + ' dB'; q('#chBv').textContent = B + ' dB';
    q('#chFw').hidden = tipo === 'nocoh';
    if (tipo === 'fase' && st.ch.f === 180) st.ch.f = 0; if (tipo === 'contra') st.ch.f = 180;
    q('#chF').value = st.ch.f; q('#chFv').textContent = st.ch.f + '°';
    let t, pasos;
    if (tipo === 'nocoh') { t = F.sumaNoCoherente([A, B]); pasos = ['Señales distintas: se suman energías (factor 10).', `L = 10 · log (10^${num(A / 10, 1)} + 10^${num(B / 10, 1)}) = ${num(t)} dB`]; }
    else { t = F.sumaCoherente(A, B, st.ch.f); pasos = ['Misma señal: se suman presiones, teniendo en cuenta el desfase.', st.ch.f === 0 ? `En fase: L = 20 · log (10^${num(A / 20, 2)} + 10^${num(B / 20, 2)}) = ${num(t)} dB` : st.ch.f === 180 ? (A === B ? 'En contrafase y con el mismo nivel: cada subida de una coincide con una bajada de la otra. Cancelación ideal.' : `En contrafase: se restan presiones → ${num(t)} dB`) : `Con ${st.ch.f}° de desfase la suma queda entre los dos extremos: ${num(t)} dB`]; }
    q('#chT').textContent = isFinite(t) ? num(t) + ' dB' : 'Cancelación';
    const ref = Math.max(A, B);
    q('#chS').textContent = isFinite(t) ? `${signo(t - ref)} dB respecto a la más fuerte` : 'En la práctica nunca es perfecta: queda un nivel muy bajo.';
    q('#chP').innerHTML = pasos.map(x => `<li>${esc(x)}</li>`).join('');
    cvCh.repintar();
  }
  let ruido = null;
  const cvCh = lienzo(q('#chCv'), (c, w, h) => {
    c.clearRect(0, 0, w, h);
    if (!ruido) { ruido = [[], []]; let s1 = 3, s2 = 11; const r = s => () => { s = (s * 16807) % 2147483647; return s / 2147483647 * 2 - 1; }; const r1 = r(s1), r2 = r(s2); let a = 0, b = 0, a2 = 0, b2 = 0;
      for (let i = 0; i < 600; i++) { a = .9 * a + .3 * r1(); b = .9 * b + .3 * r2(); a2 = .7 * a2 + .3 * a; b2 = .7 * b2 + .3 * b; ruido[0].push(a2 * 3); ruido[1].push(b2 * 3); } }
    const {tipo, A, B} = st.ch, pa = 10 ** ((A - 110) / 20), pb = 10 ** ((B - 110) / 20), f = st.ch.f * Math.PI / 180, n = 600;
    const sa = i => tipo === 'nocoh' ? pa * ruido[0][i] : pa * Math.sin(i / n * 6 * Math.PI);
    const sb = i => tipo === 'nocoh' ? pb * ruido[1][i] : pb * Math.sin(i / n * 6 * Math.PI - f);
    const filas = [['Fuente A', sa, '#36e2e8'], ['Fuente B', sb, '#ff9f43'], ['Suma', i => sa(i) + sb(i), '#f1f3fc']], hh = (h - 20) / 3, amp = tipo === 'nocoh' ? 2.2 * (pa + pb) : (pa + pb), esc2 = hh * 0.42 / amp;
    filas.forEach(([t, fn, col], k) => {
      const yc = 10 + hh * k + hh / 2; c.fillStyle = '#1f2838'; c.fillRect(14, yc, w - 28, 1);
      c.fillStyle = '#a1acc3'; c.font = '700 10.5px JetBrains Mono, monospace'; c.textAlign = 'left'; c.fillText(t.toUpperCase(), 16, 10 + hh * k + 14);
      c.strokeStyle = col; c.lineWidth = k === 2 ? 2.2 : 1.6; c.beginPath();
      for (let i = 0; i < n; i++) { const x = 14 + i / (n - 1) * (w - 28), y = yc - fn(i) * esc2; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
    });
  });
  segmento(q('#chTipo'), v => { st.ch.tipo = v; if (v === 'fase') st.ch.f = 0; coh(); });
  q('#chA').addEventListener('input', e => { st.ch.A = +e.target.value; coh(); });
  q('#chB').addEventListener('input', e => { st.ch.B = +e.target.value; coh(); });
  q('#chF').addEventListener('input', e => { st.ch.f = +e.target.value; st.ch.tipo = st.ch.f === 180 ? 'contra' : 'fase'; marcarSeg(q('#chTipo'), st.ch.tipo); coh(); });

  // ---------- D: ruido de fondo ----------
  function fondo() {
    const t = leer(q('#fdT').value), f = leer(q('#fdF').value), r = F.restaFondo(t, f), al = q('#fdA');
    al.hidden = true; let pasos = [];
    if (r.ok) {
      q('#fdR').textContent = num(r.valor) + ' dB';
      q('#fdS').textContent = `No son ${num(r.diferencia)} dB: la máquina sola hace ${num(r.valor)} dB.`;
      pasos = [`10^(${num(t)} / 10) − 10^(${num(f)} / 10)`, `L₁ = 10 · log (esa diferencia) = ${num(r.valor)} dB`];
      if (r.sensible) { al.hidden = false; al.textContent = `Solo ${num(r.diferencia)} dB de diferencia: un pequeño error en cualquiera de las dos medidas cambia mucho el resultado.`; }
    } else {
      q('#fdR').textContent = '—'; q('#fdS').textContent = '';
      al.hidden = false; al.textContent = r.motivo === 'incompatible' ? 'Con la máquina apagada no puede haber más nivel que con ella encendida: los datos no encajan con el modelo (revisa las medidas).' : r.motivo === 'iguales' ? 'Los dos niveles coinciden: la máquina no añade nada que se pueda medir.' : 'Escribe los dos niveles.';
    }
    q('#fdP').innerHTML = pasos.map(x => `<li>${esc(x)}</li>`).join('');
    const on = st.maq === 'on'; q('#fdLcd').textContent = isFinite(on ? t : f) ? (on ? t : f).toFixed(1).replace('.', ',') : '—';
    q('#fdLcdT').textContent = on ? 'dB · máquina + fondo' : 'dB · solo fondo';
    cvFd.repintar();
  }
  const cvFd = lienzo(q('#fdCv'), (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const t = leer(q('#fdT').value), f = leer(q('#fdF').value), r = F.restaFondo(t, f);
    if (!r.ok) return;
    const et = F.energia(t), ef = F.energia(f), x0 = 14, x1 = w - 14, ww = x1 - x0;
    c.font = '700 10.5px JetBrains Mono, monospace'; c.fillStyle = '#a1acc3'; c.textAlign = 'left'; c.fillText('ENERGÍA CON LA MÁQUINA ENCENDIDA', x0, 20);
    c.fillStyle = '#7f8aa3'; c.fillRect(x0, 32, ef / et * ww, 40); c.fillStyle = '#36e2e8'; c.fillRect(x0 + ef / et * ww, 32, (1 - ef / et) * ww, 40);
    c.fillStyle = '#0b1a24'; c.font = '700 11px Manrope, sans-serif';
    if (ef / et * ww > 60) c.fillText('fondo', x0 + 6, 57);
    if ((1 - ef / et) * ww > 60) c.fillText('máquina', x0 + ef / et * ww + 6, 57);
    c.fillStyle = '#a1acc3'; c.font = '500 11px Manrope, sans-serif'; c.fillText(`La máquina aporta el ${num((1 - ef / et) * 100, 0)} % de la energía.`, x0, 96);
  });
  ['#fdT', '#fdF'].forEach(s => q(s).addEventListener('input', fondo));
  segmento(q('#fdMaq'), v => { st.maq = v; fondo(); });

  // ---------- escucha ----------
  const esc_ = crearEscucha();
  q('.db-escucha').addEventListener('click', e => {
    const b = e.target.closest('[data-esc]'); if (!b) return;
    if (b.dataset.esc === 'stop') esc_.parar(); else esc_.tocar(b.dataset.esc);
    $$(R, '[data-esc]').forEach(x => { if (x.dataset.esc !== 'stop') x.setAttribute('aria-pressed', String(x === b && b.dataset.esc !== 'stop')); });
  });

  function pintar() { if (st.modo === 'nocoh') nocoh(); else if (st.modo === 'iguales') iguales(); else if (st.modo === 'coh') coh(); else fondo(); }
  montarEjercicios(q('#smEj'), 'suma');
  filas(); nocoh();
  return {parar() { esc_.parar(); }, desmontar() { esc_.parar(); [cvNc, cvIg, cvCh, cvFd].forEach(x => x.destruir()); }};
}
