/* SoundLab · UD2 · Propagación y distancia crítica · punto de entrada para ud2/index.html (Claude)
   montar('prop' | 'dc', raiz) carga los estilos una vez y crea el laboratorio; desmontar() para el
   audio y libera la escena 3D al salir (render() de la UD2 lo llama antes de pintar otro laboratorio). */
import {crearFestival} from './festival3d.js';
import {crearSala} from './sala3d.js';

let actual = null;
let estilos = null;
function cargarEstilos() {   // se monta cuando la hoja ya está aplicada, para que la escena nazca con su tamaño
  if (estilos) return estilos;
  const css = new URL('./propagacion.css', import.meta.url).href;
  let l = document.querySelector(`link[href="${css}"]`);
  if (l && l.sheet) return (estilos = Promise.resolve());
  if (!l) { l = document.createElement('link'); l.rel = 'stylesheet'; l.href = css; document.head.appendChild(l); }
  return (estilos = new Promise(ok => { l.onload = ok; l.onerror = ok; }));
}
export async function montar(tipo, raiz) {
  desmontar();
  await cargarEstilos();
  if (!raiz.isConnected) return null;
  actual = tipo === 'dc' ? crearSala(raiz) : crearFestival(raiz);
  return actual;
}
export function desmontar() { if (actual) { actual.desmontar(); actual = null; } }
