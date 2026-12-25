/* SoundLab Studio · buses DSP compartidos (GPT).
   Tiempos absolutos del BaseAudioContext; sin timers para programar audio.
   Muelle: respuesta impulsional sintética original, no grabación de un muelle físico. */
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
  let bpm = limitar(opciones.bpm ?? 90, 30, 300, 90);
  let subdiv = Object.hasOwn(SUBDIVISIONES, opciones.subdivision) ? opciones.subdivision : '1/4';
  let realim = limitar(opciones.realimentacion ?? .43, 0, .95, .43);
  // El reloj de audio de DelayNode es la única fuente temporal del eco.
  const dur = () => 60 / bpm * SUBDIVISIONES[subdiv];
  delay.delayTime.value = dur(); feedback.gain.value = realim;
  retorno.gain.value = dbAGanancia(opciones.retorno ?? -12);
  // Carácter de cinta: saturación suave dentro del bucle (pendiente 1 en señal baja, comprime la alta:
  // no sube la ganancia del bucle y frena el crecimiento) y una ligera variación de velocidad (wow).
  // (en contextos simulados de prueba sin estos nodos, el eco funciona igual sin el carácter de cinta)
  const hayCinta = typeof ctx.createWaveShaper === 'function' && typeof ctx.createOscillator === 'function';
  let cinta = null, wow = null, wowG = null;
  if (hayCinta) {
    cinta = ctx.createWaveShaper(); const curva = new Float32Array(1025), K = 1.4;
    for (let j = 0; j < 1025; j++) { const x = (j / 512 - 1) * 2; curva[j] = Math.tanh(K * x) / K; }
    cinta.curve = curva; cinta.oversample = '2x';
    wow = ctx.createOscillator(); wowG = ctx.createGain(); wow.frequency.value = .45; wowG.gain.value = .0007;
    wow.connect(wowG); wowG.connect(delay.delayTime); wow.start();
  }
  entrada.connect(delay); delay.connect(graves); graves.connect(agudos);
  if (cinta) { agudos.connect(cinta); cinta.connect(feedback); } else agudos.connect(feedback);
  feedback.connect(delay);
  agudos.connect(retorno); retorno.connect(destino);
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
      return dur()*rep + .1;
    },
    destruir() { try { wow?.stop(); } catch {} [entrada,delay,graves,agudos,cinta,feedback,retorno,wow,wowG].filter(Boolean).forEach(desconectar); }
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
export function crearMuelle(ctx,destino,opciones={}){
  const entrada=ctx.createGain(), hp=filtro(ctx,'highpass',160), lp=filtro(ctx,'lowpass',hzSeguro(ctx,6500));
  const convolver=ctx.createConvolver(), retorno=ctx.createGain();
  convolver.normalize=true; convolver.buffer=impulsoMuelle(ctx,opciones.duracion??1.8);
  retorno.gain.value=dbAGanancia(opciones.retorno??-15);
  entrada.connect(hp); hp.connect(lp); lp.connect(convolver); convolver.connect(retorno); retorno.connect(destino);
  return {entrada, medidor: opciones.crearMedidor?.(retorno)??(()=>({pico:-100,rms:-100})),
    setRetorno(dB,t){suavizar(retorno.gain,dbAGanancia(dB),tiempoAudio(ctx,t));},
    setFiltro(hz,t){suavizar(lp.frequency,hzSeguro(ctx,hz),tiempoAudio(ctx,t),.012);},
    duracionCola(){return convolver.buffer.duration+.1;},
    destruir(){[entrada,hp,lp,convolver,retorno].forEach(desconectar);}
  };
}

// Envolventes temporales aditivas, independientes de los envíos normales del canal.
export function lanzarEco(mezcla,i,t,duracion=.25,nivel=1){return mezcla.lanzarEnvio(i,'eco',t,duracion,nivel);}
export function lanzarReverb(mezcla,i,t,duracion=.25,nivel=1){return mezcla.lanzarEnvio(i,'rev',t,duracion,nivel);}
export function filtroMaster(mezcla,tipo,hz,t){return mezcla.setFiltroMaster(tipo,hz,t);}
export function drop(mezcla,i,t,duracion){return mezcla.drop(i,t,duracion);}


// Envíos mantenidos para Dub en directo (pulsar = entra al efecto, soltar = vuelve al envío de la pista).
export function abrirEnvio(mezcla,i,tipo,nivel,t,origen){return mezcla.abrirEnvio(i,tipo,nivel,t,origen);}
export function ajustarEnvioAbierto(mezcla,i,tipo,nivel,t,origen){return mezcla.ajustarEnvioAbierto(i,tipo,nivel,t,origen);}
export function cerrarEnvio(mezcla,i,tipo,t,origen){return mezcla.cerrarEnvio(i,tipo,t,origen);}
export function cerrarTodosLosEnvios(mezcla,t){return mezcla.cerrarTodosLosEnvios(t);}
