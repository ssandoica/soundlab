/* SoundLab · UD2 · Síntesis · punto de entrada para ud2/index.html (Claude).
   montar('timbre' | 'envolvente' | 'studio', raiz) · desmontar() para el audio y libera los lienzos. */
import {crearTimbre} from './timbre.js';
import {crearEnvolvente} from './envolvente.js';
import {silenciarTodo} from './motor.js';
import {pestanas} from './ui.js';

let actual = null, estilos = null;
function cargarEstilos() {
  if (estilos) return estilos;
  const css = new URL('./sintesis.css', import.meta.url).href;
  let l = document.querySelector(`link[href="${css}"]`);
  if (l && l.sheet) return (estilos = Promise.resolve());
  if (!l) { l = document.createElement('link'); l.rel = 'stylesheet'; l.href = css; document.head.appendChild(l); }
  return (estilos = new Promise(ok => { l.onload = ok; l.onerror = ok; }));
}
function crearStudio(raiz) {
  raiz.innerHTML = `<section class="lab on sn-lab" id="lab-studio"><div class="labhead"><span class="kicker">PARTE 03 · TIMBRE</span><h2>SoundLab Studio</h2><p>Un pequeño estudio para secuenciar, mezclar y hacer música con los instrumentos que construyas.</p></div>
  ${pestanas('studio')}<div class="panel sn-prep"><h3>En preparación</h3><p>Esta tarjeta llegará en la siguiente fase. Mientras tanto, crea tus instrumentos en <a href="#timbre">Timbre y armónicos</a>, dales forma en <a href="#envolvente">Envolvente y ADSR</a> y guárdalos: aparecerán aquí cuando el estudio esté listo.</p></div></section>`;
  return {desmontar() {}};
}
export async function montar(tipo, raiz) {
  desmontar();
  await cargarEstilos();
  if (!raiz.isConnected) return null;
  actual = tipo === 'envolvente' ? crearEnvolvente(raiz) : tipo === 'studio' ? crearStudio(raiz) : crearTimbre(raiz);
  const sec = raiz.querySelector('.sn-lab');
  if (sec && tipo !== 'studio') {                 // parada general siempre visible
    const b = document.createElement('button'); b.type = 'button'; b.className = 'sn-panic'; b.innerHTML = '<i></i>Parar todo';
    b.title = 'Detiene todos los sonidos del laboratorio'; b.addEventListener('click', () => { if (actual && actual.parar) actual.parar(); silenciarTodo(); });
    sec.appendChild(b);
  }
  return actual;
}
export function desmontar() { if (actual) { actual.desmontar(); actual = null; } silenciarTodo(); }
