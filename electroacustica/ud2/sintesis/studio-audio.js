/* SoundLab Studio · mesa de mezcla DSP (GPT)
   - Compatible con AudioContext y OfflineAudioContext.
   - Todas las operaciones musicales usan tiempos ABSOLUTOS del reloj de audio.
   - Envíos generales y momentáneos: máximo, no suma; por golpe es una ruta adicional.
   Todos son post-fader/post-pan y post-mute/solo.
   - Los retornos no pasan por los mutes de pista.
   - Protección externa (M.bus()) por defecto en vivo; interna en offline.
   No importa motor.js, ni crea un AudioContext adicional. */
import {crearEco,crearMuelle,dbAGanancia,gananciaADb,filtro,hzSeguro,limitar,suavizar,tiempoAudio} from './dub.js';

const desconectar=n=>{try{n.disconnect();}catch(_){}};
const nivel=(v,defecto=0)=>limitar(v,0,1,defecto);
const ganancia=(ctx,v=1)=>{const g=ctx.createGain();g.gain.value=v;return g;};
const RAMP=.0025;

function crearMedidor(ctx,origen,nodos,offline){
  if(offline)return()=>({pico:-100,rms:-100});
  const split=ctx.createChannelSplitter(2); origen.connect(split); nodos.push(split);
  const a=[0,1].map(i=>{
    const n=ctx.createAnalyser(); n.fftSize=1024; n.smoothingTimeConstant=0;
    split.connect(n,i); nodos.push(n); return {n,b:new Float32Array(n.fftSize)};
  });
  return()=>{
    let pico=0, ss=0, num=0;
    for(const {n,b} of a){n.getFloatTimeDomainData(b);for(const v of b){pico=Math.max(pico,Math.abs(v));ss+=v*v;num++;}}
    return {pico:gananciaADb(pico),rms:gananciaADb(Math.sqrt(ss/Math.max(1,num)))};
  };
}

export function crearMezclador(ctx,destino,opciones={}){
  if(!ctx||!destino)throw new TypeError('Se requiere contexto y destino.');
  const offline=typeof ctx.startRendering==='function';
  const inicial=opciones.estadoInicial??{};
  const n=Math.round(limitar(opciones.canales??6,1,16,6)), todos=[], eventos=new Map();
  // Se configura antes de conectar fuentes; evita rampas de arranque y fugas en t=0.
  const pistasIni=Array.from({length:n},(_,i)=>inicial.pistas?.[i]??{});
  const baseMute=pistasIni.map(p=>p.mute===true),baseSolo=pistasIni.map(p=>p.solo===true);
  const filtroIni=inicial.filtroMaster??{};
  const tipoIni=['paso-bajo','paso-alto'].includes(filtroIni.tipo)?filtroIni.tipo:'off';
  const g=v=>{const x=ganancia(ctx,v);todos.push(x);return x;};
  const pan=()=>{const x=ctx.createStereoPanner();x.pan.value=0;todos.push(x);return x;};
  const bf=(tipo,hz)=>{const x=filtro(ctx,tipo,hz);todos.push(x);return x;};
  const tA=t=>tiempoAudio(ctx,t);let destruido=false;
  const suma=g(1), secoMaster=g(tipoIni==='off'?1:0),
    lpMaster=bf('lowpass',hzSeguro(ctx,tipoIni==='paso-bajo'?filtroIni.hz:8000)),
    hpMaster=bf('highpass',hzSeguro(ctx,tipoIni==='paso-alto'?filtroIni.hz:200,200));
  const gLP=g(tipoIni==='paso-bajo'?1:0),gHP=g(tipoIni==='paso-alto'?1:0),
    sumFiltros=g(1),fMaster=g(dbAGanancia(opciones.volumenMaster??inicial.master??0));
  suma.connect(secoMaster);secoMaster.connect(sumFiltros);
  suma.connect(lpMaster);lpMaster.connect(gLP);gLP.connect(sumFiltros);
  suma.connect(hpMaster);hpMaster.connect(gHP);gHP.connect(sumFiltros);
  sumFiltros.connect(fMaster);
  const presalida=g(limitar(opciones.gananciaSalida??1,0,1,1)); fMaster.connect(presalida);
  let salida=presalida,lim=null;
  const proteccion=opciones.proteccion??(offline?'interna':'externa');
  if(proteccion==='interna'||proteccion===true){
    lim=ctx.createDynamicsCompressor();todos.push(lim);
    lim.threshold.value=-3;lim.knee.value=0;lim.ratio.value=20;lim.attack.value=.002;lim.release.value=.12;
    presalida.connect(lim);salida=lim;
  }
  salida.connect(destino);
  const medMaster=crearMedidor(ctx,salida,todos,offline);
  const medidorRetorno=origen=>crearMedidor(ctx,origen,todos,offline);
  const eco=crearEco(ctx,suma,{bpm:inicial.bpm,subdivision:inicial.eco?.sub,
    realimentacion:inicial.eco?.fb,filtro:inicial.eco?.filtro,retorno:inicial.eco?.retorno,
    ...opciones.eco,crearMedidor:medidorRetorno});
  const reverb=crearMuelle(ctx,suma,{retorno:inicial.muelle?.retorno,
    ...opciones.reverb,crearMedidor:medidorRetorno});
  const cs=[];let seq=0;const estados=[],drops=[];
  const tipoEnvio=k=>{if(k!=='eco'&&k!=='rev')throw new RangeError('Envío desconocido: '+k);return k;};
  const canal=i=>{if(!Number.isInteger(i)||i<0||i>=n)throw new RangeError('Canal inválido: '+i);return cs[i];};
  function aplicar(param,valor,t){suavizar(param,valor,t,RAMP);}
  // Mute y solo son estados globales; las ventanas drop son otra máscara independiente.
  // Se reconstruye la parte futura de la línea temporal, conservando el estado previo.
  function actualizarPuertas(t){
    t=tA(t);
    const puntos=new Set([t]);
    for(const e of estados)if(e.t>=t)puntos.add(e.t);
    for(const d of drops){if(d.a>=t)puntos.add(d.a);if(d.b>=t)puntos.add(d.b);}
    const ordenados=[...puntos].sort((a,b)=>a-b);
    estados.sort((a,b)=>a.t-b.t||a.seq-b.seq);
    // Consolidar solamente el pasado real. En offline currentTime=0 y se conserva la automatización.
    let consumidos=0;
    while(consumidos<estados.length&&estados[consumidos].t<ctx.currentTime){
      const e=estados[consumidos++];(e.k==='mute'?baseMute:baseSolo)[e.i]=e.v;
    }
    if(consumidos)estados.splice(0,consumidos);
    limpiarVentanas(drops,ctx.currentTime);
    const es=estados;
    const mute=baseMute.slice(),solo=baseSolo.slice();let pos=0;
    cs.forEach(c=>c.puertas.forEach(p=>p.gain.cancelScheduledValues(t)));
    for(const ahora of ordenados){
      while(pos<es.length&&es[pos].t<=ahora){
        const e=es[pos++];(e.k==='mute'?mute:solo)[e.i]=e.v;
      }
      const haySolo=solo.some(Boolean);
      cs.forEach((c,i)=>{
        const drop=drops.some(d=>d.i===i&&d.a<=ahora&&ahora<d.b);
        const abierto=!mute[i]&&(!haySolo||solo[i])&&!drop;
        c.puertas.forEach(p=>aplicar(p.gain,abierto?1:0,ahora));
      });
    }
  }
  function estado(i,k,v,t){
    canal(i);t=tA(t);estados.push({i,k,v:!!v,t,seq:seq++});actualizarPuertas(t);
  }
  function limpiarVentanas(lista,ahora){for(let j=lista.length-1;j>=0;j--)if(lista[j].b<=ahora)lista.splice(j,1);}
  // Una sola ganancia por envío continuo/momentáneo: max(base, pulsaciones, ventanas).
  // Los eventos son absolutos; reconstruimos el futuro también al insertar fuera de orden.
  const aplicarCambioEnvio=(e,estado)=>{
    if(e.k==='base')estado.base=e.v;
    else if(e.k==='abrir')estado.abiertos.set(e.origen,e.v);
    else if(e.k==='ajustar'&&estado.abiertos.has(e.origen))estado.abiertos.set(e.origen,e.v);
    else if(e.k==='cerrar')estado.abiertos.delete(e.origen);
    else if(e.k==='todos')estado.abiertos.clear();
  };
  function actualizarEnvio(x,t){
    const ahora=ctx.currentTime;
    x.cambios.sort((a,b)=>a.t-b.t||a.seq-b.seq);
    let consumidos=0;
    while(consumidos<x.cambios.length&&x.cambios[consumidos].t<ahora)
      aplicarCambioEnvio(x.cambios[consumidos++],x);
    if(consumidos)x.cambios.splice(0,consumidos);
    limpiarVentanas(x.ventanas,ahora);
    const puntos=new Set([t]);
    for(const e of x.cambios)if(e.t>=t)puntos.add(e.t);
    for(const w of x.ventanas){if(w.a>=t)puntos.add(w.a);if(w.b>=t)puntos.add(w.b);}
    const estado={base:x.base,abiertos:new Map(x.abiertos)};let pos=0;
    x.nodo.gain.cancelScheduledValues(t);
    for(const a of [...puntos].sort((a,b)=>a-b)){
      while(pos<x.cambios.length&&x.cambios[pos].t<=a)aplicarCambioEnvio(x.cambios[pos++],estado);
      let valor=estado.base;
      for(const v of estado.abiertos.values())valor=Math.max(valor,v);
      for(const w of x.ventanas)if(w.a<=a&&a<w.b)valor=Math.max(valor,w.v);
      aplicar(x.nodo.gain,valor,a);
    }
  }
  function cambiarEnvio(c,tipo,k,v,t,origen){
    if(destruido)return false;
    const x=c.envios[tipoEnvio(tipo)];t=tA(t);
    x.cambios.push({k,v:nivel(v),t,origen,seq:seq++});actualizarEnvio(x,t);return true;
  }
  function ventanaEnvio(c,k,t,duracion,v){
    if(destruido)return false;
    const x=c.envios[k];t=tA(t);
    const b=t+limitar(duracion,.005,60,.25);x.ventanas.push({a:t,b,v:nivel(v,1)});
    actualizarEnvio(x,t);return b;
  }
  for(let i=0;i<n;i++){
    const entrada=g(1),envioEco=g(1),envioRev=g(1);
    const ini=pistasIni[i],abierto=!baseMute[i]&&(!baseSolo.some(Boolean)||baseSolo[i]);
    const rutas=[[entrada,suma],[envioEco,eco.entrada],[envioRev,reverb.entrada]].map(([origen,dest])=>{
      const volumen=g(dbAGanancia(ini.vol??0)),p=pan(),puerta=g(abierto?1:0);p.pan.value=limitar(ini.pan??0,-1,1,0);
      origen.connect(volumen);volumen.connect(p);p.connect(puerta);puerta.connect(dest);
      return{volumen,p,puerta};
    });
    const post=rutas[0].puerta;
    const envios=Object.fromEntries(['eco','rev'].map(k=>{
      const base=nivel(ini[k]??0),nodo=g(base);
      post.connect(nodo);nodo.connect(k==='eco'?eco.entrada:reverb.entrada);
      return [k,{base,nodo,abiertos:new Map(),cambios:[],ventanas:[]}];
    }));
    const api={entrada,envioEco,envioRev,
      setVolumen(dB,t){const a=tA(t),v=dbAGanancia(dB);rutas.forEach(x=>aplicar(x.volumen.gain,v,a));},
      setPan(v,t){const a=tA(t);v=limitar(v,-1,1,0);rutas.forEach(x=>aplicar(x.p.pan,v,a));},
      setMute(v,t){estado(i,'mute',v,t);},
      setSolo(v,t){estado(i,'solo',v,t);},
      setEnvio(k,v,t){return cambiarEnvio(canal(i),k,'base',v,t);},
      medidor:crearMedidor(ctx,post,todos,offline)
    };
    cs.push({api,puertas:rutas.map(x=>x.puerta),envios});
  }
  function liberar(nodo){
    const e=eventos.get(nodo);if(!e)return; e.nodos.forEach(desconectar);eventos.delete(nodo);
  }
  function recolectar(t=ctx.currentTime){
    // No desconectar antes de renderizar offline aunque los tiempos sean futuros.
    if(offline||destruido)return 0;let retirados=0;
    for(const [nodo,e] of eventos)if(e.fin+.08<=t){liberar(nodo);retirados++;}
    return retirados;
  }
  // Este timer se usa exclusivamente para liberar nodos finalizados, nunca para sonar.
  const limpieza=!offline&&typeof setInterval==='function'?setInterval(()=>recolectar(),300):null;
  // Node y pruebas no deben quedar abiertos únicamente por este temporizador.
  limpieza?.unref?.();
  function finalizarEvento(nodo,tFin){
    const e=eventos.get(nodo);
    if(e&&Number.isFinite(tFin))e.fin=Math.max(0,tFin);
    return nodo;
  }
  function nodoEvento(i,{eco:envEco=0,rev:envRev=0}={},tFin=Infinity){
    if(destruido)throw new Error('Mezclador destruido.');
    const c=canal(i).api, entrada=ganancia(ctx,1), nodos=[entrada];
    entrada.connect(c.entrada);
    for(const [v,dest] of [[nivel(envEco),c.envioEco],[nivel(envRev),c.envioRev]]){
      if(v>0){const x=ganancia(ctx,v);entrada.connect(x);x.connect(dest);nodos.push(x);}
    }
    eventos.set(entrada,{nodos,fin:Number.isFinite(tFin)?Math.max(0,tFin):Infinity});
    return entrada;
  }
  const master={
    setVolumen(dB,t){aplicar(fMaster.gain,dbAGanancia(dB),tA(t));},
    medidor:medMaster,
    reduccion(){return lim?.reduction??0;}
  };
  return {
    ctx,numeroCanales:n,master,eco,reverb,
    canal(i){return canal(i).api;},nodoEvento,finalizarEvento,recolectar,
    lanzarEnvio(i,k,t,duracion=.25,nivel=1){return ventanaEnvio(canal(i),tipoEnvio(k),t,duracion,nivel);},
    abrirEnvio(i,k,v,t,origen='manual'){return cambiarEnvio(canal(i),k,'abrir',v,t,origen);},
    cerrarEnvio(i,k,t,origen='manual'){return cambiarEnvio(canal(i),k,'cerrar',0,t,origen);},
    ajustarEnvioAbierto(i,k,v,t,origen='manual'){return cambiarEnvio(canal(i),k,'ajustar',v,t,origen);},
    cerrarTodosLosEnvios(t){for(const c of cs)for(const k of ['eco','rev'])cambiarEnvio(c,k,'todos',0,t);},
    drop(i,t,duracion=.25){canal(i);t=tA(t);const b=t+limitar(duracion,.005,60,.25);
      limpiarVentanas(drops,ctx.currentTime);drops.push({i,a:t,b});actualizarPuertas(t);return b;},
    setFiltroMaster(tipo,hz,t){
      if(!['paso-bajo','paso-alto','off'].includes(tipo))return false;
      t=tA(t);
      if(tipo==='paso-bajo')suavizar(lpMaster.frequency,hzSeguro(ctx,hz),t,.012);
      if(tipo==='paso-alto')suavizar(hpMaster.frequency,hzSeguro(ctx,hz,200),t,.012);
      aplicar(secoMaster.gain,tipo==='off'?1:0,t);
      aplicar(gLP.gain,tipo==='paso-bajo'?1:0,t);
      aplicar(gHP.gain,tipo==='paso-alto'?1:0,t);
      return true;
    },
    duracionCola(nivelDb=-60){return Math.max(eco.duracionCola(nivelDb),reverb.duracionCola());},
    destruir(){
      if(destruido)return;destruido=true;if(limpieza!==null)clearInterval(limpieza);
      for(const nodo of eventos.keys())liberar(nodo);
      eco.destruir();reverb.destruir();todos.forEach(desconectar);
    }
  };
}


