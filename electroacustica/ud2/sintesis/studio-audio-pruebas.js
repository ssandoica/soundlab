/* Pruebas independientes del secuenciador. En Node:
   node --input-type=module -e "import('./studio-audio-pruebas.js').then(m=>console.log(m.pruebasEstructura()))"
   En un navegador: await (await import('./studio-audio-pruebas.js')).pruebasOffline()
   La simulación estructural NO sustituye a la prueba real de Web Audio. */
import {crearMezclador} from './studio-audio.js';
import {impulsoMuelle,lanzarEco,lanzarReverb,drop,filtroMaster} from './dub.js';

const assert=(ok,m)=>{if(!ok)throw new Error(m);};
class Param{
  constructor(v=1){this.value=v;this.eventos=[];}
  setTargetAtTime(v,t,tc){this.eventos.push({v,t,tc});}
  cancelScheduledValues(t){this.eventos=this.eventos.filter(e=>e.t<t);}
  objetivo(t){return this.eventos.filter(e=>e.t<=t).sort((a,b)=>a.t-b.t).at(-1)?.v??this.value;}
}
class Nodo{
  constructor(tipo){this.tipo=tipo;this.dest=[];this.gain=new Param();this.pan=new Param(0);this.frequency=new Param();this.Q=new Param();this.delayTime=new Param();this.threshold=new Param();this.knee=new Param();this.ratio=new Param();this.attack=new Param();this.release=new Param();}
  connect(dest){this.dest.push(dest);return dest;}disconnect(){this.dest=[];}
  getFloatTimeDomainData(b){b.fill(.25);}
}
class Contexto{
  constructor(){this.currentTime=0;this.sampleRate=48000;this.destination=new Nodo('destino');this.nodos=[];}
  n(t){const n=new Nodo(t);this.nodos.push(n);return n;}
  createGain(){return this.n('gain')}createStereoPanner(){return this.n('pan')}
  createDelay(){return this.n('delay')}createBiquadFilter(){return this.n('filtro')}
  createConvolver(){return this.n('convolver')}createDynamicsCompressor(){return this.n('comp')}
  createChannelSplitter(){return this.n('split')}createAnalyser(){return this.n('ana')}
  createBuffer(c,n,sr){const b=new Float32Array(n);return{duration:n/sr,getChannelData:()=>b};}
}
const puerta=x=>x.dest[0].dest[0].dest[0];
export function pruebasEstructura(){
  const c=new Contexto(),m=crearMezclador(c,c.destination,{canales:6}),result=[];
  const prueba=(nombre,fn)=>{fn();result.push(nombre);};
  try{
    const ch=m.canal(0),otro=m.canal(1);
    prueba('seis canales independientes',()=>assert(m.numeroCanales===6&&ch.entrada!==otro.entrada,'Canales'));
    prueba('evento seco y dos envíos por golpe',()=>{const v=m.nodoEvento(0,{eco:.6,rev:.4},2);assert(v.dest.length===3&&v.dest[0]===ch.entrada&&v.dest[1].dest[0]===ch.envioEco&&v.dest[2].dest[0]===ch.envioRev,'Rutas');});
    prueba('mute en las tres rutas sin desconectar retornos',()=>{ch.setMute(true,1);[ch.entrada,ch.envioEco,ch.envioRev].forEach(x=>assert(puerta(x).gain.objetivo(1)===0,'Mute'));assert(m.eco.entrada.dest.length===1&&m.reverb.entrada.dest.length===1,'Retornos');});
    prueba('solo y mute con eventos futuros desordenados',()=>{ch.setMute(false,2);otro.setSolo(true,3);ch.setSolo(true,4);otro.setSolo(false,5);ch.setMute(true,3.5);assert(puerta(ch.entrada).gain.objetivo(2)===1,'Unmute');assert(puerta(ch.entrada).gain.objetivo(3)===0,'Solo');assert(puerta(otro.entrada).gain.objetivo(3)===1,'Solo otro');assert(puerta(ch.entrada).gain.objetivo(4)===0,'Solo no anula mute');});
    prueba('drop temporal no altera mute base',()=>{ch.setMute(false,6);drop(m,0,6.1,.5);assert(puerta(ch.entrada).gain.objetivo(6.2)===0&&puerta(ch.entrada).gain.objetivo(6.7)===1,'Drop');});
    prueba('golpes de efecto separados y solapables',()=>{assert(lanzarEco(m,0,7,.2)===7.2&&lanzarEco(m,0,7.1,.5)===7.6&&lanzarReverb(m,0,8,.25)===8.25,'Envíos temporales');});
    prueba('tempo y subdivisión programables',()=>{m.eco.setTempo(120,1);m.eco.setSubdivision('1/8.',2);const d=c.nodos.find(x=>x.tipo==='delay');assert(Math.abs(d.delayTime.objetivo(2)-.375)<1e-8,'Eco corchea con puntillo');});
    prueba('feedback limitado',()=>{m.eco.setRealimentacion(4,3);const filtros=c.nodos.filter(x=>x.tipo==='filtro');const loop=filtros.find(x=>x.dest.some(n=>n.dest.includes(c.nodos.find(x=>x.tipo==='delay'))));assert(loop.dest.find(n=>n.dest.includes(c.nodos.find(x=>x.tipo==='delay'))).gain.objetivo(3)===.95,'Feedback');});
    prueba('medidor y filtro de master',()=>{assert(Math.abs(ch.medidor().pico+12.0412)<.01,'Medidor');assert(filtroMaster(m,'paso-bajo',500,3)===true,'Filtro');});
    prueba('IR de muelle finita y determinista',()=>{const a=impulsoMuelle(c),b=impulsoMuelle(new Contexto());const x=a.getChannelData(0),y=b.getChannelData(0);assert(x.length===86400&&x.every((v,i)=>Number.isFinite(v)&&v===y[i])&&x.some(v=>Math.abs(v)>.001),'IR');});
    prueba('finalizar y recolectar eventos',()=>{const x=m.nodoEvento(0,{},Infinity);m.finalizarEvento(x,9);assert(m.recolectar(8)===1&&x.dest.length===1,'Retirada anticipada');m.recolectar(9.2);assert(x.dest.length===0,'Expiración');});
    prueba('sin doble compresor en vivo',()=>assert(!c.nodos.some(n=>n.tipo==='comp'),'Protección externa'));
    prueba('medidores de retorno',()=>assert(Math.abs(m.eco.medidor().pico+12.0412)<.01&&Math.abs(m.reverb.medidor().rms+12.0412)<.01,'Retornos sin medidor'));
    prueba('estado inicial de proyecto sin automatización',()=>{
      const ci=new Contexto(), mi=crearMezclador(ci,ci.destination,{canales:2,estadoInicial:{bpm:120,master:-6,
        pistas:[{vol:-6,pan:-.5,mute:true,eco:.3},{solo:true}],eco:{sub:'1/8.',fb:.5,retorno:-9},muelle:{retorno:-12}}});
      try{
        const a=mi.canal(0),b=mi.canal(1);
        assert(puerta(a.entrada).gain.value===0&&puerta(a.envioEco).gain.value===0&&puerta(b.entrada).gain.value===1,'Mute inicial');
        assert(Math.abs(a.entrada.dest[0].gain.value-Math.pow(10,-6/20))<1e-8&&a.entrada.dest[0].dest[0].pan.value===-.5,'Ganancia/pan inicial');
        assert(Math.abs(ci.nodos.find(x=>x.tipo==='delay').delayTime.value-.375)<1e-8,'Retardo inicial');
        mi.canal(0).setMute(false,.1);mi.canal(1).setSolo(false,.2);
        assert(puerta(a.entrada).gain.objetivo(.1)===0&&puerta(a.entrada).gain.objetivo(.2)===1,'Estado inicial y solo posterior');
      }finally{mi.destruir();}
    });
    prueba('consolidación de automatización pasada y conservación futura',()=>{
      const cc=new Contexto(),mm=crearMezclador(cc,cc.destination,{canales:2});
      try{
        mm.canal(0).setMute(true,1);mm.canal(0).setMute(false,4);
        mm.eco.setTempo(120,1);mm.eco.setSubdivision('1/8',4);
        cc.currentTime=2;mm.canal(1).setSolo(true,2.1);mm.canal(1).setSolo(false,3);
        mm.eco.setTempo(100,2.1);
        assert(puerta(mm.canal(0).entrada).gain.objetivo(3)===0&&puerta(mm.canal(0).entrada).gain.objetivo(4)===1,'Estado se conserva');
        const d=cc.nodos.find(x=>x.tipo==='delay');
        assert(Math.abs(d.delayTime.objetivo(4)-.3)<1e-8,'Subdivisión futura conservada');
      }finally{mm.destruir();}
    });
  }finally{m.destruir();}
  return result;
}

export async function pruebasOffline(){
  if(typeof OfflineAudioContext!=='function')throw new Error('OfflineAudioContext no disponible');
  const sr=48000,result=[];
  async function render(fn,seg=1.5,estadoInicial){
    const c=new OfflineAudioContext(2,Math.ceil(sr*seg),sr);
    const opciones=estadoInicial?{estadoInicial}:{eco:{bpm:120,subdivision:'1/4',realimentacion:.5,retorno:0},reverb:{retorno:0}};
    const m=crearMezclador(c,c.destination,{canales:2,proteccion:'externa',...opciones});
    const pulso=(canal,t,dur=.018,f=440,envios={})=>{
      const s=c.createBufferSource(),b=c.createBuffer(1,Math.round(sr*dur),sr),x=b.getChannelData(0);
      for(let i=0;i<x.length;i++){const a=Math.min(1,i/96,(x.length-i)/96);x[i]=.15*a*Math.sin(2*Math.PI*f*i/sr);}
      s.buffer=b;s.connect(m.nodoEvento(canal,envios,t+dur));s.start(t);
    };
    fn(m,pulso);const b=await c.startRendering();m.destruir();
    return(a,b1)=>{let p=0;for(let j=0;j<2;j++){const x=b.getChannelData(j);for(let i=Math.floor(a*sr);i<Math.min(x.length,Math.floor(b1*sr));i++)p=Math.max(p,Math.abs(x[i]));}return p;};
  }
  async function prueba(nombre,fn){await fn();result.push(nombre);}
  await prueba('seco y mute',async()=>{const p=await render((m,hit)=>{hit(0,.05);m.canal(0).setMute(true,.12);hit(0,.2);});assert(p(.05,.08)>.02&&p(.2,.24)<1e-5,'Mute');});
  await prueba('envío por golpe y cola tras mute',async()=>{const p=await render((m,hit)=>{hit(0,.05,.018,440,{eco:1});m.canal(0).setMute(true,.2);hit(0,.3,.018,440,{eco:1});});assert(p(.54,.62)>.005&&p(1.04,1.12)>.001&&p(.29,.34)<1e-5&&p(.79,.85)<1e-4,'Cola o mute');});
  await prueba('envío general a eco',async()=>{const p=await render((m,hit)=>{m.canal(0).setEnvio('eco',1,0);hit(0,.05);});assert(p(.54,.62)>.005,'Eco general');});
  await prueba('retorno de muelle',async()=>{const p=await render((m,hit)=>{hit(0,.05,.018,440,{rev:1});});assert(p(.09,.4)>1e-5,'Muelle sin cola');});
  await prueba('solo excluye los envíos nuevos',async()=>{const p=await render((m,hit)=>{m.canal(0).setSolo(true,0);hit(1,.1,.018,440,{eco:1});hit(0,.2);});assert(p(.1,.14)<1e-5&&p(.2,.24)>.02&&p(.59,.65)<1e-5,'Solo');});
  await prueba('drop recupera pista',async()=>{const p=await render((m,hit)=>{drop(m,0,.1,.2);hit(0,.2);hit(0,.4);});assert(p(.19,.24)<1e-5&&p(.4,.44)>.02,'Drop');});
  await prueba('filtro paso bajo',async()=>{const p=await render((m,hit)=>{filtroMaster(m,'paso-bajo',200,.01);hit(0,.1,.1,4000);});assert(p(.13,.18)<.004,'Filtro LP');});
  await prueba('mute de estado inicial sin fuga desde la primera muestra',async()=>{
    const p=await render((m,hit)=>{hit(0,0,.03,440,{eco:1,rev:1});},1,{pistas:[{mute:true}],eco:{retorno:0},muelle:{retorno:0}});
    assert(p(0,1)<1e-6,'Fuga al iniciar con mute');
  });
  await prueba('eco sincronizado desde el primer golpe',async()=>{
    const p=await render((m,hit)=>{hit(0,0,.018,440,{eco:1});},1,{bpm:120,eco:{sub:'1/8',fb:0,retorno:0}});
    assert(p(.24,.3)>.005&&p(.48,.55)<1e-4,'Primera repetición fuera de tiempo');
  });
  return result;
}

