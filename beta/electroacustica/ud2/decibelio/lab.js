/* SoundLab · UD2 · El decibelio y los medidores · punto de entrada (Claude)
   montar('decibelio' | 'suma' | 'medidores', raiz) carga los estilos y crea la pantalla; desmontar() para
   cualquier audio y libera lienzos al salir (render() de la UD2 lo llama antes de pintar otra cosa). */
let actual = null, estilos = null;
function cargarEstilos() {
  if (estilos) return estilos;
  const css = new URL('./decibelio.css', import.meta.url).href;
  let l = document.querySelector(`link[href="${css}"]`);
  if (l && l.sheet) return (estilos = Promise.resolve());
  if (!l) { l = document.createElement('link'); l.rel = 'stylesheet'; l.href = css; document.head.appendChild(l); }
  return (estilos = new Promise(ok => { l.onload = ok; l.onerror = ok; }));
}
export async function montar(tipo, raiz) {
  desmontar();
  await cargarEstilos();
  if (!raiz.isConnected) return null;
  const m = tipo === 'suma' ? await import('./suma.js') : tipo === 'medidores' ? await import('./medidores.js') : await import('./conversor.js');
  if (!raiz.isConnected) return null;
  actual = tipo === 'suma' ? m.crearSuma(raiz) : tipo === 'medidores' ? m.crearMedidores(raiz) : m.crearConversor(raiz);
  return actual;
}
export function desmontar() { if (actual) { try { actual.parar(); } catch {} actual.desmontar(); actual = null; } }
