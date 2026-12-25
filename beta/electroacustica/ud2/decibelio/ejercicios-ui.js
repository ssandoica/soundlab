/* SoundLab · UD2 · El decibelio y los medidores · interfaz de ejercicios (Claude).
   Mismo formato que el resto de SoundLab: niveles, «Comprobar», «Ver la resolución» con
   Datos · Fórmula · Sustituimos · Resultado · ¿Por qué así? */
import {NIVELES, generar, comprobar} from './ejercicios.js';
import {esc} from './ui-db.js';

export function montarEjercicios(host, lab) {
  let nivel = 1, ej = null, eleccion = {};
  const L = NIVELES[lab];
  host.innerHTML = `
    <div class="db-levels" role="group" aria-label="Nivel de los ejercicios">${L.map(l => `<button class="lvl" data-l="${l.id}" aria-pressed="${l.id === 1}"><b>NIVEL ${l.id}</b><span>${esc(l.label)}</span></button>`).join('')}</div>
    <div class="db-ex">
      <div class="db-exhead"><h4 class="ex-t"></h4><button class="btn ghost ex-new">Otro ejercicio</button></div>
      <p class="ex-st"></p>
      <div class="ex-fields"></div>
      <div class="db-row"><button class="btn primary ex-check">Comprobar</button><button class="btn alt ex-sol">Ver la resolución</button></div>
      <div class="ex-msg" aria-live="polite"></div>
      <div class="ex-solution" hidden></div>
    </div>`;
  const $ = s => host.querySelector(s);
  function nuevo() {
    ej = generar(lab, nivel); eleccion = {};
    $('.ex-t').textContent = ej.title; $('.ex-st').textContent = ej.statement;
    $('.ex-fields').innerHTML = ej.fields.map(f => f.kind === 'choice'
      ? `<div class="ex-f"><span>${esc(f.label)}</span><div class="db-seg ex-choice" data-f="${f.id}" role="group" aria-label="${esc(f.label)}">${f.options.map(o => `<button data-v="${esc(o)}" aria-pressed="false">${esc(o)}</button>`).join('')}</div></div>`
      : `<label class="ex-f"><span>${esc(f.label)}</span><span class="db-in"><input data-f="${f.id}" type="text" inputmode="decimal" autocomplete="off" spellcheck="false" aria-label="${esc(f.label)}${f.unit ? ' en ' + esc(f.unit) : ''}"><em>${esc(f.unit || '')}</em></span></label>`).join('');
    host.querySelectorAll('.ex-choice').forEach(g => g.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); eleccion[g.dataset.f] = b.dataset.v;
    }));
    $('.ex-msg').innerHTML = ''; $('.ex-solution').hidden = true;
  }
  function revisar() {
    const r = {...eleccion}; host.querySelectorAll('.ex-fields input').forEach(i => { r[i.dataset.f] = i.value; });
    const res = comprobar(ej, r), et = id => ej.fields.find(f => f.id === id).label;
    $('.ex-msg').innerHTML = `<p class="db-msg ${res.ok ? 'ok' : 'bad'}">${res.ok ? 'Correcto.' : 'Todavía no.'}</p>` +
      (res.ok ? '' : '<ul class="db-why">' + res.fields.filter(f => !f.ok).map(f => `<li><b>${esc(et(f.id))}:</b> ${esc(f.feedback)}</li>`).join('') + '</ul>');
    res.fields.forEach(f => { const i = host.querySelector(`.ex-fields input[data-f="${f.id}"]`); if (i) i.className = f.ok ? 'ok' : 'bad'; });
  }
  function resolucion() {
    const s = ej.solution, box = $('.ex-solution');
    box.innerHTML = [['Datos', s.datos], ['Fórmula', s.formula], ['Sustituimos', s.sustituimos], ['Resultado', s.resultado], ['¿Por qué así?', s.porQue]]
      .filter(x => x[1]).map(([k, t]) => `<div class="db-step"><span>${k}</span><p>${esc(t)}</p></div>`).join('');
    box.hidden = false;
  }
  $('.db-levels').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    host.querySelectorAll('.db-levels button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); nivel = +b.dataset.l; nuevo();
  });
  $('.ex-check').addEventListener('click', revisar); $('.ex-sol').addEventListener('click', resolucion); $('.ex-new').addEventListener('click', nuevo);
  host.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.ex-fields input')) revisar(); });
  nuevo();
  return {get ejercicio() { return ej; }, nuevo};
}
