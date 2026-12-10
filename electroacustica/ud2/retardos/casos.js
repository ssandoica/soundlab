/* SoundLab · UD2 · Retardos (rediseño) · CASOS — Claude
   Cada caso define: estado inicial por modo, modelo de llegadas, textos de los tres pasos,
   cálculo (apartados con la precisión del repaso), comprobación final y ayudas por modo.
   Modelo de un solo eje: todas las distancias en horizontal; la señal eléctrica llega al instante.
   Hipótesis de clase: cada llegada tiene el mismo nivel en el punto de escucha. */
(function(){
'use strict';
const {C,F}=RT;
const R=(a,b,st)=>+(a+st*Math.floor(Math.random()*(Math.round((b-a)/st)+1))).toFixed(4);
const AZUL='#3ff0ff',NARANJA='#ffa44a';

RT.registrar({id:'teatro',num:'03',titulo:'Teatro',escena:'teatro',
 escala:{x0:-2,x1:24},
 ayudas:{
  aprender:{datosVisibles:true,imanCursores:true,etiquetasSenales:true,pistas:true},
  reto:{datosVisibles:false,imanCursores:false,etiquetasSenales:false,pistas:false}},
 inicial(modo){
  if(modo==='reto'){const alt=R(5,12,.5);return {T:R(14,30,1),pos:{actor:0,altavoz:alt,espectador:+(alt+R(2.5,7,.5)).toFixed(2)},dsp:{retardo:0,bypass:false}}}
  return {T:20,pos:{actor:0,altavoz:8,espectador:13},dsp:{retardo:0,bypass:false}}},
 // Llegadas al espectador: la voz directa sale en 0; el altavoz recibe la señal del micro al instante
 // y emite tras el retardo del DSP.
 modelo(s){const c=C(s.T),D=Math.abs(s.pos.espectador-s.pos.actor),d=Math.abs(s.pos.espectador-s.pos.altavoz),del=s.dsp.bypass?0:s.dsp.retardo;
  const voz={id:'voz',etiqueta:'Voz del actor',corta:'voz',color:AZUL,x:s.pos.actor,emision:0,llegada:D/c*1000,distancia:D};
  const alt={id:'altavoz',etiqueta:'Altavoz de refuerzo',corta:'altavoz',color:NARANJA,x:s.pos.altavoz,emision:del,llegada:del+d/c*1000,distancia:d,dsp:true};
  return {c,fuentes:[voz,alt],receptor:{id:'espectador',etiqueta:'Espectador',x:s.pos.espectador},desajuste:alt.llegada-voz.llegada,necesario:(D-d)/c*1000}},
 dsp:{entrada:'IN 1 · micro del actor',salida:'OUT 1 · altavoz de refuerzo'},
 pasoHecho(n,s){return n===1?s.hecho.escuchado&&s.hecho.respuesta!=null:n===2?s.hecho.calculo:s.hecho.comprobado},
 pasos:{
  escucha:{titulo:'¿Qué está ocurriendo?',herramientas:['ver','escuchar'],
   texto:(s,ay)=>ay.pistas?'El actor habla con un micro de diadema y un altavoz refuerza su voz. Pulsa «Escuchar» desde el sitio del espectador y luego «Ver cómo viaja».':'Un espectador se queja de que oye raro al actor. Escucha desde su sitio.',
   pregunta:{k:'¿Qué oye el espectador?',o:['Un solo golpe','Dos llegadas'],
    a:s=>{const m=RT.caso.modelo(s);return Math.abs(m.desajuste)<.05?0:1},
    bien:(s,m)=>Math.abs(m.desajuste)<.05?'Eso es: las dos llegadas coinciden.':'Eso es. El altavoz recibe la voz por el cable al instante y está más cerca: su sonido llega antes que la voz del actor.',
    mal:(s,m)=>Math.abs(m.desajuste)<.05?'Escucha otra vez: ahora coinciden.':'Escucha otra vez con «Solo voz» y «Solo altavoz», y luego los dos. Mira también «Ver cómo viaja».'}},
  mide:{titulo:'¿Cuánto se adelanta el altavoz?',herramientas:['analizador','calculadora'],
   texto:(s,ay)=>ay.pistas?'Pulsa «Escuchar» para que el analizador registre las llegadas. Pon A sobre la llegada del altavoz y B sobre la de la voz: B − A es lo que hay que retrasar el altavoz. Después compruébalo con el cálculo.':'Mide con A y B cuánto se adelanta el altavoz y escribe el retardo que necesita.',
   calculo(s,ay){const c=C(s.T),D=s.pos.espectador-s.pos.actor,d=s.pos.espectador-s.pos.altavoz;
    if(!ay.pistas){const m=RT.caso.modelo(Object.assign({},s,{dsp:{retardo:0,bypass:true}}));
     return {enunciadoReto:'Con tu medida del analizador: ¿qué retardo hay que poner al altavoz?',datos:[],formula:'',
      apartados:[{k:'Retardo necesario',u:'ms',tol:.1,f:()=>m.necesario}],
      bien:v=>'Correcto. Ahora ponlo en el DSP y compruébalo.',solucion:[]}}
    return {datos:[['Temperatura',F(s.T,2)+' °C'],['Actor → espectador',F(D,2)+' m'],['Altavoz → espectador',F(d,2)+' m']],
     formula:'c = 331 + 0,6 · T · t = d / c · retardo = t(voz) − t(altavoz)',
     apartados:[
      {k:'c',u:'m/s',tol:.06,f:()=>c,alt:()=>[[340,'Con la temperatura dada no se usa 340: c = 331 + 0,6 · T.']]},
      {k:'t(voz directa)',u:'ms',tol:.06,f:A=>D/A[0]*1000},
      {k:'t(altavoz)',u:'ms',tol:.06,f:A=>d/A[0]*1000,alt:A=>[[(D-d)/A[0]*1000,'La señal llega al altavoz por cable, al instante: solo cuentan los '+F(d,2)+' m de su sonido.']]},
      {k:'Retardo del altavoz',u:'ms',tol:.06,f:A=>A[1]-A[2],alt:A=>[[A[1],'El altavoz ya tarda algo en llegar: el retardo es la diferencia.'],[A[2]-A[1],'Al revés: se retrasa el que llega antes, el altavoz.']]}],
     bien:v=>'Correcto: el altavoz necesita '+F(v[3],2)+' ms. ¿Coincide con lo que has medido en el analizador?',
     solucion:[['Datos','T = '+F(s.T,2)+' °C · d(voz) = '+F(D,2)+' m · d(altavoz) = '+F(d,2)+' m'],['Fórmula','c = 331 + 0,6 · T · t = d / c'],
      ['Sustituimos','c = 331 + 0,6 · '+F(s.T,2)+' = '+F(c,2)+' m/s\nt(voz) = '+F(D,2)+' / '+F(c,2)+' = '+F(D/c,5)+' s\nt(altavoz) = '+F(d,2)+' / '+F(c,2)+' = '+F(d/c,5)+' s'],
      ['Resultado','retardo = '+F(D/c*1000,2)+' ms − '+F(d/c*1000,2)+' ms = '+F((D-d)/c*1000,2)+' ms'],
      ['¿Por qué así?','Sin retardo, el altavoz se adelanta a la voz del actor. Hay que retrasarlo justo esa diferencia.']]}}},
  corrige:{titulo:'Ajusta el procesador',herramientas:['dsp','escuchar'],
   texto:(s,ay)=>ay.pistas?'Pon en el DSP el retardo que has calculado. Escucha con y sin BYPASS: con el retardo bien puesto se oye un solo golpe.':'Ajusta el retardo del altavoz y compruébalo.',
   comprobar(s,m){if(s.dsp.bypass)return {ok:false,m:'El DSP está en BYPASS: el retardo no se aplica. Quítalo antes de comprobar.'};const d=m.desajuste;
    return Math.abs(d)<.3?{ok:true,m:'Ajustado. Desviación: '+F(Math.abs(d),2)+' ms. La voz llega una sola vez al espectador.'}:{ok:false,m:d>0?'Ahora el altavoz llega tarde: te has pasado de retardo.':'El altavoz todavía se adelanta a la voz del actor.'}}}}});
})();
