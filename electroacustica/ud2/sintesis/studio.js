/* SoundLab · UD2 · Síntesis · Pantalla 03: Studio · Composición (Claude).
   Línea de tiempo con todas las pistas y compases, cursor de reproducción y zoom; debajo, el editor
   de la pista elegida (rejilla de golpes o piano roll). El proyecto, la mesa y el secuenciador viven
   en sesion.js y se comparten con la pantalla Dub en directo. Sonido de la mesa: studio-audio.js (GPT). */
import * as M from './motor.js';
import * as D from './datos.js';
import * as P from './proyecto.js';
import {programarNota, tocarEnVivo, duracionPaso, renderizarProyecto, wav, dbDsp} from './secuenciador.js';
import {crearMezclador} from './studio-audio.js';
import {sesion, escuchar} from './sesion.js';
import {crearTeclado, nombreNota} from './teclado.js';
import {unirMidi} from './midi.js';
import {bancoListo, cargarBanco} from './muestras.js';
import {$, $$, esc, num, lienzo, fader, segmento, marcarSeg, aviso, pestanas} from './ui.js';

export const COLORES = ['#ff8a5c', '#ffd166', '#9fe870', '#36e2e8', '#7b8cff', '#d98cff'];
const DB_MIN = -48, DB_MAX = 6;
const dbDeFader = v => v <= 0 ? -Infinity : DB_MIN + (DB_MAX - DB_MIN) * v;
export const faderDeDb = db => !isFinite(db) || db <= DB_MIN ? 0 : (db - DB_MIN) / (DB_MAX - DB_MIN);
export const txtDb = db => !isFinite(db) || db <= DB_MIN ? '−∞' : (db > 0 ? '+' : '') + num(db, 1) + ' dB';
export const dbDeFaderGuardado = v => Math.max(-60, dbDeFader(v));
const nombreArchivo = n => (n || 'proyecto').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-');

// Selector de instrumento por familias (el primero es el que tiene la pista)
export function opcionesInstr(actual) {
  let h = `<option value="actual">${esc(actual.nombre)}</option>`;
  D.catalogo().forEach((g, gi) => { if (!g.items.length) return; h += `<optgroup label="${esc(g.grupo)}">` + g.items.map((x, ii) => `<option value="${gi}:${ii}">${esc(x.nombre)}</option>`).join('') + '</optgroup>'; });
  return h;
}
export function instrDeOpcion(v) { if (v === 'actual') return null; const [g, k] = v.split(':').map(Number); return D.copia(D.catalogo()[g].items[k]); }

const PLANTILLA = `<section class="lab on sn-lab st-lab" id="lab-studio">
<div class="labhead"><span class="kicker">SÍNTESIS Y PRODUCCIÓN MUSICAL · 3 DE 4</span><h2>Studio · Composición</h2><p>Cada pista tiene un instrumento. Elige el compás en la línea de tiempo y coloca golpes o notas en el editor de abajo. Solo suena lo que tú pongas o un ejemplo que cargues.</p></div>
${pestanas('studio')}
<div class="panel sn-synth st-main">
 <div class="st-trans">
  <div class="st-tbtn"><button class="sn-btn" id="stIni" title="Volver al principio">⏮</button><button class="sn-play" id="stPlay" aria-pressed="false"><i></i><span>Reproducir</span></button><button class="sn-btn" id="stStop" title="Detener y volver al principio">■ Detener</button></div>
  <div class="sn-lcd st-lcd"><small>COMPÁS · TIEMPO · PASO</small><b id="stPos">1 · 1 · 1</b><span id="stBpmTxt"></span></div>
  <label class="sn-lab-r st-bpm">Tempo <b id="stBpmV"></b><input type="range" id="stBpm" min="${P.BPM_MIN}" max="${P.BPM_MAX}" step="1"></label>
  <div class="st-col"><span class="sn-u">Compases</span><div class="sn-seg sm" id="stComp" role="group" aria-label="Número de compases"><button data-v="4">4</button><button data-v="8">8</button></div></div>
  <div class="st-col"><span class="sn-u">Edición</span><div class="sn-row"><button class="sn-btn sm" id="stUndo" title="Deshacer (Ctrl+Z)">↶ Deshacer</button><button class="sn-btn sm" id="stRedo" title="Rehacer (Ctrl+Y)">↷ Rehacer</button></div></div>
 </div>
 <div class="st-proj">
  <label class="sn-name">Proyecto<input type="text" id="stNombre" maxlength="50"></label>
  <select id="stEjemplo" aria-label="Cargar una producción de ejemplo"><option value="">Cargar ejemplo…</option>${P.EJEMPLOS.map(([id, n]) => `<option value="${id}">${n}</option>`).join('')}</select>
  <button class="sn-btn sm" id="stNuevo" title="Proyecto vacío: instrumentos preparados y ninguna nota">Nuevo vacío</button><span class="sn-sp"></span>
  <button class="sn-btn sm ghost" id="stExp">Guardar (JSON)</button><label class="sn-btn sm ghost">Abrir (JSON)<input type="file" id="stImp" accept=".json,application/json" hidden></label>
  <button class="sn-btn sm ghost" id="stWav" title="Una vuelta completa del bucle, con las colas de los efectos">Exportar WAV</button>
 </div>
 <div class="st-tlbar"><span class="sn-kbt">Línea de tiempo</span><span class="sn-note">Clic en la regla para mover el cursor. Clic en una pista para editar ese compás.</span><span class="sn-sp"></span>
  <button class="sn-btn sm" id="stZm" aria-label="Alejar">−</button><button class="sn-btn sm" id="stZp" aria-label="Acercar">+</button><button class="sn-btn sm" id="stZt">Ver todo</button></div>
 <div class="st-arr">
  <div class="st-heads" id="stHeads"></div>
  <div class="st-tlw" id="stTlw"><canvas id="stTl" role="img" aria-label="Línea de tiempo con todas las pistas"></canvas></div>
 </div>
 <div class="st-ed" id="stEd">
  <div class="st-edhead">
   <b class="st-edt" id="stEdT"></b>
   <div class="st-pager"><button class="sn-btn sm" id="stPrev" aria-label="Compases anteriores">‹</button><span class="sn-u" id="stRango"></span><button class="sn-btn sm" id="stNext" aria-label="Compases siguientes">›</button></div>
   <div class="st-col"><span class="sn-u">Ver</span><div class="sn-seg sm" id="stVista" role="group" aria-label="Compases visibles en el editor"><button data-v="1">1 compás</button><button data-v="2">2</button><button data-v="4">4</button></div></div>
   <div class="st-col"><span class="sn-u">Herramienta</span><div class="sn-seg sm" id="stTool" role="group" aria-label="Herramienta"><button data-v="poner">✎ Poner o quitar</button><button data-v="borrar">Borrar</button></div></div>
   <div class="st-col st-only-mel"><span class="sn-u">Duración de la nota</span><div class="sn-seg sm" id="stLen" role="group" aria-label="Duración de las notas nuevas"><button data-v="1" title="Semicorchea: 1 paso">1/16</button><button data-v="2" title="Corchea: 2 pasos">1/8</button><button data-v="4" title="Negra: 4 pasos">1/4</button><button data-v="8" title="Blanca: 8 pasos">1/2</button><button data-v="16" title="Redonda: un compás">1</button></div></div>
   <div class="sn-row st-pat"><button class="sn-btn sm ghost" id="stCopy">Copiar</button><button class="sn-btn sm ghost" id="stPaste" disabled>Pegar</button><button class="sn-btn sm ghost" id="stClear">Limpiar</button></div>
  </div>
  <div class="st-edsub st-only-mel">
   <span class="sn-u">Octavas</span><button class="sn-btn sm" id="stOctB" aria-label="Bajar el piano roll una octava">−</button><span class="sn-u" id="stOctV"></span><button class="sn-btn sm" id="stOctS" aria-label="Subir el piano roll una octava">+</button>
   <label class="sn-chk"><input type="checkbox" id="stEsc"> Solo notas de la escala</label>
   <select id="stTon" aria-label="Tónica">${P.TONICAS.map((t, i) => `<option value="${i}">${t}</option>`).join('')}</select>
   <select id="stEscT" aria-label="Escala">${Object.keys(P.ESCALAS).map(k => `<option value="${k}">${k}</option>`).join('')}</select>
  </div>
  <div class="st-gridw"><div class="st-grid" id="stGrid"></div></div>
  <div class="st-roll st-only-mel"><canvas id="stRoll" role="img" aria-label="Piano roll: clic para poner o quitar notas; arrastra el borde derecho para alargarlas"></canvas></div>
  <p class="sn-note" id="stHint"></p>
  <div class="sn-kbbar" id="stKbBar"><span class="sn-kbt">Tocar</span><span class="sn-u" id="stKbP"></span><button class="sn-btn sm" id="stKbB" aria-label="Bajar octava del teclado">−</button><span id="stKbO" class="sn-u"></span><button class="sn-btn sm" id="stKbS" aria-label="Subir octava del teclado">+</button><span class="sn-note" id="stKbN"></span></div>
  <div id="stKb"></div>
  <details class="sn-adv st-avz"><summary>Avanzado: mandar un golpe concreto al eco o al muelle</summary>
   <div class="sn-row"><div class="sn-seg sm" id="stTool2" role="group" aria-label="Envío por golpe"><button data-v="eco">Eco a un golpe</button><button data-v="rev">Muelle a un golpe</button></div>
   <span class="sn-note">Elige una y haz clic en un golpe o nota ya puesto. Se marca con un cuadradito (naranja: eco; violeta: muelle). Solo ese golpe va al efecto.</span></div>
  </details>
 </div>
</div>
<details class="panel st-mixer" open><summary><h3>Mesa de mezclas</h3></summary>
 <div class="st-strips" id="stStrips"></div>
</details>
<p class="safety">Escucha segura: empieza con el volumen físico bajo.</p>
</section>`;

export function crearStudio(raiz) {
  raiz.innerHTML = PLANTILLA;
  const R = raiz.firstElementChild, q = s => $(R, s), S = sesion();
  const st = {sel: 3, comp: 0, vista: 2, tool: 'poner', len: 2, base: 48, copia: null, raf: 0, px: 0, ajustar: true, paso: null, frac: 0};
  const total = () => S.p.compases * P.PASOS;
  const editar = (f, op) => { S.editar(f, op); pintarUndo(); };

  // ---------- transporte ----------
  const alternar = async () => { if (S.seq.corriendo) S.seq.pausar(); else { S.mezcla(); await S.seq.iniciar(S.seq.desde); } };
  q('#stPlay').addEventListener('click', alternar);
  q('#stStop').addEventListener('click', () => S.seq.detener());
  q('#stIni').addEventListener('click', () => S.seq.situar(0));
  function pintarTransporte() {
    const b = q('#stPlay'); b.setAttribute('aria-pressed', String(S.seq.corriendo)); b.querySelector('span').textContent = S.seq.corriendo ? 'Pausa' : 'Reproducir';
    if (!S.seq.corriendo) { pintarPos(S.seq.desde); dibTl.repintar(); }
  }
  const pintarPos = k => { if (k != null) q('#stPos').textContent = (Math.floor(k / 16) + 1) + ' · ' + (Math.floor(k % 16 / 4) + 1) + ' · ' + (k % 4 + 1); };
  q('#stBpm').addEventListener('input', e => { S.p.bpm = +e.target.value; pintarBpm(); if (S.mz) S.mz.eco.setTempo(S.p.bpm); S.guardar(); });
  function pintarBpm() { q('#stBpmV').textContent = S.p.bpm + ' BPM'; q('#stBpm').value = S.p.bpm; q('#stBpmTxt').textContent = S.p.bpm + ' BPM · paso = ' + num(duracionPaso(S.p.bpm) * 1000, 1) + ' ms'; }
  segmento(q('#stComp'), v => {
    const n = +v; if (n === S.p.compases) return;
    st.comp = 0; S.seq.situar(0);
    editar(() => {
      if (n === 8) S.p.pistas.forEach(x => { x.notas = [...x.notas, ...x.notas.map(m => ({...m, p: m.p + 64}))]; });   // se duplica lo que había
      else S.p.pistas.forEach(x => { x.notas = x.notas.filter(m => m.p < 64).map(m => ({...m, l: Math.min(m.l, 64 - m.p)})); });
      S.p.compases = n;
    });
  });
  const pintarUndo = () => { q('#stUndo').disabled = !S.hist.puedeDeshacer; q('#stRedo').disabled = !S.hist.puedeRehacer; };
  q('#stUndo').addEventListener('click', () => S.deshacer()); q('#stRedo').addEventListener('click', () => S.rehacer());
  const onKey = e => {
    if (!R.isConnected || e.target.closest('input[type=text],select,textarea')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? S.rehacer() : S.deshacer(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); S.rehacer(); }
    else if (e.code === 'Space' && !e.target.closest('button,input')) { e.preventDefault(); alternar(); }
  };
  window.addEventListener('keydown', onKey);

  // ---------- proyecto ----------
  q('#stNombre').addEventListener('input', e => { S.p.nombre = e.target.value || 'Sin título'; S.guardar(); });
  const hayNotas = () => S.p.pistas.some(x => x.notas.length);
  q('#stEjemplo').addEventListener('change', e => { const id = e.target.value; e.target.value = ''; if (!id) return;
    if (hayNotas() && !confirm('Se sustituirá tu proyecto por el ejemplo. Puedes recuperarlo con Deshacer. ¿Continuar?')) return;
    st.comp = 0; elegirPrimeraMelodica(P.ejemplo(id)); S.reemplazar(P.ejemplo(id)); aviso(R, 'Ejemplo cargado. Todo lo que suena está en la línea de tiempo y puedes cambiarlo.'); });
  q('#stNuevo').addEventListener('click', () => { if (hayNotas() && !confirm('¿Empezar un proyecto vacío? El actual se puede recuperar con Deshacer.')) return; st.comp = 0; S.reemplazar(P.nuevo()); });
  q('#stExp').addEventListener('click', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([P.exportarJSON(S.p)], {type: 'application/json'})); a.download = nombreArchivo(S.p.nombre) + '.json'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500); });
  q('#stImp').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const p = P.importarJSON(await f.text()); st.comp = 0; S.reemplazar(p); aviso(R, 'Proyecto abierto: ' + p.nombre); } catch (err) { aviso(R, 'Ese archivo no es un proyecto de SoundLab Studio válido.'); } });
  q('#stWav').addEventListener('click', async () => {
    const b = q('#stWav'); b.disabled = true; b.textContent = 'Exportando…';
    try { const buf = await renderizarProyecto(S.p, crearMezclador);
      const a = document.createElement('a'); a.href = URL.createObjectURL(wav(buf)); a.download = nombreArchivo(S.p.nombre) + '.wav'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      aviso(R, 'WAV exportado: ' + num(buf.duration, 1) + ' s, con la cola de los efectos.');
    } catch (err) { console.error(err); aviso(R, 'No se ha podido exportar.'); }
    b.disabled = false; b.textContent = 'Exportar WAV';
  });

  // ---------- cabeceras de pista ----------
  function pintarCabeceras() {
    q('#stHeads').innerHTML = '<div class="st-hruler">Pistas</div>' + S.p.pistas.map((x, i) => `<div class="st-head${i === st.sel ? ' sel' : ''}" data-i="${i}" style="--c:${COLORES[i]}">
      <div class="st-hl1"><b>${i + 1}</b><input type="text" class="st-tname" data-nom="${i}" value="${esc(x.nombre)}" maxlength="24" aria-label="Nombre de la pista ${i + 1}">
       <canvas class="st-hvu" data-hvu="${i}" width="40" height="6" aria-hidden="true"></canvas>
       <button class="st-m" data-mute="${i}" aria-pressed="${x.mute}" title="Silenciar">M</button><button class="st-s" data-solo="${i}" aria-pressed="${x.solo}" title="Solo">S</button></div>
      <div class="st-hl2"><select data-ins="${i}" aria-label="Instrumento de la pista ${i + 1}">${opcionesInstr(x.instr)}</select>
       <button class="st-pre" data-pre="${i}" title="Escuchar el instrumento (no hace falta reproducir)" aria-label="Escuchar el instrumento de la pista ${i + 1}">▶</button>
       <button class="st-ttype" data-tipo="${i}" title="Golpes: cada golpe suena entero. Notas: con duración y altura.">${x.tipo === 'percusion' ? 'Golpes' : 'Notas'}</button></div></div>`).join('');
  }
  q('#stHeads').addEventListener('click', e => {
    const t = e.target, h = t.closest('.st-head'); if (!h) return; const i = +h.dataset.i;
    const b = t.closest('button');
    if (b && b.dataset.pre != null) { oir(i, {p: 0, l: 4, m: null, vel: 1}); return; }
    if (b && b.dataset.tipo != null) { st.sel = i; editar(() => { const x = S.p.pistas[i]; x.tipo = x.tipo === 'percusion' ? 'melodica' : 'percusion'; x.notas = x.tipo === 'percusion' ? x.notas.map(n => ({...n, l: 1, m: null})) : x.notas.map(n => ({...n, m: n.m == null ? (x.instr.nota || 60) : n.m})); }); ajustarOctava(); return; }
    if (b && b.dataset.mute != null) { cambiarMS(i, 'mute'); return; }
    if (b && b.dataset.solo != null) { cambiarMS(i, 'solo'); return; }
    if (!t.closest('input,select')) { st.sel = i; ajustarOctava(); pintarSeleccion(); }
  });
  q('#stHeads').addEventListener('focusin', e => { const h = e.target.closest('.st-head'); if (h && +h.dataset.i !== st.sel) { st.sel = +h.dataset.i; ajustarOctava(); pintarSeleccion(); } });
  q('#stHeads').addEventListener('change', e => {
    const s = e.target.closest('[data-ins]'), n = e.target.closest('[data-nom]');
    if (s) { const i = +s.dataset.ins, x = instrDeOpcion(s.value); if (!x) return; editar(() => { S.p.pistas[i].instr = x; }); oir(i, {p: 0, l: 4, m: null, vel: 1}); }
    if (n) { const i = +n.dataset.nom; editar(() => { S.p.pistas[i].nombre = n.value.trim() || 'Pista ' + (i + 1); }); }
  });
  function cambiarMS(i, k) {
    S.p.pistas[i][k] = !S.p.pistas[i][k]; S.guardar();
    if (S.mz) { const haySolo = S.p.pistas.some(x => x.solo); S.p.pistas.forEach((x, j) => { S.mz.canal(j).setMute(x.mute); S.mz.canal(j).setSolo(x.solo && haySolo); }); }
    $$(R, `[data-mute="${i}"],[data-mmute="${i}"]`).forEach(b => b.setAttribute('aria-pressed', String(S.p.pistas[i].mute)));
    $$(R, `[data-solo="${i}"],[data-msolo="${i}"]`).forEach(b => b.setAttribute('aria-pressed', String(S.p.pistas[i].solo)));
    dibTl.repintar();
  }
  // Preescucha: independiente del transporte, por el canal de la pista
  function oir(i, n) {
    M.activar(); const x = S.p.pistas[i], m = n.m != null ? n.m : (x.tipo === 'melodica' ? (x.instr.nota || 60) : null);
    programarNota(M.contexto(), S.mezcla(), null, S.p, i, {...n, m, eco: 0, rev: 0}, M.contexto().currentTime + 0.01);
  }

  // ---------- línea de tiempo ----------
  const RULER = 24, FILA = 52;
  const tl = q('#stTl'), tlw = q('#stTlw');
  const pxPaso = () => st.ajustar ? Math.max(3, (tlw.clientWidth - 2) / total()) : st.px;
  function medirTl() {
    const W = tlw.clientWidth, ancho = Math.max(W, Math.ceil(pxPaso() * total()) + 2);
    tl.style.width = ancho + 'px'; tl.style.height = (RULER + FILA * 6) + 'px';
  }
  const dibTl = lienzo(tl, (c, w, h) => {
    const px = pxPaso(), X = k => 1 + k * px, n = total();
    c.fillStyle = '#0b141c'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#111a25'; c.fillRect(0, 0, w, RULER); c.font = '600 11px JetBrains Mono, monospace'; c.textBaseline = 'middle';
    for (let b = 0; b < S.p.compases; b++) { c.fillStyle = '#8ea0b8'; c.fillText(String(b + 1), X(b * 16) + 5, RULER / 2); }
    const e0 = st.comp * 16, e1 = Math.min(n, e0 + st.vista * 16);
    c.fillStyle = 'rgba(54,226,232,.07)'; c.fillRect(X(e0), RULER, X(e1) - X(e0), FILA * 6);
    c.strokeStyle = 'rgba(54,226,232,.5)'; c.strokeRect(X(e0) + .5, RULER + .5, X(e1) - X(e0) - 1, FILA * 6 - 1);
    S.p.pistas.forEach((x, i) => {
      const y0 = RULER + i * FILA, col = COLORES[i];
      if (i === st.sel) { c.fillStyle = 'rgba(255,255,255,.04)'; c.fillRect(0, y0, w, FILA); }
      c.strokeStyle = '#17222e'; c.beginPath(); c.moveTo(0, y0 + FILA - .5); c.lineTo(w, y0 + FILA - .5); c.stroke();
      c.globalAlpha = x.mute ? .3 : 1; c.fillStyle = col;
      if (x.tipo === 'percusion') {
        for (const nt of x.notas) { const hh = (FILA - 16) * (0.35 + 0.65 * nt.vel); c.fillRect(X(nt.p), y0 + FILA - 8 - hh, Math.max(2, px * .6), hh); }
      } else if (x.notas.length) {
        const ms = x.notas.map(z => z.m), lo = Math.min(...ms), hi = Math.max(...ms), rango = Math.max(12, hi - lo);
        for (const nt of x.notas) { const y = y0 + 8 + (FILA - 18) * (1 - (nt.m - lo) / rango); c.fillRect(X(nt.p), y - 2, Math.max(2, nt.l * px - 1), 4); }
      }
      c.globalAlpha = 1;
      for (const nt of x.notas) { if (nt.eco) { c.fillStyle = '#ffb347'; c.fillRect(X(nt.p), y0 + 3, 4, 4); } if (nt.rev) { c.fillStyle = '#c58cff'; c.fillRect(X(nt.p) + 5, y0 + 3, 4, 4); } }
      if (!x.notas.length) { c.fillStyle = '#3a4a5e'; c.font = '11px Inter, sans-serif'; c.fillText('vacía', 8, y0 + FILA / 2); c.font = '600 11px JetBrains Mono, monospace'; }
    });
    for (let k = 0; k <= n; k += 4) { if (k % 16 && px < 4) continue; c.strokeStyle = k % 16 === 0 ? '#3a4d66' : '#18232f'; c.beginPath(); c.moveTo(X(k) + .5, k % 16 === 0 ? 0 : RULER); c.lineTo(X(k) + .5, h); c.stroke(); }
    // cursor de reproducción
    const k = S.seq.corriendo && st.paso != null ? st.paso + st.frac : S.seq.desde;
    const xc = X(k); c.strokeStyle = '#ffffff'; c.lineWidth = 2; c.shadowColor = '#36e2e8'; c.shadowBlur = 10; c.beginPath(); c.moveTo(xc, 0); c.lineTo(xc, h); c.stroke(); c.shadowBlur = 0; c.lineWidth = 1;
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(xc - 6, 0); c.lineTo(xc + 6, 0); c.lineTo(xc, 8); c.fill();
  });
  tl.addEventListener('pointerdown', e => {
    const r = tl.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, k = Math.max(0, Math.min(total() - 1, Math.floor((x - 1) / pxPaso())));
    if (y < RULER) { S.seq.situar(k); dibTl.repintar(); return; }
    st.sel = Math.max(0, Math.min(5, Math.floor((y - RULER) / FILA)));
    st.comp = Math.max(0, Math.min(Math.max(0, S.p.compases - st.vista), Math.floor(k / 16)));
    ajustarOctava(); pintarSeleccion();
  });
  function zoom(f) { const W = tlw.clientWidth, cur = pxPaso(); st.px = Math.max(3, Math.min(40, cur * f)); st.ajustar = st.px * total() <= W; medirTl(); dibTl.repintar(); }
  q('#stZp').addEventListener('click', () => zoom(1.6)); q('#stZm').addEventListener('click', () => zoom(1 / 1.6));
  q('#stZt').addEventListener('click', () => { st.ajustar = true; medirTl(); dibTl.repintar(); });
  const roTl = new ResizeObserver(() => medirTl()); roTl.observe(tlw);

  // ---------- editor ----------
  segmento(q('#stVista'), v => { st.vista = +v; if (st.comp + st.vista > S.p.compases) st.comp = Math.max(0, S.p.compases - st.vista); pintarSeleccion(); });
  q('#stPrev').addEventListener('click', () => { st.comp = Math.max(0, st.comp - st.vista); pintarSeleccion(); });
  q('#stNext').addEventListener('click', () => { st.comp = Math.min(Math.max(0, S.p.compases - st.vista), st.comp + st.vista); pintarSeleccion(); });
  segmento(q('#stTool'), v => { st.tool = v; marcarSeg(q('#stTool2'), ''); pintarHint(); });
  segmento(q('#stTool2'), v => { st.tool = v; marcarSeg(q('#stTool'), ''); pintarHint(); });
  segmento(q('#stLen'), v => { st.len = +v; });
  const enRango = (n, a, b) => n.p >= a * 16 && n.p < b * 16;
  const c1 = () => Math.min(S.p.compases, st.comp + st.vista);
  const pistasDelEditor = () => S.p.pistas[st.sel].tipo === 'percusion' ? S.p.pistas.map((x, i) => x.tipo === 'percusion' ? i : -1).filter(i => i >= 0) : [st.sel];
  q('#stCopy').addEventListener('click', () => { st.copia = {vista: c1() - st.comp, pistas: pistasDelEditor().map(i => ({i, notas: S.p.pistas[i].notas.filter(n => enRango(n, st.comp, c1())).map(n => ({...n, p: n.p - st.comp * 16}))}))}; q('#stPaste').disabled = false; aviso(R, 'Copiado: compás ' + (st.comp + 1) + (c1() - st.comp > 1 ? ' a ' + c1() : '') + '. Elige otro compás y pulsa Pegar.'); });
  q('#stPaste').addEventListener('click', () => { if (!st.copia) return; const fin = Math.min(S.p.compases, st.comp + st.copia.vista);
    editar(() => { st.copia.pistas.forEach(({i, notas}) => { const x = S.p.pistas[i]; x.notas = [...x.notas.filter(n => !enRango(n, st.comp, fin)), ...notas.filter(n => n.p + st.comp * 16 < fin * 16).map(n => ({...n, p: n.p + st.comp * 16, l: Math.min(n.l, total() - n.p - st.comp * 16)}))]; }); }); });
  q('#stClear').addEventListener('click', () => { editar(() => pistasDelEditor().forEach(i => { S.p.pistas[i].notas = S.p.pistas[i].notas.filter(n => !enRango(n, st.comp, c1())); })); });
  function pintarHint() {
    const perc = S.p.pistas[st.sel].tipo === 'percusion';
    q('#stHint').textContent = {poner: perc ? 'Clic en una casilla para poner o quitar un golpe. Cada golpe suena entero aunque el paso sea corto.' : 'Clic en un hueco para poner una nota con la duración elegida; clic en una nota para quitarla; arrastra su borde derecho para alargarla. Clic en el teclado de la izquierda para escuchar una nota.',
      eco: 'Clic en un golpe o nota ya puesto para mandarlo al eco (otra vez para quitarlo). Solo ese golpe va al eco.',
      rev: 'Clic en un golpe o nota ya puesto para mandarlo al muelle (otra vez para quitarlo).', borrar: 'Clic en un golpe o nota para borrarlo.'}[st.tool];
  }
  function pintarEditorTitulo() {
    const x = S.p.pistas[st.sel];
    q('#stEdT').innerHTML = `<i style="background:${COLORES[st.sel]}"></i>Editando: ${esc(x.nombre)} <small>· ${esc(x.instr.nombre)}</small>`;
    q('#stRango').textContent = 'Compás ' + (st.comp + 1) + (c1() - st.comp > 1 ? '–' + c1() : '') + ' de ' + S.p.compases;
    q('#stPrev').disabled = st.comp <= 0; q('#stNext').disabled = c1() >= S.p.compases;
  }

  // rejilla de golpes (todas las pistas de golpes)
  function pintarRejilla() {
    const g = q('#stGrid'), perc = S.p.pistas[st.sel].tipo === 'percusion';
    g.parentElement.hidden = !perc; if (!perc) return;
    const n = (c1() - st.comp) * 16, k0 = st.comp * 16;
    g.style.setProperty('--n', n);
    g.innerHTML = pistasDelEditor().map(i => { const x = S.p.pistas[i];
      return `<div class="st-gr${i === st.sel ? ' sel' : ''}" style="--c:${COLORES[i]}"><span class="st-grn">${esc(x.nombre)}</span>` + Array.from({length: n}, (_, k) => {
        const nt = x.notas.find(m => m.p === k0 + k); const cls = ['st-cell', k % 4 === 0 ? 'beat' : '', k % 16 === 0 ? 'bar' : '', nt ? 'on' : '', nt && nt.eco ? 'eco' : '', nt && nt.rev ? 'rev' : ''].join(' ');
        return `<button class="${cls}" data-g="${i}:${k0 + k}" aria-pressed="${!!nt}" aria-label="${esc(x.nombre)}, compás ${Math.floor((k0 + k) / 16) + 1}, paso ${(k0 + k) % 16 + 1}"></button>`; }).join('') + '</div>'; }).join('')
      + `<div class="st-gr st-grnum"><span></span>` + Array.from({length: n}, (_, k) => `<span>${k % 4 === 0 ? (k % 16 === 0 ? 'C' + (Math.floor((k0 + k) / 16) + 1) : k % 16 / 4 + 1) : ''}</span>`).join('') + '</div>';
  }
  q('#stGrid').addEventListener('click', e => {
    const b = e.target.closest('[data-g]'); if (!b) return; const [i, p] = b.dataset.g.split(':').map(Number), x = S.p.pistas[i];
    const n = x.notas.find(m => m.p === p);
    if ((st.tool === 'eco' || st.tool === 'rev') && !n) { aviso(R, 'Primero pon el golpe con «Poner o quitar» y luego mándalo al efecto.'); return; }
    st.sel = i;
    editar(() => {
      if (st.tool === 'borrar') { if (n) x.notas = x.notas.filter(m => m !== n); }
      else if (st.tool === 'poner') { if (n) x.notas = x.notas.filter(m => m !== n); else x.notas.push({p, l: 1, m: null, vel: 1, eco: 0, rev: 0}); }
      else n[st.tool] = n[st.tool] ? 0 : 0.85;
    });
    const ahora = x.notas.find(m => m.p === p); if (ahora && !S.seq.corriendo) oir(i, ahora);
  });

  // ---------- tocar la pista elegida (ratón, teclas del ordenador o MIDI); no escribe notas ----------
  const vivas = new Map(); let golpe = 0;
  const kb = crearTeclado(q('#stKb'), {octava: 3,
    onNota: (m, vel) => {
      M.activar(); const x = S.p.pistas[st.sel], ins = x.instr;
      if (ins.tipo === 'muestra' && !bancoListo(ins.banco)) { cargarBanco(ins.banco).catch(() => {}); aviso(R, 'Cargando la grabación, vuelve a pulsar en un momento.'); return; }
      const v = tocarEnVivo(S.mezcla(), S.p, st.sel, m, vel, golpe++); if (v) vivas.set(m, v);
    },
    onSuelta: m => { const v = vivas.get(m); if (v) v.soltar(); vivas.delete(m); }});   // un golpe ya tiene su final: soltar no lo corta
  const pintarKb = () => { q('#stKbO').textContent = 'Do' + kb.octava + ' – Do' + (kb.octava + kb.octavas); };
  const octavaKb = o => { kb.setOctava(o); pintarKb(); };
  q('#stKbB').addEventListener('click', () => octavaKb(kb.octava - 1)); q('#stKbS').addEventListener('click', () => octavaKb(kb.octava + 1));
  const midi = unirMidi(q('#stKbBar'), kb, {activar: M.activar});
  let pistaKb = null;
  function pintarTocar() {
    const x = S.p.pistas[st.sel], clave = st.sel + x.tipo;
    q('#stKbP').textContent = x.nombre;
    q('#stKbN').textContent = x.tipo === 'percusion' ? 'Cualquier tecla da el golpe de esta pista.' : 'Con las teclas del ordenador: cada tecla lleva su letra. Suena, pero no se graba en el compás.';
    if (x.instr.tipo === 'muestra' && !bancoListo(x.instr.banco)) cargarBanco(x.instr.banco).catch(() => {});
    if (clave !== pistaKb) { pistaKb = clave; octavaKb(x.tipo === 'melodica' ? Math.round(st.base / 12) - 1 : kb.octava); }
  }

  // piano roll
  const FILAS = 24, TECLA = 46;
  function ajustarOctava(p = S.p) {
    const x = p.pistas[st.sel]; if (!x || x.tipo !== 'melodica') return;
    const ms = x.notas.map(n => n.m).filter(m => m != null), centro = ms.length ? (Math.min(...ms) + Math.max(...ms)) / 2 : (x.instr.nota || 60);
    st.base = Math.max(12, Math.min(96, 12 * Math.round((centro - 12) / 12)));
  }
  const pintarOct = () => { q('#stOctV').textContent = nombreNota(st.base) + ' – ' + nombreNota(st.base + FILAS); };
  q('#stOctB').addEventListener('click', () => { st.base = Math.max(12, st.base - 12); pintarOct(); roll.repintar(); });
  q('#stOctS').addEventListener('click', () => { st.base = Math.min(96, st.base + 12); pintarOct(); roll.repintar(); });
  q('#stEsc').addEventListener('change', e => { editar(() => { S.p.escala.on = e.target.checked; }); });
  q('#stTon').addEventListener('change', e => { editar(() => { S.p.escala.tonica = +e.target.value; }); });
  q('#stEscT').addEventListener('change', e => { editar(() => { S.p.escala.tipo = e.target.value; }); });
  const pasosVista = () => (c1() - st.comp) * 16;
  function geoRoll(w, h) { const cw = (w - TECLA) / pasosVista(), ch = h / FILAS; return {cw, ch, X: k => TECLA + k * cw, Y: m => (st.base + FILAS - 1 - m) * ch, K: x => Math.floor((x - TECLA) / cw), Mi: y => st.base + FILAS - 1 - Math.floor(y / ch)}; }
  const roll = lienzo(q('#stRoll'), (c, w, h) => {
    const x = S.p.pistas[st.sel]; if (x.tipo !== 'melodica') return;
    const g = geoRoll(w, h), k0 = st.comp * 16, nv = pasosVista(), col = COLORES[st.sel];
    c.fillStyle = '#0b141c'; c.fillRect(0, 0, w, h);
    for (let r = 0; r < FILAS; r++) {
      const m = st.base + FILAS - 1 - r, negra = [1, 3, 6, 8, 10].includes(m % 12), ok = P.enEscala(m, S.p.escala), y = r * g.ch;
      c.fillStyle = !ok ? '#080d13' : negra ? '#0e1720' : '#121d28'; c.fillRect(TECLA, y, w - TECLA, g.ch);
      if (m % 12 === S.p.escala.tonica && S.p.escala.on) { c.fillStyle = '#36e2e80d'; c.fillRect(TECLA, y, w - TECLA, g.ch); }
      c.fillStyle = negra ? '#26303f' : '#dfe6f1'; c.fillRect(0, y + .5, TECLA - 2, g.ch - 1);
      if (m % 12 === 0 || g.ch > 16) { c.fillStyle = negra ? '#9fb0c6' : '#3a4a60'; c.font = (g.ch > 16 ? 10 : 9) + 'px JetBrains Mono, monospace'; c.textAlign = 'left'; c.fillText(nombreNota(m), 3, y + g.ch * .72); }
    }
    for (let k = 0; k <= nv; k++) { c.strokeStyle = k % 16 === 0 ? '#4a6080' : k % 4 === 0 ? '#2c3d52' : '#17222e'; c.lineWidth = k % 16 === 0 ? 2 : 1; c.beginPath(); c.moveTo(g.X(k) + .5, 0); c.lineTo(g.X(k) + .5, h); c.stroke(); }
    c.lineWidth = 1;
    for (let r = 0; r <= FILAS; r++) { c.strokeStyle = (st.base + FILAS - r) % 12 === 0 ? '#2c3d52' : '#141e29'; c.beginPath(); c.moveTo(TECLA, r * g.ch + .5); c.lineTo(w, r * g.ch + .5); c.stroke(); }
    if (st.paso != null && S.seq.corriendo && st.paso >= k0 && st.paso < k0 + nv) { c.fillStyle = '#ffffff14'; c.fillRect(g.X(st.paso - k0), 0, g.cw, h); }
    for (const n of x.notas) {
      if (n.m < st.base || n.m >= st.base + FILAS || n.p + n.l <= k0 || n.p >= k0 + nv) continue;
      const x0 = g.X(Math.max(0, n.p - k0)), x1 = g.X(Math.min(nv, n.p + n.l - k0)), y = g.Y(n.m);
      c.fillStyle = col; c.globalAlpha = .35 + .65 * n.vel; c.fillRect(x0 + 1, y + 1, x1 - x0 - 2, g.ch - 2); c.globalAlpha = 1;
      if (n.eco) { c.fillStyle = '#ffb347'; c.fillRect(x0 + 2, y + 2, 6, 6); }
      if (n.rev) { c.fillStyle = '#c58cff'; c.fillRect(x0 + 10, y + 2, 6, 6); }
      if (n.p + n.l <= k0 + nv) { c.fillStyle = '#ffffff99'; c.fillRect(x1 - 4, y + 3, 2, g.ch - 6); }
    }
  });
  const cvR = q('#stRoll'); let arr = null;
  function notaEn(ev) {
    const r = cvR.getBoundingClientRect(), g = geoRoll(r.width, r.height), x = ev.clientX - r.left, y = ev.clientY - r.top;
    const k = g.K(x), m = g.Mi(y), p = st.comp * 16 + k, k0 = st.comp * 16;
    const n = S.p.pistas[st.sel].notas.find(z => z.m === m && z.p <= p && p < z.p + z.l);
    const borde = n && n.p + n.l <= k0 + pasosVista() && Math.abs(x - g.X(n.p + n.l - k0)) < Math.max(6, g.cw * .25);
    return {x, y, k, m, p, n, borde, g, enTecla: x < TECLA};
  }
  cvR.addEventListener('pointerdown', ev => {
    const h = notaEn(ev), x = S.p.pistas[st.sel];
    if (h.m < st.base || h.m >= st.base + FILAS) return;
    if (h.enTecla) { oir(st.sel, {p: 0, l: 2, m: h.m, vel: 1}); return; }
    if (h.k < 0 || h.k >= pasosVista()) return;
    ev.preventDefault();
    if (h.n && h.borde && st.tool === 'poner') { S.hist.apuntar(S.p); pintarUndo(); arr = {n: h.n}; cvR.setPointerCapture(ev.pointerId); return; }
    if (h.n) editar(() => { if (st.tool === 'eco' || st.tool === 'rev') h.n[st.tool] = h.n[st.tool] ? 0 : .85; else x.notas = x.notas.filter(z => z !== h.n); });
    else if (st.tool === 'eco' || st.tool === 'rev') aviso(R, 'Primero pon la nota con «Poner o quitar» y luego mándala al efecto.');
    else if (st.tool !== 'borrar') {
      if (!P.enEscala(h.m, S.p.escala)) { aviso(R, nombreNota(h.m) + ' no está en la escala elegida.'); return; }
      const n = {p: h.p, l: Math.min(st.len, total() - h.p), m: h.m, vel: 1, eco: 0, rev: 0};
      editar(() => { x.notas.push(n); }); if (!S.seq.corriendo) oir(st.sel, n);
    }
  });
  cvR.addEventListener('pointermove', ev => {
    const h = notaEn(ev);
    if (!arr) { cvR.style.cursor = h.n && h.borde && st.tool === 'poner' ? 'ew-resize' : h.enTecla ? 'pointer' : 'crosshair'; return; }
    const fin = Math.max(arr.n.p + 1, Math.min(total(), st.comp * 16 + Math.round((h.x - TECLA) / h.g.cw)));
    if (fin - arr.n.p !== arr.n.l) { arr.n.l = fin - arr.n.p; roll.repintar(); dibTl.repintar(); }
  });
  const finArr = () => { if (arr) { arr = null; S.guardar(); } };
  cvR.addEventListener('pointerup', finArr); cvR.addEventListener('pointercancel', finArr);

  function pintarEditor() {
    const perc = S.p.pistas[st.sel].tipo === 'percusion';
    $$(R, '.st-only-mel').forEach(el => { el.hidden = perc; });
    q('#stEsc').checked = S.p.escala.on; q('#stTon').value = S.p.escala.tonica; q('#stEscT').value = S.p.escala.tipo;
    marcarSeg(q('#stVista'), String(st.vista));
    pintarEditorTitulo(); pintarOct(); pintarRejilla(); roll.repintar(); pintarHint(); pintarTocar();
  }
  function pintarSeleccion() { $$(R, '.st-head').forEach(h => h.classList.toggle('sel', +h.dataset.i === st.sel)); pintarEditor(); dibTl.repintar(); }

  // ---------- mesa de mezclas ----------
  const faders = [];
  function pintarMixer() {
    const ch = S.p.pistas.map((x, i) => `<div class="st-strip" style="--c:${COLORES[i]}" data-ch="${i}">
      <b class="st-sn" title="${esc(x.nombre)}">${esc(x.nombre)}</b><small class="st-si">${esc(x.instr.nombre)}</small>
      <label class="st-knob">Eco<input type="range" min="0" max="100" value="${Math.round(x.eco * 100)}" data-env="eco:${i}"><em>${Math.round(x.eco * 100)}</em></label>
      <label class="st-knob">Muelle<input type="range" min="0" max="100" value="${Math.round(x.rev * 100)}" data-env="rev:${i}"><em>${Math.round(x.rev * 100)}</em></label>
      <label class="st-knob">Pan<input type="range" min="-100" max="100" value="${Math.round(x.pan * 100)}" data-pan="${i}"><em>${x.pan === 0 ? 'C' : (x.pan < 0 ? 'I ' : 'D ') + Math.abs(Math.round(x.pan * 100))}</em></label>
      <div class="st-fw"><div class="st-fader" data-fd="${i}"></div><canvas class="st-vu" data-vu="${i}" aria-hidden="true"></canvas></div>
      <span class="st-db" data-db="${i}">${txtDb(x.vol)}</span>
      <div class="st-ms"><button class="st-m" data-mmute="${i}" aria-pressed="${x.mute}">M</button><button class="st-s" data-msolo="${i}" aria-pressed="${x.solo}">S</button></div></div>`).join('');
    const ret = (id, nom, db) => `<div class="st-strip ret" data-ret="${id}"><b class="st-sn">${nom}</b><small class="st-si">retorno</small><div class="st-sp"></div><div class="st-fw"><div class="st-fader" data-fd="${id}"></div><canvas class="st-vu" data-vu="${id}" aria-hidden="true"></canvas></div><span class="st-db" data-db="${id}">${txtDb(db)}</span><div class="st-ms"></div></div>`;
    q('#stStrips').innerHTML = ch + ret('eco', 'Eco', S.p.eco.retorno) + ret('rev', 'Muelle', S.p.muelle.retorno) + ret('master', 'Master', S.p.master);
    faders.length = 0;
    $$(R, '[data-fd]').forEach(el => {
      const id = el.dataset.fd, get = () => id === 'eco' ? S.p.eco.retorno : id === 'rev' ? S.p.muelle.retorno : id === 'master' ? S.p.master : S.p.pistas[+id].vol;
      faders.push(fader(el, {valor: faderDeDb(get()), paso: 0.005, etiqueta: 'Volumen ' + id, onCambio: v => {
        const db = dbDeFaderGuardado(v), t = M.contexto().currentTime;      // se guarda −60 y a la mesa va −∞
        if (id === 'eco') { S.p.eco.retorno = db; if (S.mz) S.mz.eco.setRetorno(dbDsp(db), t); }
        else if (id === 'rev') { S.p.muelle.retorno = db; if (S.mz) S.mz.reverb.setRetorno(dbDsp(db), t); }
        else if (id === 'master') { S.p.master = db; if (S.mz) S.mz.master.setVolumen(dbDsp(db), t); }
        else { S.p.pistas[+id].vol = db; if (S.mz) S.mz.canal(+id).setVolumen(dbDsp(db), t); }
        q(`[data-db="${id}"]`).textContent = txtDb(dbDeFader(v)); S.guardar();
      }}));
    });
  }
  q('#stStrips').addEventListener('input', e => {
    const t = e.target, v = +t.value;
    if (t.dataset.env) { const [k, i] = t.dataset.env.split(':'); S.p.pistas[+i][k] = v / 100; if (S.mz) S.mz.canal(+i).setEnvio(k, v / 100); t.nextElementSibling.textContent = v; }
    if (t.dataset.pan) { const i = +t.dataset.pan; S.p.pistas[i].pan = v / 100; if (S.mz) S.mz.canal(i).setPan(v / 100); t.nextElementSibling.textContent = v === 0 ? 'C' : (v < 0 ? 'I ' : 'D ') + Math.abs(v); }
    S.guardar();
  });
  q('#stStrips').addEventListener('dblclick', e => { const t = e.target.closest('[data-pan]'); if (t) { t.value = 0; t.dispatchEvent(new Event('input', {bubbles: true})); } });
  q('#stStrips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.mmute != null) cambiarMS(+b.dataset.mmute, 'mute'); if (b.dataset.msolo != null) cambiarMS(+b.dataset.msolo, 'solo'); });
  function medidores() {
    if (!S.mz) return;
    $$(R, '[data-vu]').forEach(cv => {
      const id = cv.dataset.vu;
      const m = id === 'master' ? S.mz.master.medidor() : id === 'eco' ? S.mz.eco.medidor() : id === 'rev' ? S.mz.reverb.medidor() : S.mz.canal(+id).medidor();
      if (cv.width !== 8 || cv.height !== cv.clientHeight) { cv.width = 8; cv.height = cv.clientHeight || 120; }
      const c = cv.getContext('2d'), H = cv.height, y = v => H * (1 - Math.max(0, (v + 60) / 60));
      c.clearRect(0, 0, 8, H); const g = c.createLinearGradient(0, H, 0, 0); g.addColorStop(0, '#1a8f95'); g.addColorStop(.75, '#36e2e8'); g.addColorStop(.9, '#ffd166'); g.addColorStop(1, '#ff7a7a');
      c.fillStyle = g; c.fillRect(0, y(m.rms), 8, H - y(m.rms)); c.fillStyle = '#fff'; c.fillRect(0, y(m.pico), 8, 2);
    });
    $$(R, '[data-hvu]').forEach(cv => {           // mini vúmetro en la cabecera: qué pista está sonando
      const i = +cv.dataset.hvu, m = S.mz.canal(i).medidor(), c = cv.getContext('2d'), w = Math.max(0, Math.min(1, (m.rms + 54) / 54)) * 40;
      c.clearRect(0, 0, 40, 6); c.fillStyle = '#16202c'; c.fillRect(0, 0, 40, 6); c.fillStyle = COLORES[i]; c.fillRect(0, 0, w, 6);
    });
  }

  // ---------- animación: cursor y medidores ----------
  function bucle() {
    if (!R.isConnected) return;
    if (S.seq.corriendo) {
      const k = S.seq.pasoActual();
      if (k != null) {
        if (k !== st.paso) { st.paso = k; st.t = performance.now(); pintarPos(k); $$(R, '.st-cell.now').forEach(x => x.classList.remove('now')); $$(R, `.st-cell[data-g$=":${k}"]`).forEach(x => x.classList.add('now')); roll.repintar(); }
        st.frac = Math.min(0.999, (performance.now() - st.t) / 1000 / duracionPaso(S.p.bpm));   // avance suave del cursor
        dibTl.repintar();
      }
    } else if (st.paso != null) { st.paso = null; $$(R, '.st-cell.now').forEach(x => x.classList.remove('now')); roll.repintar(); dibTl.repintar(); }
    medidores();
    st.raf = requestAnimationFrame(bucle);
  }

  function elegirPrimeraMelodica(p) { st.sel = Math.max(0, p.pistas.findIndex(x => x.tipo === 'melodica')); ajustarOctava(p); }
  function pintarTodo() {
    q('#stNombre').value = S.p.nombre; pintarBpm(); marcarSeg(q('#stComp'), String(S.p.compases));
    marcarSeg(q('#stTool'), st.tool); marcarSeg(q('#stLen'), String(st.len));
    if (st.comp >= S.p.compases) st.comp = 0;
    pintarCabeceras(); medirTl(); dibTl.repintar(); pintarEditor(); pintarMixer(); pintarUndo(); pintarTransporte();
  }
  const quitar = escuchar(tipo => { if (!R.isConnected) return; if (tipo === 'transporte') pintarTransporte(); else pintarTodo(); });

  // Instrumento enviado desde Timbre o Envolvente
  const enviado = P.recogerInstrumento();
  if (enviado) {
    let i = st.sel; if (S.p.pistas[i].tipo !== 'melodica') i = Math.max(0, S.p.pistas.findIndex(x => x.tipo === 'melodica'));
    st.sel = i; S.editar(() => { S.p.pistas[i].instr = enviado; });
    setTimeout(() => aviso(R, '«' + enviado.nombre + '» está ahora en la pista ' + (i + 1) + ' (' + S.p.pistas[i].nombre + '). Puedes cambiarlo en su selector.'), 300);
  }
  ajustarOctava(); pintarTodo(); bucle();
  const onVis = () => { if (document.hidden) kb.soltarTodo(); if (document.hidden && S.seq.corriendo) S.seq.pausar(); };
  document.addEventListener('visibilitychange', onVis);

  return {
    parar() { kb.soltarTodo(); S.parar(); },
    desmontar() { midi.destruir(); kb.destruir(); cancelAnimationFrame(st.raf); quitar(); roTl.disconnect(); window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis); roll.destruir(); dibTl.destruir(); }
  };
}
