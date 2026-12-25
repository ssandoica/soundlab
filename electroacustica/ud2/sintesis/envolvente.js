/* SoundLab · UD2 · Síntesis · Tarjeta 02: Envolvente y ADSR (Claude). */
import * as M from './motor.js';
import * as D from './datos.js';
import {enviarInstrumento} from './proyecto.js';
import {BANCOS, cargarBanco, duracionOriginal, bancoListo, siguienteMuestra} from './muestras.js';
import {crearTeclado, nombreNota} from './teclado.js';
import {unirMidi} from './midi.js';
import {$, $$, esc, num, hz, tiempo, lienzo, aviso, debounce, pestanas} from './ui.js';

const ICONO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>';
const FASES = [['a', 'Ataque', 'Attack', '#36e2e8'], ['h', 'Mantenimiento', 'Hold', '#9fe870'], ['d', 'Decaimiento', 'Decay', '#ffb347'], ['s', 'Sostenimiento', 'Sustain', '#c58cff'], ['r', 'Relajación', 'Release', '#ff7a9a']];
const COLOR = Object.fromEntries(FASES.map(f => [f[0], f[3]]));
// Dibujo pequeño de la forma de cada envolvente de ejemplo
function icono(e) {
  // cada icono con su propia escala de tiempo, para que se vea la forma aunque sea muy corta
  const Ti = M.tiempos(e), puls = Math.min(2, Math.max(0.12, (Ti.a + Ti.h + Ti.d) * (e.s > 0 ? 1.4 : 1))), T = puls + Ti.r * 1.05, w = 54, h = 22, pts = [];
  for (let i = 0; i <= 60; i++) { const t = T * i / 60; pts.push((i / 60 * w).toFixed(1) + ',' + (h - 2 - (h - 4) * M.nivelConSuelta(e, t, puls)).toFixed(1)); }
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts.join(' ')}" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>`;
}

const PLANTILLA = `<section class="lab on sn-lab" id="lab-envolvente">
<div class="labhead"><span class="kicker">SÍNTESIS Y PRODUCCIÓN MUSICAL · 2 DE 3</span><h2>Envolvente y ADSR</h2><p>La envolvente es cómo cambia la amplitud de un sonido desde que empieza hasta que se apaga. Dibújala, escúchala sobre sonidos sintetizados y grabaciones reales y compara.</p></div>
${pestanas('envolvente')}
<details class="how"><summary>${ICONO}Las cuatro fases</summary><div class="in">
<div class="box2"><h4 style="color:${COLOR.a}">Ataque (Attack)</h4><p class="f">tiempo</p><p>Lo que tarda en subir del silencio al máximo, desde que empieza la nota.</p></div>
<div class="box2"><h4 style="color:${COLOR.d}">Decaimiento (Decay)</h4><p class="f">tiempo</p><p>Lo que tarda en bajar del máximo al nivel de sostenimiento.</p></div>
<div class="box2"><h4 style="color:${COLOR.s}">Sostenimiento (Sustain)</h4><p class="f">nivel</p><p>El nivel en el que se queda mientras se sigue tocando. No es un tiempo.</p></div>
<div class="box2"><h4 style="color:${COLOR.r}">Relajación (Release)</h4><p class="f">tiempo</p><p>Lo que tarda en apagarse del todo desde que se deja de tocar, esté en la fase que esté.</p></div>
<div class="box2"><h4 style="color:${COLOR.h}">Mantenimiento (Hold)</h4><p class="f">tiempo · AHDSR</p><p>Opcional: el sonido se queda en su máximo antes de empezar a bajar.</p></div>
</div></details>

<div class="panel sn-synth">
 <div class="sn-head">
  <label class="sn-src">Sonido<select id="enFuente"></select></label>
  <span class="sn-srcinfo" id="enInfo"></span>
  <button class="sn-btn sm ghost" id="enPropia" title="Carga la envolvente que trae este sonido">Envolvente del sonido</button>
 </div>
 <figure class="sn-screen sn-envscr"><figcaption><span>Amplitud frente a tiempo</span><em id="enNota"></em></figcaption>
  <canvas id="enCv" role="img" aria-label="Editor de la envolvente. Arrastra los puntos o usa los campos numéricos."></canvas>
  <div class="sn-envleg"><span><i class="w1"></i>señal con esta envolvente</span><span><i class="w2"></i>señal con su envolvente de origen</span><span><i class="w3"></i>envolvente</span></div>
 </figure>
 <div class="sn-envnums">
  ${[['a', 'Ataque', 'Attack', 'ms', 0, 10000], ['h', 'Mantenimiento', 'Hold', 'ms', 0, 5000], ['d', 'Decaimiento', 'Decay', 'ms', 1, 10000], ['s', 'Sostenimiento', 'Sustain', '%', 0, 100], ['r', 'Relajación', 'Release', 'ms', 5, 10000]]
    .map(([k, n, en, u, mn, mx]) => `<label class="sn-num" style="--c:${COLOR[k]}" data-k="${k}"><span>${n} <small>(${en})</small></span><span class="sn-numin"><input type="number" id="en_${k}" min="${k === 'a' ? 2 : mn}" max="${mx}" step="1"><em>${u}</em></span><small class="sn-numt" id="en_${k}t"></small></label>`).join('')}
  <label class="sn-num" style="--c:#8ea0b8"><span>Pulsación de la nota</span><span class="sn-numin"><input type="number" id="en_p" min="20" max="8000" step="10"><em>ms</em></span><small class="sn-numt">Tiempo con la nota pulsada</small></label>
 </div>
 <div class="sn-row sn-envopts"><label class="sn-chk"><input type="checkbox" id="enHold"> Usar mantenimiento (AHDSR)</label></div>
 <h4 class="sn-envtit">Formas de envolvente de ejemplo</h4>
 <div class="sn-presets" id="enPresets" role="group" aria-label="Formas de envolvente de ejemplo">${D.ENVOLVENTES.map(([id, n, e]) => `<button class="sn-btn sn-envp" data-p="${id}" title="Aplica esta forma de envolvente al sonido elegido arriba">${icono(e)}<span>${n}</span></button>`).join('')}</div>
 <p class="sn-note">Estos botones no cambian el instrumento: solo cambian la forma de su envolvente (cómo empieza, se mantiene y se apaga). «Piano» es la forma típica de una nota de piano, aplicada al sonido que hayas elegido arriba.</p>
 <div class="sn-cols">
  <div class="sn-block">
   <h4>Escuchar</h4>
   <div class="sn-row"><button class="sn-play" id="enTocar"><i></i><span>Tocar</span></button>
    <button class="sn-btn" id="enMantener" title="Suena mientras lo mantengas pulsado">Mantener pulsada</button>
    <button class="sn-btn" id="enFijar" aria-pressed="false" title="Deja la nota pulsada hasta que vuelvas a pulsar">Fijar nota</button>
    <button class="sn-btn ghost" id="enOriginal" title="El mismo sonido con su envolvente de origen y la misma pulsación">Original</button></div>
   <p class="sn-note" id="enNotaFin"></p>
   <label class="sn-lab-r">Volumen general <b id="enVolV"></b><input type="range" id="enVol" min="0" max="100" step="1"></label>
  </div>
  <div class="sn-block">
   <h4>Comparar A/B</h4>
   <div class="sn-ab">
    <div class="sn-slot" id="enSlotA"><b>A</b><span>vacío</span><button class="sn-btn sm" data-ab="gA">Guardar aquí</button><button class="sn-btn sm" data-ab="pA" disabled>▶ Escuchar</button><button class="sn-btn sm ghost" data-ab="rA" disabled>Recuperar</button></div>
    <div class="sn-slot" id="enSlotB"><b>B</b><span>vacío</span><button class="sn-btn sm" data-ab="gB">Guardar aquí</button><button class="sn-btn sm" data-ab="pB" disabled>▶ Escuchar</button><button class="sn-btn sm ghost" data-ab="rB" disabled>Recuperar</button></div>
   </div>
   <p class="sn-note">Cada casilla guarda el sonido, su envolvente y la pulsación.</p>
  </div>
 </div>
 <div class="sn-kbbar" id="enKbBar"><span class="sn-kbt">Teclado</span><button class="sn-btn sm" id="enKbB" aria-label="Bajar octava del teclado">−</button><span id="enKbO" class="sn-u"></span><button class="sn-btn sm" id="enKbS" aria-label="Subir octava del teclado">+</button><span class="sn-note">Mantén la tecla para oír el sostenimiento. También con las teclas del ordenador: cada tecla lleva su letra.</span></div>
 <div id="enKb"></div>
</div>

<div class="panel sn-mis">
 <h3>Guardar como instrumento</h3>
 <div class="sn-row"><label class="sn-name">Nombre<input type="text" id="enNombre" maxlength="40"></label><button class="sn-btn primary" id="enGuardar">Guardar en Mis instrumentos</button>
 <span class="sn-sp"></span><a class="sn-btn" href="#timbre">← Volver a Timbre</a><button class="sn-btn" id="enEnviarS">Enviar a Studio →</button></div>
 <p class="sn-note" id="enCredito"></p>
</div>
<p class="safety">Escucha segura: empieza con el volumen físico bajo.</p>
</section>`;

export function crearEnvolvente(raiz) {
  raiz.innerHTML = PLANTILLA;
  const R = raiz.firstElementChild, q = s => $(R, s);
  const st = {fuente: null, env: null, puls: 1000, opciones: [], muestraId: null, manual: null, fija: null, prueba: null, ab: null, teclas: new Map(), A: null, B: null, raf: 0, escala: null, arrastre: null, con: null, orig: null};

  // ---------- fuentes ----------
  function cargarOpciones(recibido) {
    const cat = D.catalogo(); if (recibido) cat.unshift({grupo: 'Recibido de Timbre', items: [recibido]});
    st.opciones = []; let h = '';
    cat.forEach(g => { if (!g.items.length) return; h += `<optgroup label="${esc(g.grupo)}">`; g.items.forEach(x => { h += `<option value="${st.opciones.length}">${esc(x.nombre)}</option>`; st.opciones.push(x); }); h += '</optgroup>'; });
    q('#enFuente').innerHTML = h;
  }
  function usarFuente(x, conSuEnv) {
    st.fuente = D.copia(x); if (conSuEnv || !st.env) st.env = {...D.ENV_DEFECTO, ...st.fuente.env};
    st.muestraId = x.tipo === 'muestra' ? siguienteMuestra(x.banco) : null;   // la misma grabación para dibujo, escucha y A/B
    if (x.tipo === 'muestra') {
      q('#enInfo').textContent = 'Cargando grabación…';
      cargarBanco(x.banco).then(() => { pintarInfo(); st.escala = null; render(); }).catch(() => { q('#enInfo').textContent = 'No se ha podido cargar la grabación.'; });
    }
    q('#enNombre').value = x.tipo === 'muestra' ? x.nombre + ' (envolvente propia)' : x.nombre;
    pintarInfo(); st.escala = null; pintarNums(); render();
  }
  function pintarInfo() {
    const x = st.fuente, f = M.hzDeMidi(x.nota || 60);
    q('#enInfo').textContent = x.tipo === 'muestra' ? 'Grabación real · ' + (bancoListo(x.banco) ? 'nota ' + nombreNota(x.nota) : 'cargando…') : 'Sintetizado · nota ' + nombreNota(x.nota || 60) + ' (' + hz(f) + ')';
    q('#enCredito').textContent = x.tipo === 'muestra' ? 'Grabación: ' + BANCOS[x.banco].credito + '.' : '';
  }
  q('#enFuente').addEventListener('change', e => usarFuente(st.opciones[+e.target.value], false));
  q('#enPropia').addEventListener('click', () => { st.env = {...D.ENV_DEFECTO, ...st.fuente.env}; st.escala = null; pintarNums(); render(); });

  // ---------- números ----------
  function pintarNums() {
    const e = st.env;
    for (const k of ['a', 'h', 'd', 's', 'r']) { q('#en_' + k).value = Math.round(e[k]); const t = q('#en_' + k + 't'); t.textContent = k === 's' ? 'nivel' : tiempo(e[k]); }
    q('#en_p').value = Math.round(st.puls);
    q('#enHold').checked = !!e.hold; q('[data-k="h"]').hidden = !e.hold;
    $$(R, '#enPresets [data-p]').forEach(b => { const p = D.ENVOLVENTES.find(x => x[0] === b.dataset.p)[2]; b.setAttribute('aria-pressed', String(['a', 'd', 's', 'r'].every(k => Math.round(p[k]) === Math.round(e[k])) && !!p.hold === !!e.hold)); });
  }
  const LIM = {a: [M.A_MIN_MS, 10000], h: [0, 5000], d: [1, 10000], s: [0, 100], r: [5, 10000]};
  for (const k of Object.keys(LIM)) q('#en_' + k).addEventListener('change', e => {
    const v = parseFloat(String(e.target.value).replace(',', '.')); if (isFinite(v)) st.env[k] = Math.max(LIM[k][0], Math.min(LIM[k][1], v));
    st.escala = null; pintarNums(); render();
  });
  q('#en_p').addEventListener('change', e => { const v = parseFloat(e.target.value); if (isFinite(v)) st.puls = Math.max(20, Math.min(8000, v)); st.escala = null; pintarNums(); render(); });
  q('#enHold').addEventListener('change', e => { st.env.hold = e.target.checked; if (st.env.hold && !st.env.h) st.env.h = 150; st.escala = null; pintarNums(); render(); });
  q('#enPresets').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (!b) return; const p = D.ENVOLVENTES.find(x => x[0] === b.dataset.p)[2]; st.env = {...p}; st.escala = null; pintarNums(); render(); });

  // ---------- geometría del editor ----------
  const ML = 44, MR = 14, MT = 26, MB = 30;
  function ventana() {
    if (st.escala && st.arrastre) return st.escala;
    const T = M.tiempos(st.env), tOff = st.puls / 1000;
    let tot = Math.max(tOff + T.r, T.a + T.h + T.d) * 1.08;
    const pasos = [0.25, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20]; tot = pasos.find(p => p >= tot) || 20;
    return (st.escala = tot);
  }
  const geo = (w, h) => { const tot = ventana(); return {tot, X: t => ML + (w - ML - MR) * t / tot, Y: v => MT + (h - MT - MB) * (1 - v), T: x => (x - ML) / (w - ML - MR) * tot, V: y => 1 - (y - MT) / (h - MT - MB)}; };
  function puntos(g) {
    const T = M.tiempos(st.env), tOff = st.puls / 1000;
    const p = [{k: 'a', t: T.a, v: 1}];
    if (st.env.hold) p.push({k: 'h', t: T.a + T.h, v: 1});
    p.push({k: 'd', t: T.a + T.h + T.d, v: T.s}, {k: 'p', t: tOff, v: null}, {k: 'r', t: tOff + T.r, v: 0});
    return p;
  }

  // ---------- dibujo ----------
  const dib = lienzo(q('#enCv'), (c, w, h) => {
    const g = geo(w, h), T = M.tiempos(st.env), tOff = st.puls / 1000, H0 = g.Y(0);
    c.fillStyle = '#0b141c'; c.fillRect(0, 0, w, h);
    c.font = '11px JetBrains Mono, monospace'; c.fillStyle = '#8ea0b8'; c.strokeStyle = '#1d2a38'; c.lineWidth = 1;
    const nMax = Math.max(3, Math.floor((w - ML - MR) / 72)), paso = [0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 5].find(p => g.tot / p <= nMax) || 5;
    c.textAlign = 'center';
    for (let k = 0; k * paso <= g.tot + 1e-9; k++) { const t = Math.round(k * paso * 1000) / 1000, x = g.X(t); c.beginPath(); c.moveTo(x, MT); c.lineTo(x, H0); c.stroke(); c.fillText(t < 1 ? num(t * 1000, 0) + ' ms' : num(t, 2) + ' s', x, h - 10); }
    c.textAlign = 'right';
    [0, 25, 50, 75, 100].forEach(v => { const y = g.Y(v / 100); c.beginPath(); c.moveTo(ML, y); c.lineTo(w - MR, y); c.stroke(); c.fillText(v + ' %', ML - 6, y + 4); });
    // fases coloreadas bajo la curva teórica
    const fases = [['a', 0, Math.min(T.a, tOff)], ['h', T.a, Math.min(T.a + T.h, tOff)], ['d', T.a + T.h, Math.min(T.a + T.h + T.d, tOff)], ['s', T.a + T.h + T.d, tOff], ['r', tOff, tOff + T.r]];
    fases.forEach(([k, t0, t1]) => { if (t1 <= t0) return; c.fillStyle = COLOR[k] + '12'; c.fillRect(g.X(t0), MT, g.X(t1) - g.X(t0), H0 - MT);
      c.fillStyle = COLOR[k]; c.textAlign = 'center'; const nm = {a: 'A', h: 'H', d: 'D', s: 'S', r: 'R'}[k]; if (g.X(t1) - g.X(t0) > 14) c.fillText(nm, (g.X(t0) + g.X(t1)) / 2, MT - 8); });
    // señales renderizadas
    // d: picos por intervalos de d.dt segundos, calculados una vez tras el render a la frecuencia real
    const picoEn = (d, t0, t1) => { const i0 = Math.floor(t0 / d.dt), i1 = Math.min(d.p.length, Math.max(i0 + 1, Math.ceil(t1 / d.dt))); let mx = 0; for (let i = i0; i < i1; i++) if (d.p[i] > mx) mx = d.p[i]; return i0 < d.p.length ? mx : -1; };
    const traza = (d, col, esc2) => { if (!d) return; const A = H0 - MT;
      c.fillStyle = col; for (let x = Math.floor(ML); x < w - MR; x++) { const mx = picoEn(d, g.T(x), g.T(x + 1)); if (mx < 0) break; const hh = Math.min(1, mx * esc2) * A; c.fillRect(x, H0 - hh, 1, hh); } };
    const esc2 = st.normal || 1;
    traza(st.con, 'rgba(54,226,232,.42)', esc2);
    if (st.orig) {                                   // original como contorno, para que se vea encima
      const d = st.orig, A = H0 - MT; c.strokeStyle = 'rgba(170,182,205,.75)'; c.lineWidth = 1.2; c.beginPath(); let ini = true;
      for (let x = Math.floor(ML); x < w - MR; x += 2) { const mx = picoEn(d, g.T(x), g.T(x + 2)); if (mx < 0) break; const y = H0 - Math.min(1, mx * esc2) * A; ini ? c.moveTo(x, y) : c.lineTo(x, y); ini = false; }
      c.stroke(); c.lineWidth = 1;
    }
    // la grabación termina antes de que acabe la envolvente
    let nota = '';
    if (st.fuente && st.fuente.tipo === 'muestra') {
      const fin = duracionOriginal(st.fuente.banco, st.fuente.nota, st.muestraId);
      if (fin && fin < g.tot) { c.strokeStyle = '#ffd39d'; c.setLineDash([3, 4]); c.beginPath(); c.moveTo(g.X(fin), MT); c.lineTo(g.X(fin), H0); c.stroke(); c.setLineDash([]); c.fillStyle = '#ffd39d'; c.textAlign = 'right'; c.fillText('fin de la grabación', g.X(fin) - 4, MT + 12); }
      if (fin && fin < tOff + T.r) nota = 'La grabación se acaba antes que la envolvente: a partir de ahí no queda sonido que modificar.';
    }
    // curva teórica nominal (sin cortar) y curva real con la nota soltada
    c.strokeStyle = 'rgba(255,255,255,.22)'; c.setLineDash([4, 4]); c.beginPath();
    for (let x = ML; x <= g.X(Math.min(g.tot, T.a + T.h + T.d * 1.2)); x++) { const v = M.nivelEnv(st.env, g.T(x)); x === ML ? c.moveTo(x, g.Y(v)) : c.lineTo(x, g.Y(v)); }
    c.stroke(); c.setLineDash([]);
    c.lineWidth = 2.5; c.strokeStyle = '#f1f3fc'; c.shadowColor = '#36e2e8'; c.shadowBlur = 8; c.beginPath();
    for (let x = ML; x < w - MR; x++) { const t = g.T(x), v = M.nivelConSuelta(st.env, t, tOff); x === ML ? c.moveTo(x, g.Y(v)) : c.lineTo(x, g.Y(v)); }
    c.stroke(); c.shadowBlur = 0; c.lineWidth = 1;
    // marcas de pulsar y soltar
    c.strokeStyle = '#8ea0b8'; c.beginPath(); c.moveTo(g.X(0), MT); c.lineTo(g.X(0), H0); c.stroke();
    const xo = g.X(tOff); c.strokeStyle = '#f1f3fc'; c.setLineDash([6, 4]); c.beginPath(); c.moveTo(xo, MT - 2); c.lineTo(xo, H0); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#f1f3fc'; c.textAlign = 'left'; c.fillText('soltar', xo + 5, MT + 12);
    c.textAlign = 'left'; c.fillStyle = '#8ea0b8'; c.fillText('pulsar', g.X(0) + 4, MT + 12);
    if (tOff < T.a + T.h + T.d) { c.fillStyle = '#ffd39d'; c.textAlign = 'left'; c.fillText('se suelta antes de llegar al sostenimiento', Math.min(xo + 5, w - 300), MT + 26); }
    // puntos arrastrables
    puntos(g).forEach(p => {
      const x = g.X(p.t), y = p.v == null ? MT - 2 : g.Y(p.v), col = p.k === 'p' ? '#f1f3fc' : COLOR[p.k];
      c.fillStyle = '#0b141c'; c.strokeStyle = col; c.lineWidth = 2.5;
      c.beginPath(); if (p.k === 'p') { c.moveTo(x - 7, y - 9); c.lineTo(x + 7, y - 9); c.lineTo(x, y); c.closePath(); } else c.arc(x, y, st.arrastre === p.k ? 8 : 6.5, 0, Math.PI * 2);
      c.fill(); c.stroke(); c.lineWidth = 1;
    });
    // nota viva
    const vz = vozMarcada();
    if (vz) {
      const t = M.contexto().currentTime - vz.t0, v = M.nivelConSuelta(vz.env, t, vz.tOff);
      if (t >= 0 && t <= g.tot) { const x = g.X(t); c.strokeStyle = '#ffb347'; c.beginPath(); c.moveTo(x, MT); c.lineTo(x, H0); c.stroke(); c.fillStyle = '#ffb347'; c.beginPath(); c.arc(x, g.Y(v), 5, 0, Math.PI * 2); c.fill(); }
    }
    q('#enNotaFin').textContent = nota;
    q('#enNota').textContent = 'pulsación ' + tiempo(st.puls) + ' · duración total ' + tiempo(st.puls + T.r * 1000);
  });

  // ---------- arrastre ----------
  const cv = q('#enCv');
  function cercano(ev) {
    const r = cv.getBoundingClientRect(), g = geo(r.width, r.height), x = ev.clientX - r.left, y = ev.clientY - r.top;
    let mejor = null, dm = 18;
    for (const p of puntos(g)) { const px = g.X(p.t), py = p.v == null ? MT - 6 : g.Y(p.v); const d = Math.hypot(px - x, py - y); if (d < dm) { dm = d; mejor = p.k; } }
    if (!mejor && Math.abs(g.X(st.puls / 1000) - x) < 8) mejor = 'p';
    return mejor;
  }
  cv.addEventListener('pointerdown', ev => { const k = cercano(ev); if (!k) return; ev.preventDefault(); cv.setPointerCapture(ev.pointerId); st.arrastre = k; dib.repintar(); });
  cv.addEventListener('pointermove', ev => {
    if (!st.arrastre) { cv.style.cursor = cercano(ev) ? 'grab' : 'default'; return; }
    const r = cv.getBoundingClientRect(), g = geo(r.width, r.height), t = Math.max(0, g.T(ev.clientX - r.left)), v = Math.max(0, Math.min(1, g.V(ev.clientY - r.top)));
    const T = M.tiempos(st.env), e = st.env, ms = x => Math.round(Math.max(0, x) * 1000);
    if (st.arrastre === 'a') e.a = Math.min(10000, ms(t));
    if (st.arrastre === 'h') e.h = Math.min(5000, ms(t - T.a));
    if (st.arrastre === 'd') { e.d = Math.max(1, Math.min(10000, ms(t - T.a - T.h))); e.s = Math.round(v * 100); }
    if (st.arrastre === 'p') st.puls = Math.max(20, Math.min(8000, Math.round(t * 1000 / 10) * 10));
    if (st.arrastre === 'r') e.r = Math.max(5, Math.min(10000, ms(t - st.puls / 1000)));
    cv.style.cursor = 'grabbing'; pintarNums(); dib.repintar(); render();
  });
  const finArr = () => { if (!st.arrastre) return; st.arrastre = null; st.escala = null; dib.repintar(); render(); };
  cv.addEventListener('pointerup', finArr); cv.addEventListener('pointercancel', finArr);

  // ---------- render de la señal real ----------
  let ver = 0;
  const render = debounce(async () => {
    if (!st.fuente) return; const v = ++ver, tot = ventana(), f = M.hzDeMidi(st.fuente.nota || 60);
    const ins = {...D.copia(st.fuente), env: {...st.env}}, ori = D.copia(st.fuente), op = {muestra: st.muestraId, semilla: 1};
    try {
      const [a, b] = await Promise.all([M.renderizar(ins, f, st.puls / 1000, tot, op), M.renderizar(ori, f, st.puls / 1000, tot, op)]);
      if (v !== ver || !R.isConnected) return;
      const picos = r => { const dt = 0.001, paso = Math.max(1, Math.round(dt * r.sr)), p = new Float32Array(Math.ceil(r.datos.length / paso)); for (let i = 0; i < r.datos.length; i++) { const k = (i / paso) | 0, x = Math.abs(r.datos[i]); if (x > p[k]) p[k] = x; } return {p, dt: paso / r.sr}; };
      st.con = picos(a); st.orig = picos(b);
      let pk = 1e-6; for (const x of st.orig.p) pk = Math.max(pk, x); for (const x of st.con.p) pk = Math.max(pk, x);
      st.normal = 1 / pk; dib.repintar();
    } catch (e) { console.error(e); }
  }, 90);

  // ---------- audio ----------
  const instrActual = () => ({...D.copia(st.fuente), env: {...st.env}});
  const freq = () => M.hzDeMidi(st.fuente.nota || 60);
  // Referencias separadas: cada forma de tocar se puede detener por su cuenta.
  const todas = () => [st.manual, st.fija, st.prueba, st.ab, ...st.teclas.values()].filter(Boolean);
  const viva = v => v && v.fin > M.contexto().currentTime && !v.cortada;
  function vozMarcada() { const l = todas().filter(viva); return l.length ? l.reduce((a, b) => b.t0 > a.t0 ? b : a) : null; }
  function animar() {
    cancelAnimationFrame(st.raf);
    const paso = () => { if (!R.isConnected) return; if (dib.visible) dib.repintar(); if (vozMarcada()) st.raf = requestAnimationFrame(paso); else dib.repintar(); };
    st.raf = requestAnimationFrame(paso);
  }
  function lanzar(ins, f, dur, muestra, vel = 1) {
    M.activar(); const v = M.tocar(ins, f, {dur, muestra, vel});
    if (!v) { aviso(R, 'Cargando la grabación, vuelve a pulsar en un momento.'); return null; }
    animar(); return v;
  }
  const cortar = v => { if (v) v.cortar(); };
  function empezarOriginal() { cortar(st.prueba); st.prueba = lanzar(D.copia(st.fuente), freq(), st.puls / 1000, st.muestraId); }
  q('#enTocar').addEventListener('click', () => { cortar(st.prueba); st.prueba = lanzar(instrActual(), freq(), st.puls / 1000, st.muestraId); });
  q('#enOriginal').addEventListener('click', () => empezarOriginal());
  const man = q('#enMantener');
  const pulsarMan = () => { man.classList.add('on'); cortar(st.manual); st.manual = lanzar(instrActual(), freq(), null, st.muestraId); };
  man.addEventListener('pointerdown', e => { e.preventDefault(); man.setPointerCapture(e.pointerId); pulsarMan(); });
  const soltarMan = () => { if (!man.classList.contains('on')) return; man.classList.remove('on'); if (st.manual) st.manual.soltar(); };
  man.addEventListener('pointerup', soltarMan); man.addEventListener('pointercancel', soltarMan);
  man.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat && !man.classList.contains('on')) { e.preventDefault(); pulsarMan(); } });
  man.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); soltarMan(); } });
  const fij = q('#enFijar');
  fij.addEventListener('click', () => {
    if (fij.getAttribute('aria-pressed') === 'true') { fij.setAttribute('aria-pressed', 'false'); if (st.fija) st.fija.soltar(); }
    else { cortar(st.fija); st.fija = lanzar(instrActual(), freq(), null, st.muestraId); if (st.fija) fij.setAttribute('aria-pressed', 'true'); }
  });

  const kb = crearTeclado(q('#enKb'), {octava: 3,
    onNota: (m, vel) => { const v = lanzar(instrActual(), M.hzDeMidi(m), null, st.muestraId, vel); if (v) st.teclas.set(m, v); },
    onSuelta: m => { const v = st.teclas.get(m); if (v) v.soltar(); }});
  const pintarOct = () => { q('#enKbO').textContent = 'Do' + kb.octava + ' – Do' + (kb.octava + 2); };
  q('#enKbB').addEventListener('click', () => { kb.setOctava(kb.octava - 1); pintarOct(); });
  q('#enKbS').addEventListener('click', () => { kb.setOctava(kb.octava + 1); pintarOct(); });
  pintarOct();
  const midi = unirMidi(q('#enKbBar'), kb, {activar: M.activar});
  q('#enVol').value = Math.round(M.volumen() * 100); q('#enVolV').textContent = q('#enVol').value + ' %';
  q('#enVol').addEventListener('input', e => { M.setVolumen(+e.target.value / 100); q('#enVolV').textContent = e.target.value + ' %'; });

  // ---------- A/B ----------
  function pintarAB() {
    for (const k of ['A', 'B']) {
      const s = q('#enSlot' + k), x = st[k];
      s.querySelector('span').textContent = x ? x.ins.nombre + ' · A ' + tiempo(x.ins.env.a) + ' · D ' + tiempo(x.ins.env.d) + ' · S ' + Math.round(x.ins.env.s) + ' % · R ' + tiempo(x.ins.env.r) : 'vacío';
      s.querySelector(`[data-ab="p${k}"]`).disabled = !x; s.querySelector(`[data-ab="r${k}"]`).disabled = !x;
    }
  }
  R.querySelector('.sn-ab').addEventListener('click', e => {
    const b = e.target.closest('[data-ab]'); if (!b) return; const [acc, k] = b.dataset.ab.split('');
    if (acc === 'g') { st[k] = {ins: instrActual(), puls: st.puls, muestra: st.muestraId}; pintarAB(); aviso(R, 'Guardado en ' + k + '.'); }
    if (acc === 'p' && st[k]) { cortar(st.ab); st.ab = lanzar(st[k].ins, M.hzDeMidi(st[k].ins.nota || 60), st[k].puls / 1000, st[k].muestra); }
    if (acc === 'r' && st[k]) { st.fuente = D.copia(st[k].ins); st.muestraId = st[k].muestra; st.env = {...st[k].ins.env}; st.puls = st[k].puls; pintarInfo(); st.escala = null; pintarNums(); render(); }
  });

  q('#enEnviarS').addEventListener('click', () => { const x = instrActual(); x.nombre = (q('#enNombre').value || '').trim() || x.nombre; enviarInstrumento(x); location.hash = '#studio'; });
  // ---------- guardar ----------
  q('#enGuardar').addEventListener('click', () => {
    const x = instrActual(); x.nombre = (q('#enNombre').value || '').trim() || 'Sin título';
    if (!String(x.id).startsWith('i') || !D.misInstrumentos().some(y => y.id === x.id)) x.id = D.uid();
    if (D.guardar(x)) { aviso(R, 'Guardado en Mis instrumentos: ' + x.nombre); const sel = q('#enFuente').value; cargarOpciones(null); q('#enFuente').value = sel; }
    else aviso(R, 'No se ha podido guardar en este navegador.');
  });

  // ---------- arranque ----------
  const recibido = D.recogerEnvio();
  cargarOpciones(recibido);
  if (recibido) { q('#enFuente').value = '0'; usarFuente(recibido, true); }
  else { const i = st.opciones.findIndex(x => x.id === 'real-piano'); q('#enFuente').value = String(Math.max(0, i)); usarFuente(st.opciones[Math.max(0, i)], true); }
  function parar() { kb.soltarTodo(); todas().forEach(v => v.cortar()); st.manual = st.fija = st.prueba = st.ab = null; st.teclas.clear(); man.classList.remove('on'); fij.setAttribute('aria-pressed', 'false'); dib.repintar(); }
  const onVis = () => { if (document.hidden) parar(); };
  document.addEventListener('visibilitychange', onVis);
  return {parar, desmontar() {
    parar(); midi.destruir(); kb.destruir(); M.silenciarTodo(); cancelAnimationFrame(st.raf); render.cancel(); dib.destruir(); document.removeEventListener('visibilitychange', onVis);
  }};
}
