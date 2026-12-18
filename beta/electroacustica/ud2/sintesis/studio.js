/* SoundLab · UD2 · Síntesis · Tarjeta 03: SoundLab Studio (Claude).
   Interfaz: transporte, pistas, rejilla de percusión, piano roll, mezclador y Modo Dub.
   El sonido de la mesa y de los efectos está en studio-audio.js y dub.js (GPT). */
import * as M from './motor.js';
import * as D from './datos.js';
import * as P from './proyecto.js';
import {crearSecuenciador, programarNota, duracionPaso, renderizarProyecto, wav, dbDsp, estadoMesa} from './secuenciador.js';
import {crearMezclador} from './studio-audio.js';
import {lanzarEco, lanzarReverb, filtroMaster, drop} from './dub.js';
import {nombreNota} from './teclado.js';
import {$, $$, esc, num, lienzo, fader, segmento, marcarSeg, aviso, descargar, debounce, pestanas} from './ui.js';

const COLORES = ['#ff8a5c', '#ffd166', '#9fe870', '#36e2e8', '#7b8cff', '#d98cff'];
const DB_MIN = -48, DB_MAX = 6;
const dbDeFader = v => v <= 0 ? -Infinity : DB_MIN + (DB_MAX - DB_MIN) * v;
const faderDeDb = db => !isFinite(db) || db <= DB_MIN ? 0 : (db - DB_MIN) / (DB_MAX - DB_MIN);
const txtDb = db => !isFinite(db) || db <= DB_MIN ? '−∞' : (db > 0 ? '+' : '') + num(db, 1) + ' dB';

const PLANTILLA = `<section class="lab on sn-lab st-lab" id="lab-studio">
<div class="labhead"><span class="kicker">SÍNTESIS Y PRODUCCIÓN MUSICAL · 3 DE 3</span><h2>SoundLab Studio</h2><p>Coloca notas y golpes en la rejilla con tus instrumentos, mézclalos y, en el Modo Dub, toca la mesa en directo: ecos, reverberación de muelles, cortes y filtros.</p></div>
${pestanas('studio')}
<div class="panel sn-synth st-main">
 <div class="st-trans">
  <div class="st-tbtn"><button class="sn-btn" id="stIni" title="Volver al principio">⏮</button><button class="sn-play" id="stPlay" aria-pressed="false"><i></i><span>Reproducir</span></button><button class="sn-btn" id="stStop" title="Detener y volver al principio">■ Detener</button></div>
  <div class="sn-lcd st-lcd"><small>COMPÁS · TIEMPO · PASO</small><b id="stPos">1 · 1 · 1</b><span id="stBpmTxt"></span></div>
  <label class="sn-lab-r st-bpm">Tempo <b id="stBpmV"></b><input type="range" id="stBpm" min="${P.BPM_MIN}" max="${P.BPM_MAX}" step="1"></label>
  <div class="st-col"><span class="sn-u">Compases</span><div class="sn-seg sm" id="stComp" role="group" aria-label="Número de compases"><button data-v="4">4</button><button data-v="8">8</button></div></div>
  <div class="st-col"><span class="sn-u">Edición</span><div class="sn-row"><button class="sn-btn sm" id="stUndo" title="Deshacer (Ctrl+Z)">↶ Deshacer</button><button class="sn-btn sm" id="stRedo" title="Rehacer (Ctrl+Y)">↷ Rehacer</button></div></div>
  <button class="st-dubbtn" id="stDub" aria-pressed="false" title="Muestra u oculta el panel de efectos dub para tocar en directo"><span id="stDubL">MOSTRAR</span>DUB</button>
 </div>
 <div class="st-proj">
  <label class="sn-name">Proyecto<input type="text" id="stNombre" maxlength="50"></label>
  <select id="stEjemplo" aria-label="Cargar una producción de ejemplo"><option value="">Cargar ejemplo…</option>${P.EJEMPLOS.map(([id, n]) => `<option value="${id}">${n}</option>`).join('')}</select>
  <button class="sn-btn sm" id="stNuevo">Nuevo</button><span class="sn-sp"></span>
  <button class="sn-btn sm ghost" id="stExp">Guardar (JSON)</button><label class="sn-btn sm ghost">Abrir (JSON)<input type="file" id="stImp" accept=".json,application/json" hidden></label>
  <button class="sn-btn sm ghost" id="stWav" title="Una vuelta completa del bucle, con las colas de los efectos">Exportar WAV</button>
 </div>
 <div class="st-body">
  <div class="st-tracks" id="stTracks" role="list" aria-label="Pistas"></div>
  <div class="st-ed">
   <div class="st-edhead">
    <div class="st-pager" id="stPager" role="group" aria-label="Compás que se edita"></div>
    <div class="sn-seg sm" id="stTool" role="group" aria-label="Herramienta"><button data-v="poner">✎ Poner</button><button data-v="eco">Eco al golpe</button><button data-v="rev">Muelle al golpe</button><button data-v="borrar">Borrar</button></div>
    <div class="st-col st-only-mel"><span class="sn-u">Duración de la nota</span><div class="sn-seg sm" id="stLen" role="group" aria-label="Duración de las notas nuevas"><button data-v="1" title="Semicorchea: 1 paso">1/16</button><button data-v="2" title="Corchea: 2 pasos">1/8</button><button data-v="4" title="Negra: 4 pasos">1/4</button><button data-v="8" title="Blanca: 8 pasos">1/2</button><button data-v="16" title="Redonda: un compás">1</button></div></div>
    <div class="sn-row st-pat"><button class="sn-btn sm ghost" id="stCopy">Copiar compás</button><button class="sn-btn sm ghost" id="stPaste" disabled>Pegar</button><button class="sn-btn sm ghost" id="stClear">Limpiar</button></div>
   </div>
   <div class="st-edsub st-only-mel">
    <span class="sn-u">Octavas</span><button class="sn-btn sm" id="stOctB" aria-label="Bajar el piano roll una octava">−</button><span class="sn-u" id="stOctV"></span><button class="sn-btn sm" id="stOctS" aria-label="Subir el piano roll una octava">+</button>
    <label class="sn-chk"><input type="checkbox" id="stEsc"> Solo notas de la escala</label>
    <select id="stTon" aria-label="Tónica">${P.TONICAS.map((t, i) => `<option value="${i}">${t}</option>`).join('')}</select>
    <select id="stEscT" aria-label="Escala">${Object.keys(P.ESCALAS).map(k => `<option value="${k}">${k}</option>`).join('')}</select>
   </div>
   <div class="st-grid" id="stGrid"></div>
   <div class="st-roll st-only-mel"><canvas id="stRoll" role="img" aria-label="Piano roll: clic para poner o quitar notas; arrastra el borde derecho para alargarlas"></canvas></div>
   <p class="sn-note" id="stHint"></p>
  </div>
 </div>
</div>

<div class="panel st-dub" id="stDubPanel" hidden>
 <div class="st-dubhead"><h3>Modo Dub</h3><p class="sn-note">Mientras suena el bucle, lanza efectos y corta pistas. El eco y el muelle son buses compartidos: lo que mandas sigue sonando aunque la pista se calle.</p></div>
 <div class="st-dubgrid">
  <div class="sn-block st-tape"><h4>Eco de cinta</h4>
   <div class="sn-seg sm" id="stEcoSub" role="group" aria-label="Subdivisión del eco"><button data-v="1/16">1/16</button><button data-v="1/8">1/8</button><button data-v="1/8.">1/8 con puntillo</button><button data-v="1/4">1/4</button><button data-v="1/4.">1/4 con puntillo</button><button data-v="1/2">1/2</button></div>
   <label class="sn-lab-r">Realimentación <b id="stEcoFbV"></b><input type="range" id="stEcoFb" min="0" max="95" step="1"></label>
   <label class="sn-lab-r">Tono de las repeticiones <b id="stEcoFV"></b><input type="range" id="stEcoF" min="0" max="1000" step="1"></label>
   <label class="sn-lab-r">Retorno <b id="stEcoRV"></b><input type="range" id="stEcoR" min="-40" max="6" step="1"></label>
  </div>
  <div class="sn-block st-spring"><h4>Muelle</h4>
   <label class="sn-lab-r">Retorno <b id="stRevRV"></b><input type="range" id="stRevR" min="-40" max="6" step="1"></label>
   <h4>Filtro general</h4>
   <div class="sn-seg sm" id="stFilt" role="group" aria-label="Filtro general"><button data-v="off">Sin filtro</button><button data-v="paso-bajo">Paso bajo</button><button data-v="paso-alto">Paso alto</button></div>
   <label class="sn-lab-r">Frecuencia de corte <b id="stFiltV"></b><input type="range" id="stFiltF" min="0" max="1000" step="1"></label>
  </div>
  <div class="sn-block st-live"><h4>En directo</h4><div class="st-pads" id="stPads"></div>
   <p class="sn-note">Eco y Muelle mandan la pista al efecto durante un tiempo. Corte la silencia un compás y vuelve sola.</p>
   <button class="sn-btn st-siren" id="stSiren">Sirena</button>
  </div>
 </div>
</div>

<div class="panel st-mixer">
 <h3>Mesa de mezclas</h3>
 <div class="st-strips" id="stStrips"></div>
</div>
<p class="safety">Escucha segura: empieza con el volumen físico bajo. Con mucha realimentación el eco puede crecer: bájala o usa «Parar todo».</p>
</section>`;

export function crearStudio(raiz) {
  raiz.innerHTML = PLANTILLA;
  const R = raiz.firstElementChild, q = s => $(R, s);
  const hist = P.historial();
  const st = {p: P.leerActual() || P.ejemplo('dub'), sel: 3, comp: 0, tool: 'poner', len: 2, base: 48, copia: null, dub: false, mz: null, raf: 0};
  const total = () => st.p.compases * P.PASOS;

  // ---------- audio ----------
  function aplicarMezcla(mz, p, t) {
    const haySolo = p.pistas.some(x => x.solo);
    p.pistas.forEach((x, i) => { const c = mz.canal(i); c.setVolumen(dbDsp(x.vol), t); c.setPan(x.pan, t); c.setMute(x.mute, t); c.setSolo(x.solo && haySolo, t); c.setEnvio('eco', x.eco, t); c.setEnvio('rev', x.rev, t); });
    mz.eco.setTempo(p.bpm, t); mz.eco.setSubdivision(p.eco.sub, t); mz.eco.setRealimentacion(p.eco.fb, t); mz.eco.setFiltro(p.eco.filtro, t); mz.eco.setRetorno(dbDsp(p.eco.retorno), t);
    mz.reverb.setRetorno(dbDsp(p.muelle.retorno), t); mz.master.setVolumen(dbDsp(p.master), t); filtroMaster(mz, p.filtro.tipo, p.filtro.hz, t);
  }
  function mezcla() {
    if (!st.mz) st.mz = crearMezclador(M.contexto(), M.bus(), {canales: 6, estadoInicial: estadoMesa(st.p)});   // sin rampas de arranque
    return st.mz;
  }
  const seq = crearSecuenciador({proyecto: () => st.p, mezcla, alCambiar: pintarTransporte});

  // ---------- edición con historial ----------
  const guardarAuto = debounce(() => P.guardarActual(st.p), 500);
  function editar(f, {mezclaTambien = false} = {}) {
    hist.apuntar(st.p); f(); guardarAuto(); pintarUndo();
    if (mezclaTambien && st.mz) aplicarMezcla(st.mz, st.p);
  }
  function reemplazar(p, mensaje) {
    seq.detener(); st.p = p; if (st.mz) aplicarMezcla(st.mz, st.p);
    st.comp = 0; st.sel = Math.max(0, st.p.pistas.findIndex(x => x.tipo === 'melodica')); ajustarOctava();
    guardarAuto(); pintarTodo(); if (mensaje) aviso(R, mensaje);
  }
  function pintarUndo() { q('#stUndo').disabled = !hist.puedeDeshacer; q('#stRedo').disabled = !hist.puedeRehacer; }
  function deshacer() { const p = hist.deshacer(st.p); if (p) { st.p = P.normalizar(p); if (st.mz) aplicarMezcla(st.mz, st.p); guardarAuto(); pintarTodo(); } }
  function rehacer() { const p = hist.rehacer(st.p); if (p) { st.p = P.normalizar(p); if (st.mz) aplicarMezcla(st.mz, st.p); guardarAuto(); pintarTodo(); } }
  q('#stUndo').addEventListener('click', deshacer); q('#stRedo').addEventListener('click', rehacer);
  const onKey = e => {
    if (!R.isConnected || e.target.closest('input[type=text],select,textarea')) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? rehacer() : deshacer(); }
    else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); rehacer(); }
    else if (e.code === 'Space' && !e.target.closest('button,input')) { e.preventDefault(); alternar(); }
  };
  window.addEventListener('keydown', onKey);

  // ---------- transporte ----------
  async function alternar() { if (seq.corriendo) seq.pausar(); else { mezcla(); await seq.iniciar(seq.desde); } }
  q('#stPlay').addEventListener('click', alternar);
  q('#stStop').addEventListener('click', () => seq.detener());
  q('#stIni').addEventListener('click', () => seq.situar(0));
  function pintarTransporte() {
    const b = q('#stPlay'); b.setAttribute('aria-pressed', String(seq.corriendo)); b.querySelector('span').textContent = seq.corriendo ? 'Pausa' : 'Reproducir';
    if (!seq.corriendo) pintarPos(seq.desde);
  }
  function pintarPos(k) {
    if (k == null) return; q('#stPos').textContent = (Math.floor(k / 16) + 1) + ' · ' + (Math.floor(k % 16 / 4) + 1) + ' · ' + (k % 4 + 1);
  }
  q('#stBpm').addEventListener('input', e => { st.p.bpm = +e.target.value; pintarBpm(); if (st.mz) st.mz.eco.setTempo(st.p.bpm); guardarAuto(); });
  function pintarBpm() { q('#stBpmV').textContent = st.p.bpm + ' BPM'; q('#stBpm').value = st.p.bpm; q('#stBpmTxt').textContent = st.p.bpm + ' BPM · paso = ' + num(duracionPaso(st.p.bpm) * 1000, 1) + ' ms'; }
  segmento(q('#stComp'), v => editar(() => {
    const n = +v; if (n === st.p.compases) return;
    if (n === 8) st.p.pistas.forEach(x => { x.notas = [...x.notas, ...x.notas.map(m => ({...m, p: m.p + 64}))]; });   // se duplica lo que había
    else st.p.pistas.forEach(x => { x.notas = x.notas.filter(m => m.p < 64).map(m => ({...m, l: Math.min(m.l, 64 - m.p)})); });
    st.p.compases = n; st.comp = Math.min(st.comp, n - 1); seq.situar(0); pintarTodo();
  }));

  // ---------- proyecto ----------
  q('#stNombre').addEventListener('input', e => { st.p.nombre = e.target.value || 'Sin título'; guardarAuto(); });
  q('#stEjemplo').addEventListener('change', e => { const id = e.target.value; e.target.value = ''; if (!id) return;
    if (st.p.pistas.some(x => x.notas.length) && !confirm('Se sustituirá el proyecto actual por el ejemplo. Si quieres conservarlo, guárdalo antes en JSON. ¿Continuar?')) return;
    hist.apuntar(st.p); pintarUndo(); reemplazar(P.ejemplo(id), 'Ejemplo cargado: puedes cambiarlo todo.'); });
  q('#stNuevo').addEventListener('click', () => { if (!confirm('¿Empezar un proyecto vacío? El actual se puede recuperar con Deshacer.')) return; hist.apuntar(st.p); pintarUndo(); reemplazar(P.nuevo()); });
  q('#stExp').addEventListener('click', () => descargar((st.p.nombre || 'proyecto').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') + '.json', P.exportarJSON(st.p)));
  q('#stImp').addEventListener('change', async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { const p = P.importarJSON(await f.text()); hist.apuntar(st.p); pintarUndo(); reemplazar(p, 'Proyecto abierto: ' + p.nombre); } catch (err) { aviso(R, 'Ese archivo no es un proyecto de SoundLab Studio válido.'); } });
  q('#stWav').addEventListener('click', async () => {
    const b = q('#stWav'); b.disabled = true; b.textContent = 'Exportando…';
    try { const buf = await renderizarProyecto(st.p, crearMezclador);
      const a = document.createElement('a'); a.href = URL.createObjectURL(wav(buf)); a.download = (st.p.nombre || 'proyecto').replace(/[^\p{L}\p{N} _-]/gu, '').trim().replace(/\s+/g, '-') + '.wav'; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      aviso(R, 'WAV exportado: ' + num(buf.duration, 1) + ' s, con la cola de los efectos.');
    } catch (err) { console.error(err); aviso(R, 'No se ha podido exportar.'); }
    b.disabled = false; b.textContent = 'Exportar WAV';
  });

  // ---------- pistas ----------
  function opcionesInstr(actual) {
    let h = `<option value="actual">${esc(actual.nombre)}</option>`;
    D.catalogo().forEach((g, gi) => { if (!g.items.length) return; h += `<optgroup label="${esc(g.grupo)}">` + g.items.map((x, ii) => `<option value="${gi}:${ii}">${esc(x.nombre)}</option>`).join('') + '</optgroup>'; });
    return h;
  }
  function pintarPistas() {
    q('#stTracks').innerHTML = st.p.pistas.map((x, i) => `<div class="st-track${i === st.sel ? ' sel' : ''}" role="listitem" data-i="${i}" style="--c:${COLORES[i]}">
      <button class="st-tsel" data-sel="${i}" aria-pressed="${i === st.sel}" title="Editar esta pista"><i></i><span>${i + 1}</span></button>
      <div class="st-tinfo"><input type="text" class="st-tname" data-nom="${i}" value="${esc(x.nombre)}" maxlength="24" aria-label="Nombre de la pista ${i + 1}">
       <div class="st-trow"><select data-ins="${i}" aria-label="Instrumento de la pista ${i + 1}">${opcionesInstr(x.instr)}</select>
       <button class="st-ttype" data-tipo="${i}" title="Cambiar entre percusión (golpes de disparo único) y melódica (notas con duración)">${x.tipo === 'percusion' ? 'Percusión' : 'Melódica'}</button></div></div>
      <div class="st-ms"><button class="st-m" data-mute="${i}" aria-pressed="${x.mute}" title="Silenciar">M</button><button class="st-s" data-solo="${i}" aria-pressed="${x.solo}" title="Solo">S</button></div></div>`).join('');
  }
  q('#stTracks').addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-sel]') || (t.closest('.st-track') && !t.closest('input,select,button'))) { st.sel = +t.closest('.st-track').dataset.i; ajustarOctava(); pintarTodo(); return; }
    const b = t.closest('button'); if (!b) return;
    if (b.dataset.tipo != null) { const i = +b.dataset.tipo; editar(() => { const x = st.p.pistas[i]; x.tipo = x.tipo === 'percusion' ? 'melodica' : 'percusion'; x.notas = x.tipo === 'percusion' ? x.notas.map(n => ({...n, l: 1, m: null})) : x.notas.map(n => ({...n, m: n.m == null ? (x.instr.nota || 60) : n.m})); }); st.sel = i; ajustarOctava(); pintarTodo(); }
    if (b.dataset.mute != null) cambiarMS(+b.dataset.mute, 'mute');
    if (b.dataset.solo != null) cambiarMS(+b.dataset.solo, 'solo');
  });
  q('#stTracks').addEventListener('change', e => {
    const s = e.target.closest('[data-ins]'), n = e.target.closest('[data-nom]');
    if (s) { const i = +s.dataset.ins; if (s.value === 'actual') return; const [g, k] = s.value.split(':').map(Number), x = D.catalogo()[g].items[k];
      editar(() => { st.p.pistas[i].instr = D.copia(x); }); pintarPistas(); pintarMixer(); oir(i, {p: 0, l: 2, m: x.nota || 60, vel: 1}); }
    if (n) { const i = +n.dataset.nom; editar(() => { st.p.pistas[i].nombre = n.value.trim() || 'Pista ' + (i + 1); }); pintarMixer(); pintarPads(); }
  });
  function cambiarMS(i, k) {
    editar(() => { st.p.pistas[i][k] = !st.p.pistas[i][k]; });
    if (st.mz) { const haySolo = st.p.pistas.some(x => x.solo); st.p.pistas.forEach((x, j) => { st.mz.canal(j).setMute(x.mute); st.mz.canal(j).setSolo(x.solo && haySolo); }); }
    $$(R, `[data-mute="${i}"],[data-mmute="${i}"]`).forEach(b => b.setAttribute('aria-pressed', String(st.p.pistas[i].mute)));
    $$(R, `[data-solo="${i}"],[data-msolo="${i}"]`).forEach(b => b.setAttribute('aria-pressed', String(st.p.pistas[i].solo)));
  }
  function oir(i, n) { M.activar(); programarNota(M.contexto(), mezcla(), null, st.p, i, {...n, eco: 0, rev: 0}, M.contexto().currentTime + 0.01); }

  // ---------- compás, herramientas ----------
  function pintarPager() {
    q('#stPager').innerHTML = '<span class="sn-u">Compás</span>' + Array.from({length: st.p.compases}, (_, c) => {
      const lleno = st.p.pistas.some(x => x.notas.some(n => n.p >= c * 16 && n.p < c * 16 + 16));
      return `<button data-c="${c}" aria-pressed="${c === st.comp}" class="${lleno ? 'lleno' : ''}">${c + 1}</button>`; }).join('');
  }
  q('#stPager').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (!b) return; st.comp = +b.dataset.c; pintarPager(); pintarEditor(); if (!seq.corriendo) seq.situar(st.comp * 16); });
  segmento(q('#stTool'), v => { st.tool = v; pintarHint(); });
  segmento(q('#stLen'), v => { st.len = +v; });
  const enCompas = (n, c) => n.p >= c * 16 && n.p < c * 16 + 16;
  function pistasDelEditor() { return st.p.pistas[st.sel].tipo === 'percusion' ? st.p.pistas.map((x, i) => x.tipo === 'percusion' ? i : -1).filter(i => i >= 0) : [st.sel]; }
  q('#stCopy').addEventListener('click', () => { st.copia = pistasDelEditor().map(i => ({i, notas: st.p.pistas[i].notas.filter(n => enCompas(n, st.comp)).map(n => ({...n, p: n.p - st.comp * 16}))})); q('#stPaste').disabled = false; aviso(R, 'Compás ' + (st.comp + 1) + ' copiado.'); });
  q('#stPaste').addEventListener('click', () => { if (!st.copia) return; editar(() => { st.copia.forEach(({i, notas}) => { const x = st.p.pistas[i]; x.notas = [...x.notas.filter(n => !enCompas(n, st.comp)), ...notas.map(n => ({...n, p: n.p + st.comp * 16, l: Math.min(n.l, total() - n.p - st.comp * 16)}))]; }); }); pintarEditor(); pintarPager(); });
  q('#stClear').addEventListener('click', () => { editar(() => pistasDelEditor().forEach(i => { st.p.pistas[i].notas = st.p.pistas[i].notas.filter(n => !enCompas(n, st.comp)); })); pintarEditor(); pintarPager(); });
  function pintarHint() {
    const perc = st.p.pistas[st.sel].tipo === 'percusion';
    q('#stHint').textContent = {poner: perc ? 'Clic en una casilla para poner o quitar un golpe. Cada golpe suena entero aunque el paso sea corto.' : 'Clic en un hueco para poner una nota con la duración elegida; clic en una nota para quitarla; arrastra su borde derecho para alargarla.',
      eco: 'Clic en un golpe o nota para mandarlo al eco (otra vez para quitarlo). Solo ese golpe va al eco, no toda la pista.',
      rev: 'Clic en un golpe o nota para mandarlo al muelle (otra vez para quitarlo).', borrar: 'Clic en un golpe o nota para borrarlo.'}[st.tool];
  }

  // ---------- rejilla de percusión ----------
  function pintarRejilla() {
    const g = q('#stGrid'), perc = st.p.pistas[st.sel].tipo === 'percusion';
    g.hidden = !perc; if (!perc) return;
    const filas = pistasDelEditor(), c0 = st.comp * 16;
    g.innerHTML = filas.map(i => { const x = st.p.pistas[i];
      return `<div class="st-gr${i === st.sel ? ' sel' : ''}" style="--c:${COLORES[i]}"><span class="st-grn">${esc(x.nombre)}</span>` + Array.from({length: 16}, (_, k) => {
        const n = x.notas.find(m => m.p === c0 + k); const cls = ['st-cell', k % 4 === 0 ? 'beat' : '', n ? 'on' : '', n && n.eco ? 'eco' : '', n && n.rev ? 'rev' : ''].join(' ');
        return `<button class="${cls}" data-g="${i}:${k}" aria-pressed="${!!n}" aria-label="${esc(x.nombre)}, compás ${st.comp + 1}, paso ${k + 1}"></button>`; }).join('') + '</div>'; }).join('')
      + '<div class="st-gr st-grnum"><span></span>' + Array.from({length: 16}, (_, k) => `<span>${k % 4 === 0 ? k / 4 + 1 : '·'}</span>`).join('') + '</div>';
  }
  q('#stGrid').addEventListener('click', e => {
    const b = e.target.closest('[data-g]'); if (!b) return; const [i, k] = b.dataset.g.split(':').map(Number), p = st.comp * 16 + k, x = st.p.pistas[i];
    const n = x.notas.find(m => m.p === p);
    editar(() => {
      if (st.tool === 'borrar') { if (n) x.notas = x.notas.filter(m => m !== n); }
      else if (st.tool === 'poner') { if (n) x.notas = x.notas.filter(m => m !== n); else x.notas.push({p, l: 1, m: null, vel: 1, eco: 0, rev: 0}); }
      else { const k2 = st.tool; if (n) n[k2] = n[k2] ? 0 : 0.85; else x.notas.push({p, l: 1, m: null, vel: 1, eco: k2 === 'eco' ? .85 : 0, rev: k2 === 'rev' ? .85 : 0}); }
    });
    const ahora = x.notas.find(m => m.p === p); if (ahora && !seq.corriendo) oir(i, ahora);
    st.sel = i; pintarPistas(); pintarRejilla(); pintarPager();
  });

  // ---------- piano roll ----------
  const FILAS = 24;
  function ajustarOctava() {
    const x = st.p.pistas[st.sel]; if (x.tipo !== 'melodica') return;
    const ms = x.notas.map(n => n.m).filter(m => m != null), centro = ms.length ? (Math.min(...ms) + Math.max(...ms)) / 2 : (x.instr.nota || 60);
    st.base = Math.max(24, Math.min(96, 12 * Math.round((centro - 12) / 12)));
  }
  const pintarOct = () => { q('#stOctV').textContent = nombreNota(st.base) + ' – ' + nombreNota(st.base + FILAS); };
  q('#stOctB').addEventListener('click', () => { st.base = Math.max(12, st.base - 12); pintarOct(); roll.repintar(); });
  q('#stOctS').addEventListener('click', () => { st.base = Math.min(96, st.base + 12); pintarOct(); roll.repintar(); });
  q('#stEsc').addEventListener('change', e => { editar(() => { st.p.escala.on = e.target.checked; }); roll.repintar(); });
  q('#stTon').addEventListener('change', e => { editar(() => { st.p.escala.tonica = +e.target.value; }); roll.repintar(); });
  q('#stEscT').addEventListener('change', e => { editar(() => { st.p.escala.tipo = e.target.value; }); roll.repintar(); });
  const TECLA = 46;
  function geoRoll(w, h) { const cw = (w - TECLA) / 16, ch = h / FILAS; return {cw, ch, X: k => TECLA + k * cw, Y: m => (st.base + FILAS - 1 - m) * ch, K: x => Math.floor((x - TECLA) / cw), Mi: y => st.base + FILAS - 1 - Math.floor(y / ch)}; }
  let pasoVivo = null;
  const roll = lienzo(q('#stRoll'), (c, w, h) => {
    const x = st.p.pistas[st.sel]; if (x.tipo !== 'melodica') return;
    const g = geoRoll(w, h), c0 = st.comp * 16, col = COLORES[st.sel];
    c.fillStyle = '#0b141c'; c.fillRect(0, 0, w, h);
    for (let r = 0; r < FILAS; r++) {
      const m = st.base + FILAS - 1 - r, negra = [1, 3, 6, 8, 10].includes(m % 12), ok = P.enEscala(m, st.p.escala), y = r * g.ch;
      c.fillStyle = !ok ? '#080d13' : negra ? '#0e1720' : '#121d28'; c.fillRect(TECLA, y, w - TECLA, g.ch);
      if (m % 12 === st.p.escala.tonica && st.p.escala.on) { c.fillStyle = '#36e2e80d'; c.fillRect(TECLA, y, w - TECLA, g.ch); }
      c.fillStyle = negra ? '#26303f' : '#dfe6f1'; c.fillRect(0, y + .5, TECLA - 2, g.ch - 1);
      if (m % 12 === 0 || g.ch > 16) { c.fillStyle = negra ? '#9fb0c6' : '#3a4a60'; c.font = (g.ch > 16 ? 10 : 9) + 'px JetBrains Mono, monospace'; c.textAlign = 'left'; c.fillText(nombreNota(m), 3, y + g.ch * .72); }
    }
    for (let k = 0; k <= 16; k++) { c.strokeStyle = k % 4 === 0 ? '#2c3d52' : '#17222e'; c.beginPath(); c.moveTo(g.X(k) + .5, 0); c.lineTo(g.X(k) + .5, h); c.stroke(); }
    for (let r = 0; r <= FILAS; r++) { c.strokeStyle = (st.base + FILAS - r) % 12 === 0 ? '#2c3d52' : '#141e29'; c.beginPath(); c.moveTo(TECLA, r * g.ch + .5); c.lineTo(w, r * g.ch + .5); c.stroke(); }
    if (pasoVivo != null && pasoVivo >= c0 && pasoVivo < c0 + 16) { c.fillStyle = '#ffffff10'; c.fillRect(g.X(pasoVivo - c0), 0, g.cw, h); }
    for (const n of x.notas) {
      if (n.m < st.base || n.m >= st.base + FILAS || n.p + n.l <= c0 || n.p >= c0 + 16) continue;
      const x0 = g.X(Math.max(0, n.p - c0)), x1 = g.X(Math.min(16, n.p + n.l - c0)), y = g.Y(n.m);
      c.fillStyle = col; c.globalAlpha = .35 + .65 * n.vel; c.fillRect(x0 + 1, y + 1, x1 - x0 - 2, g.ch - 2); c.globalAlpha = 1;
      if (n.p < c0) { c.fillStyle = '#0008'; c.fillRect(x0 + 1, y + 1, 4, g.ch - 2); }
      if (n.eco) { c.fillStyle = '#ffb347'; c.fillRect(x0 + 2, y + 2, 6, 6); }
      if (n.rev) { c.fillStyle = '#c58cff'; c.fillRect(x0 + 10, y + 2, 6, 6); }
      if (n.p + n.l <= c0 + 16) { c.fillStyle = '#ffffff99'; c.fillRect(x1 - 4, y + 3, 2, g.ch - 6); }
    }
  });
  const cvR = q('#stRoll'); let arr = null;
  function notaEn(ev) {
    const r = cvR.getBoundingClientRect(), g = geoRoll(r.width, r.height), x = ev.clientX - r.left, y = ev.clientY - r.top;
    const k = g.K(x), m = g.Mi(y), p = st.comp * 16 + k;
    const n = st.p.pistas[st.sel].notas.find(z => z.m === m && z.p <= p && p < z.p + z.l);
    const borde = n && n.p + n.l <= st.comp * 16 + 16 && Math.abs(x - g.X(n.p + n.l - st.comp * 16)) < Math.max(6, g.cw * .25);
    return {x, y, k, m, p, n, borde, g, enTecla: x < TECLA};
  }
  cvR.addEventListener('pointerdown', ev => {
    const h = notaEn(ev), x = st.p.pistas[st.sel];
    if (h.m < st.base || h.m >= st.base + FILAS) return;
    if (h.enTecla) { oir(st.sel, {p: 0, l: 2, m: h.m, vel: 1}); return; }
    if (h.k < 0 || h.k > 15) return;
    ev.preventDefault();
    if (h.n && h.borde && st.tool === 'poner') { hist.apuntar(st.p); pintarUndo(); arr = {n: h.n}; cvR.setPointerCapture(ev.pointerId); return; }
    if (h.n) {
      editar(() => { if (st.tool === 'eco' || st.tool === 'rev') h.n[st.tool] = h.n[st.tool] ? 0 : .85; else x.notas = x.notas.filter(z => z !== h.n); });
    } else if (st.tool !== 'borrar') {
      if (!P.enEscala(h.m, st.p.escala)) { aviso(R, nombreNota(h.m) + ' no está en la escala elegida.'); return; }
      const n = {p: h.p, l: Math.min(st.len, total() - h.p), m: h.m, vel: 1, eco: st.tool === 'eco' ? .85 : 0, rev: st.tool === 'rev' ? .85 : 0};
      editar(() => { x.notas.push(n); }); if (!seq.corriendo) oir(st.sel, n);
    }
    roll.repintar(); pintarPager();
  });
  cvR.addEventListener('pointermove', ev => {
    const h = notaEn(ev);
    if (!arr) { cvR.style.cursor = h.n && h.borde && st.tool === 'poner' ? 'ew-resize' : h.enTecla ? 'pointer' : 'crosshair'; return; }
    const fin = Math.max(arr.n.p + 1, Math.min(total(), st.comp * 16 + Math.round((h.x - TECLA) / h.g.cw)));
    if (fin - arr.n.p !== arr.n.l) { arr.n.l = fin - arr.n.p; roll.repintar(); }
  });
  const finArr = () => { if (arr) { arr = null; guardarAuto(); } };
  cvR.addEventListener('pointerup', finArr); cvR.addEventListener('pointercancel', finArr);

  function pintarEditor() {
    const perc = st.p.pistas[st.sel].tipo === 'percusion';
    $$(R, '.st-only-mel').forEach(el => { el.hidden = perc; });
    q('#stEsc').checked = st.p.escala.on; q('#stTon').value = st.p.escala.tonica; q('#stEscT').value = st.p.escala.tipo;
    pintarOct(); pintarRejilla(); roll.repintar(); pintarHint();
  }

  // ---------- mesa de mezclas ----------
  const faders = [];
  function pintarMixer() {
    const ch = st.p.pistas.map((x, i) => `<div class="st-strip" style="--c:${COLORES[i]}" data-ch="${i}">
      <b class="st-sn" title="${esc(x.nombre)}">${esc(x.nombre)}</b><small class="st-si">${esc(x.instr.nombre)}</small>
      <label class="st-knob">Eco<input type="range" min="0" max="100" value="${Math.round(x.eco * 100)}" data-env="eco:${i}"><em>${Math.round(x.eco * 100)}</em></label>
      <label class="st-knob">Muelle<input type="range" min="0" max="100" value="${Math.round(x.rev * 100)}" data-env="rev:${i}"><em>${Math.round(x.rev * 100)}</em></label>
      <label class="st-knob">Pan<input type="range" min="-100" max="100" value="${Math.round(x.pan * 100)}" data-pan="${i}"><em>${x.pan === 0 ? 'C' : (x.pan < 0 ? 'I ' : 'D ') + Math.abs(Math.round(x.pan * 100))}</em></label>
      <div class="st-fw"><div class="st-fader" data-fd="${i}"></div><canvas class="st-vu" data-vu="${i}" aria-hidden="true"></canvas></div>
      <span class="st-db" data-db="${i}">${txtDb(x.vol)}</span>
      <div class="st-ms"><button class="st-m" data-mmute="${i}" aria-pressed="${x.mute}">M</button><button class="st-s" data-msolo="${i}" aria-pressed="${x.solo}">S</button></div></div>`).join('');
    const ret = (id, nom, db) => `<div class="st-strip ret" data-ret="${id}"><b class="st-sn">${nom}</b><small class="st-si">retorno</small><div class="st-sp"></div><div class="st-fw"><div class="st-fader" data-fd="${id}"></div><canvas class="st-vu" data-vu="${id}" aria-hidden="true"></canvas></div><span class="st-db" data-db="${id}">${txtDb(db)}</span><div class="st-ms"></div></div>`;
    q('#stStrips').innerHTML = ch + ret('eco', 'Eco', st.p.eco.retorno) + ret('rev', 'Muelle', st.p.muelle.retorno) + ret('master', 'Master', st.p.master);
    faders.length = 0;
    $$(R, '[data-fd]').forEach(el => {
      const id = el.dataset.fd, get = () => id === 'eco' ? st.p.eco.retorno : id === 'rev' ? st.p.muelle.retorno : id === 'master' ? st.p.master : st.p.pistas[+id].vol;
      faders.push(fader(el, {valor: faderDeDb(get()), paso: 0.005, etiqueta: 'Volumen ' + id, onCambio: v => {
        const db = Math.max(-60, dbDeFader(v)), t = M.contexto().currentTime;      // se guarda −60 y a la mesa va −∞
        if (id === 'eco') { st.p.eco.retorno = db; if (st.mz) st.mz.eco.setRetorno(dbDsp(db), t); }
        else if (id === 'rev') { st.p.muelle.retorno = db; if (st.mz) st.mz.reverb.setRetorno(dbDsp(db), t); }
        else if (id === 'master') { st.p.master = db; if (st.mz) st.mz.master.setVolumen(dbDsp(db), t); }
        else { st.p.pistas[+id].vol = db; if (st.mz) st.mz.canal(+id).setVolumen(dbDsp(db), t); }
        q(`[data-db="${id}"]`).textContent = txtDb(dbDeFader(v)); guardarAuto();
      }}));
    });
  }
  q('#stStrips').addEventListener('input', e => {
    const t = e.target, v = +t.value;
    if (t.dataset.env) { const [k, i] = t.dataset.env.split(':'); st.p.pistas[+i][k] = v / 100; if (st.mz) st.mz.canal(+i).setEnvio(k, v / 100); t.nextElementSibling.textContent = v; }
    if (t.dataset.pan) { const i = +t.dataset.pan; st.p.pistas[i].pan = v / 100; if (st.mz) st.mz.canal(i).setPan(v / 100); t.nextElementSibling.textContent = v === 0 ? 'C' : (v < 0 ? 'I ' : 'D ') + Math.abs(v); }
    guardarAuto();
  });
  q('#stStrips').addEventListener('dblclick', e => { const t = e.target.closest('[data-pan]'); if (t) { t.value = 0; t.dispatchEvent(new Event('input', {bubbles: true})); } });
  q('#stStrips').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.mmute != null) cambiarMS(+b.dataset.mmute, 'mute'); if (b.dataset.msolo != null) cambiarMS(+b.dataset.msolo, 'solo'); });
  function medidores() {
    if (!st.mz) return;
    $$(R, '[data-vu]').forEach(cv => {
      const id = cv.dataset.vu;
      const m = id === 'master' ? st.mz.master.medidor() : id === 'eco' ? st.mz.eco.medidor() : id === 'rev' ? st.mz.reverb.medidor() : st.mz.canal(+id).medidor();
      if (cv.width !== 8 || cv.height !== cv.clientHeight) { cv.width = 8; cv.height = cv.clientHeight || 120; }
      const c = cv.getContext('2d'), H = cv.height, y = v => H * (1 - Math.max(0, (v + 60) / 60));
      c.clearRect(0, 0, 8, H); const g = c.createLinearGradient(0, H, 0, 0); g.addColorStop(0, '#1a8f95'); g.addColorStop(.75, '#36e2e8'); g.addColorStop(.9, '#ffd166'); g.addColorStop(1, '#ff7a7a');
      c.fillStyle = g; c.fillRect(0, y(m.rms), 8, H - y(m.rms)); c.fillStyle = '#fff'; c.fillRect(0, y(m.pico), 8, 2);
    });
  }

  // ---------- Modo Dub ----------
  const hzFiltro = v => 60 * Math.pow(12000 / 60, v / 1000), vFiltro = hz => Math.round(1000 * Math.log(hz / 60) / Math.log(12000 / 60));
  q('#stDub').addEventListener('click', () => { st.dub = !st.dub; q('#stDub').setAttribute('aria-pressed', String(st.dub)); q('#stDubPanel').hidden = !st.dub; R.classList.toggle('dub', st.dub); q('#stDubL').textContent = st.dub ? 'OCULTAR' : 'MOSTRAR'; if (st.dub) q('#stDubPanel').scrollIntoView({behavior: 'smooth', block: 'start'}); if (st.dub) { mezcla(); pintarDub(); } });
  function pintarDub() {
    const e = st.p.eco; marcarSeg(q('#stEcoSub'), e.sub);
    q('#stEcoFb').value = Math.round(e.fb * 100); q('#stEcoFbV').textContent = Math.round(e.fb * 100) + ' %';
    q('#stEcoF').value = vFiltro(e.filtro); q('#stEcoFV').textContent = num(e.filtro, 0) + ' Hz';
    q('#stEcoR').value = Math.round(e.retorno); q('#stEcoRV').textContent = txtDb(e.retorno);
    q('#stRevR').value = Math.round(st.p.muelle.retorno); q('#stRevRV').textContent = txtDb(st.p.muelle.retorno);
    marcarSeg(q('#stFilt'), st.p.filtro.tipo); q('#stFiltF').value = vFiltro(st.p.filtro.hz); q('#stFiltV').textContent = num(st.p.filtro.hz, 0) + ' Hz';
    pintarPads();
  }
  function pintarPads() {
    q('#stPads').innerHTML = st.p.pistas.map((x, i) => `<div class="st-pad" style="--c:${COLORES[i]}"><b>${esc(x.nombre)}</b><button data-pe="${i}">Eco</button><button data-pr="${i}">Muelle</button><button data-pd="${i}">Corte</button></div>`).join('');
  }
  segmento(q('#stEcoSub'), v => { st.p.eco.sub = v; mezcla().eco.setSubdivision(v); guardarAuto(); });
  const dubR = (id, f) => q(id).addEventListener('input', e => { f(+e.target.value); pintarDub(); guardarAuto(); });
  dubR('#stEcoFb', v => { st.p.eco.fb = v / 100; mezcla().eco.setRealimentacion(v / 100); });
  dubR('#stEcoF', v => { st.p.eco.filtro = Math.round(hzFiltro(v)); mezcla().eco.setFiltro(st.p.eco.filtro); });
  dubR('#stEcoR', v => { st.p.eco.retorno = v; mezcla().eco.setRetorno(dbDsp(v)); faders[6] && faders[6].set(faderDeDb(v)); q('[data-db="eco"]').textContent = txtDb(v); });
  dubR('#stRevR', v => { st.p.muelle.retorno = v; mezcla().reverb.setRetorno(dbDsp(v)); faders[7] && faders[7].set(faderDeDb(v)); q('[data-db="rev"]').textContent = txtDb(v); });
  segmento(q('#stFilt'), v => { st.p.filtro.tipo = v; filtroMaster(mezcla(), v, st.p.filtro.hz); pintarDub(); guardarAuto(); });
  q('#stFiltF').addEventListener('input', e => { st.p.filtro.hz = Math.round(hzFiltro(+e.target.value)); if (st.p.filtro.tipo !== 'off') filtroMaster(mezcla(), st.p.filtro.tipo, st.p.filtro.hz); q('#stFiltV').textContent = num(st.p.filtro.hz, 0) + ' Hz'; guardarAuto(); });
  q('#stPads').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; M.activar(); const mz = mezcla(), t = M.contexto().currentTime, tiempo = 60 / st.p.bpm;
    if (b.dataset.pe != null) lanzarEco(mz, +b.dataset.pe, t, tiempo, 1);
    if (b.dataset.pr != null) lanzarReverb(mz, +b.dataset.pr, t, tiempo, 1);
    if (b.dataset.pd != null) drop(mz, +b.dataset.pd, t, tiempo * 4);
    b.classList.add('on'); setTimeout(() => b.classList.remove('on'), b.dataset.pd != null ? tiempo * 4000 : tiempo * 1000);
  });
  q('#stSiren').addEventListener('click', () => {
    M.activar(); const mz = mezcla(), c = M.contexto(), sir = D.copia(D.SINTETICOS.find(x => x.id === 'preset-sirena')), i = 5, t = c.currentTime + 0.01;
    const nodo = mz.nodoEvento(i, {eco: 0.8, rev: 0.3}, t + 4);
    const v = M.tocar(sir, M.hzDeMidi(72), {t0: t, dur: 60 / st.p.bpm * 4, destino: nodo}); mz.finalizarEvento(nodo, v ? v.fin : t);
  });

  // ---------- animación: posición, cursor y medidores ----------
  function bucle() {
    if (!R.isConnected) return;
    const k = seq.corriendo ? seq.pasoActual() : null;
    if (k != null) {
      pintarPos(k);
      if (k !== pasoVivo) {
        pasoVivo = k; $$(R, '.st-cell.now').forEach(x => x.classList.remove('now'));
        if (Math.floor(k / 16) === st.comp) $$(R, `.st-cell[data-g$=":${k % 16}"]`).forEach(x => x.classList.add('now'));
        roll.repintar();
      }
    } else if (pasoVivo != null && !seq.corriendo) { pasoVivo = null; $$(R, '.st-cell.now').forEach(x => x.classList.remove('now')); roll.repintar(); }
    if (roll.visible || document.visibilityState === 'visible') medidores();
    st.raf = requestAnimationFrame(bucle);
  }

  function pintarTodo() {
    q('#stNombre').value = st.p.nombre; pintarBpm(); marcarSeg(q('#stComp'), String(st.p.compases));
    marcarSeg(q('#stTool'), st.tool); marcarSeg(q('#stLen'), String(st.len));
    pintarPistas(); pintarPager(); pintarEditor(); pintarMixer(); pintarUndo(); pintarTransporte(); if (st.dub) pintarDub();
  }

  // Instrumento enviado desde Timbre o Envolvente
  const enviado = P.recogerInstrumento();
  if (enviado) {
    let i = st.sel; if (st.p.pistas[i].tipo !== 'melodica') i = Math.max(0, st.p.pistas.findIndex(x => x.tipo === 'melodica'));
    hist.apuntar(st.p); st.p.pistas[i].instr = enviado; st.sel = i; guardarAuto();
    setTimeout(() => aviso(R, '«' + enviado.nombre + '» está ahora en la pista ' + (i + 1) + ' (' + st.p.pistas[i].nombre + '). Puedes cambiarlo en su selector.'), 300);
  }
  ajustarOctava(); pintarTodo(); bucle();
  const onVis = () => { if (document.hidden && seq.corriendo) seq.pausar(); };
  document.addEventListener('visibilitychange', onVis);

  return {
    parar() { seq.detener(); M.silenciarTodo(); if (st.mz) { st.mz.destruir(); st.mz = null; } },
    desmontar() {
      seq.destruir(); cancelAnimationFrame(st.raf); guardarAuto.cancel(); P.guardarActual(st.p);
      window.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onVis);
      roll.destruir(); if (st.mz) { st.mz.destruir(); st.mz = null; }
    }
  };
}
