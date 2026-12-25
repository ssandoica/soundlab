/* SoundLab · UD2 · Síntesis · teclado musical en pantalla y en el teclado del ordenador (Claude).
   crearTeclado(contenedor, {octava, onNota(midi, fuerza), onSuelta(midi)}) → {setOctava, destruir, soltarTodo,
   pulsarMidi, soltarNotaMidi, soltarMidi}. La fuerza va de 0 a 1 (1 con ratón o teclado del ordenador). */
const NOMBRES = ['Do', 'Do♯', 'Re', 'Re♯', 'Mi', 'Fa', 'Fa♯', 'Sol', 'Sol♯', 'La', 'La♯', 'Si'];
export const nombreNota = m => NOMBRES[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1);
// Fila inferior: octava base; fila superior: la siguiente (como en muchos programas de música).
const MAPA = {z: 0, s: 1, x: 2, d: 3, c: 4, v: 5, g: 6, b: 7, h: 8, n: 9, j: 10, m: 11, ',': 12,
  q: 12, 2: 13, w: 14, 3: 15, e: 16, r: 17, 5: 18, t: 19, 6: 20, y: 21, 7: 22, u: 23, i: 24};
const LETRA = {}; for (const [k, v] of Object.entries(MAPA)) if (!(v in LETRA)) LETRA[v] = k.toUpperCase();
LETRA[12] = 'Q';

export function crearTeclado(cont, op) {
  let octava = op.octava ?? 4;               // octava del primer Do (Do4 = MIDI 60)
  const pulsadas = new Map();                  // midi → origen
  const el = document.createElement('div'); el.className = 'sn-kb'; el.setAttribute('role', 'group'); el.setAttribute('aria-label', 'Teclado musical');
  cont.appendChild(el);
  function pintar() {
    const base = 12 * (octava + 1), n = (cont.clientWidth || 800) < 560 ? 12 : 24; let h = '';
    for (let i = 0; i <= n; i++) {
      const m = base + i, negra = [1, 3, 6, 8, 10].includes(i % 12);
      h += `<button type="button" class="${negra ? 'n' : 'b'}${pulsadas.has(m) ? ' on' : ''}" data-m="${m}" aria-label="${nombreNota(m)}" tabindex="-1"><span>${i % 12 === 0 ? nombreNota(m) : ''}</span><kbd>${LETRA[i] || ''}</kbd></button>`;
    }
    el.innerHTML = h;
  }
  const marcar = (m, on) => { const b = el.querySelector(`[data-m="${m}"]`); if (b) b.classList.toggle('on', on); };
  function pulsar(m, origen, vel = 1) { if (pulsadas.has(m)) return; pulsadas.set(m, origen); marcar(m, true); op.onNota(m, vel); }
  function soltar(m) { if (!pulsadas.has(m)) return; pulsadas.delete(m); marcar(m, false); op.onSuelta && op.onSuelta(m); }
  let puntero = null;
  el.addEventListener('pointerdown', e => { const b = e.target.closest('[data-m]'); if (!b) return; e.preventDefault(); el.setPointerCapture(e.pointerId); puntero = +b.dataset.m; pulsar(puntero, 'p'); });
  el.addEventListener('pointermove', e => {
    if (puntero == null) return; const b = document.elementFromPoint(e.clientX, e.clientY); const t = b && b.closest && b.closest('.sn-kb [data-m]');
    if (t && +t.dataset.m !== puntero) { soltar(puntero); puntero = +t.dataset.m; pulsar(puntero, 'p'); }
  });
  const fin = () => { if (puntero != null) { soltar(puntero); puntero = null; } };
  el.addEventListener('pointerup', fin); el.addEventListener('pointercancel', fin);
  const enCampo = t => t && (t.tagName === 'INPUT' && !['range', 'checkbox', 'radio', 'button'].includes(t.type) || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  function kd(e) {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || enCampo(e.target) || !el.isConnected || el.offsetParent === null) return;
    const k = e.key.toLowerCase();
    if (k in MAPA) { e.preventDefault(); pulsar(12 * (octava + 1) + MAPA[k], 'k' + k); }
  }
  function ku(e) { const k = e.key.toLowerCase(); for (const [m, o] of pulsadas) if (o === 'k' + k) soltar(m); }
  const blur = () => { for (const m of [...pulsadas.keys()]) soltar(m); };
  // Tras elegir con el ratón en un desplegable, las letras vuelven al teclado musical (con teclado no se toca el foco)
  let conRaton = false;
  const raton = e => { conRaton = e.type === 'pointerdown'; };
  const elegido = e => { if (conRaton && e.target.tagName === 'SELECT') e.target.blur(); };
  window.addEventListener('pointerdown', raton, true); window.addEventListener('keydown', raton, true); document.addEventListener('change', elegido);
  window.addEventListener('keydown', kd); window.addEventListener('keyup', ku); window.addEventListener('blur', blur);
  let ancho = cont.clientWidth; const ro = new ResizeObserver(() => { if ((cont.clientWidth < 560) !== (ancho < 560)) { ancho = cont.clientWidth; pintar(); } }); ro.observe(cont);
  pintar();
  return {
    setOctava(o) { blur(); octava = Math.max(1, Math.min(6, o)); pintar(); },
    get octava() { return octava; },
    get octavas() { return (cont.clientWidth || 800) < 560 ? 1 : 2; },
    soltarTodo: blur,
    pulsarMidi(m, vel) { if (pulsadas.get(m) === 'midi') soltar(m); pulsar(m, 'midi', vel); },
    soltarNotaMidi(m) { if (pulsadas.get(m) === 'midi') soltar(m); },
    soltarMidi() { for (const [m, o] of [...pulsadas]) if (o === 'midi') soltar(m); },
    destruir() { ro.disconnect(); blur(); window.removeEventListener('pointerdown', raton, true); window.removeEventListener('keydown', raton, true); document.removeEventListener('change', elegido); window.removeEventListener('keydown', kd); window.removeEventListener('keyup', ku); window.removeEventListener('blur', blur); el.remove(); }
  };
}
