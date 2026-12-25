/* SoundLab · UD2 · Síntesis · piezas de interfaz compartidas (Claude). */
export const $ = (r, s) => r.querySelector(s);
export const $$ = (r, s) => [...r.querySelectorAll(s)];
export const esc = s => String(s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
// Números con coma decimal, sin ceros finales innecesarios
export function num(x, dec = 2) {
  if (!isFinite(x)) return '—';
  const f = 10 ** dec, t = Math.trunc(x * f) / f;     // truncado, como en el resto de SoundLab
  let s = t.toFixed(dec); if (s.includes('.')) s = s.replace(/0+$/, '').replace(/\.$/, '');
  if (s === '-0') s = '0';
  return s.replace('.', ',');
}
export const hz = f => (f >= 1000 ? num(f / 1000, 2) + ' kHz' : num(f, f < 100 ? 2 : 1) + ' Hz');
export const tiempo = ms => ms >= 1000 ? num(ms / 1000, 2) + ' s' : num(ms, 0) + ' ms';

// Lienzo con resolución de pantalla; dibujar(ctx, w, h) se llama al cambiar de tamaño y con repintar().
export function lienzo(canvas, dibujar) {
  const c = canvas.getContext('2d'); let w = 0, h = 0;
  function medir() {
    const r = canvas.getBoundingClientRect(), d = Math.min(2, window.devicePixelRatio || 1);
    w = Math.max(10, r.width); h = Math.max(10, r.height);
    canvas.width = Math.round(w * d); canvas.height = Math.round(h * d); c.setTransform(d, 0, 0, d, 0, 0); dibujar(c, w, h);
  }
  const ro = new ResizeObserver(medir); ro.observe(canvas);
  let visible = true;
  const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; }); io.observe(canvas);
  return {repintar() { if (w) dibujar(c, w, h); }, get visible() { return visible && !document.hidden; }, destruir() { ro.disconnect(); io.disconnect(); }, get w() { return w; }, get h() { return h; }};
}

// Fader vertical accesible (sin depender de range vertical, que no se ve igual en todos los navegadores)
export function fader(el, {valor = 0, paso = 0.01, onCambio, etiqueta = ''}) {
  el.classList.add('sn-fd'); el.tabIndex = 0; el.setAttribute('role', 'slider');
  el.setAttribute('aria-valuemin', '0'); el.setAttribute('aria-valuemax', '100'); el.setAttribute('aria-orientation', 'vertical');
  if (etiqueta) el.setAttribute('aria-label', etiqueta);
  el.innerHTML = '<i class="sn-fd-fill"></i><i class="sn-fd-cap"></i>';
  let v = valor;
  const pintar = () => { el.style.setProperty('--v', v); el.setAttribute('aria-valuenow', Math.round(v * 100)); el.setAttribute('aria-valuetext', Math.round(v * 100) + ' %'); };
  const poner = (x, avisar = true) => { x = Math.max(0, Math.min(1, Math.round(x / paso) * paso)); if (x === v) return; v = x; pintar(); if (avisar) onCambio(v); };
  const desdeY = e => { const r = el.getBoundingClientRect(); return 1 - (e.clientY - r.top) / r.height; };
  el.addEventListener('pointerdown', e => { e.preventDefault(); el.focus(); el.setPointerCapture(e.pointerId); poner(desdeY(e)); });
  el.addEventListener('pointermove', e => { if (el.hasPointerCapture(e.pointerId)) poner(desdeY(e)); });
  el.addEventListener('keydown', e => {
    const d = {ArrowUp: paso, ArrowRight: paso, ArrowDown: -paso, ArrowLeft: -paso, PageUp: .1, PageDown: -.1}[e.key];
    if (d != null) { e.preventDefault(); poner(v + d); } else if (e.key === 'Home') { e.preventDefault(); poner(0); } else if (e.key === 'End') { e.preventDefault(); poner(1); }
  });
  el.addEventListener('dblclick', () => poner(0));
  pintar();
  return {set(x) { v = Math.max(0, Math.min(1, x)); pintar(); }, get valor() { return v; }};
}

// Grupo de botones excluyentes
export function segmento(el, onCambio) {
  el.addEventListener('click', e => {
    const b = e.target.closest('button[data-v]'); if (!b || b.disabled) return;
    marcarSeg(el, b.dataset.v); onCambio(b.dataset.v);
  });
}
export function marcarSeg(el, v) { $$(el, 'button[data-v]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.v === v))); }

export function aviso(raiz, txt) {
  let t = $(raiz, '.sn-toast'); if (!t) { t = document.createElement('div'); t.className = 'sn-toast'; t.setAttribute('role', 'status'); raiz.appendChild(t); }
  t.textContent = txt; t.classList.add('on'); clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('on'), 2600);
}
export function descargar(nombre, texto, tipo = 'application/json') {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto], {type: tipo})); a.download = nombre;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
export const debounce = (f, ms) => { let h; const g = (...a) => { clearTimeout(h); h = setTimeout(() => f(...a), ms); }; g.cancel = () => clearTimeout(h); return g; };

// Navegación entre las tres tarjetas del laboratorio
export function pestanas(activa) {
  const t = [['timbre', '01', 'Timbre y armónicos'], ['envolvente', '02', 'Envolvente y ADSR'], ['studio', '03', 'Studio · Composición'], ['dub', '04', 'Dub en directo']];
  return '<nav class="sn-tabs" aria-label="Tarjetas del laboratorio">' + t.map(([id, n, nom]) =>
    `<a href="#${id}"${id === activa ? ' aria-current="page"' : ''}><b>${n}</b>${nom}</a>`).join('') + '</nav>';
}
