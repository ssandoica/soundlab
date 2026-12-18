/* SoundLab · UD2 · Síntesis · Pantalla 04: Dub en directo (Claude).
   Mesa para tocar en directo el proyecto de Studio: una columna por pista con volumen, envíos continuos
   al eco y al muelle, botones momentáneos (mantener pulsado) y corte. Sin interruptor de "modo":
   entrar aquí ya es tocar. El sonido del eco, el muelle y los envíos momentáneos es de GPT (dub.js). */
import * as M from './motor.js';
import * as D from './datos.js';
import * as DUB from './dub.js';
import {dbDsp, duracionPaso} from './secuenciador.js';
import {sesion, escuchar} from './sesion.js';
import {COLORES, faderDeDb, txtDb, dbDeFaderGuardado} from './studio.js';
import {$, $$, esc, num, lienzo, fader, segmento, marcarSeg, aviso, pestanas} from './ui.js';

const TECLAS_CORTE = ['KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY'];
const LETRA_CORTE = ['Q', 'W', 'E', 'R', 'T', 'Y'];

const PLANTILLA = `<section class="lab on sn-lab st-lab dd-lab" id="lab-dub">
<div class="labhead"><span class="kicker">SÍNTESIS Y PRODUCCIÓN MUSICAL · 4 DE 4</span><h2>Dub en directo</h2><p>Aquí suena el proyecto de Studio y tú lo mezclas en directo. Mantén pulsado ECO o MUELLE en una pista para mandarla al efecto; al soltar, vuelve a su nivel. Las repeticiones siguen sonando aunque cortes la pista.</p></div>
${pestanas('dub')}
<div class="panel dd-top">
 <div class="st-trans">
  <div class="st-tbtn"><button class="sn-btn" id="ddIni" title="Volver al principio">⏮</button><button class="sn-play" id="ddPlay" aria-pressed="false"><i></i><span>Reproducir</span></button><button class="sn-btn" id="ddStop">■ Detener</button></div>
  <div class="sn-lcd st-lcd"><small>COMPÁS · TIEMPO</small><b id="ddPos">1 · 1</b><span id="ddInfo"></span></div>
  <div class="dd-mini"><canvas id="ddMini" role="img" aria-label="Posición dentro del bucle"></canvas></div>
 </div>
 <p class="sn-note" id="ddVacio" hidden>El proyecto está vacío. Ve a Studio y pon algunas notas o carga un ejemplo (el dub es el más indicado).</p>
</div>

<div class="panel dd-fx">
 <div class="dd-fxg">
  <div class="dd-box"><h4>Eco de cinta</h4>
   <span class="sn-u">Tiempo entre repeticiones</span>
   <div class="sn-seg sm" id="ddSub" role="group" aria-label="Tiempo del eco"><button data-v="1/16">1/16</button><button data-v="1/8">1/8</button><button data-v="1/8.">1/8 con puntillo</button><button data-v="1/4">1/4</button><button data-v="1/4.">1/4 con puntillo</button><button data-v="1/2">1/2</button></div>
   <label class="sn-lab-r">Repeticiones <b id="ddFbV"></b><input type="range" id="ddFb" min="0" max="95" step="1"></label>
   <label class="sn-lab-r">Tono de las repeticiones <b id="ddTonV"></b><input type="range" id="ddTon" min="0" max="1000" step="1"></label>
  </div>
  <div class="dd-box"><h4>Filtro general</h4>
   <div class="sn-seg sm" id="ddFilt" role="group" aria-label="Filtro general"><button data-v="off">Sin filtro</button><button data-v="paso-bajo">Quitar agudos</button><button data-v="paso-alto">Quitar graves</button></div>
   <label class="sn-lab-r">Barrido <b id="ddFiltV"></b><input type="range" id="ddFiltF" min="0" max="1000" step="1" class="dd-sweep"></label>
  </div>
  <div class="dd-box"><h4>Botones momentáneos</h4>
   <label class="sn-lab-r">Intensidad al pulsar ECO o MUELLE <b id="ddIntV"></b><input type="range" id="ddInt" min="10" max="100" step="5"></label>
   <button class="dd-siren" id="ddSiren" title="Lanza la sirena por la pista 6 con eco (tecla S)">Sirena <kbd>S</kbd></button>
  </div>
 </div>
</div>

<div class="panel dd-desk"><div class="dd-cols" id="ddCols"></div>
 <p class="sn-note dd-keys">Teclado: mantener <kbd>1</kbd>…<kbd>6</kbd> = ECO de esa pista · <kbd>Mayús</kbd> + número = MUELLE · <kbd>Q</kbd>…<kbd>Y</kbd> = cortar o devolver la pista · <kbd>Espacio</kbd> = reproducir o pausar · <kbd>S</kbd> = sirena.</p>
</div>
<p class="safety">Escucha segura: empieza con el volumen físico bajo. Con muchas repeticiones el eco crece: bájalas o usa «Parar todo».</p>
</section>`;

export function crearDub(raiz) {
  raiz.innerHTML = PLANTILLA;
  const R = raiz.firstElementChild, q = s => $(R, s), S = sesion();
  const st = {int: 1, abiertos: new Set(), raf: 0, paso: null};
  const t = () => M.contexto().currentTime;

  // ---------- envíos momentáneos (API de GPT con alternativa) ----------
  function abrir(i, tipo, origen) {
    const clave = i + tipo + origen; if (st.abiertos.has(clave)) return; st.abiertos.add(clave);
    M.activar(); const mz = S.mezcla();
    if (DUB.abrirEnvio) DUB.abrirEnvio(mz, i, tipo, st.int, t(), origen);
    else mz.canal(i).setEnvio(tipo, Math.max(st.int, S.p.pistas[i][tipo]), t());   // si aún no existe la API: subir el envío y bajarlo al soltar
    luz(i, tipo);
  }
  function cerrar(i, tipo, origen) {
    const clave = i + tipo + origen; if (!st.abiertos.delete(clave)) return;
    const mz = S.mezcla();
    if (DUB.cerrarEnvio) DUB.cerrarEnvio(mz, i, tipo, t(), origen);
    else if (![...st.abiertos].some(k => k.startsWith(i + tipo))) mz.canal(i).setEnvio(tipo, S.p.pistas[i][tipo], t());
    luz(i, tipo);
  }
  function cerrarTodos() {
    for (const k of [...st.abiertos]) { const i = +k[0], tipo = k.slice(1, 4), origen = k.slice(4); cerrar(i, tipo, origen); }
    if (S.mz && DUB.cerrarTodosLosEnvios) DUB.cerrarTodosLosEnvios(S.mz, t());
  }
  const luz = (i, tipo) => { const on = [...st.abiertos].some(k => k.startsWith(i + tipo)); const b = q(`[data-mom="${tipo}:${i}"]`); if (b) b.classList.toggle('on', on); const col = q(`.dd-col[data-i="${i}"]`); if (col) col.classList.toggle('envia', [...st.abiertos].some(k => k[0] === String(i))); };
  q('#ddInt').addEventListener('input', e => {
    st.int = +e.target.value / 100; q('#ddIntV').textContent = e.target.value + ' %';
    if (DUB.ajustarEnvioAbierto && S.mz) for (const k of st.abiertos) DUB.ajustarEnvioAbierto(S.mz, +k[0], k.slice(1, 4), st.int, t(), k.slice(4));
  });

  // ---------- columnas ----------
  const faders = [];
  function pintarColumnas() {
    q('#ddCols').innerHTML = S.p.pistas.map((x, i) => `<div class="dd-col${x.mute ? ' cortada' : ''}" data-i="${i}" style="--c:${COLORES[i]}">
      <div class="dd-name"><b>${i + 1} · ${esc(x.nombre)}</b><small>${esc(x.instr.nombre)}</small></div>
      <div class="dd-sends">
       <div class="dd-send eco"><span>Eco</span><div class="dd-kn" data-env="eco:${i}"></div><em data-envv="eco:${i}">${Math.round(x.eco * 100)}</em>
        <button class="dd-mom eco" data-mom="eco:${i}" title="Mantén pulsado: esta pista entra al eco (tecla ${i + 1})">ECO<kbd>${i + 1}</kbd></button></div>
       <div class="dd-send rev"><span>Muelle</span><div class="dd-kn" data-env="rev:${i}"></div><em data-envv="rev:${i}">${Math.round(x.rev * 100)}</em>
        <button class="dd-mom rev" data-mom="rev:${i}" title="Mantén pulsado: esta pista entra al muelle (Mayús + ${i + 1})">MUELLE<kbd>⇧${i + 1}</kbd></button></div>
      </div>
      <div class="dd-vol"><div class="st-fw"><div class="st-fader" data-dfd="${i}"></div><canvas class="st-vu" data-dvu="${i}" aria-hidden="true"></canvas></div><span class="st-db" data-ddb="${i}">${txtDb(x.vol)}</span></div>
      <button class="dd-cut" data-cut="${i}" aria-pressed="${x.mute}" title="Corta la pista; las repeticiones que ya suenan siguen (tecla ${LETRA_CORTE[i]})">${x.mute ? 'CORTADA' : 'CORTE'}<kbd>${LETRA_CORTE[i]}</kbd></button>
     </div>`).join('');
    faders.length = 0;
    $$(R, '[data-dfd]').forEach(el => { const i = +el.dataset.dfd;
      faders[i] = fader(el, {valor: faderDeDb(S.p.pistas[i].vol), paso: 0.005, etiqueta: 'Volumen de ' + S.p.pistas[i].nombre, onCambio: v => {
        const db = dbDeFaderGuardado(v); S.p.pistas[i].vol = db; if (S.mz) S.mz.canal(i).setVolumen(dbDsp(db), t()); q(`[data-ddb="${i}"]`).textContent = txtDb(db <= -60 ? -Infinity : db); S.guardar(); }}); });
    $$(R, '[data-env]').forEach(el => { const [tipo, i] = el.dataset.env.split(':');
      fader(el, {valor: S.p.pistas[+i][tipo], paso: 0.01, etiqueta: 'Envío de ' + S.p.pistas[+i].nombre + ' al ' + (tipo === 'eco' ? 'eco' : 'muelle'), onCambio: v => {
        S.p.pistas[+i][tipo] = v; q(`[data-envv="${tipo}:${i}"]`).textContent = Math.round(v * 100);
        if (S.mz && !(DUB.abrirEnvio == null && [...st.abiertos].some(k => k.startsWith(i + tipo)))) S.mz.canal(+i).setEnvio(tipo, v, t()); S.guardar(); }}); });
  }
  // botones momentáneos con ratón o dedo
  q('#ddCols').addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-mom]'); if (!b) return; e.preventDefault(); b.setPointerCapture(e.pointerId);
    const [tipo, i] = b.dataset.mom.split(':'); abrir(+i, tipo, 'p' + e.pointerId);
    const fin = () => { cerrar(+i, tipo, 'p' + e.pointerId); b.removeEventListener('pointerup', fin); b.removeEventListener('pointercancel', fin); b.removeEventListener('lostpointercapture', fin); };
    b.addEventListener('pointerup', fin); b.addEventListener('pointercancel', fin); b.addEventListener('lostpointercapture', fin);
  });
  q('#ddCols').addEventListener('click', e => { const b = e.target.closest('[data-cut]'); if (b) cortar(+b.dataset.cut); });
  function cortar(i) {
    S.p.pistas[i].mute = !S.p.pistas[i].mute; S.guardar();
    if (S.mz || S.seq.corriendo) S.mezcla().canal(i).setMute(S.p.pistas[i].mute, t());
    const b = q(`[data-cut="${i}"]`); b.setAttribute('aria-pressed', String(S.p.pistas[i].mute)); b.firstChild.textContent = S.p.pistas[i].mute ? 'CORTADA' : 'CORTE';
    q(`.dd-col[data-i="${i}"]`).classList.toggle('cortada', S.p.pistas[i].mute);
  }

  // ---------- teclado ----------
  const enCampo = el => el && el.closest && el.closest('input[type=text],select,textarea');
  const onDown = e => {
    if (!R.isConnected || enCampo(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    const d = /^Digit([1-6])$/.exec(e.code);
    if (d) { e.preventDefault(); if (!e.repeat) abrir(+d[1] - 1, e.shiftKey ? 'rev' : 'eco', 'k' + e.code); return; }
    const c = TECLAS_CORTE.indexOf(e.code); if (c >= 0) { e.preventDefault(); if (!e.repeat) cortar(c); return; }
    if (e.code === 'KeyS' && !e.repeat) { e.preventDefault(); sirena(); return; }
    if (e.code === 'Space' && !e.repeat && !e.target.closest('button,input')) { e.preventDefault(); alternar(); }
  };
  const onUp = e => { const d = /^Digit([1-6])$/.exec(e.code); if (d) { cerrar(+d[1] - 1, 'eco', 'k' + e.code); cerrar(+d[1] - 1, 'rev', 'k' + e.code); } };
  const onBlur = () => cerrarTodos();
  window.addEventListener('keydown', onDown); window.addEventListener('keyup', onUp); window.addEventListener('blur', onBlur);

  // ---------- efectos generales ----------
  const hzF = v => 60 * Math.pow(12000 / 60, v / 1000), vF = hz => Math.round(1000 * Math.log(hz / 60) / Math.log(12000 / 60));
  function pintarFx() {
    const e = S.p.eco; marcarSeg(q('#ddSub'), e.sub);
    q('#ddFb').value = Math.round(e.fb * 100); q('#ddFbV').textContent = Math.round(e.fb * 100) + ' %';
    q('#ddTon').value = vF(e.filtro); q('#ddTonV').textContent = e.filtro < 1800 ? 'oscuro' : e.filtro < 4500 ? 'medio' : 'brillante';
    marcarSeg(q('#ddFilt'), S.p.filtro.tipo); q('#ddFiltF').value = vF(S.p.filtro.hz); q('#ddFiltV').textContent = num(S.p.filtro.hz, 0) + ' Hz';
    q('#ddInt').value = Math.round(st.int * 100); q('#ddIntV').textContent = Math.round(st.int * 100) + ' %';
  }
  segmento(q('#ddSub'), v => { S.p.eco.sub = v; S.mezcla().eco.setSubdivision(v, t()); S.guardar(); });
  q('#ddFb').addEventListener('input', e => { S.p.eco.fb = +e.target.value / 100; S.mezcla().eco.setRealimentacion(S.p.eco.fb, t()); pintarFx(); S.guardar(); });
  q('#ddTon').addEventListener('input', e => { S.p.eco.filtro = Math.round(hzF(+e.target.value)); S.mezcla().eco.setFiltro(S.p.eco.filtro, t()); pintarFx(); S.guardar(); });
  segmento(q('#ddFilt'), v => { S.p.filtro.tipo = v; DUB.filtroMaster(S.mezcla(), v, S.p.filtro.hz, t()); pintarFx(); S.guardar(); });
  q('#ddFiltF').addEventListener('input', e => {
    S.p.filtro.hz = Math.round(hzF(+e.target.value));
    if (S.p.filtro.tipo === 'off') { S.p.filtro.tipo = 'paso-bajo'; aviso(R, 'Filtro activado: quitar agudos. Cambia el tipo arriba.'); }
    DUB.filtroMaster(S.mezcla(), S.p.filtro.tipo, S.p.filtro.hz, t()); pintarFx(); S.guardar();
  });
  function sirena() {
    M.activar(); const mz = S.mezcla(), sir = D.copia(D.SINTETICOS.find(x => x.id === 'preset-sirena')), i = 5, t0 = t() + 0.01, dur = 60 / S.p.bpm * 4;
    const nodo = mz.nodoEvento(i, {eco: 0.8, rev: 0.3}, t0 + dur + 2);
    const v = M.tocar(sir, M.hzDeMidi(72), {t0, dur, destino: nodo, alCambiarFin: f => mz.finalizarEvento(nodo, f)}); mz.finalizarEvento(nodo, v ? v.fin : t0);
    const b = q('#ddSiren'); b.classList.add('on'); setTimeout(() => b.classList.remove('on'), dur * 1000);
  }
  q('#ddSiren').addEventListener('click', sirena);

  // ---------- transporte y posición ----------
  const alternar = async () => { if (S.seq.corriendo) S.seq.pausar(); else { S.mezcla(); await S.seq.iniciar(S.seq.desde); } };
  q('#ddPlay').addEventListener('click', alternar);
  q('#ddStop').addEventListener('click', () => S.seq.detener());
  q('#ddIni').addEventListener('click', () => S.seq.situar(0));
  function pintarTransporte() {
    const b = q('#ddPlay'); b.setAttribute('aria-pressed', String(S.seq.corriendo)); b.querySelector('span').textContent = S.seq.corriendo ? 'Pausa' : 'Reproducir';
    q('#ddInfo').textContent = S.p.nombre + ' · ' + S.p.bpm + ' BPM';
    q('#ddVacio').hidden = S.p.pistas.some(x => x.notas.length);
    mini.repintar();
  }
  const mini = lienzo(q('#ddMini'), (c, w, h) => {
    const n = S.p.compases * 16, X = k => k / n * w, fila = (h - 12) / 6;
    c.fillStyle = '#0b141c'; c.fillRect(0, 0, w, h);
    S.p.pistas.forEach((x, i) => { c.fillStyle = COLORES[i]; c.globalAlpha = x.mute ? .25 : .8; for (const nt of x.notas) c.fillRect(X(nt.p), 10 + i * fila + 1, Math.max(1.5, (x.tipo === 'percusion' ? 1 : nt.l) * w / n - 1), fila - 2); });
    c.globalAlpha = 1;
    for (let b = 0; b <= S.p.compases; b++) { c.strokeStyle = '#3a4d66'; c.beginPath(); c.moveTo(X(b * 16) + .5, 0); c.lineTo(X(b * 16) + .5, h); c.stroke(); if (b < S.p.compases) { c.fillStyle = '#8ea0b8'; c.font = '600 9px JetBrains Mono, monospace'; c.fillText(String(b + 1), X(b * 16) + 3, 8); } }
    const k = S.seq.corriendo && st.paso != null ? st.paso + st.frac : S.seq.desde, xc = X(k);
    c.strokeStyle = '#fff'; c.lineWidth = 2; c.shadowColor = '#ffb347'; c.shadowBlur = 8; c.beginPath(); c.moveTo(xc, 0); c.lineTo(xc, h); c.stroke(); c.shadowBlur = 0; c.lineWidth = 1;
  });
  q('#ddMini').addEventListener('pointerdown', e => { const r = e.currentTarget.getBoundingClientRect(); S.seq.situar(Math.floor((e.clientX - r.left) / r.width * S.p.compases * 16)); mini.repintar(); });

  function medidores() {
    if (!S.mz) return;
    $$(R, '[data-dvu]').forEach(cv => {
      const m = S.mz.canal(+cv.dataset.dvu).medidor();
      if (cv.width !== 8 || cv.height !== cv.clientHeight) { cv.width = 8; cv.height = cv.clientHeight || 120; }
      const c = cv.getContext('2d'), H = cv.height, y = v => H * (1 - Math.max(0, (v + 60) / 60));
      c.clearRect(0, 0, 8, H); const g = c.createLinearGradient(0, H, 0, 0); g.addColorStop(0, '#1a8f95'); g.addColorStop(.75, '#36e2e8'); g.addColorStop(.9, '#ffd166'); g.addColorStop(1, '#ff7a7a');
      c.fillStyle = g; c.fillRect(0, y(m.rms), 8, H - y(m.rms)); c.fillStyle = '#fff'; c.fillRect(0, y(m.pico), 8, 2);
    });
  }
  function bucle() {
    if (!R.isConnected) return;
    if (S.seq.corriendo) {
      const k = S.seq.pasoActual();
      if (k != null) {
        if (k !== st.paso) { st.paso = k; st.t = performance.now(); q('#ddPos').textContent = (Math.floor(k / 16) + 1) + ' · ' + (Math.floor(k % 16 / 4) + 1); }
        st.frac = Math.min(0.999, (performance.now() - st.t) / 1000 / duracionPaso(S.p.bpm)); mini.repintar();
      }
    } else if (st.paso != null) { st.paso = null; mini.repintar(); }
    medidores(); st.raf = requestAnimationFrame(bucle);
  }

  const quitar = escuchar(tipo => { if (!R.isConnected) return; if (tipo === 'transporte') pintarTransporte(); else { pintarColumnas(); pintarFx(); pintarTransporte(); } });
  const onVis = () => { if (document.hidden) cerrarTodos(); };
  document.addEventListener('visibilitychange', onVis);
  pintarColumnas(); pintarFx(); pintarTransporte(); bucle();

  return {
    parar() { cerrarTodos(); S.parar(); },
    desmontar() { cerrarTodos(); cancelAnimationFrame(st.raf); quitar(); mini.destruir(); window.removeEventListener('keydown', onDown); window.removeEventListener('keyup', onUp); window.removeEventListener('blur', onBlur); document.removeEventListener('visibilitychange', onVis); }
  };
}
