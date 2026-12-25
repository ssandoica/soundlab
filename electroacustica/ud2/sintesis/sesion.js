/* SoundLab · UD2 · Síntesis · sesión musical compartida por Studio (03) y Dub en directo (04) (Claude).
   El proyecto, la mesa y el secuenciador viven aquí, no en cada pantalla: al pasar de Studio a Dub
   en directo la música sigue sonando. Al salir a Timbre o Envolvente se detiene. */
import * as M from './motor.js';
import * as P from './proyecto.js';
import {crearSecuenciador, dbDsp, estadoMesa} from './secuenciador.js';
import {crearMezclador} from './studio-audio.js';
import {filtroMaster} from './dub.js';
import {debounce} from './ui.js';

let S = null;
const oyentes = new Set();

function crear() {
  const s = {p: P.leerActual() || P.nuevo(), mz: null, hist: P.historial()};
  s.mezcla = () => { if (!s.mz) s.mz = crearMezclador(M.contexto(), M.bus(), {canales: 6, estadoInicial: estadoMesa(s.p)}); return s.mz; };
  s.seq = crearSecuenciador({proyecto: () => s.p, mezcla: s.mezcla, alCambiar: () => avisar('transporte')});
  s.guardar = debounce(() => P.guardarActual(s.p), 400);
  // Vuelca todo el proyecto a una mesa ya creada (al sustituir el proyecto, deshacer o abrir)
  s.aplicarMezcla = (t) => {
    if (!s.mz) return; const p = s.p, mz = s.mz, haySolo = p.pistas.some(x => x.solo);
    p.pistas.forEach((x, i) => { const c = mz.canal(i); c.setVolumen(dbDsp(x.vol), t); c.setPan(x.pan, t); c.setMute(x.mute, t); c.setSolo(x.solo && haySolo, t); c.setEnvio('eco', x.eco, t); c.setEnvio('rev', x.rev, t); });
    mz.eco.setTempo(p.bpm, t); mz.eco.setSubdivision(p.eco.sub, t); mz.eco.setRealimentacion(p.eco.fb, t); mz.eco.setFiltro(p.eco.filtro, t); mz.eco.setRetorno(dbDsp(p.eco.retorno), t);
    mz.reverb.setRetorno(dbDsp(p.muelle.retorno), t); mz.master.setVolumen(dbDsp(p.master), t); filtroMaster(mz, p.filtro.tipo, p.filtro.hz, t);
  };
  s.editar = (f, {mezcla = false} = {}) => { s.hist.apuntar(s.p); f(); s.guardar(); if (mezcla) s.aplicarMezcla(); avisar('proyecto'); };
  s.reemplazar = (p) => { s.seq.detener(); s.hist.apuntar(s.p); s.p = p; s.aplicarMezcla(); s.guardar(); avisar('proyecto'); };
  s.deshacer = () => { const p = s.hist.deshacer(s.p); if (p) { s.p = P.normalizar(p); s.aplicarMezcla(); s.guardar(); avisar('proyecto'); } };
  s.rehacer = () => { const p = s.hist.rehacer(s.p); if (p) { s.p = P.normalizar(p); s.aplicarMezcla(); s.guardar(); avisar('proyecto'); } };
  s.parar = () => { s.seq.detener(); M.silenciarTodo(); if (s.mz) { s.mz.destruir(); s.mz = null; } avisar('transporte'); };
  return s;
}
function avisar(tipo) { oyentes.forEach(f => { try { f(tipo); } catch (e) { console.error(e); } }); }
export function sesion() { if (!S) S = crear(); return S; }
export function escuchar(f) { oyentes.add(f); return () => oyentes.delete(f); }
export function cambio(tipo = 'proyecto') { avisar(tipo); }
// Al salir de Studio y Dub en directo: se para todo y se guarda
export function cerrar() { if (!S) return; S.seq.detener(); S.guardar.cancel(); P.guardarActual(S.p); if (S.mz) { S.mz.destruir(); S.mz = null; } }
