/* Beta · ejecutar: node decibelio-pruebas.mjs */
import assert from 'node:assert/strict';
import * as F from './formulas.js';
import {MedidaDSP,FONDO_EBU} from './medida-dsp.js';
import {ruidoRosa,fft} from './audio-db.js';
import {generar,comprobar} from './ejercicios.js';
const near=(x,y,t=1e-8)=>assert.ok(Math.abs(x-y)<=t,`${x} ≠ ${y} ±${t}`);
let n=0;
function test(nombre,fn){fn();n++;console.log('OK',nombre);}
test('referencias y conversiones ida/vuelta',()=>{
  for(const [id,r] of Object.entries(F.REFS)){
    near(F.nivel(id,r.ref),0);assert.equal(F.nivel(id,0),-Infinity);
    for(let d=-160;d<=160;d+=2)near(F.nivel(id,F.valorDeNivel(id,d)),d);
  }
  near(F.DBU_A_DBV,-2.213965949873794);
  near(F.dbuADbm(4,600),4.004521551136,1e-5);
  for(const r of [2,8,50,600,1e6])for(const x of [-120,-18,0,4,50])near(F.dbmADbu(F.dbuADbm(x,r),r),x);
  assert.ok(Number.isNaN(F.dbuADbm(0,0)));
  assert.ok(Number.isNaN(F.nivel('spl',-1)));
  assert.ok(Number.isNaN(F.nivel('desconocido',1)));
  near(F.aDb(1e300,1e-300,20),12000);
  near(F.aValor(6000,1e-300,10)/1e300,1);
});
test('sumas, fase, cancelación, ruido de fondo y extremos',()=>{
  near(F.sumaNoCoherente([90,90]),93.01029995664);
  near(F.sumaCoherente(90,90,0),96.02059991328);
  near(F.sumaCoherente(90,90,90),93.01029995664);
  assert.equal(F.sumaCoherente(90,90,180),-Infinity);
  assert.equal(F.sumaCoherente(-300,-300,540),-Infinity);
  near(F.sumaCoherente(-300,-300,0),-293.97940008672);
  assert.ok(Number.isFinite(F.sumaCoherente(-300,-300,179.999999)));
  near(F.sumaNoCoherente([5000,5000]),5003.01029995664);
  near(F.sumaIguales(50,4),56.02059991328);
  assert.equal(F.sumaIguales(50,0),-Infinity);
  assert.equal(F.sumaNoCoherente([]),-Infinity);
  assert.ok(Number.isNaN(F.sumaIguales(50,-1)));
  for(const [a,b] of [[90,85],[5000,4999.9999],[-300,-310],[90,-Infinity]]){
    const r=F.restaFondo(a,b);assert.ok(r.ok);near(F.sumaNoCoherente([r.valor,b]),a);
  }
  assert.equal(F.restaFondo(90,91).motivo,'incompatible');
  assert.equal(F.restaFondo(90,90).motivo,'iguales');
  assert.equal(F.restaFondo(null,80).motivo,'faltan-datos');
  assert.equal(F.restaFondo(90,89).sensible,true);
  near(F.incrementoExacto(10),.41392685158);
});
test('alineaciones y lecturas',()=>{
  const r=F.lecturas(4);near(r.vu,0);near(r.bbc,5);near(r.ebu,4);near(r.dbfs,-14);near(r.dbv,1.786034050126);near(r.voltios,1.228292224157);
  near(F.dbfsADbu(-20,'smpte'),4);near(F.dbuADbfs(4,'smpte'),-20);
});
test('1080 ejercicios de las tres pantallas',()=>{
  for(const lab of ['decibelio','suma','medidores'])for(let nivel=1;nivel<=3;nivel++)for(let i=0;i<120;i++){
    const e=generar(lab,nivel),bien={},mal={};
    for(const f of e.fields){
      bien[f.id]=f.kind==='choice'?f.exact:String(f.exact).replace('.',',');
      mal[f.id]=f.kind==='choice'?'__error__':'no-numero';
    }
    assert.ok(comprobar(e,bien).ok,e.title);assert.ok(!comprobar(e,mal).ok,e.title);
  }
});
const tono=(sr,ms,hz,pk=1,phi=0)=>Float32Array.from({length:Math.round(ms*sr/1000)},(_,i)=>pk*Math.sin(2*Math.PI*hz*i/sr+phi));
for(const sr of [44100,48000,96000]){
  test(`VU y RMS ${sr} Hz`,()=>{
    const d=new MedidaDSP(sr),s=Float32Array.of(1);let t99=0,max=0;
    for(let i=0;i<sr;i++){d.procesar(s);if(!t99&&d.y>=.99)t99=(i+1)/sr;max=Math.max(max,d.y);}
    near(t99,.3,.001);near(max,1.0125,.0001);
    d.reiniciar();d.procesar(tono(sr,1500,1000,.775*Math.SQRT2*10**(.2)));
    const r=d.leer();near(r.vuDbu,4,.03);near(r.ppmDbu,4,.04);near(r.rmsDbu,4,.001);
  });
  test(`PPM Tech 3205 tabla 2, todas las posiciones de bloque, ${sr} Hz`,()=>{
    const d=new MedidaDSP(sr),ref=20*Math.log10(1/Math.SQRT2/.775);
    for(const [ms,hz,db,tol] of [[.5,10000,-17,2],[1.5,5000,-9,1],[5,5000,-4,.75],[10,5000,-2,.5],[100,5000,0,.5]]){
      for(let off=0;off<d.bloque;off++)for(const phi of [0,.5,1.3,2]){
        d.reiniciar();d.procesar(null,off);d.procesar(tono(sr,ms,hz,1,phi));d.procesar(null,d.bloque-1);
        near(d.leer().ppmDbu-ref,db,tol);
      }
    }
    d.reiniciar();d.procesar(tono(sr,1500,1000));const a=d.leer().ppmDbu;d.procesar(null,Math.round(sr*2.8));near(d.leer().ppmDbu-a,-24,.06);
  });
  test(`pico exacto, retención y clip ${sr} Hz`,()=>{
    const d=new MedidaDSP(sr),x=Float32Array.of(0,12,0,-13,0);
    d.procesar(x);let r=d.leer();near(r.picoV,13);near(r.picoMaxV,13);assert.ok(r.clip);
    d.procesar(null,Math.floor(sr*1.9));near(d.leer().picoMaxV,13);
    d.procesar(null,Math.floor(sr*.2));r=d.leer();near(r.picoMaxV,0);assert.ok(!r.clip);
    d.reiniciar();d.procesar(Float32Array.of(FONDO_EBU));assert.ok(!d.leer().clip);
    d.reiniciar();d.setFondoEscala(12);d.procesar(Float32Array.of(10));assert.ok(!d.leer().clip);
  });
  test(`ruido rosa, RMS, suma y octavas ${sr} Hz`,()=>{
    const ctx={sampleRate:sr,createBuffer:(c,n)=>{const a=new Float32Array(n);return{getChannelData:()=>a};}};
    const a=ruidoRosa(ctx,4,1).getChannelData(0),b=ruidoRosa(ctx,4,7).getChannelData(0);
    let aa=0,bb=0,ab=0;for(let i=0;i<a.length;i++){aa+=a[i]**2;bb+=b[i]**2;ab+=a[i]*b[i];}
    near(Math.sqrt(aa/a.length),.1,1e-7);near(Math.sqrt(bb/b.length),.1,1e-7);
    near(10*Math.log10((aa+bb+2*ab)/aa),3.0103,.06);near(10*Math.log10(4*aa/aa),6.0206,.001);
    const N=2**Math.floor(Math.log2(a.length)),r=Float64Array.from(a.slice(0,N)),im=new Float64Array(N);fft(r,im);
    const oct=[];for(let f=62.5;f<=8000;f*=2){let e=0;for(let k=Math.ceil(f*N/sr);k<Math.ceil(f*2*N/sr);k++)e+=r[k]**2+im[k]**2;oct.push(10*Math.log10(e));}
    assert.ok(Math.max(...oct)-Math.min(...oct)<.6);
  });
}
console.log(n+' grupos de pruebas correctos.');
