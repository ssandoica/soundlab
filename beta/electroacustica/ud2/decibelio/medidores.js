/* SoundLab · UD2 · El decibelio y los medidores · Pantalla 03: Medidores (Claude).
   Una estación de medida: la misma señal entra a la vez en un vúmetro, un picómetro (BBC o EBU) y un medidor
   digital. El motor de medida y las señales están en medidor-motor.js (provisional; lo sustituye GPT). */
import * as F from './formulas.js';
import {$, $$, esc, lienzo, segmento, marcarSeg, num, signo, mag, cabecera} from './ui-db.js';
import {montarEjercicios} from './ejercicios-ui.js';
import {contexto} from './audio-db.js';
import {crearEstacion, crearFuente} from './medidor-motor.js';

const V0 = 0.775, R2 = Math.SQRT2;
const vPicoDeDbu = dbu => V0 * R2 * Math.pow(10, dbu / 20);           // pico de un seno de ese nivel
const vFondoEscala = al => vPicoDeDbu(F.dbfsADbu(0, al));              // tensión de pico que corresponde a 0 dBFS

export function crearMedidores(raiz) {
  raiz.innerHTML = `<section class="lab on db-lab" id="lab-medidores">
${cabecera(3, 'Medidores', 'Cada medidor tiene su escala y su cero, y unos enseñan la media y otros los picos. Aquí la misma señal entra a la vez en todos: mira qué marca cada uno y tradúcelo a dBu.', 'medidores')}
<div class="panel db-p">
 <div class="db-estacion">
  <div class="db-gen">
   <div class="db-row"><button class="sn-play db-playb btn primary" id="mdPlay" aria-pressed="false">▶ Reproducir</button><button class="btn ghost" id="mdStop">■ Parar</button></div>
   <label class="db-f"><span>Señal</span></label>
   <div class="db-seg" id="mdSen" role="group" aria-label="Señal"><button data-v="tono" aria-pressed="true">Tono 1 kHz</button><button data-v="rafagas">Ráfagas de tono</button><button data-v="bateria">Batería</button><button data-v="ruido">Ruido rosa</button><button data-v="voz">Voz</button></div>
   <div class="db-seg" id="mdRaf" role="group" aria-label="Duración de la ráfaga" hidden><button data-v="5">5 ms</button><button data-v="10" aria-pressed="true">10 ms</button><button data-v="50">50 ms</button><button data-v="300">300 ms</button></div>
   <label class="db-sl" style="grid-template-columns:1fr"><span>Nivel de entrada: <b id="mdNv"></b></span><input type="range" id="mdN" min="-20" max="24" step="1" value="4"></label>
   <p class="db-note">Es el nivel del tono. Las demás señales entran con los mismos picos que ese tono.</p>
   <label class="db-f"><span>Alineación del medidor digital</span></label>
   <div class="db-seg" id="mdAl" role="group" aria-label="Alineación">${Object.values(F.ALINEACIONES).map(a => `<button data-v="${a.id}" aria-pressed="${a.id === 'ebu'}">${a.txt}</button>`).join('')}</div>
   <label class="db-f"><span>Picómetro</span></label>
   <div class="db-seg" id="mdPpm" role="group" aria-label="Tipo de picómetro"><button data-v="bbc" aria-pressed="true">PPM británico (BBC)</button><button data-v="ebu">PPM europeo (EBU)</button></div>
   <label class="db-sl" style="grid-template-columns:auto 1fr"><span>Volumen de escucha</span><input type="range" id="mdVol" min="0" max="1" step="0.05" value="0.3"></label>
   <p class="db-note">El volumen de escucha no cambia lo que miden los medidores.</p>
  </div>
  <div class="db-medidores">
   <div class="db-med"><h4>Vúmetro <small>media</small></h4><canvas id="mdVu" role="img" aria-label="Vúmetro"></canvas><div class="lee" id="mdVuL"></div></div>
   <div class="db-med"><h4><span id="mdPpmT">PPM BBC</span> <small>cuasipico</small></h4><canvas id="mdPp" role="img" aria-label="Picómetro"></canvas><div class="lee" id="mdPpL"></div></div>
   <div class="db-med"><h4>Digital <small>pico de muestra</small></h4><canvas id="mdFs" role="img" aria-label="Medidor digital en dBFS"></canvas><div class="lee" id="mdFsL"></div></div>
   <div class="db-med db-osc"><h4>Osciloscopio <small>la misma señal, en voltios</small></h4><canvas id="mdOsc" role="img" aria-label="Forma de onda de la señal"></canvas></div>
  </div>
 </div>
 <table class="db-tabla"><thead><tr><th>Medidor</th><th>Qué mide</th><th>Marca</th><th>Su cero</th><th>En dBu</th></tr></thead><tbody id="mdTab"></tbody></table>
 <p class="db-note" id="mdNota"></p>
</div>

<div class="panel db-p">
 <div class="db-ph"><h3>El método para leer cualquier medidor</h3></div>
 <ol class="db-pasos4">
  <li><i>1</i><b>Identifica la escala</b>VU, PPM, dBFS, dBu, dBV, dBm, LED…</li>
  <li><i>2</i><b>Averigua su cero</b>0 VU = +4 dBu · BBC 4 = 0 dBu · EBU TEST = 0 dBu · −18 dBFS = 0 dBu</li>
  <li><i>3</i><b>Traduce</b>nivel = lectura + valor del cero (BBC: (marca − 4) × 4)</li>
  <li><i>4</i><b>Piensa en la balística</b>si enseña la media, los picos van bastante más arriba</li>
 </ol>
</div>

<div class="panel db-p">
 <div class="db-ph"><h3>El sonómetro</h3><span class="db-sub">Mide el nivel de presión sonora en el aire (dB SPL).</span></div>
 <div class="db-grid2">
  <div class="db-col">
   <p class="db-factor">Antes y después de medir se calibra con un tono de <b>94 dB SPL a 1 kHz</b> (1 Pa). Si no marca 94, se ajusta. Pon el calibrador y corrige el ajuste hasta que marque 94,0.</p>
   <div class="db-row"><button class="btn" id="snCal" aria-pressed="false">Poner el calibrador</button><button class="btn ghost" data-aj="-0.1">Ajuste −0,1</button><button class="btn ghost" data-aj="0.1">Ajuste +0,1</button><button class="btn ghost" id="snOtro">Otro sonómetro</button></div>
   <p class="db-note" id="snEst" aria-live="polite"></p>
   <p class="db-note">Ponderaciones: A (dBA) imita el oído a niveles bajos y medios y recorta mucho los graves; C (dBC) es casi plana, para niveles altos; Z (dBZ) no pondera. En el tiempo: Fast 125 ms y Slow 1 s.</p>
  </div>
  <div class="db-col" style="align-items:center"><div class="db-sonometro"><small>SONÓMETRO · dB SPL</small><div class="lcd" id="snLcd">—</div><small id="snSub">sin señal</small></div></div>
 </div>
</div>

<div class="panel db-p"><div class="db-ph"><h3>Ejercicios</h3></div><div id="mdEj"></div></div>
<details class="how"><summary>Hipótesis y límites</summary><p>Son simulaciones didácticas, no medidores certificados. Su balística está contrastada con la definición del vúmetro de la AES y con EBU Tech 3205 para el picómetro. El vúmetro sigue la media rectificada y está calibrado con un seno; el picómetro sigue los picos, sube muy deprisa y cae despacio; el digital mide el pico de las muestras (no el «true peak» entre muestras). 0 dBFS es el máximo de la escala digital; el indicador CLIP se enciende cuando la señal intenta pasar de ahí y se recorta. La señal interna se expresa en voltios y el medidor digital la traduce con la alineación elegida. La tabla de equivalencias vale para un tono estable: con batería, ráfagas o ruido cada medidor marca otra cosa por su balística, aunque la entrada sea la misma. El sonómetro de esta página no usa el micrófono del ordenador: sin una calibración acústica no se puede medir SPL real.</p></details>
</section>`;
  const R = raiz.firstElementChild, q = s => $(R, s);
  const st = {sen: 'tono', raf: 10, dbu: 4, al: 'ebu', ppm: 'bbc', vol: 0.3, lect: null, sonando: false};
  let ctx = null, est = null, fuente = null, nivel = null, escucha = null, raf = 0, tAnt = 0;
  const HIST = 180, hist = [];

  // ---------- audio ----------
  let gen = 0;
  async function arrancar() {
    ctx = contexto(); parar(true); const mia = ++gen;
    if (!est) { est = crearEstacion(ctx); est.setFondoEscala(vFondoEscala(st.al)); nivel = ctx.createGain(); escucha = ctx.createGain(); nivel.connect(est.entrada); nivel.connect(escucha); escucha.connect(ctx.destination); }
    escucha.gain.value = 0;
    q('#mdPlay').textContent = '… Cargando';
    let f;
    try { f = await crearFuente(ctx, st.sen, {ms: st.raf}); } catch (e) { console.error(e); if (mia === gen) { q('#mdNota').textContent = 'No se ha podido cargar esta señal.'; pintarPlay(); } return; }
    if (mia !== gen || !R.isConnected) { f.parar(); return; }          // se pulsó Parar u otra señal mientras se cargaba
    fuente = f; fuente.salida.connect(nivel); aplicarNivel(); est.reiniciar();
    escucha.gain.setTargetAtTime(volumenEscucha(), ctx.currentTime, 0.03);
    st.sonando = true; pintarPlay();
  }
  function parar(silencioso) {
    if (!silencioso) gen++;
    if (fuente) { const f = fuente; fuente = null; if (escucha) escucha.gain.setTargetAtTime(0, ctx.currentTime, 0.02); setTimeout(() => f.parar(), 120); }
    st.sonando = false; if (!silencioso) pintarPlay();
  }
  const volumenEscucha = () => st.vol * 0.4 / vFondoEscala('ebu');                    // los voltios internos, a una escala cómoda de escuchar
  function aplicarNivel() { if (nivel) nivel.gain.setTargetAtTime(vPicoDeDbu(st.dbu), ctx.currentTime, 0.01); }
  function pintarPlay() { const b = q('#mdPlay'); b.setAttribute('aria-pressed', String(st.sonando)); b.textContent = st.sonando ? '■ Sonando' : '▶ Reproducir'; }

  q('#mdPlay').addEventListener('click', arrancar);
  q('#mdStop').addEventListener('click', () => parar());
  segmento(q('#mdSen'), v => { st.sen = v; q('#mdRaf').hidden = v !== 'rafagas'; if (st.sonando) arrancar(); });
  segmento(q('#mdRaf'), v => { st.raf = +v; if (st.sonando) arrancar(); });
  q('#mdN').addEventListener('input', e => { st.dbu = +e.target.value; q('#mdNv').textContent = signo(st.dbu, 0) + ' dBu'; aplicarNivel(); });
  segmento(q('#mdAl'), v => { st.al = v; if (est) est.setFondoEscala(vFondoEscala(v)); });
  segmento(q('#mdPpm'), v => { st.ppm = v; q('#mdPpmT').textContent = v === 'bbc' ? 'PPM BBC' : 'PPM EBU'; });
  q('#mdVol').addEventListener('input', e => { st.vol = +e.target.value; if (escucha && st.sonando) escucha.gain.setTargetAtTime(volumenEscucha(), ctx.currentTime, 0.03); });

  // ---------- dibujo de los medidores ----------
  const arco = (c, w, h, marcas, frac, zonaRoja, etiqueta) => {
    const cx = w / 2, cy = h * 0.92, r = Math.min(w * 0.46, h * 0.8), a0 = -Math.PI * 0.78, a1 = -Math.PI * 0.22, A = f => a0 + (a1 - a0) * Math.max(-0.02, Math.min(1.04, f));
    c.fillStyle = '#e9e2cc'; c.beginPath(); c.roundRect(4, 4, w - 8, h - 8, 10); c.fill();           // esfera clara, como un medidor de aguja
    c.lineWidth = 3; c.strokeStyle = '#222'; c.beginPath(); c.arc(cx, cy, r, a0, A(zonaRoja)); c.stroke();
    c.strokeStyle = '#c0392b'; c.beginPath(); c.arc(cx, cy, r, A(zonaRoja), a1); c.stroke();
    c.font = '600 10px JetBrains Mono, monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const [f, t, roja] of marcas) { const a = A(f); c.strokeStyle = roja ? '#c0392b' : '#222'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); c.lineTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8)); c.stroke();
      if (t) { c.fillStyle = roja ? '#c0392b' : '#222'; c.fillText(t, cx + Math.cos(a) * (r + 11), cy + Math.sin(a) * (r + 11)); } }
    c.fillStyle = '#444'; c.font = '700 12px Manrope, sans-serif'; c.fillText(etiqueta, cx, cy - r * 0.42);
    const a = A(frac); c.strokeStyle = '#111'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2)); c.stroke();
    c.fillStyle = '#111'; c.beginPath(); c.arc(cx, cy, 5, 0, 7); c.fill(); c.textBaseline = 'alphabetic';
  };
  const VU_MAX = Math.pow(10, 3 / 20), fVu = vu => Math.pow(10, vu / 20) / VU_MAX;
  const cvVu = lienzo(q('#mdVu'), (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const marcas = [-20, -10, -7, -5, -3, -2, -1, 0, 1, 2, 3].map(v => [fVu(v), (v === -2 || v === 2 || v === -1 || v === 1) && w < 240 ? '' : (v > 0 ? '+' : '') + v, v > 0]);
    const vu = st.lect ? st.lect.vuDbu - 4 : -40;
    arco(c, w, h, marcas, isFinite(vu) ? fVu(vu) : 0, fVu(0), 'VU');
  });
  const fPpm = dbu => (dbu + 12) / 24;                                          // escala de −12 a +12 dBu (BBC 1 a 7)
  const cvPp = lienzo(q('#mdPp'), (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const m = st.ppm === 'bbc'
      ? [1, 2, 3, 4, 5, 6, 7].map(k => [fPpm((k - 4) * 4), String(k), k > 6])
      : [-12, -8, -4, 0, 4, 8, 12].map(v => [fPpm(v), v === 0 ? 'TEST' : (v > 0 ? '+' : '') + v, v > 9]);
    const d = st.lect ? st.lect.ppmDbu : -40;
    arco(c, w, h, m, isFinite(d) ? fPpm(d) : -0.05, st.ppm === 'bbc' ? fPpm(8) : fPpm(9), st.ppm === 'bbc' ? 'PPM' : 'dB');
  });
  const cvFs = lienzo(q('#mdFs'), (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const y0 = 22, y1 = h - 10, Y = d => y0 + (Math.min(0, Math.max(-60, d)) / -60) * (y1 - y0), xb = w / 2 - 14;
    const l = st.lect, fs = l ? Math.min(0, 20 * Math.log10(Math.max(1e-9, l.picoV) / vFondoEscala(st.al))) : -100, mx = l ? Math.min(0, 20 * Math.log10(Math.max(1e-9, l.picoMaxV) / vFondoEscala(st.al))) : -100;
    c.fillStyle = '#0b1018'; c.fillRect(xb, y0, 28, y1 - y0);
    for (let d = -60; d < 0; d += 1.5) { const ya = Y(d + 1.5), yb = Y(d), on = fs >= d; c.fillStyle = on ? (d >= -6 ? '#ff5d5d' : d >= -18 ? '#ffd166' : '#36e2e8') : '#1b2433'; c.fillRect(xb + 3, ya + 1, 22, yb - ya - 2); }
    if (mx > -60) { c.fillStyle = '#fff'; c.fillRect(xb, Y(mx) - 1, 28, 2); }
    c.font = '500 10px JetBrains Mono, monospace'; c.fillStyle = '#7f8aa3'; c.textAlign = 'right';
    [0, -6, -12, -18, -20, -30, -40, -60].forEach(d => { if (d === -20 && st.al === 'ebu') return; if (d === -18 && st.al !== 'ebu') return; c.fillText(d, xb - 6, Y(d) + 3); });
    c.textAlign = 'left'; c.fillStyle = '#a1acc3'; c.fillText(st.al === 'ebu' ? '← 0 dBu' : '← +4 dBu', xb + 34, Y(F.ALINEACIONES[st.al].dbfs) + 3);
    c.fillStyle = l && l.clip ? '#ff3b3b' : '#3a1a1a'; c.beginPath(); c.roundRect(xb - 2, 2, 32, 14, 4); c.fill();
    c.fillStyle = l && l.clip ? '#fff' : '#7a4a4a'; c.font = '700 9.5px JetBrains Mono, monospace'; c.textAlign = 'center'; c.fillText('CLIP', xb + 14, 12);
  });
  const cvOsc = lienzo(q('#mdOsc'), (c, w, h) => {
    c.clearRect(0, 0, w, h);
    const vfs = vFondoEscala(st.al), Y = v => h / 2 - v / vfs * (h / 2 - 6);
    c.fillStyle = '#1f2838'; c.fillRect(0, h / 2, w, 1);
    c.fillStyle = '#ff5d5d33'; c.fillRect(0, 0, w, 6); c.fillRect(0, h - 6, w, 6);
    c.fillStyle = '#7f8aa3'; c.font = '500 10px JetBrains Mono, monospace'; c.textAlign = 'left'; c.fillText(`±${mag(vfs)} V = 0 dBFS`, 6, 18);
    if (!est || !st.sonando) return;
    c.strokeStyle = '#36e2e8'; c.lineWidth = 1.6;
    if (st.sen === 'tono') {
      const b = est.buffer, n = Math.min(b.length, 480); c.beginPath();
      for (let i = 0; i < n; i++) { const x = i / (n - 1) * w, y = Y(b[i]); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
    } else {                                              // golpes y ráfagas: envolvente de picos de los últimos 3 s
      c.fillStyle = '#36e2e855'; c.beginPath(); const n = hist.length;
      hist.forEach((v, i) => { const x = i / (HIST - 1) * w; c.rect(x, Y(v), Math.max(1, w / HIST), Y(-v) - Y(v)); }); c.fill();
      c.fillStyle = '#7f8aa3'; c.textAlign = 'right'; c.fillText('picos de los últimos 3 s', w - 6, 18);
    }
  });

  // ---------- lecturas ----------
  function tabla() {
    if (!st.lect) { q('#mdVuL').innerHTML = q('#mdPpL').innerHTML = q('#mdFsL').innerHTML = '—'; }
    const l = st.lect, vu = l ? l.vuDbu - 4 : NaN, pp = l ? l.ppmDbu : NaN, vfs = vFondoEscala(st.al), fs = l ? (l.picoMaxV > 0 ? Math.min(0, 20 * Math.log10(l.picoMaxV / vfs)) : -Infinity) : NaN;   // el digital no pasa de 0 dBFS: recorta
    const bbc = 4 + pp / 4, A = F.ALINEACIONES[st.al];
    const fmt = (x, s = '') => x === -Infinity || (isFinite(x) && x <= -90) ? '−∞' + s : isFinite(x) ? signo(Math.round(x * 10) / 10, 1) + s : '—';   // −∞: no hay señal; —: sin lectura   // los medidores se leen redondeando
    q('#mdVuL').innerHTML = `${fmt(vu, ' VU')}<small>${fmt(vu + 4, ' dBu')}</small>`;
    q('#mdPpL').innerHTML = st.ppm === 'bbc' ? `${isFinite(bbc) && pp > -30 ? 'marca ' + num(Math.round(Math.max(0, bbc) * 10) / 10, 1) : '—'}<small>${fmt(pp, ' dBu')}</small>` : `${fmt(pp, ' dB')}<small>${fmt(pp, ' dBu')}</small>`;
    q('#mdFsL').innerHTML = `${fmt(fs, ' dBFS')}<small>${fmt(F.dbfsADbu(fs, st.al), ' dBu (pico de seno)')}</small>`;
    q('#mdTab').innerHTML = [
      ['Vúmetro', 'media rectificada', fmt(vu, ' VU'), '0 VU = +4 dBu', fmt(vu + 4)],
      [st.ppm === 'bbc' ? 'PPM británico' : 'PPM europeo', 'cuasipico (integra 10 ms)', st.ppm === 'bbc' ? (pp > -30 ? 'marca ' + num(Math.round(Math.max(0, bbc) * 10) / 10, 1) : '—') : fmt(pp, ' dB'), st.ppm === 'bbc' ? 'marca 4 = 0 dBu, 4 dB por marca' : 'TEST = 0 dBu', fmt(pp)],
      ['Digital', 'pico de muestra, retenido 2 s', fmt(fs, ' dBFS'), A.txt, fmt(F.dbfsADbu(fs, st.al))],
      ['Medidor en dBV', 'media, como el vúmetro', fmt(vu + 4 + F.DBU_A_DBV, ' dBV'), '0 dBV = 1 V · dBV = dBu − 2,2', fmt(vu + 4)]
    ].map(r => `<tr>${r.map(x => `<td>${esc(x)}</td>`).join('')}</tr>`).join('');
    const r = F.lecturas(st.dbu, st.al);
    q('#mdNota').textContent = st.sen === 'tono'
      ? `Con un tono estable de ${signo(st.dbu, 0)} dBu (${mag(r.voltios, 4)} V eficaces) todos coinciden al traducirlos: VU ${signo(r.vu, 1)} · BBC ${num(r.bbc, 1)} · EBU ${signo(r.ebu, 1)} · ${signo(r.dbfs, 1)} dBFS · ${signo(r.dbv, 2)} dBV.`
      : 'Con esta señal las traducciones ya no coinciden: el vúmetro enseña la media y se queda por debajo; el picómetro y el digital siguen los picos.';
  }
  function bucle(t) {
    raf = requestAnimationFrame(bucle);
    if (!R.isConnected) return;
    const dt = tAnt ? Math.min(0.1, (t - tAnt) / 1000) : 0.016; tAnt = t;
    if (est && st.sonando) { st.lect = est.leer(dt, vFondoEscala(st.al)); hist.push(st.lect.picoV); if (hist.length > HIST) hist.shift(); }
    else if (st.lect) { st.lect = est ? est.leer(dt, vFondoEscala(st.al)) : null; }
    cvVu.repintar(); cvPp.repintar(); cvFs.repintar(); cvOsc.repintar(); tabla();
  }

  // ---------- sonómetro ----------
  const son = {cal: false, desajuste: 0};
  const nuevoDesajuste = () => { son.desajuste = Math.round((Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 2) * 10) / 10; };
  function pintarSon() {
    const lee = 94 + son.desajuste;
    q('#snLcd').textContent = son.cal ? lee.toFixed(1).replace('.', ',') : '—';
    q('#snSub').textContent = son.cal ? 'calibrador · 1 kHz' : 'sin señal';
    q('#snCal').setAttribute('aria-pressed', String(son.cal)); q('#snCal').textContent = son.cal ? 'Quitar el calibrador' : 'Poner el calibrador';
    q('#snEst').textContent = !son.cal ? '' : Math.abs(son.desajuste) < 0.05 ? 'Calibrado: marca 94,0 dB SPL con el calibrador puesto.' : `Marca ${num(lee, 1)} en lugar de 94: hay que corregir ${signo(-son.desajuste, 1)} dB.`;
  }
  q('#snCal').addEventListener('click', () => { son.cal = !son.cal; pintarSon(); });
  $$(R, '[data-aj]').forEach(b => b.addEventListener('click', () => { son.desajuste = Math.round((son.desajuste + +b.dataset.aj) * 10) / 10; pintarSon(); }));
  q('#snOtro').addEventListener('click', () => { nuevoDesajuste(); pintarSon(); });

  q('#mdNv').textContent = signo(st.dbu, 0) + ' dBu';
  montarEjercicios(q('#mdEj'), 'medidores');
  nuevoDesajuste(); pintarSon(); tabla(); raf = requestAnimationFrame(bucle);
  const alOcultar = () => { if (document.hidden) parar(); };
  document.addEventListener('visibilitychange', alOcultar);
  return {
    parar() { parar(); },
    desmontar() {
      parar(); cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', alOcultar);
      [cvVu, cvPp, cvFs, cvOsc].forEach(x => x.destruir());
      setTimeout(() => { try { est && est.destruir(); nivel && nivel.disconnect(); escucha && escucha.disconnect(); } catch {} }, 200);
    }
  };
}
