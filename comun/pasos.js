/* SoundLab · Resolución paso a paso
   Cuando el alumno pulsa «Ver la resolución» (o «Ver cálculo»), la resolución
   ya no aparece entera de golpe: se muestra el primer paso y el resto se
   descubre con «Siguiente paso». «Ver todo» la enseña completa.
   No añade pistas ni cambia la corrección: solo reparte en pasos lo que cada
   laboratorio ya mostraba.
   - .formula de una línea: se trocea por sus igualdades («A = B = C» → «A = B», «= C»).
   - .formula de varias líneas: un paso por línea.
   - .dx-sol y .ex-solution: cada .dx-step / .ex-step es un paso.
   Respeta prefers-reduced-motion. Autor del proyecto: Sergio Bernardos Sandoica. */
(() => {
  'use strict';
  const BOTON = /resoluci|ver c[aá]lculo/i;
  const CAJAS = '.formula, .dx-sol, .ex-solution';

  const estilo = document.createElement('style');
  estilo.textContent = `
.sp-step{display:inline;transition:opacity .35s ease,filter .35s ease}
.sp-step.sp-off{opacity:0;filter:blur(3px)}
.dx-sol .dx-step.sp-off,.ex-solution .ex-step.sp-off,.sp-line.sp-off{display:none}
.sp-line{display:block}
.sp-line.sp-in{animation:spIn .35s ease both}
.sp-gap{height:.6em;overflow:hidden}
.dx-sol .dx-step.sp-in,.ex-solution .ex-step.sp-in{animation:spIn .35s ease both}
@keyframes spIn{from{opacity:0;transform:translateY(4px)}to{opacity:1;transform:none}}
.sp-bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}
.sp-count{font:600 12px var(--mono,ui-monospace,monospace);color:var(--muted,#b4bfd2);margin-left:4px}
@media (prefers-reduced-motion:reduce){.sp-step{transition:none}.dx-sol .dx-step.sp-in,.ex-solution .ex-step.sp-in,.sp-line.sp-in{animation:none}}`;
  document.head.appendChild(estilo);

  const visible = el => !!(el.offsetParent || el.getClientRects().length);

  // Divide «V = I · R = 3 · 8 = 24 V» en «V = I · R», « = 3 · 8», « = 24 V».
  function trocear(linea) {
    const partes = linea.split(/(\s[=≈]\s)/);
    if (partes.length < 5) return [linea];
    const pasos = [partes[0] + partes[1] + partes[2]];
    for (let i = 3; i < partes.length; i += 2) pasos.push(partes[i] + (partes[i + 1] || ''));
    return pasos;
  }

  function prepararFormula(caja) {
    const lineas = caja.textContent.split('\n');
    const llenas = lineas.filter(l => l.trim()).length;
    const pasos = [];
    const frag = document.createDocumentFragment();
    if (llenas > 1) {
      // Varias líneas: un paso por línea; las ocultas no ocupan sitio.
      lineas.forEach(linea => {
        const s = document.createElement('span');
        s.className = 'sp-line';
        s.textContent = linea.trim() ? linea : '\u00a0';
        frag.appendChild(s);
        if (linea.trim()) pasos.push(s); else s.classList.add('sp-gap');
      });
    } else {
      // Una línea: un paso por igualdad.
      trocear(lineas.find(l => l.trim()) || '').forEach(t => {
        const s = document.createElement('span');
        s.className = 'sp-step';
        s.textContent = t;
        frag.appendChild(s);
        pasos.push(s);
      });
    }
    if (pasos.length < 2) return null;
    caja.textContent = '';
    caja.appendChild(frag);
    return pasos;
  }

  function preparar(caja) {
    // Si el laboratorio ha vuelto a escribir la caja (otro ejercicio), se rehace.
    if (caja.querySelector('[data-spp]')) return;
    caja.__spUsada = true;
    const vieja = caja.nextElementSibling;
    if (vieja && vieja.classList.contains('sp-bar')) vieja.remove();
    const pasos = caja.classList.contains('dx-sol') ? [...caja.querySelectorAll(':scope > .dx-step')]
      : caja.classList.contains('ex-solution') ? [...caja.querySelectorAll(':scope > .ex-step')]
      : prepararFormula(caja);
    if (!pasos || pasos.length < 2) return;
    pasos.forEach(p => p.setAttribute('data-spp', ''));

    let vistos = 1;
    const barra = document.createElement('div');
    barra.className = 'sp-bar';
    const sig = document.createElement('button');
    sig.type = 'button'; sig.className = 'btn primary'; sig.textContent = 'Siguiente paso →';
    const todo = document.createElement('button');
    todo.type = 'button'; todo.className = 'btn ghost'; todo.textContent = 'Ver todo';
    const cuenta = document.createElement('span');
    cuenta.className = 'sp-count'; cuenta.setAttribute('aria-live', 'polite');
    barra.append(sig, todo, cuenta);
    caja.after(barra);

    const pintar = () => {
      pasos.forEach((p, i) => {
        const on = i < vistos;
        if (on && p.classList.contains('sp-off')) p.classList.add('sp-in');
        p.classList.toggle('sp-off', !on);
        p.setAttribute('aria-hidden', on ? 'false' : 'true');
      });
      cuenta.textContent = `Paso ${vistos} de ${pasos.length}`;
      if (vistos >= pasos.length) barra.remove();
    };
    sig.addEventListener('click', () => { vistos++; pintar(); });
    todo.addEventListener('click', () => { vistos = pasos.length; pintar(); });
    pasos.forEach(p => p.classList.add('sp-off'));
    pintar();
  }

  // Antes de que el laboratorio responda al clic se anota qué cajas había a la vista
  // y con qué texto; después solo se tocan las que acaban de aparecer o cambiar.
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('button');
    if (!b || !BOTON.test(b.textContent)) return;
    const antes = new Map([...document.querySelectorAll(CAJAS)].filter(visible).map(c => [c, c.textContent]));
    const revisar = () => document.querySelectorAll(CAJAS).forEach(c => {
      if (!visible(c) || !c.textContent.trim()) return;
      const nueva = !antes.has(c) || antes.get(c) !== c.textContent;
      if (nueva || (c.__spUsada && !c.querySelector('[data-spp]'))) preparar(c);
    });
    setTimeout(revisar, 0);
    setTimeout(revisar, 120);
  }, true);
})();
