/* SoundLab · UD2 · Propagación · interfaz de ejercicios (Claude)
   Pinta lo que genera ejercicios.js (GPT): enunciado, campos, comprobación y resolución
   con el formato de los apuntes (Datos · Fórmula · Sustituimos · Resultado · ¿Por qué así?).
   No calcula ni corrige nada por su cuenta. */
import {LEVELS, generateExercise, checkExercise} from './ejercicios.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

export function montarEjercicios(host, lab) {
  let nivel = 1, ej = null, eleccion = {};
  host.innerHTML = `
    <div class="panel"><div class="levels ex-levels" role="list">${LEVELS.map(l => `<button class="lvl" role="listitem" data-l="${l.id}" aria-current="${l.id === 1}"><b>NIVEL ${l.id}</b><span>${esc(l.label)}</span></button>`).join('')}</div></div>
    <div class="panel ex-card">
      <div class="row" style="justify-content:space-between"><h3 class="ex-t" style="margin:0"></h3><button class="btn ghost ex-new">Otro ejercicio</button></div>
      <p class="ex-ref"></p>
      <p class="statement ex-st"></p>
      <div class="mini ex-fields"></div>
      <div class="row" style="margin-top:12px"><button class="btn primary ex-check">Comprobar</button><button class="btn alt ex-sol">Ver la resolución</button></div>
      <div class="ex-msg" aria-live="polite"></div>
      <div class="ex-solution" hidden></div>
    </div>`;
  const $ = s => host.querySelector(s);

  function nuevo() {
    ej = generateExercise(lab, nivel); eleccion = {};
    $('.ex-t').textContent = ej.title;
    $('.ex-ref').textContent = ej.reference !== undefined ? 'Como el EJ. ' + ej.reference + ' de los apuntes del Tema 2.1' : '';
    if (typeof ej.reference === 'string' && !/^\d+$/.test(ej.reference)) $('.ex-ref').textContent = 'Apuntes: ' + ej.reference;
    $('.ex-st').textContent = ej.statement;
    $('.ex-fields').innerHTML = ej.fields.map(f => f.kind === 'choice'
      ? `<div class="ex-f"><span class="ex-lbl">${esc(f.label)}</span><div class="qopts ex-choice" data-f="${f.id}" role="group" aria-label="${esc(f.label)}">${f.options.map(o => `<button class="qopt" data-v="${esc(o)}" aria-pressed="false">${esc(o)}</button>`).join('')}</div></div>`
      : `<label>${esc(f.label)}${f.unit ? ' (' + esc(f.unit) + ')' : ''}<input data-f="${f.id}" type="text" inputmode="decimal" autocomplete="off" spellcheck="false"></label>`).join('');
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
    $('.ex-msg').innerHTML = `<p class="msg ${res.ok ? 'ok' : 'bad'}">${res.ok ? '¡Correcto!' : 'Todavía no.'}</p>` +
      (res.ok ? '' : '<ul class="ln-why">' + res.fields.filter(f => !f.ok).map(f => `<li><b>${esc(etiqueta(f.id))}:</b> ${esc(f.feedback || 'no coincide')}</li>`).join('') + '</ul>');
    for (const f of res.fields) { const i = host.querySelector(`.ex-fields input[data-f="${f.id}"]`); if (i) i.className = f.ok ? 'ok' : 'bad'; }
  }
  function resolucion() {
    const s = ej.solution, box = $('.ex-solution');
    box.innerHTML = [['Datos', s.datos], ['Fórmula', s.formula], ['Sustituimos', s.sustituimos], ['Resultado', s.resultado], ['¿Por qué así?', s.porQue]]
      .filter(x => x[1]).map(([k, t]) => `<div class="ex-step"><span>${k}</span><p>${esc(t)}</p></div>`).join('');
    box.hidden = false;
  }
  $('.ex-levels').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    for (const x of host.querySelectorAll('.ex-levels button')) x.setAttribute('aria-current', x === b);
    nivel = +b.dataset.l; nuevo();
  });
  $('.ex-check').addEventListener('click', comprobar);
  $('.ex-sol').addEventListener('click', resolucion);
  $('.ex-new').addEventListener('click', nuevo);
  host.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.ex-fields input')) comprobar(); });
  nuevo();
  return {nuevo, get ejercicio() { return ej; }};
}
