/* SoundLab Studio · buses DSP compartidos (GPT).
   Tiempos absolutos del BaseAudioContext; sin timers para programar audio.
   Muelle: IR de AKG BX20E1 (CC BY 4.0); alternativa sintética si no está disponible. */
export const SUBDIVISIONES = Object.freeze({'1/16': .25, '1/8': .5, '1/8.': .75, '1/4': 1, '1/4.': 1.5, '1/2': 2});
export const limitar = (x, min, max, defecto = min) => {
  const n = Number(x); return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : defecto;
};
export const tiempoAudio = (ctx, t) => Math.max(ctx.currentTime, Number.isFinite(t) ? t : ctx.currentTime);
export const dbAGanancia = dB => dB === -Infinity ? 0 : Math.pow(10, limitar(dB, -100, 12, 0) / 20);
export const gananciaADb = g => Math.max(-100, 20 * Math.log10(Math.max(1e-5, Math.abs(g))));
export function suavizar(param, valor, t, tau = .003) {
  param.setTargetAtTime(valor, t, tau);
}
export function filtro(ctx, tipo, hz) {
  const f = ctx.createBiquadFilter(); f.type = tipo; f.frequency.value = hz;
  // Butterworth sin resonancia: la ganancia del lazo no debe superar el feedback.
  f.Q.value = -3.0103; return f;
}
export function hzSeguro(ctx, hz, defecto = 4000) {
  return limitar(hz, 20, ctx.sampleRate * .49, Math.min(defecto, ctx.sampleRate * .49));
}
const desconectar = n => { try { n.disconnect(); } catch (_) {} };

export function crearEco(ctx, destino, opciones = {}) {
  const entrada = ctx.createGain(), delay = ctx.createDelay(8);
  const agudos = filtro(ctx, 'lowpass', hzSeguro(ctx, opciones.filtro ?? 4300));
  const graves = filtro(ctx, 'highpass', 90);
  const feedback = ctx.createGain(), retorno = ctx.createGain();
  // Tinte de cinta: saturación contractiva (pendiente máxima 1), sin ganancia oculta
  // en el lazo. A niveles altos suaviza picos, nunca aumenta la realimentación.
  const cinta=typeof ctx.createWaveShaper==='function'?ctx.createWaveShaper():null, drive=limitar(opciones.saturacion??1.35,0,3,1.35);
  const curva=new Float32Array(4097);
  for(let j=0;j<curva.length;j++){const x=2*j/(curva.length-1)-1;curva[j]=drive?Math.tanh(drive*x)/drive:x;}
  if(cinta){cinta.curve=curva;cinta.oversample='2x';}
  // Wow y flutter en segundos. Desviación total <=0,85 ms por defecto;
  // la subdivisión sigue siendo el tiempo nominal y no se acumula error de reloj.
  const profundidad=limitar(opciones.modulacion??1,0,2,1), moduladores=[];
  for(const [hz,amp] of [[.37,.00065],[4.3,.00020]]){
    if(!profundidad||typeof ctx.createOscillator!=='function')continue;
    const osc=ctx.createOscillator(),g=ctx.createGain();osc.frequency.value=hz;g.gain.value=amp*profundidad;
    osc.connect(g);g.connect(delay.delayTime);osc.start(ctx.currentTime);moduladores.push({osc,g});
  }
  let bpm = limitar(opciones.bpm ?? 90, 30, 300, 90);
  let subdiv = Object.hasOwn(SUBDIVISIONES, opciones.subdivision) ? opciones.subdivision : '1/4';
  let realim = limitar(opciones.realimentacion ?? .43, 0, .95, .43);
  // El reloj de audio de DelayNode es la única fuente temporal del eco.
  const dur = () => 60 / bpm * SUBDIVISIONES[subdiv];
  delay.delayTime.value = dur(); feedback.gain.value = realim;
  retorno.gain.value = dbAGanancia(opciones.retorno ?? -12);
  entrada.connect(delay); delay.connect(graves); graves.connect(agudos);
  if(cinta){agudos.connect(cinta);cinta.connect(feedback);}else agudos.connect(feedback);
  feedback.connect(delay);agudos.connect(retorno);retorno.connect(destino);
  // Eventos de tempo/subdivisión: se combinan en la línea temporal, aun si llegan desordenados.
  const cambios = []; let bpm0 = bpm, sub0 = subdiv; let orden = 0;
  function programar(k, v, t) {
    t = tiempoAudio(ctx, t); cambios.push({k, v, t, orden: orden++});
    cambios.sort((a,b) => a.t-b.t || a.orden-b.orden);
    // Consolidar cambios pasados en directo; en offline se conserva la línea temporal.
    let consumidos=0;
    while(consumidos<cambios.length&&cambios[consumidos].t<ctx.currentTime){
      const e=cambios[consumidos++];if(e.k==='bpm')bpm0=e.v;else sub0=e.v;
    }
    if(consumidos)cambios.splice(0,consumidos);
    delay.delayTime.cancelScheduledValues(t);
    let b = bpm0, s = sub0;
    for (const e of cambios) {
      if (e.k === 'bpm') b = e.v; else s = e.v;
      if (e.t >= t) suavizar(delay.delayTime, 60 / b * SUBDIVISIONES[s], e.t, .018);
    }
    bpm = b; subdiv = s;
  }
  return {
    entrada, medidor: opciones.crearMedidor?.(retorno)??(()=>({pico:-100,rms:-100})),
    setTempo(v,t) { programar('bpm', limitar(v,30,300,bpm),t); },
    setSubdivision(v,t) { if (Object.hasOwn(SUBDIVISIONES,v)) programar('sub',v,t); },
    setRealimentacion(v,t) { realim=limitar(v,0,.95,realim); suavizar(feedback.gain,realim,tiempoAudio(ctx,t)); },
    setFiltro(hz,t) { suavizar(agudos.frequency,hzSeguro(ctx,hz),tiempoAudio(ctx,t),.012); },
    setFiltroGraves(hz,t) { suavizar(graves.frequency,hzSeguro(ctx,hz,90),tiempoAudio(ctx,t),.012); },
    setRetorno(dB,t) { suavizar(retorno.gain,dbAGanancia(dB),tiempoAudio(ctx,t)); },
    // Cota conservadora en ausencia de nuevas entradas; el filtro reduce más la cola.
    duracionCola(nivelDb=-60) {
      const rep = realim > 0 ? Math.max(1, Math.ceil(Math.log(dbAGanancia(nivelDb)) / Math.log(realim))+1) : 1;
      return (dur()+.00085*profundidad)*rep + .15;
    },
    destruir() {
      for(const {osc,g} of moduladores){try{osc.stop();}catch(_){}desconectar(osc);desconectar(g);}
      [entrada,delay,graves,agudos,cinta,feedback,retorno].filter(Boolean).forEach(desconectar);
    }
  };
}

// IR mono determinista con chirps dispersivos, reflexiones y resonancias amortiguadas.
// Se calcula una sola vez por contexto y longitud: ConvolverNode hace el trabajo en audio.
const irCache = new WeakMap();
export function impulsoMuelle(ctx, segundos=1.8) {
  segundos=limitar(segundos,.5,3,1.8);
  let cache=irCache.get(ctx); if (!cache) { cache=new Map(); irCache.set(ctx,cache); }
  if (cache.has(segundos)) return cache.get(segundos);
  const sr=ctx.sampleRate, n=Math.ceil(sr*segundos), b=ctx.createBuffer(1,n,sr), x=b.getChannelData(0);
  let seed=17321, lo=0, hi=0;
  for (let i=0;i<n;i++) {
    const t=i/sr;
    seed=(seed*48271)%2147483647;
    const w=2*seed/2147483647-1;
    lo += .21*(w-lo); hi += .014*(lo-hi);
    const u=Math.max(0,t-.012), envolvente=t<.012?0:(1-Math.exp(-u/.022))*Math.exp(-u*5.2/segundos);
    x[i]=(lo-hi)*envolvente*.13;
  }
  for (let j=0;j<20;j++) {
    const inicio=.013+j*.0185+(j%3)*.002, largo=.052+.004*(j%4);
    const f0=1200+73*j, f1=280+24*j, peso=.18*Math.exp(-j*.17)*(j%2?-1:1);
    for(let i=Math.floor(inicio*sr);i<Math.min(n,Math.ceil((inicio+largo)*sr));i++){
      const t=i/sr-inicio, z=t/largo;
      if(z<0||z>=1)continue;
      x[i]+=peso*Math.sin(Math.PI*z)**2*Math.sin(2*Math.PI*(f0*t+(f1-f0)*t*t/(2*largo)));
    }
  }
  const modos=[211,337,503,689,911,1153,1511,1907,2371];
  for(let i=Math.ceil(.022*sr);i<n;i++){
    const t=i/sr-.022, a=(1-Math.exp(-t/.015))*Math.exp(-t*7/segundos);
    let m=0; modos.forEach((f,j)=>{if(f<sr/2)m+=Math.sin(2*Math.PI*f*t+j*.71)/(1+j*.35);});
    x[i]+=m*a*.012;
    // Fundido final: no discontinuidad de truncamiento.
    if(i>n-.05*sr)x[i]*=(n-i)/(.05*sr);
  }
  cache.set(segundos,b); return b;
}
// La IR original se carga una sola vez (archivo FLAC sin pérdidas en el mismo sitio).
// Terminamos la carga antes de exportar crearMuelle: sesión en vivo y render offline
// usan la misma IR, desde el primer golpe. No se crea un AudioContext de reproducción.
export const INFO_MUELLE=Object.freeze({
  nombre:'AKG BX20E1 · Hopkins IR Library',autor:'recordinghopkins / Hopkins Media Services',
  licencia:'CC BY 4.0',url:'https://freesound.org/people/recordinghopkins/sounds/175301/'
});
async function cargarImpulsoReal(){
  const OAC=globalThis.OfflineAudioContext||globalThis.webkitOfflineAudioContext;
  if(!OAC||typeof document==='undefined'||typeof fetch!=='function')return null;
  const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),8000);
  try{
    const r=await fetch(new URL('./audio/muelle/akg-bx20e1-01.flac',import.meta.url),{signal:ac.signal});
    if(!r.ok)throw new Error('HTTP '+r.status);
    const datos=await r.arrayBuffer(),c=new OAC(2,1,48000);
    const b=await new Promise((ok,ko)=>c.decodeAudioData(datos,ok,ko));
    if(b.numberOfChannels!==2||b.duration<.5||b.duration>8)throw new Error('IR no válida');
    return b;
  }catch(e){console.warn('SoundLab: muelle sintético de reserva (IR real no disponible).',e);return null;}
  finally{clearTimeout(timer);}
}
const irReal=await cargarImpulsoReal();
const irRealPorFrecuencia=new Map();
function muelleReal(ctx){
  if(!irReal)return null;
  const sr=ctx.sampleRate;
  if(sr===irReal.sampleRate)return irReal;
  if(irRealPorFrecuencia.has(sr))return irRealPorFrecuencia.get(sr);
  // Interpolación sinc con ventana Hann; evita alias al reducir frecuencia y
  // mantiene sincronía temporal y respuesta de fase entre ambos canales.
  const ratio=irReal.sampleRate/sr,n=Math.round(irReal.length/ratio);
  const b=ctx.createBuffer(irReal.numberOfChannels,n,sr),mitad=12;
  const fc=Math.min(1,1/ratio)*.95;
  const src=Array.from({length:irReal.numberOfChannels},(_,ch)=>irReal.getChannelData(ch));
  const dst=src.map((_,ch)=>b.getChannelData(ch));
  const suma=new Float64Array(src.length);
  for(let i=0;i<n;i++){
    const pos=i*ratio,j0=Math.floor(pos);suma.fill(0);let peso=0;
    for(let j=j0-mitad+1;j<=j0+mitad;j++){
      const d=pos-j;if(Math.abs(d)>=mitad)continue;
      const sinc=Math.abs(d)<1e-10?fc:Math.sin(Math.PI*fc*d)/(Math.PI*d);
      const w=sinc*(.5+.5*Math.cos(Math.PI*d/mitad));peso+=w;
      if(j>=0&&j<irReal.length)for(let ch=0;ch<src.length;ch++)suma[ch]+=src[ch][j]*w;
    }
    for(let ch=0;ch<src.length;ch++)dst[ch][i]=peso?suma[ch]/peso:0;
  }
  irRealPorFrecuencia.set(sr,b);return b;
}
export function estadoMuelle(){return irReal?{real:true,...INFO_MUELLE}:{real:false,nombre:'Muelle sintético de reserva'};}
export function crearMuelle(ctx,destino,opciones={}){
  const entrada=ctx.createGain(), hp=filtro(ctx,'highpass',160), lp=filtro(ctx,'lowpass',hzSeguro(ctx,6500));
  const convolver=ctx.createConvolver(), retorno=ctx.createGain();
  const real=opciones.sintetico===true||opciones.duracion!=null?null:muelleReal(ctx);
  convolver.normalize=true;convolver.buffer=real??impulsoMuelle(ctx,opciones.duracion??1.8);
  retorno.gain.value=dbAGanancia(opciones.retorno??-15);
  entrada.connect(hp); hp.connect(lp); lp.connect(convolver); convolver.connect(retorno); retorno.connect(destino);
  return {entrada, origen:real?{real:true,...INFO_MUELLE}:{real:false,nombre:'Muelle sintético de reserva'},
    medidor: opciones.crearMedidor?.(retorno)??(()=>({pico:-100,rms:-100})),
    setRetorno(dB,t){suavizar(retorno.gain,dbAGanancia(dB),tiempoAudio(ctx,t));},
    setFiltro(hz,t){suavizar(lp.frequency,hzSeguro(ctx,hz),tiempoAudio(ctx,t),.012);},
    duracionCola(){return convolver.buffer.duration+.1;},
    destruir(){[entrada,hp,lp,convolver,retorno].forEach(desconectar);}
  };
}

// Envíos de interpretación independientes del valor permanente del proyecto.
export function abrirEnvio(mezcla,i,tipo,nivel,t,origen){return mezcla.abrirEnvio(i,tipo,nivel,t,origen);}
export function cerrarEnvio(mezcla,i,tipo,t,origen){return mezcla.cerrarEnvio(i,tipo,t,origen);}
export function ajustarEnvioAbierto(mezcla,i,tipo,nivel,t,origen){return mezcla.ajustarEnvioAbierto(i,tipo,nivel,t,origen);}
export function cerrarTodosLosEnvios(mezcla,t){return mezcla.cerrarTodosLosEnvios(t);}
// Ventanas de duración fija compatibles con proyectos y actuaciones programadas.
export function lanzarEco(mezcla,i,t,duracion=.25,nivel=1){return mezcla.lanzarEnvio(i,'eco',t,duracion,nivel);}
export function lanzarReverb(mezcla,i,t,duracion=.25,nivel=1){return mezcla.lanzarEnvio(i,'rev',t,duracion,nivel);}
export function filtroMaster(mezcla,tipo,hz,t){return mezcla.setFiltroMaster(tipo,hz,t);}
export function drop(mezcla,i,t,duracion){return mezcla.drop(i,t,duracion);}


