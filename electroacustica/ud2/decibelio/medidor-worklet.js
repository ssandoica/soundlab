import {MedidaDSP} from './medida-dsp.js';
class MedidorSoundLab extends AudioWorkletProcessor{
  constructor(){
    super();this.dsp=new MedidaDSP(sampleRate);this.epoch=0;this.cont=0;
    this.periodo=Math.round(sampleRate*.02);
    this.port.onmessage=({data:m})=>{
      if(m.tipo==='reiniciar'){this.dsp.reiniciar();this.epoch=m.epoch;this.cont=0;}
      if(m.tipo==='fondo')this.dsp.setFondoEscala(m.valor);
    };
  }
  process(inputs,outputs){
    const x=inputs[0]?.[0],n=outputs[0]?.[0]?.length||128;
    this.dsp.procesar(x,n);this.cont+=n;
    if(this.cont>=this.periodo){this.cont-=this.periodo;this.port.postMessage({epoch:this.epoch,lectura:this.dsp.leer()});}
    // Salida deliberadamente muda: solo sostiene el grafo de medida.
    return true;
  }
}
registerProcessor('soundlab-medidor',MedidorSoundLab);
