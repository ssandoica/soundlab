/* SoundLab · UD2 · medidores. Voltios instantáneos en entrada; el analizador
   se usa exclusivamente para el osciloscopio. AudioWorklet mide todas las muestras. */
import {ruidoRosa} from './audio-db.js';
import {MedidaDSP,FONDO_EBU} from './medida-dsp.js';
const modulos=new WeakMap(), estaciones=new WeakMap();
function cargarWorklet(ctx){
  if(!modulos.has(ctx)){
    const prom=ctx.audioWorklet && typeof AudioWorkletNode!=='undefined'
      ? ctx.audioWorklet.addModule(new URL('./medidor-worklet.js',import.meta.url).href)
      : Promise.reject(new Error('AudioWorklet no disponible'));
    modulos.set(ctx,prom);
  }
  return modulos.get(ctx);
}
const vacio=()=>({vuDbu:-Infinity,ppmDbu:-Infinity,picoV:0,picoMaxV:0,clip:false,rmsV:0,rmsDbu:-Infinity});
export function crearEstacion(ctx){
  const entrada=ctx.createGain(), analizador=ctx.createAnalyser();
  analizador.fftSize=2048;entrada.connect(analizador);
  const buffer=new Float32Array(analizador.fftSize), silencio=ctx.createGain();
  silencio.gain.value=0;silencio.connect(ctx.destination);
  let nodo=null,dsp=null,destruido=false,epoch=0,fondo=FONDO_EBU,
      ultima=vacio(),pico=0,nueva=false,modo='cargando';
  function recibir(m){
    if(destruido||m.epoch!==epoch)return;
    ultima=m.lectura;pico=Math.max(pico,ultima.picoV);nueva=true;
  }
  const listo=(async()=>{
    try{
      await cargarWorklet(ctx);if(destruido)return;
      nodo=new AudioWorkletNode(ctx,'soundlab-medidor',{
        numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1],
        channelCount:1,channelCountMode:'explicit',channelInterpretation:'speakers'
      });
      nodo.port.onmessage=e=>recibir(e.data);
      nodo.port.postMessage({tipo:'fondo',valor:fondo});
      nodo.port.postMessage({tipo:'reiniciar',epoch});
      modo='worklet';
    }catch(error){
      if(destruido)return;
      // Compatibilidad antigua: mismo DSP en bloques de audio, jamás en requestAnimationFrame.
      if(typeof ctx.createScriptProcessor!=='function')throw error;
      dsp=new MedidaDSP(ctx.sampleRate);dsp.setFondoEscala(fondo);
      nodo=ctx.createScriptProcessor(1024,1,1);
      nodo.onaudioprocess=e=>{
        if(destruido)return;
        dsp.procesar(e.inputBuffer.getChannelData(0));
        recibir({epoch,lectura:dsp.leer()});
      };
      modo='scriptprocessor';
      console.warn('SoundLab: medidor en modo de compatibilidad ScriptProcessor.',error);
    }
    entrada.connect(nodo);nodo.connect(silencio);
  })();
  estaciones.set(ctx,listo);
  const api={entrada,analizador,buffer,listo,get modo(){return modo;},
    setFondoEscala(v){
      if(!(v>0)||!(Number.isFinite(v)||v===Infinity)||v===fondo)return;
      fondo=v;
      if(dsp)dsp.setFondoEscala(v);
      else nodo?.port?.postMessage({tipo:'fondo',valor:v});
    },
    leer(_dt,fondoV=fondo){
      api.setFondoEscala(fondoV);
      analizador.getFloatTimeDomainData(buffer);
      const lectura={...ultima,picoV:nueva?pico:ultima.picoV};
      pico=0;nueva=false;
      return lectura;
    },
    reiniciar(){
      epoch++;ultima=vacio();pico=0;nueva=false;
      if(dsp)dsp.reiniciar();
      else nodo?.port?.postMessage({tipo:'reiniciar',epoch});
    },
    destruir(){
      if(destruido)return;destruido=true;
      if(nodo){if(nodo.port){nodo.port.onmessage=null;nodo.port.close();}else nodo.onaudioprocess=null;nodo.disconnect();}
      entrada.disconnect();analizador.disconnect();silencio.disconnect();
      if(estaciones.get(ctx)===listo)estaciones.delete(ctx);
      modo='destruido';
    }
  };
  return api;
}
async function decodificar(ctx,url){
  const res=await fetch(url);if(!res.ok)throw new Error('No se pudo cargar '+url+' ('+res.status+')');
  return ctx.decodeAudioData(await res.arrayBuffer());
}
function normalizarPico(d){
  let pico=0;for(const x of d)pico=Math.max(pico,Math.abs(x));
  if(pico>0)for(let i=0;i<d.length;i++)d[i]/=pico;
}
// Señales de prueba con pico 1 (el nivel lo pone la ganancia de entrada, como un tono del mismo pico)
let cacheBateria = null;
async function bateria(ctx) {
  if (cacheBateria && cacheBateria.sampleRate === ctx.sampleRate) return cacheBateria;
  const base = new URL('../sintesis/audio/bateria/', import.meta.url).href;
  const cargar = async n => decodificar(ctx,base+n);
  const [k, s, h] = await Promise.all(['bombo/g1.mp3', 'caja/g1.mp3', 'charles/g1.mp3'].map(cargar));
  const bpm = 100, paso = 60 / bpm / 4, n = Math.round(16 * paso * ctx.sampleRate);
  const out = ctx.createBuffer(1, n, ctx.sampleRate), d = out.getChannelData(0);
  const pegar = (b, t, g) => { const x = b.getChannelData(0), o = Math.round(t * ctx.sampleRate); for (let i = 0; i < x.length && o + i < n; i++) d[o + i] += x[i] * g; };
  for (let i = 0; i < 16; i++) { pegar(h, i * paso, i % 2 ? 0.35 : 0.55); if (i === 0 || i === 7 || i === 10) pegar(k, i * paso, 1); if (i === 4 || i === 12) pegar(s, i * paso, 0.9); }
  normalizarPico(d);
  return (cacheBateria = out);
}
function rafagas(ctx, ms) {
  const n = ctx.sampleRate, b = ctx.createBuffer(1, n, n), d = b.getChannelData(0), m = Math.round(ms / 1000 * n), f = 5000;
  for (let i = 0; i < m; i++) d[i] = Math.sin(2 * Math.PI * f * i / n);
  return b;
}

const voces=new WeakMap();
function voz(ctx){
  if(!voces.has(ctx)){
    const prom=(async()=>{
      const b=await decodificar(ctx,new URL('./audio/voz.mp3',import.meta.url));
      const n=b.length,sr=ctx.sampleRate, out=ctx.createBuffer(1,n+Math.round(.6*sr),sr),d=out.getChannelData(0);
      for(let j=0;j<b.numberOfChannels;j++){
        const a=b.getChannelData(j);for(let i=0;i<n;i++)d[i]+=a[i]/b.numberOfChannels;
      }
      const f=Math.min(Math.round(sr*.005),Math.floor(n/2));
      for(let i=0;i<f;i++){d[i]*=i/f;d[n-1-i]*=i/f;}
      normalizarPico(d);return out;
    })();
    voces.set(ctx,prom);prom.catch(()=>voces.delete(ctx));
  }
  return voces.get(ctx);
}
export async function crearFuente(ctx,tipo,op={}){
  // Permite que la UI existente use la creación sincrónica de la estación.
  await estaciones.get(ctx);
  const salida=ctx.createGain();let nodo;
  if(tipo==='tono'){
    nodo=ctx.createOscillator();nodo.frequency.value=Number.isFinite(op.hz)&&op.hz>0?Math.min(op.hz,ctx.sampleRate*.49):1000;
  }else{
    let b;
    if(tipo==='rafagas')b=rafagas(ctx,Number.isFinite(op.ms)?Math.max(.5,Math.min(1000,op.ms)):10);
    else if(tipo==='bateria')b=await bateria(ctx);
    else if(tipo==='voz')b=await voz(ctx);
    else if(tipo==='ruido'){b=ruidoRosa(ctx,4,3,1);normalizarPico(b.getChannelData(0));}
    else throw new RangeError('Señal desconocida: '+tipo);
    nodo=ctx.createBufferSource();nodo.buffer=b;nodo.loop=true;
  }
  nodo.connect(salida);nodo.start();
  let parado=false;
  return {salida,parar(){if(parado)return;parado=true;try{nodo.stop();}catch{}nodo.disconnect();salida.disconnect();}};
}
