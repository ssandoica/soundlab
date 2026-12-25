/* SoundLab · UD2 · Síntesis · Tarjeta 01: Timbre y armónicos (Claude). */
import * as M from './motor.js';
import * as D from './datos.js';
import {enviarInstrumento} from './proyecto.js';
import {crearTeclado, nombreNota} from './teclado.js';
import {unirMidi} from './midi.js';
import {$, $$, esc, num, hz, lienzo, fader, segmento, marcarSeg, aviso, descargar, debounce, pestanas} from './ui.js';

const F_MIN = 27.5, F_MAX = 4186.01;   // de La0 a Do8, el mismo rango que alcanza el teclado
const ICONO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>';

const PLANTILLA = `<section class="lab on sn-lab" id="lab-timbre">
<div class="labhead"><span class="kicker">SÍNTESIS Y PRODUCCIÓN MUSICAL · 1 DE 4</span><h2>Timbre y armónicos</h2><p>Un tono puro tiene una sola frecuencia. Súmale armónicos, que son múltiplos de la fundamental, y cambia cuánto suena cada uno: así se construye el timbre de un sonido.</p></div>
${pestanas('timbre')}
<details class="how"><summary>${ICONO}Las fórmulas</summary><div class="in">
<div class="box2"><h4>Armónicos</h4><p class="f">fₙ = n · f₀</p><p>La fundamental (f₀) es el primer armónico. Con f₀ = 220 Hz: 440, 660, 880 Hz…</p></div>
<div class="box2"><h4>Octava</h4><p class="f">f_octava = 2 · f</p><p>Subir una octava es doblar la frecuencia; bajarla, dividirla entre dos.</p></div>
<div class="box2"><h4>Formas de onda</h4><p class="f">Senoidal · cuadrada · triangular · sierra</p><p>La senoidal solo tiene la fundamental; la cuadrada, los armónicos impares; la triangular, los impares pero muy débiles; la de diente de sierra, todos.</p></div>
<div class="box2"><h4>Tipos de sonido</h4><p class="f">Simple · armónico · inarmónico</p><p>Armónico: componentes en múltiplos exactos de f₀. Inarmónico: componentes sin esa relación, como en campanas o platos. En el extremo, el ruido.</p></div>
</div></details>

<div class="panel sn-synth">
 <div class="sn-head">
  <div class="sn-seg" id="snModo" role="group" aria-label="Tipo de síntesis"><button data-v="armonico" aria-pressed="true">Armónico</button><button data-v="inarmonico" aria-pressed="false">Inarmónico</button></div>
  <div class="sn-seg" id="snFormas" role="group" aria-label="Formas de onda"><button data-v="senoidal">Senoidal</button><button data-v="cuadrada">Cuadrada</button><button data-v="triangular">Triangular</button><button data-v="sierra">Diente de sierra</button></div>
  <button class="sn-btn" id="snReset" title="Vuelve a una senoidal pura">Restablecer</button>
 </div>
 <div class="sn-f0">
  <div class="sn-lcd" aria-live="polite"><small id="snF0t">FUNDAMENTAL · f₀</small><b id="snF0">220 Hz</b><span id="snF0n">La3</span><span class="sn-lcdw" id="snF0w"></span></div>
  <div class="sn-f0c">
   <label class="sn-lab-r"><span id="snF0l">Frecuencia fundamental</span><input type="range" id="snF0r" min="0" max="1000" step="1"></label>
   <div class="sn-row"><button class="sn-btn" id="snOctB" title="Divide f₀ entre 2">− Octava</button><input type="text" inputmode="decimal" id="snF0i" aria-label="f₀ en Hz"><span class="sn-u">Hz</span><button class="sn-btn" id="snOctS" title="Multiplica f₀ por 2">+ Octava</button></div>
  </div>
  <div class="sn-playbox"><button class="sn-play" id="snSonar" aria-pressed="false" title="Solo el oscilador: sin envolvente, transitorio ni modulación"><i></i><span>Tono continuo</span></button><button class="sn-btn" id="snNota" title="El instrumento completo: envolvente, transitorio y modulación de tono">▶ Tocar nota</button></div>
 </div>
 <div class="sn-screens">
  <figure class="sn-screen"><figcaption><span>Forma de onda</span><em id="snOndaNota"></em></figcaption><canvas id="snOnda" role="img" aria-label="Forma de onda del sonido"></canvas></figure>
  <figure class="sn-screen"><figcaption><span>Espectro</span><div class="sn-seg sm" id="snVista" role="group" aria-label="Espectro"><button data-v="teo" aria-pressed="true">Teórico · calculado</button><button data-v="med" aria-pressed="false">Medido · salida</button></div></figcaption><canvas id="snEsp" role="img" aria-label="Espectro del sonido"></canvas></figure>
 </div>
 <div class="sn-strip" id="snStrip"></div>
 <div class="sn-strip-foot" id="snStripFoot"></div>
 <div class="sn-cols">
  <div class="sn-block">
   <h4>Ruido y transitorio</h4>
   <label class="sn-lab-r">Ruido mezclado <b id="snRuidoV">0 %</b><input type="range" id="snRuido" min="0" max="100" step="1" value="0"></label>
   <label class="sn-chk"><input type="checkbox" id="snTrOn"> Transitorio al empezar la nota</label>
   <div class="sn-tr" id="snTrBox">
    <div class="sn-seg sm" id="snTrTipo" role="group" aria-label="Tipo de transitorio"><button data-v="ruido">Ráfaga de ruido</button><button data-v="clic">Clic</button><button data-v="tonal">Golpe tonal</button></div>
    <label class="sn-lab-r">Intensidad <b id="snTrNv"></b><input type="range" id="snTrN" min="0" max="100" step="1"></label>
    <label class="sn-lab-r">Duración <b id="snTrMv"></b><input type="range" id="snTrM" min="2" max="80" step="1"></label>
   </div>
   <figure class="sn-screen sm"><figcaption><span>Primeros 150 ms de la nota</span><em><i class="sn-k1"></i>con · <i class="sn-k2"></i>sin transitorio</em></figcaption><canvas id="snTrCv" role="img" aria-label="Comienzo de la nota con y sin transitorio"></canvas></figure>
  </div>
  <div class="sn-block">
   <h4>Escuchar y comparar</h4>
   <div class="sn-ab">
    <div class="sn-slot" id="snSlotA"><b>A</b><span>vacío</span><button class="sn-btn sm" data-ab="gA">Guardar aquí</button><button class="sn-btn sm" data-ab="pA" disabled>▶ Escuchar</button><button class="sn-btn sm ghost" data-ab="rA" disabled>Recuperar</button></div>
    <div class="sn-slot" id="snSlotB"><b>B</b><span>vacío</span><button class="sn-btn sm" data-ab="gB">Guardar aquí</button><button class="sn-btn sm" data-ab="pB" disabled>▶ Escuchar</button><button class="sn-btn sm ghost" data-ab="rB" disabled>Recuperar</button></div>
   </div>
   <p class="sn-note">Guarda dos versiones y escúchalas una tras otra con la misma nota.</p>
   <label class="sn-lab-r">Volumen general <b id="snVolV"></b><input type="range" id="snVol" min="0" max="100" step="1"></label>
   <details class="sn-adv"><summary>Ajustes avanzados</summary>
    <div class="sn-advin">
     <label class="sn-chk"><input type="checkbox" id="snTonoOn"> Envolvente de tono</label>
     <p class="sn-note">La nota empieza más aguda (o más grave) y cae a su frecuencia. Sirve para bombos y toms electrónicos.</p>
     <label class="sn-lab-r">Salto inicial <b id="snTonoStV"></b><input type="range" id="snTonoSt" min="-24" max="36" step="1"></label>
     <label class="sn-lab-r">Tiempo de caída <b id="snTonoMsV"></b><input type="range" id="snTonoMs" min="5" max="1000" step="5"></label>
     <label class="sn-chk"><input type="checkbox" id="snLfoOn"> Oscilación de tono</label>
     <p class="sn-note">La frecuencia sube y baja de forma periódica: vibrato suave o sirena.</p>
     <label class="sn-lab-r">Velocidad <b id="snLfoHzV"></b><input type="range" id="snLfoHz" min="0.1" max="12" step="0.1"></label>
     <label class="sn-lab-r">Profundidad <b id="snLfoStV"></b><input type="range" id="snLfoSt" min="0" max="12" step="0.05"></label>
     <div class="sn-seg sm" id="snLfoForma" role="group" aria-label="Forma de la oscilación"><button data-v="sine">Suave</button><button data-v="triangle">Triangular</button><button data-v="square">Saltos</button><button data-v="sawtooth">Rampa</button></div>
     <p class="sn-note" id="snFasesNota">Fase de cada armónico (0° o 180°). Con las mismas amplitudes, la forma de onda puede cambiar mucho y el sonido mucho menos; aun así, en algunos casos la diferencia se oye.</p>
     <div class="sn-fases" id="snFases"></div>
    </div>
   </details>
  </div>
 </div>
 <div class="sn-kbbar" id="snKbBar"><span class="sn-kbt">Teclado</span><button class="sn-btn sm" id="snKbB" aria-label="Bajar octava del teclado">−</button><span id="snKbO" class="sn-u"></span><button class="sn-btn sm" id="snKbS" aria-label="Subir octava del teclado">+</button><span class="sn-note">Tócalo con las teclas del ordenador: cada tecla lleva su letra.</span></div>
 <div id="snKb"></div>
</div>

<div class="panel sn-mis">
 <h3>Mis instrumentos</h3>
 <div class="sn-row"><label class="sn-name">Nombre<input type="text" id="snNombre" maxlength="40"></label>
  <button class="sn-btn primary" id="snGuardar">Guardar</button><button class="sn-btn" id="snGuardarN">Guardar como nuevo</button><button class="sn-btn" id="snNuevo">Nuevo</button>
  <span class="sn-sp"></span><button class="sn-btn" id="snEnviarE">Enviar a Envolvente →</button><button class="sn-btn" id="snEnviarS">Enviar a Studio →</button></div>
 <ul class="sn-list" id="snLista"></ul>
 <div class="sn-row sn-io"><button class="sn-btn sm ghost" id="snExp">Exportar (JSON)</button><label class="sn-btn sm ghost">Importar (JSON)<input type="file" id="snImp" accept=".json,application/json" hidden></label><span class="sn-note">Los instrumentos se guardan en este navegador.</span></div>
</div>
<p class="safety">Escucha segura: empieza con el volumen físico bajo.</p>
</section>`;

export function crearTimbre(raiz) {
  raiz.innerHTML = PLANTILLA;
  const R = raiz.firstElementChild;
  const st = {instr: D.leerActual() || D.nuevo('Mi sonido'), f0: 220, dron: null, solo: null, vista: 'teo', A: null, B: null, voces: new Map(), raf: 0};
  if (st.instr.tipo !== 'sintesis') st.instr = D.nuevo('Mi sonido');
  const I = () => st.instr;
  const q = s => $(R, s);

  // ---------- f0 ----------
  const aSlider = f => Math.round(1000 * Math.log(f / F_MIN) / Math.log(F_MAX / F_MIN));
  const deSlider = v => F_MIN * Math.pow(F_MAX / F_MIN, v / 1000);
  function setF0(f, desde) {
    st.f0 = Math.max(F_MIN, Math.min(F_MAX, f));
    q('#snF0').textContent = hz(st.f0);
    const m = M.midiDeHz(st.f0), mr = Math.round(m), c = Math.round((m - mr) * 100);
    q('#snF0n').textContent = nombreNota(mr) + (c ? (c > 0 ? ' +' : ' −') + Math.abs(c) + ' cents' : '');
    pintarRef();
    if (desde !== 'r') q('#snF0r').value = aSlider(st.f0);
    if (desde !== 'i') q('#snF0i').value = num(st.f0, 2);
    cambio(false);
  }
  // Frecuencia de referencia frente a lo que de verdad suena
  function pintarRef() {
    const ins = I(), inarm = ins.modo === 'inarmonico', sr = M.frecuenciaMuestreo();
    q('#snF0t').textContent = inarm ? 'REFERENCIA · f₀' : 'FUNDAMENTAL · f₀';
    q('#snF0l').textContent = inarm ? 'Frecuencia de referencia' : 'Frecuencia fundamental';
    let aviso2 = '';
    if (inarm) {
      const fs = ins.parciales.filter(p => p.a > 0).map(p => st.f0 * p.r).filter(f => f < sr / 2);
      aviso2 = fs.length ? 'Componente más grave que suena: ' + hz(Math.min(...fs)) : 'Ningún componente suena';
    } else if (!(ins.armonicos[0].a > 0)) {
      const i = ins.armonicos.findIndex((h, k) => h.a > 0 && (k + 1) * st.f0 < sr / 2);
      aviso2 = i < 0 ? 'Ningún armónico suena' : 'La fundamental no suena. Componente más grave: ' + hz((i + 1) * st.f0);
    }
    q('#snF0w').textContent = aviso2;
  }
  q('#snF0r').addEventListener('input', e => setF0(deSlider(+e.target.value), 'r'));
  q('#snF0i').addEventListener('change', e => { const v = parseFloat(String(e.target.value).replace(',', '.')); if (isFinite(v)) setF0(v, 'i'); });
  q('#snOctB').addEventListener('click', () => { if (st.f0 / 2 >= F_MIN) setF0(st.f0 / 2); else aviso(R, 'No se puede bajar más: el límite es ' + hz(F_MIN) + '.'); });
  q('#snOctS').addEventListener('click', () => { if (st.f0 * 2 <= F_MAX) setF0(st.f0 * 2); else aviso(R, 'No se puede subir más: el límite es ' + hz(F_MAX) + '.'); });

  // ---------- tira de armónicos / parciales ----------
  let faders = [];
  function pintarTira() {
    const ins = I(), tira = q('#snStrip'); faders = [];
    if (ins.modo === 'inarmonico') {
      tira.innerHTML = ins.parciales.map((p, i) => `<div class="sn-ch${st.solo === i ? ' solo' : ''}" data-i="${i}">
        <span class="sn-chn">${i + 1}</span><div class="sn-fdw"><div data-f="${i}"></div></div><span class="sn-chv" data-v="${i}"></span>
        <label class="sn-ratio" title="Frecuencia respecto a f₀">× <input type="text" inputmode="decimal" value="${String(p.r).replace('.', ',')}" data-r="${i}" aria-label="Relación del componente ${i + 1} con f₀"></label>
        <span class="sn-chhz" data-h="${i}"></span><button class="sn-s" data-s="${i}" aria-pressed="${st.solo === i}" title="Escuchar solo este componente">S</button></div>`).join('');
      q('#snStripFoot').innerHTML = `<button class="sn-btn sm" id="snAddP"${ins.parciales.length >= D.N_ARM ? ' disabled' : ''}>+ Componente</button><button class="sn-btn sm" id="snDelP"${ins.parciales.length <= 1 ? ' disabled' : ''}>− Componente</button><button class="sn-btn sm ghost" id="snDesdeArm">Partir de la serie armónica</button><span class="sn-note">Cada componente tiene su propia frecuencia (× f₀). Si todas son múltiplos enteros, vuelves a tener un sonido armónico.</span>`;
      q('#snAddP').onclick = () => { const u = ins.parciales[ins.parciales.length - 1]; ins.parciales.push({r: Math.min(40, +(u.r * 1.37).toFixed(2)), a: .2}); pintarTira(); cambio(); };
      q('#snDelP').onclick = () => { ins.parciales.pop(); if (st.solo >= ins.parciales.length) st.solo = null; pintarTira(); cambio(); };
      q('#snDesdeArm').onclick = () => { ins.parciales = ins.armonicos.map((h, i) => ({r: i + 1, a: h.a})).filter(p => p.a > 0); if (!ins.parciales.length) ins.parciales = [{r: 1, a: 1}]; st.solo = null; pintarTira(); cambio(); };
      $$(tira, '[data-r]').forEach(inp => inp.addEventListener('change', () => {
        const i = +inp.dataset.r, v = parseFloat(String(inp.value).replace(',', '.'));
        if (isFinite(v) && v >= 0.1 && v <= 40) { ins.parciales[i].r = Math.round(v * 100) / 100; cambio(); } else inp.value = String(ins.parciales[i].r).replace('.', ',');
      }));
    } else {
      tira.innerHTML = ins.armonicos.map((h, i) => `<div class="sn-ch${st.solo === i ? ' solo' : ''}${i === 0 ? ' fund' : ''}" data-i="${i}">
        <span class="sn-chn" title="${i === 0 ? 'Fundamental: primer armónico' : 'Armónico ' + (i + 1)}">${i + 1}</span><div class="sn-fdw"><div data-f="${i}"></div></div><span class="sn-chv" data-v="${i}"></span>
        <span class="sn-chhz" data-h="${i}"></span><button class="sn-s" data-s="${i}" aria-pressed="${st.solo === i}" title="Escuchar solo este armónico">S</button></div>`).join('');
      q('#snStripFoot').innerHTML = '<span class="sn-note">Arrastra cada fader. Doble clic lo pone a cero. «S» escucha solo ese armónico.</span>';
    }
    const lista = ins.modo === 'inarmonico' ? ins.parciales : ins.armonicos;
    $$(tira, '[data-f]').forEach(el => {
      const i = +el.dataset.f;
      faders[i] = fader(el, {valor: lista[i].a, etiqueta: (ins.modo === 'inarmonico' ? 'Amplitud del componente ' : 'Amplitud del armónico ') + (i + 1),
        onCambio: v => { lista[i].a = v; cambio(); }});
    });
    $$(tira, '[data-s]').forEach(b => b.addEventListener('click', () => {
      const i = +b.dataset.s; st.solo = st.solo === i ? null : i;
      $$(tira, '.sn-ch').forEach(c => c.classList.toggle('solo', +c.dataset.i === st.solo));
      $$(tira, '[data-s]').forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.s === st.solo)));
      if (st.solo != null && !st.dron) arrancarDron(); else actualizarDron();
    }));
    etiquetasTira();
  }
  function etiquetasTira() {
    const nyq = M.frecuenciaMuestreo() / 2, ins = I(), lista = ins.modo === 'inarmonico' ? ins.parciales : ins.armonicos;
    lista.forEach((c, i) => {
      const f = st.f0 * (ins.modo === 'inarmonico' ? c.r : i + 1);
      const v = $(R, `[data-v="${i}"]`), h = $(R, `[data-h="${i}"]`);
      if (v) v.textContent = Math.round(c.a * 100);
      if (h) { const fuera = f >= nyq; h.textContent = hz(f); h.classList.toggle('alto', f > 20000 && !fuera); h.classList.toggle('fuera', fuera);
        h.title = fuera ? 'Por encima de ' + hz(nyq) + ' (la mitad de la frecuencia de muestreo): no se sintetiza' : f > 20000 ? 'Por encima de 20 kHz: no se oye' : '';
        h.closest('.sn-ch').classList.toggle('fuera', fuera); }
    });
  }

  // ---------- controles ----------
  segmento(q('#snModo'), v => { I().modo = v; st.solo = null; pintarTira(); pintarRef(); cambio(); });
  segmento(q('#snFormas'), v => {
    const ins = I(); ins.modo = 'armonico';
    ins.armonicos = D.armonicosDe(v); st.solo = null; marcarSeg(q('#snModo'), 'armonico'); pintarTira(); cambio();
  });
  q('#snReset').addEventListener('click', () => {
    const n = D.nuevo(I().nombre); n.id = I().id; st.instr = n; st.solo = null; setF0(220); pintarTodo(); cambio(); aviso(R, 'Valores restablecidos: senoidal pura a 220 Hz.');
  });
  segmento(q('#snVista'), v => { st.vista = v; dibEsp.repintar(); bucle(); });
  const rng = (id, f) => q(id).addEventListener('input', e => { f(+e.target.value); cambio(); });
  rng('#snRuido', v => { I().ruido = v / 100; });
  q('#snTrOn').addEventListener('change', e => { I().transitorio.on = e.target.checked; cambio(); });
  segmento(q('#snTrTipo'), v => { I().transitorio.tipo = v; cambio(); });
  rng('#snTrN', v => { I().transitorio.nivel = v / 100; });
  rng('#snTrM', v => { I().transitorio.ms = v; });
  q('#snTonoOn').addEventListener('change', e => { I().tono.on = e.target.checked; cambio(); });
  rng('#snTonoSt', v => { I().tono.st = v; });
  rng('#snTonoMs', v => { I().tono.ms = v; });
  q('#snLfoOn').addEventListener('change', e => { I().lfo.on = e.target.checked; cambio(); });
  rng('#snLfoHz', v => { I().lfo.hz = v; });
  rng('#snLfoSt', v => { I().lfo.st = v; });
  segmento(q('#snLfoForma'), v => { I().lfo.forma = v; cambio(); });
  q('#snVol').addEventListener('input', e => { M.setVolumen(+e.target.value / 100); q('#snVolV').textContent = e.target.value + ' %'; });

  function pintarControles() {
    const ins = I();
    marcarSeg(q('#snModo'), ins.modo); marcarSeg(q('#snFormas'), ins.modo === 'armonico' ? D.formaQueCoincide(ins.armonicos) : '');
    q('#snRuido').value = Math.round(ins.ruido * 100); q('#snRuidoV').textContent = Math.round(ins.ruido * 100) + ' %';
    q('#snTrOn').checked = ins.transitorio.on; q('#snTrBox').classList.toggle('off', !ins.transitorio.on);
    marcarSeg(q('#snTrTipo'), ins.transitorio.tipo);
    q('#snTrN').value = Math.round(ins.transitorio.nivel * 100); q('#snTrNv').textContent = Math.round(ins.transitorio.nivel * 100) + ' %';
    q('#snTrM').value = ins.transitorio.ms; q('#snTrMv').textContent = ins.transitorio.ms + ' ms';
    q('#snTonoOn').checked = ins.tono.on; q('#snTonoSt').value = ins.tono.st; q('#snTonoStV').textContent = (ins.tono.st > 0 ? '+' : '') + ins.tono.st + ' semitonos';
    q('#snTonoMs').value = ins.tono.ms; q('#snTonoMsV').textContent = ins.tono.ms + ' ms';
    q('#snLfoOn').checked = ins.lfo.on; q('#snLfoHz').value = ins.lfo.hz; q('#snLfoHzV').textContent = num(ins.lfo.hz, 1) + ' Hz';
    q('#snLfoSt').value = ins.lfo.st; q('#snLfoStV').textContent = '± ' + num(ins.lfo.st, 2) + ' semitonos'; marcarSeg(q('#snLfoForma'), ins.lfo.forma);
    q('#snNombre').value = ins.nombre;
    const fs = q('#snFases'); fs.hidden = q('#snFasesNota').hidden = ins.modo !== 'armonico';
    fs.innerHTML = ins.armonicos.map((h, i) => `<button class="sn-fase${h.f >= 90 && h.f < 270 ? ' inv' : ''}" data-ph="${i}" ${h.a ? '' : 'disabled'} title="Armónico ${i + 1}">${i + 1}<small>${h.f >= 90 && h.f < 270 ? '180°' : '0°'}</small></button>`).join('');
    $$(fs, '[data-ph]').forEach(b => b.addEventListener('click', () => { const h = ins.armonicos[+b.dataset.ph]; h.f = h.f >= 90 && h.f < 270 ? 0 : 180; cambio(); }));
  }
  function pintarTodo() { pintarTira(); pintarControles(); dibOnda.repintar(); dibEsp.repintar(); renderTr(); }

  // ---------- dibujo ----------
  const COL = {fondo: '#0b141c', rejilla: '#1d2a38', eje: '#33465b', texto: '#8ea0b8', onda: '#36e2e8', barra: '#36e2e8', med: '#ffb347', ruido: '#7b8cff'};
  function rejilla(c, w, h, l, b) { c.fillStyle = COL.fondo; c.fillRect(0, 0, w, h); c.strokeStyle = COL.rejilla; c.lineWidth = 1; for (let i = 1; i < 8; i++) { const x = l + (w - l) * i / 8; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h - b); c.stroke(); } }
  const dibOnda = lienzo(q('#snOnda'), (c, w, h) => {
    const ins = I(), l = 34, b = 18, H = h - b, mid = H / 2, A = H * 0.42;
    rejilla(c, w, h, l, b);
    c.strokeStyle = COL.eje; c.beginPath(); c.moveTo(l, mid); c.lineTo(w, mid); c.stroke();
    c.fillStyle = COL.texto; c.font = '11px JetBrains Mono, monospace'; c.textAlign = 'right';
    c.fillText('+1', l - 6, mid - A + 4); c.fillText('0', l - 6, mid + 4); c.fillText('−1', l - 6, mid + A + 4);
    const N = Math.max(200, Math.round(w - l)), y = new Float32Array(N);
    let nota = '', per = 2;
    if (ins.modo === 'armonico') {
      const efe = M.armonicosEfectivos(ins.armonicos, st.f0, M.frecuenciaMuestreo()), arm = st.solo != null ? efe.map((x, i) => i === st.solo ? x : {a: 0, f: 0}) : efe;
      const p = M.pico(arm), k = M.ajustePico(p), un = M.periodo(arm, 1024);
      for (let i = 0; i < N; i++) y[i] = un[Math.floor((i / N * per) * 1024) % 1024] * k;
      nota = '2 periodos · T = ' + num(1000 / st.f0, 2) + ' ms' + (k < 1 ? ' · nivel × ' + num(k, 2) + ' para no saturar' : '');
    } else {
      per = 3; const nyq = M.frecuenciaMuestreo() / 2, ps = (st.solo != null ? ins.parciales.filter((_, i) => i === st.solo) : ins.parciales).filter(x => st.f0 * x.r < nyq), suma = ps.reduce((s, x) => s + x.a, 0), k = suma > 1 ? 1 / suma : 1;
      for (let i = 0; i < N; i++) { const t = i / N * per; let v = 0; for (const x of ps) v += x.a * Math.sin(2 * Math.PI * x.r * t); y[i] = v * k; }
      nota = 'ventana de ' + num(3000 / st.f0, 2) + ' ms (3 × 1/f₀) · solo se repite si las relaciones tienen un periodo común';
    }
    if (ins.ruido > 0 && st.solo == null) { let s = 7; for (let i = 0; i < N; i++) { s = (s * 16807) % 2147483647; y[i] += ins.ruido * 0.7 * (s / 1073741823.5 - 1); } nota += ' · con ruido'; }
    q('#snOndaNota').textContent = nota;
    c.strokeStyle = COL.onda; c.lineWidth = 2; c.shadowColor = COL.onda; c.shadowBlur = 8; c.beginPath();
    for (let i = 0; i < N; i++) { const X = l + (w - l) * i / (N - 1), Y = mid - Math.max(-1.2, Math.min(1.2, y[i])) * A; i ? c.lineTo(X, Y) : c.moveTo(X, Y); }
    c.stroke(); c.shadowBlur = 0;
    c.textAlign = 'left'; c.fillStyle = COL.texto; c.fillText('tiempo →', l + 4, h - 4);
  });
  const fmaxEsp = () => { const ins = I(); if (ins.modo === 'inarmonico') return st.f0 * Math.max(4, Math.max(...ins.parciales.map(p => p.r)) * 1.12); return st.f0 * 17; };
  let fftBuf = null;
  const dibEsp = lienzo(q('#snEsp'), (c, w, h) => {
    const ins = I(), l = 50, b = 20, H = h - b - 8, fmax = Math.min(fmaxEsp(), 22000), X = f => l + (w - l - 8) * f / fmax;
    rejilla(c, w, h, l, b);
    c.fillStyle = COL.texto; c.font = '11px JetBrains Mono, monospace';
    // eje de frecuencia
    c.textAlign = 'center'; const paso = [50, 100, 200, 500, 1000, 2000, 5000, 10000].find(p => fmax / p <= 7) || 10000;
    for (let f = 0; f <= fmax; f += paso) c.fillText(f >= 1000 ? num(f / 1000, 1) + 'k' : f, X(f), h - 5);
    const comps = ins.modo === 'inarmonico' ? ins.parciales.map((p, i) => ({f: st.f0 * p.r, a: p.a, n: i + 1})) : ins.armonicos.map((p, i) => ({f: st.f0 * (i + 1), a: p.a, n: i + 1}));
    const nyq = M.frecuenciaMuestreo() / 2, suena = (x, i) => x.f < nyq && (st.solo == null || st.solo === i);
    const amax = Math.max(1e-6, ...comps.map((x, i) => suena(x, i) ? x.a : 0));
    const med = st.vista === 'med';
    const Ylin = a => 8 + H * (1 - a), YdB = db => 8 + H * Math.min(1, Math.max(0, -db / 60));
    c.textAlign = 'right';
    if (med) ['0', '−20', '−40', '−60'].forEach((t, i) => c.fillText(t, l - 6, 8 + H * i / 3 + 4)); else ['1', '0,5', '0'].forEach((t, i) => c.fillText(t, l - 6, 8 + H * i / 2 + 4));
    c.save(); c.translate(11, 8 + H / 2); c.rotate(-Math.PI / 2); c.textAlign = 'center'; c.fillText(med ? 'dB relativos' : 'amplitud calculada', 0, 0); c.restore();
    if (ins.ruido > 0 && st.solo == null) { c.fillStyle = 'rgba(123,140,255,.16)'; const yR = med ? YdB(20 * Math.log10(ins.ruido * 0.12 / amax)) : Ylin(Math.min(1, ins.ruido * 0.35)); c.fillRect(l, yR, w - l - 8, 8 + H - yR); }
    comps.forEach((x, i) => {
      if (x.f > fmax) return; const on = suena(x, i);
      const xx = X(x.f), y = med ? (x.a > 0 ? YdB(20 * Math.log10(x.a / amax)) : 8 + H) : Ylin(x.a);
      c.fillStyle = on ? (med ? 'rgba(54,226,232,.35)' : COL.barra) : '#2a3b4b';
      c.fillRect(xx - 3, y, 6, 8 + H - y);
      if (!med && on && x.a > 0) { c.shadowColor = COL.barra; c.shadowBlur = 10; c.fillRect(xx - 3, y, 6, 2); c.shadowBlur = 0; }
      if (comps.length <= 16 && x.a > 0 && (w > 420 || x.n % 2)) { c.fillStyle = COL.texto; c.textAlign = 'center'; c.fillText(String(x.n), xx, Math.max(16, y - 4)); }
    });
    if (med) {
      const an = M.analizador(), n = an.frequencyBinCount; if (!fftBuf || fftBuf.length !== n) fftBuf = new Float32Array(n);
      an.getFloatFrequencyData(fftBuf);
      const sr = M.contexto().sampleRate, df = sr / an.fftSize, kmax = Math.min(n - 1, Math.floor(fmax / df));
      let ref = -Infinity; for (let k = 1; k <= kmax; k++) ref = Math.max(ref, fftBuf[k]);
      if (ref < -85) { c.fillStyle = COL.texto; c.textAlign = 'center'; c.fillText('Pulsa «Tono continuo», «Tocar nota» o el teclado para medir', l + (w - l) / 2, 8 + H / 2); }
      else {
        c.strokeStyle = COL.med; c.lineWidth = 1.5; c.beginPath(); let px = -1, vmax = -Infinity, first = true;
        for (let k = 1; k <= kmax; k++) {
          const xx = Math.round(X(k * df)); vmax = Math.max(vmax, fftBuf[k]);
          if (xx !== px || k === kmax) { const Y = YdB(vmax - ref); first ? c.moveTo(xx, Y) : c.lineTo(xx, Y); first = false; px = xx; vmax = -Infinity; }
        }
        c.stroke();
        c.fillStyle = COL.texto; c.textAlign = 'right'; c.fillText('línea naranja: medido · barras: calculado · 0 dB = componente más fuerte', w - 10, 18);
      }
    }
  });
  function bucle() {
    cancelAnimationFrame(st.raf);
    if (st.vista !== 'med') return;
    const paso = () => { if (dibEsp.visible) dibEsp.repintar(); if (R.isConnected) st.raf = requestAnimationFrame(paso); };
    st.raf = requestAnimationFrame(paso);
  }

  // Comienzo de la nota, con y sin transitorio (render fuera de tiempo real)
  let trCon = null, trSin = null, trVer = 0;
  const dibTr = lienzo(q('#snTrCv'), (c, w, h) => {
    rejilla(c, w, h, 0, 14); const mid = (h - 14) / 2, A = mid * 0.9;
    c.strokeStyle = COL.eje; c.beginPath(); c.moveTo(0, mid); c.lineTo(w, mid); c.stroke();
    c.fillStyle = COL.texto; c.font = '10px JetBrains Mono, monospace'; c.textAlign = 'left';
    [0, 50, 100, 150].forEach(t => { c.fillText(t + ' ms', Math.min(w - 36, t / 150 * w + 2), h - 3); });
    const traza = (d, col, ancho) => { if (!d) return; const n = d.datos.length; c.strokeStyle = col; c.lineWidth = ancho; c.beginPath();
      for (let x = 0; x < w; x++) { const i0 = Math.floor(x / w * n), i1 = Math.max(i0 + 1, Math.floor((x + 1) / w * n)); let mn = 1, mx = -1; for (let i = i0; i < i1 && i < n; i++) { mn = Math.min(mn, d.datos[i]); mx = Math.max(mx, d.datos[i]); } c.moveTo(x + .5, mid - mx * A * 2.4); c.lineTo(x + .5, mid - mn * A * 2.4); }
      c.stroke(); };
    traza(trSin, '#5a6b80', 1); traza(trCon, COL.onda, 1);
    const tr = I().transitorio;
    if (tr.on) { c.fillStyle = 'rgba(255,179,71,.12)'; c.fillRect(0, 0, Math.min(w, tr.ms * 1.6 / 150 * w), h - 14); }
  });
  const renderTr = debounce(async () => {
    const v = ++trVer, ins = D.copia(I()), sin = D.copia(ins); sin.transitorio.on = false;
    try {
      const [a, b] = await Promise.all([M.renderizar(ins, st.f0, 0.15, 0.15, {semilla: 1}), M.renderizar(sin, st.f0, 0.15, 0.15, {semilla: 1})]);
      if (v !== trVer || !R.isConnected) return; trCon = a; trSin = b; dibTr.repintar();
    } catch (e) { console.error(e); }
  }, 140);

  // ---------- audio ----------
  function arrancarDron() { M.activar(); st.dron = M.crearDron(I(), st.f0); st.dron.actualizar(I(), st.f0, st.solo); q('#snSonar').setAttribute('aria-pressed', 'true'); q('#snSonar span').textContent = 'Parar tono'; }
  function pararDron() { if (st.dron) st.dron.parar(); st.dron = null; q('#snSonar').setAttribute('aria-pressed', 'false'); q('#snSonar span').textContent = 'Tono continuo'; }
  function actualizarDron() { if (st.dron) st.dron.actualizar(I(), st.f0, st.solo); }
  q('#snNota').addEventListener('click', () => { M.activar(); if (st.prueba) st.prueba.cortar(); st.prueba = M.tocar(I(), st.f0, {dur: 0.9}); });
  q('#snSonar').addEventListener('click', () => { if (st.dron) { pararDron(); if (st.solo != null) { st.solo = null; pintarTira(); dibOnda.repintar(); dibEsp.repintar(); } } else arrancarDron(); });

  const guardarAuto = debounce(() => D.guardarActual(I()), 400);
  function cambio(pintarCtl = true) {
    if (pintarCtl) pintarControles();
    faders.forEach((f, i) => { const l = I().modo === 'inarmonico' ? I().parciales : I().armonicos; if (f && l[i]) f.set(l[i].a); });
    etiquetasTira(); pintarRef(); dibOnda.repintar(); dibEsp.repintar(); actualizarDron(); renderTr(); guardarAuto();
  }

  const kb = crearTeclado(q('#snKb'), {octava: 3,
    onNota: (m, vel) => { M.activar(); setF0(M.hzDeMidi(m)); const v = M.tocar(I(), M.hzDeMidi(m), {vel}); if (v) st.voces.set(m, v); },
    onSuelta: m => { const v = st.voces.get(m); if (v) v.soltar(); st.voces.delete(m); }});
  const pintarOct = () => { q('#snKbO').textContent = 'Do' + kb.octava + ' – Do' + (kb.octava + 2); };
  q('#snKbB').addEventListener('click', () => { kb.setOctava(kb.octava - 1); pintarOct(); });
  q('#snKbS').addEventListener('click', () => { kb.setOctava(kb.octava + 1); pintarOct(); });
  pintarOct();
  const midi = unirMidi(q('#snKbBar'), kb, {activar: M.activar});

  // ---------- A/B ----------
  function pintarAB() {
    for (const k of ['A', 'B']) {
      const s = q('#snSlot' + k), x = st[k];
      s.querySelector('span').textContent = x ? x.nombre + ' · ' + hz(x.f0) : 'vacío';
      s.querySelector(`[data-ab="p${k}"]`).disabled = !x; s.querySelector(`[data-ab="r${k}"]`).disabled = !x;
    }
  }
  R.querySelector('.sn-ab').addEventListener('click', e => {
    const b = e.target.closest('[data-ab]'); if (!b) return; const [acc, k] = b.dataset.ab.split('');
    if (acc === 'g') { st[k] = {...D.copia(I()), f0: st.f0}; pintarAB(); aviso(R, 'Guardado en ' + k + '.'); }
    if (acc === 'p' && st[k]) { M.activar(); if (st.abVoz) st.abVoz.cortar(); st.abVoz = M.tocar(st[k], st[k].f0, {dur: 1.0}); $$(R, '.sn-slot').forEach(s => s.classList.toggle('sonando', s.id === 'snSlot' + k)); setTimeout(() => $$(R, '.sn-slot').forEach(s => s.classList.remove('sonando')), 1200); }
    if (acc === 'r' && st[k]) { const x = D.copia(st[k]); const f = x.f0; delete x.f0; st.instr = D.normalizar({...x, id: I().id, nombre: I().nombre}); st.solo = null; setF0(f); pintarTodo(); cambio(); }
  });

  // ---------- Mis instrumentos ----------
  q('#snNombre').addEventListener('input', e => { I().nombre = e.target.value || 'Sin título'; guardarAuto(); });
  function pintarLista() {
    const l = D.misInstrumentos(), ul = q('#snLista');
    ul.innerHTML = l.length ? l.map(x => `<li${x.id === I().id ? ' class="act"' : ''}><span class="sn-li-n">${esc(x.nombre)}</span><span class="sn-badge">${x.tipo === 'muestra' ? 'grabación' : x.modo === 'inarmonico' ? 'inarmónico' : 'armónico'}</span>
      <span class="sn-sp"></span><button class="sn-btn sm" data-li="cargar" data-id="${esc(x.id)}"${x.tipo === 'muestra' ? ' disabled title="Las grabaciones se editan en Envolvente"' : ''}>Cargar</button><button class="sn-btn sm" data-li="tocar" data-id="${esc(x.id)}">▶</button><button class="sn-btn sm ghost" data-li="dup" data-id="${esc(x.id)}">Duplicar</button><button class="sn-btn sm ghost" data-li="borrar" data-id="${esc(x.id)}">Eliminar</button></li>`).join('')
      : '<li class="vacia">Todavía no has guardado ningún instrumento.</li>';
  }
  q('#snLista').addEventListener('click', e => {
    const b = e.target.closest('[data-li]'); if (!b) return; const id = b.dataset.id, x = D.misInstrumentos().find(y => y.id === id); if (!x) return;
    if (b.dataset.li === 'cargar') { st.instr = x; st.solo = null; pintarTodo(); cambio(); aviso(R, 'Cargado: ' + x.nombre); }
    if (b.dataset.li === 'tocar') { M.activar(); M.tocar(x, M.hzDeMidi(x.nota || 57), {dur: 0.8}); }
    if (b.dataset.li === 'dup') { D.duplicar(id); pintarLista(); }
    if (b.dataset.li === 'borrar') { if (confirm('¿Eliminar «' + x.nombre + '»? No se puede deshacer.')) { D.eliminar(id); pintarLista(); } }
  });
  function guardarComo(nuevo) {
    const ins = I(); ins.nombre = (q('#snNombre').value || '').trim() || 'Sin título'; ins.nota = Math.round(M.midiDeHz(st.f0));
    const existe = D.misInstrumentos().some(x => x.id === ins.id);
    if (nuevo && existe) { ins.id = D.uid(); ins.nombre = D.nombreLibre(ins.nombre) ? ins.nombre : ins.nombre + ' 2'; }
    const otro = D.misInstrumentos().find(x => x.id !== ins.id && x.nombre.trim().toLowerCase() === ins.nombre.toLowerCase());
    if (otro && !confirm('Ya tienes un instrumento llamado «' + ins.nombre + '». ¿Guardar otro con el mismo nombre?')) return;
    if (D.guardar(ins)) { aviso(R, 'Guardado: ' + ins.nombre); pintarLista(); q('#snNombre').value = ins.nombre; } else aviso(R, 'No se ha podido guardar en este navegador.');
  }
  q('#snGuardar').addEventListener('click', () => guardarComo(false));
  q('#snGuardarN').addEventListener('click', () => guardarComo(true));
  q('#snNuevo').addEventListener('click', () => { st.instr = D.nuevo('Mi sonido'); st.solo = null; pintarTodo(); cambio(); pintarLista(); });
  q('#snEnviarE').addEventListener('click', () => { const x = D.copia(I()); x.nota = Math.round(M.midiDeHz(st.f0)); D.enviar(x); location.hash = '#envolvente'; });
  q('#snEnviarS').addEventListener('click', () => { const x = D.copia(I()); x.nota = Math.round(M.midiDeHz(st.f0)); enviarInstrumento(x); location.hash = '#studio'; });
  q('#snExp').addEventListener('click', () => { if (!D.misInstrumentos().length) { aviso(R, 'No hay instrumentos guardados.'); return; } descargar('soundlab-instrumentos.json', D.exportarJSON()); });
  q('#snImp').addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const r = D.importarJSON(await f.text()); aviso(R, (r.n ? 'Importados ' + r.n + ' instrumentos.' : 'No había instrumentos válidos.') + (r.descartados ? ' Descartados por datos no válidos: ' + r.descartados + '.' : '')); pintarLista(); }
    catch (err) { aviso(R, 'Ese archivo no es una exportación válida.'); }
    e.target.value = '';
  });

  // ---------- arranque ----------
  q('#snVol').value = Math.round(M.volumen() * 100); q('#snVolV').textContent = q('#snVol').value + ' %';
  setF0(st.instr.nota ? Math.min(F_MAX, Math.max(F_MIN, M.hzDeMidi(st.instr.nota))) : 220);
  pintarTodo(); pintarAB(); pintarLista();
  const onVis = () => { if (document.hidden) { pararDron(); kb.soltarTodo(); } };
  document.addEventListener('visibilitychange', onVis);

  function parar() { pararDron(); kb.soltarTodo(); st.voces.forEach(v => v.cortar()); st.voces.clear(); if (st.solo != null) { st.solo = null; pintarTira(); dibOnda.repintar(); dibEsp.repintar(); } }
  return {parar, desmontar() {
    pararDron(); midi.destruir(); kb.destruir(); st.voces.forEach(v => v.soltar()); cancelAnimationFrame(st.raf); renderTr.cancel(); guardarAuto.cancel(); D.guardarActual(I());
    [dibOnda, dibEsp, dibTr].forEach(d => d.destruir()); document.removeEventListener('visibilitychange', onVis);
  }};
}
