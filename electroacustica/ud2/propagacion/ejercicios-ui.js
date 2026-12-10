/* SoundLab · UD2 · Propagación · interfaz de ejercicios (Claude)
   Pinta lo que genera ejercicios.js (GPT): enunciado, campos, comprobación y resolución
   con el formato de los apuntes (Datos · Fórmula · Sustituimos · Resultado · ¿Por qué así?).
   No calcula ni corrige nada por su cuenta. */
import {LEVELS, generateExercise, checkExercise} from './ejercicios.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

export function montarEjercicios(host, lab) {
  let nivel = 1, ej = null, eleccion = {};
  host.innerHTML = `
    <div class="ex-head">
      <h3>Ejercicios</h3>
      <div class="pg-seg ex-levels" role="group" aria-label="Nivel">${LEVELS.map(l => `<button data-l="${l.id}" aria-pressed="${l.id === 1}">${esc(l.label)}</button>`).join('')}</div>
    </div>
    <div class="ex-card">
      <div class="ex-title"><b class="ex-t"></b><span class="ex-ref"></span></div>
      <p class="ex-st"></p>
      <div class="ex-fields"></div>
      <div class="ex-actions">
        <button class="pg-btn ex-check">Comprobar</button>
        <button class="pg-btn ex-sol">Ver la resolución</button>
        <button class="pg-btn ex-new">Otro ejercicio</button>
      </div>
      <div class="ex-msg" aria-live="polite"></div>
      <div class="ex-solution" hidden></div>
    </div>`;
  const $ = s => host.querySelector(s);

  function nuevo() {
    ej = generateExercise(lab, nivel); eleccion = {};
    $('.ex-t').textContent = ej.title;
    $('.ex-ref').textContent = ej.reference !== undefined ? 'Como el EJ. ' + ej.reference + ' de los apuntes' : '';
    if (typeof ej.reference === 'string' && !/^\d+$/.test(ej.reference)) $('.ex-ref').textContent = 'Apuntes: ' + ej.reference;
    $('.ex-st').textContent = ej.statement;
    $('.ex-fields').innerHTML = ej.fields.map(f => f.kind === 'choice'
      ? `<div class="ex-f"><span class="ex-lbl">${esc(f.label)}</span><div class="pg-seg ex-choice" data-f="${f.id}" role="group" aria-label="${esc(f.label)}">${f.options.map(o => `<button data-v="${esc(o)}" aria-pressed="false">${esc(o)}</button>`).join('')}</div></div>`
      : `<label class="ex-f"><span class="ex-lbl">${esc(f.label)}</span><span class="ex-in"><input data-f="${f.id}" type="text" inputmode="decimal" autocomplete="off" spellcheck="false"><span class="ex-unit">${esc(f.unit || '')}</span></span></label>`).join('');
    for (const g of host.querySelectorAll('.ex-choice')) g.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      for (const x of g.querySelectorAll('button')) x.setAttribute('aria-pressed', x === b);
      eleccion[g.dataset.f] = b.dataset.v;
    });
    $('.ex-msg').innerHTML = ''; $('.ex-solution').hidden = true;
  }
  function respuestas() {
    const r = {...eleccion};
    for (const i of host.querySelectorAll('.ex-fields input')) r[i.dataset.f] = i.value;
    return r;
  }
  function comprobar() {
    const res = checkExercise(ej, respuestas());
    const etiqueta = id => (ej.fields.find(f => f.id === id) || {}).label || id;
    $('.ex-msg').innerHTML = `<p class="${res.ok ? 'ok' : 'bad'}">${res.ok ? 'Correcto.' : 'Revisa tu respuesta.'}</p>` +
      res.fields.map(f => `<p class="${f.ok ? 'ok' : 'bad'}"><b>${esc(etiqueta(f.id))}</b> · ${f.ok ? 'bien' : esc(f.feedback || 'no coincide')}</p>`).join('');
    for (const f of res.fields) { const i = host.querySelector(`.ex-fields [data-f="${f.id}"]`); if (i) i.classList.toggle('mal', !f.ok); }
  }
  function resolucion() {
    const s = ej.solution, box = $('.ex-solution');
    box.innerHTML = [['Datos', s.datos], ['Fórmula', s.formula], ['Sustituimos', s.sustituimos], ['Resultado', s.resultado], ['¿Por qué así?', s.porQue]]
      .filter(x => x[1]).map(([k, t]) => `<div class="ex-step"><span>${k}</span><p>${esc(t)}</p></div>`).join('');
    box.hidden = false;
  }
  $('.ex-levels').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    for (const x of host.querySelectorAll('.ex-levels button')) x.setAttribute('aria-pressed', x === b);
    nivel = +b.dataset.l; nuevo();
  });
  $('.ex-check').addEventListener('click', comprobar);
  $('.ex-sol').addEventListener('click', resolucion);
  $('.ex-new').addEventListener('click', nuevo);
  host.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.ex-fields input')) comprobar(); });
  nuevo();
  return {nuevo, get ejercicio() { return ej; }};
}
