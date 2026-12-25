/* SoundLab · ruido rosa determinista (densidad espectral 1/f) y escucha de sumas. */
let ctx = null;
export function contexto() {
  if (!ctx || ctx.state === 'closed') ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume().catch(console.warn);
  return ctx;
}
// FFT radix-2; la inversa divide por N. Se exporta para las pruebas de espectro.
export function fft(re, im, inversa = false) {
  const n = re.length;
  for (let i=1,j=0;i<n;i++) {
    let bit=n>>1; for (;j&bit;bit>>=1) j^=bit; j^=bit;
    if (i<j) { [re[i],re[j]]=[re[j],re[i]]; [im[i],im[j]]=[im[j],im[i]]; }
  }
  for (let len=2;len<=n;len*=2) {
    const theta=(inversa?2:-2)*Math.PI/len, c=Math.cos(theta), s=Math.sin(theta);
    for (let i=0;i<n;i+=len) {
      let wr=1, wi=0;
      for (let j=i;j<i+len/2;j++) {
        const k=j+len/2, u=re[k]*wr-im[k]*wi, v=re[k]*wi+im[k]*wr;
        re[k]=re[j]-u; im[k]=im[j]-v; re[j]+=u; im[j]+=v;
        const w=wr*c-wi*s; wi=wr*s+wi*c; wr=w;
      }
    }
  }
  if (inversa) for(let i=0;i<n;i++){re[i]/=n;im[i]/=n;}
}
export function ruidoRosa(c, seg=4, semilla=1, rms=0.1) {
  if (!Number.isFinite(seg) || seg<=0 || seg>60 || !Number.isFinite(rms) || rms<0 || !Number.isFinite(semilla)) throw new RangeError('Ruido: duración, semilla o RMS no válidos');
  const sr=c.sampleRate,n=Math.max(1,Math.round(seg*sr)), N=2**Math.ceil(Math.log2(Math.max(4,n)));
  const out=c.createBuffer(1,n,sr), d=out.getChannelData(0), re=new Float64Array(N), im=new Float64Array(N);
  if (!rms) return out;
  let estado=(Math.imul(Math.trunc(semilla),2654435761)>>>0)||0x9e3779b9;
  function rnd(){estado^=estado<<13;estado^=estado>>>17;estado^=estado<<5;return (estado>>>0)/4294967296;}
  // Amplitud 1/sqrt(f), fase aleatoria, simetría conjugada; fuera de banda, silencio.
  const lo=Math.max(1,Math.ceil(20*N/sr)), hi=Math.min(N/2-1,Math.floor(Math.min(20000,sr*.48)*N/sr));
  if (hi<lo) throw new RangeError('Ruido: duración insuficiente para sintetizar la banda');
  for(let k=lo;k<=hi;k++){
    const a=1/Math.sqrt(k), phi=2*Math.PI*rnd();
    re[k]=re[N-k]=a*Math.cos(phi); im[k]=a*Math.sin(phi); im[N-k]=-im[k];
  }
  fft(re,im,true);
  // Desvanecimientos de 10 ms en ambos límites, antes de normalizar el RMS real.
  const f=Math.min(Math.max(0,Math.round(.01*sr)),Math.floor((n-1)/2));
  let sum=0; for(let i=0;i<n;i++)sum+=re[i];
  const media=sum/n; let e=0;
  for(let i=0;i<n;i++){
    const g=f?Math.min(1,i/f,(n-1-i)/f):1;
    d[i]=(re[i]-media)*g; e+=d[i]*d[i];
  }
  if (!(e>0)) throw new RangeError('Ruido: energía insuficiente');
  const g=rms/Math.sqrt(e/n); for(let i=0;i<n;i++)d[i]*=g;
  return out;
}
const activos=new Set();
export function crearEscucha(){
  let nodos=null, bufA=null,bufB=null;
  function parar(){
    if(!nodos)return;
    const {c,salida,fuentes}=nodos,t=c.currentTime;
    nodos=null; activos.delete(api);
    salida.gain.cancelScheduledValues(t);
    salida.gain.setTargetAtTime(0,t,.008);
    let quedan=fuentes.length;
    for(const f of fuentes){
      f.onended=()=>{f.disconnect();if(--quedan===0)salida.disconnect();};
      try{f.stop(t+.075);}catch{f.disconnect();if(--quedan===0)salida.disconnect();}
    }
  }
  function tocar(modo,volumen=.5){
    if(!['una','distintas','misma'].includes(modo))return;
    parar(); const c=contexto();
    if(!bufA || bufA.sampleRate!==c.sampleRate){
      bufA=ruidoRosa(c,4,1);bufB=ruidoRosa(c,4,7);
    }
    const salida=c.createGain(),t=c.currentTime+.025;
    // Un mismo ajuste de ganancia para los tres modos: ninguna normalización de la mezcla.
    const vol=Number.isFinite(volumen)?Math.max(0,Math.min(1,volumen)):.5;
    salida.gain.value=0;salida.connect(c.destination);
    salida.gain.setTargetAtTime(.35*vol,t,.02);
    const fuentes=[];
    for(const b of modo==='una'?[bufA]:[bufA,modo==='misma'?bufA:bufB]){
      const f=c.createBufferSource();f.buffer=b;f.loop=true;f.connect(salida);f.start(t);fuentes.push(f);
    }
    nodos={c,salida,fuentes};activos.add(api);
  }
  const api={tocar,parar,get sonando(){return !!nodos;}};
  return api;
}
export function pararTodo(){for(const a of [...activos])a.parar();}
