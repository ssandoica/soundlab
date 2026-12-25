/* SoundLab · medida en el dominio de las muestras, sin reloj de interfaz.
   VU: modelo de segundo orden ajustado a 99 % en 300 ms, sobreoscilación 1,25 %.
   PPM: cuasipico de dos constantes de integración, ajustado a la tabla 2
   de EBU Tech 3205; caída logarítmica de 24 dB en 2,8 s.
   https://tech.ebu.ch/docs/tech/tech3205.pdf
   Modelo educativo de balística, no certificación metrológica IEC. */
const V0=.775, R2=Math.SQRT2;
export const FONDO_EBU=V0*R2*10**(18/20);
const dbu=v=>v>0?20*Math.log10(v/V0):-Infinity;
const log=-Math.log(.0125), z=log/Math.hypot(Math.PI,log), q=Math.sqrt(1-z*z);
const escalon=x=>1-Math.exp(-z*x)*(Math.cos(q*x)+z/q*Math.sin(q*x));
let lo=0,hi=Math.PI/q;
for(let i=0;i<60;i++){const m=(lo+hi)/2;if(escalon(m)<.99)lo=m;else hi=m;}
const omega=(lo+hi)/.6;
export class MedidaDSP {
  constructor(sr){
    this.sr=sr;const a=z*omega,b=q*omega,e=Math.exp(-a/sr),c=Math.cos(b/sr),s=Math.sin(b/sr);
    this.A=e*(c+a/b*s);this.B=e*s/b;this.C=-e*omega*omega*s/b;this.D=e*(c-a/b*s);
    this.bloque=Math.max(1,Math.round(sr*.0005));const dur=this.bloque/sr;
    this.atF=Math.exp(-dur/.0012);this.atS=Math.exp(-dur/.0085);this.caida=10**(-24*dur/(2.8*20));
    this.ring=new Float64Array(Math.max(1,Math.round(sr*.3)));this.fondo=FONDO_EBU;
    this.reiniciar();
  }
  reiniciar(){
    this.y=0;this.v=0;this.f=0;this.s=0;this.bp=0;this.bn=0;this.primero=-1;this.ultimo=-1;
    this.n=0;this.p=0;this.max=0;this.vence=0;this.clipVence=0;
    this.es=0;this.ridx=0;this.ring.fill(0);
  }
  setFondoEscala(v){if(v>0&&(Number.isFinite(v)||v===Infinity))this.fondo=v;}
  procesar(datos,n=datos?.length||0){
    for(let i=0;i<n;i++){
      const x=Math.abs(datos?datos[i]:0)||0, delta=this.y-x;
      const yn=x+this.A*delta+this.B*this.v;
      this.v=this.C*delta+this.D*this.v;this.y=yn;
      this.n++;
      // Detector cuasipico, con bloques de 0,5 ms que capturan el pico de los tonos de calibración.
      this.bp=Math.max(this.bp,x);
      if(x>0){if(this.primero<0)this.primero=this.bn;this.ultimo=this.bn;}
      if(++this.bn===this.bloque){
        const p=this.bp;
        if(this.primero<0){this.f*=this.caida;this.s*=this.caida;}
        else {
          // No atribuir medio milisegundo entero a un impulso que cae en un borde de bloque.
          const antes=this.primero, despues=this.bloque-1-this.ultimo, dur=(this.bloque-antes-despues)/this.bloque;
          const pre=antes?this.caida**(antes/this.bloque):1, post=despues?this.caida**(despues/this.bloque):1;
          this.f*=pre;this.s*=pre;
          const df=dur===1?this.caida:this.caida**dur;
          this.f=(p>this.f?p+(this.f-p)*(dur===1?this.atF:this.atF**dur):Math.max(p,this.f*df))*post;
          this.s=(p>this.s?p+(this.s-p)*(dur===1?this.atS:this.atS**dur):Math.max(p,this.s*df))*post;
        }
        this.bp=0;this.bn=0;this.primero=-1;this.ultimo=-1;
      }
      this.p=Math.max(this.p,x);
      if(x>=this.max||this.n>=this.vence){this.max=x;this.vence=this.n+2*this.sr;}
      if(x>this.fondo*(1+1e-7))this.clipVence=this.n+2*this.sr;
      const e=x*x;this.es+=e-this.ring[this.ridx];this.ring[this.ridx]=e;
      if(++this.ridx===this.ring.length)this.ridx=0;
    }
  }
  leer(consumir=true){
    const rmsV=Math.sqrt(Math.max(0,this.es/this.ring.length));
    const r={vuDbu:dbu(Math.max(0,this.y)*Math.PI/(2*R2)),ppmDbu:dbu((.32*this.f+.68*this.s)/R2),
      picoV:this.p,picoMaxV:this.max,clip:this.n<this.clipVence,rmsV,rmsDbu:dbu(rmsV)};
    if(consumir)this.p=0;
    return r;
  }
}
