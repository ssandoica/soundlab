/* SoundLab · UD2 · Propagación · prácticas guiadas (Claude)
   Mismo aspecto y comportamiento que gpMake de ud2/index.html: lista de retos, marcador,
   comentario y reinicio. Cada reto se comprueba con el estado real del simulador (ok(estado)),
   nunca por haber pulsado un botón. */
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

export function montarPracticas(host, retos, {alEmpezar = () => {}} = {}) {
  host.className = 'panel guided-practice';
  host.innerHTML = `<div class="row" style="justify-content:space-between"><h3 style="margin:0">Práctica guiada</h3>
    <p class="gp-feedback gp-inline" aria-live="polite">Elige un reto.</p>
    <button class="btn ghost gp-reset">Reiniciar retos</button><span class="gp-score"></span></div>
    <p class="gp-note"></p><div class="gp-list"></div>`;
  const lista = host.querySelector('.gp-list'), marcador = host.querySelector('.gp-score'), fb = host.querySelector('.gp-feedback');
  const hechos = new Set(); let activo = -1;
  function pintar() {
    lista.innerHTML = retos.map((t, i) => `<button class="gp-task${hechos.has(i) ? ' done' : ''}" data-i="${i}" aria-pressed="${activo === i}"><span class="n">${hechos.has(i) ? '✓' : i + 1}</span><span>${esc(t.titulo)}</span></button>`).join('');
    marcador.textContent = hechos.size + ' / ' + retos.length;
  }
  lista.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    activo = +b.dataset.i; const t = retos[activo]; if (t.empezar) t.empezar(); alEmpezar(t);
    fb.textContent = t.objetivo; pintar();
  });
  host.querySelector('.gp-reset').addEventListener('click', () => { hechos.clear(); activo = -1; fb.textContent = 'Exploración libre. Elige un reto cuando quieras.'; pintar(); });
  pintar();
  return {
    comprobar(estado) {
      if (activo < 0) return false;
      const t = retos[activo]; if (!t.ok(estado)) return false;
      hechos.add(activo); fb.textContent = '✓ ' + (typeof t.resultado === 'function' ? t.resultado(estado) : t.resultado); activo = -1; pintar(); return true;
    },
    get activo() { return activo < 0 ? null : retos[activo]; },
  };
}
