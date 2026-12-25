/* SoundLab · UD2 · Síntesis · punto de entrada para ud2/index.html (Claude).
   montar('timbre' | 'envolvente' | 'studio', raiz) · desmontar() para el audio y libera los lienzos. */
import {crearTimbre} from './timbre.js';
import {crearEnvolvente} from './envolvente.js';
import {silenciarTodo} from './motor.js';
import {crearStudio} from './studio.js';
import {crearDub} from './dub-directo.js';
import {cerrar as cerrarSesion} from './sesion.js';

let actual = null, estilos = null, tipoActual = null;
const MUSICA = ['studio', 'dub'];   // comparten la sesión: pasar de una a otra no corta la música
function cargarEstilos() {
  if (estilos) return estilos;
  const css = new URL('./sintesis.css', import.meta.url).href;
  let l = document.querySelector(`link[href="${css}"]`);
  if (l && l.sheet) return (estilos = Promise.resolve());
  if (!l) { l = document.createElement('link'); l.rel = 'stylesheet'; l.href = css; document.head.appendChild(l); }
  return (estilos = new Promise(ok => { l.onload = ok; l.onerror = ok; }));
}
export async function montar(tipo, raiz) {
  if (actual) desmontar(tipo);
  await cargarEstilos();
  if (!raiz.isConnected) return null;
  actual = tipo === 'envolvente' ? crearEnvolvente(raiz) : tipo === 'studio' ? crearStudio(raiz) : tipo === 'dub' ? crearDub(raiz) : crearTimbre(raiz);
  tipoActual = tipo;
  const sec = raiz.querySelector('.sn-lab');
  if (sec) {                 // parada general siempre visible
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sn-panic'; b.innerHTML = '<i></i>Parar todo';
    b.title = 'Detiene todos los sonidos del laboratorio'; b.addEventListener('click', () => { if (actual && actual.parar) actual.parar(); silenciarTodo(); });
    sec.appendChild(b);
  }
  return actual;
}
export function desmontar(siguiente) {
  const seguir = MUSICA.includes(tipoActual) && MUSICA.includes(siguiente);
  if (actual) { actual.desmontar(); actual = null; }
  if (!seguir) { cerrarSesion(); silenciarTodo(); }
  tipoActual = null;
}
