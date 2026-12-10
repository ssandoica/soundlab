// SoundLab · UD2 · Generador de propagación y distancia crítica.
// PPTX REV10: EJ. 13–15, 31–33, 51–64, 66, 69; diap. 76–77 (Dc cualitativa). Sin fórmulas nuevas.
import * as F from './fisica.js';
export const LEVELS=[{id:1,label:'Básico'},{id:2,label:'Intermedio'},{id:3,label:'Avanzado'}];
const PI=3.1416;
const t2=x=>Math.trunc((x+Math.sign(x)*Number.EPSILON*Math.max(1,Math.abs(x)))*100)/100;
function small(x){if(x===0)return 0;const e=Math.floor(Math.log10(Math.abs(x)));return t2(x/10**e)*10**e;}
const fmt=(x,d=2)=>Number(x.toFixed(d)).toLocaleString('es-ES',{useGrouping:true,maximumFractionDigits:d});
function mag(x){if(x===0)return '0';const e=Math.floor(Math.log10(Math.abs(x)));return Math.abs(x)<.001?fmt(x/10**e,2)+' × 10'+String(e).split('').map(c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)]??'⁻').join(''):Number(x.toPrecision(3)).toLocaleString('es-ES',{useGrouping:true,maximumFractionDigits:12});}
const choice=(a,r)=>a[Math.min(a.length-1,Math.floor(r()*a.length))];
const rand=(a,b,r)=>a+Math.min(b-a,Math.floor(r()*(b-a+1)));
const field=(id,label,unit,exact,shown=exact,alternatives=[],wrong=[])=>({id,label,unit,kind:unit.startsWith('dB')?'db':'linear',exact,shown,alternatives,wrong});
function display(a){return a.kind==='choice'?a.shown:a.kind==='linear'?mag(a.shown):fmt(a.shown);}
function make(id,lab,level,reference,title,statement,formula,substitution,fields,why){return {id,lab,level,title,statement,fields,solution:{datos:statement,formula,sustituimos:substitution,resultado:fields.map(a=>a.label+' = '+display(a)+(a.unit?' '+a.unit:'')).join(' · '),porQue:why}};}
const round1=x=>Math.round(x*10)/10;
const logT=x=>t2(Math.log10(x));
const distanceT=(c,L,d1,d2)=>t2(L-t2(c*logT(t2(d2/d1))));
const totalT=(a,b)=>t2(10*logT(10**t2(a/10)+10**t2(b/10)));
function intensity(r,level,line){
 const w=choice(level===1?[5,10,20,40]:[.5,1,2,3,5,10,15,20,25,40],r),d=level===1?choice([2,5,10,20],r):rand(2,35,r),l=rand(2,6,r),s=line?'line':'point';
 const area=t2(line?2*PI*d*l:4*PI*d*d),ex=F.intensityAt(s,w,d,l),v=small(w/area);
 const st='Una fuente '+(line?'lineal ideal de '+l+' m de longitud':'puntual ideal')+' emite '+fmt(w)+' W acústicos. Calcula la intensidad a '+d+' m.';
 const fields=[field('intensity','I','W/m²',ex,v,[small(ex)],[{value:w,feedback:'La potencia debe dividirse entre la superficie.'}])];
 let formula=line?'I = W / (2 · π · r · L)':'I = W / (4 · π · r²)';
 let subst='I = '+fmt(w)+' / ('+(line?'2 × 3,1416 × '+d+' × '+l:'4 × 3,1416 × '+d+'²')+') = '+fmt(w)+' / '+fmt(area);
 if(line){let p=F.intensityAt('point',w,d);fields.push(field('point','I puntual','W/m²',p,small(w/t2(4*PI*d*d)),[small(p)]));formula+='; I puntual = W / (4 · π · r²)';subst+='; I puntual = '+fmt(w)+' / (4 × 3,1416 × '+d+'²)';}
 return make(line?'int-line':'int-point','prop',level,line?14:13,'Intensidad de una fuente '+(line?'lineal':'puntual'),st+(line?' Compárala con una fuente puntual de igual potencia.':''),formula,subst,fields,'La potencia se reparte sobre la superficie de propagación del modelo ideal.');
}
function distance(r,level,compare){
 const d1=choice([5,10,15,20,25],r),factor=level===1?choice([2,4,8],r):choice([1.5,2,3,4,5,8,10],r),d2=d1*factor,L=rand(85,110,r);
 const types=compare?['point','line']:[choice(['point','line'],r)];
 const fields=types.map(s=>{const c=s==='point'?20:10,ex=F.levelAtDistance(s,L,d1,d2),did=distanceT(c,L,d1,d2),approx=L-(c===20?6:3)*Math.log2(factor);return field(s,compare?(s==='point'?'Puntual':'Lineal ideal'):'Nivel final','dB SPL',ex,level===1?approx:round1(ex),[did],[{value:L+F.distanceLossDb(s,d1,d2),feedback:'Al alejarte, resta la pérdida al nivel de partida.'}]);});
 const st=(compare?'Una fuente puntual y otra lineal ideal dan ':'Una fuente '+(types[0]==='point'?'puntual':'lineal ideal')+' da ')+L+' dB SPL a '+fmt(d1)+' m. ¿Qué nivel '+(compare?'da cada una':'da')+' a '+fmt(d2)+' m? '+(level===1?'Usa la regla aproximada por duplicación.':'Utiliza la ley de distancia.');
 const subst=types.map(s=>{const c=s==='point'?20:10;return (s==='point'?'Puntual':'Lineal')+': '+L+' − '+(level===1?Math.log2(factor)+' × '+(c===20?6:3):c+' × log ('+fmt(d2)+' / '+fmt(d1)+') = '+L+' − '+fmt(L-fields.find(a=>a.id===s).shown));}).join('; ');
 return make(compare?'distance-compare':'distance','prop',level,compare||types[0]==='line'?(level===1?15:56):level===1?51:52,'Nivel frente a distancia',st,level===1?'Puntual: −6 dB / duplicación; lineal ideal: −3 dB / duplicación':types.map(s=>'ΔL = '+(s==='point'?20:10)+' · log (d₂ / d₁)').join('; ')+'; nivel final = nivel inicial − ΔL',subst,fields,compare?'La fuente lineal ideal pierde menos nivel con la distancia que la puntual.':types[0]==='point'?'En campo libre, una fuente puntual pierde aproximadamente 6 dB por duplicación de la distancia.':'La fuente lineal ideal pierde aproximadamente 3 dB por duplicación de la distancia.');
}
// EJ. 55: enunciado del PPTX con datos variables.
function concertHouse(r){
 const L=rand(96,108,r),d1=choice([15,20,25,30,40],r),factor=choice([4,5,6,8,10],r),d2=d1*factor;
 const fields=['point','line'].map(s=>{
  const c=s==='point'?20:10,ex=F.levelAtDistance(s,L,d1,d2),did=distanceT(c,L,d1,d2);
  const approx=[4,8].includes(factor)?L-(s==='point'?6:3)*Math.log2(factor):null;
  return field(s,s==='point'?'Puntual':'Lineal ideal','dB SPL',ex,round1(ex),[did,...(approx===null?[]:[approx])]);
 });
 const st='En un concierto al aire libre hay '+L+' dB SPL en la mesa de control, a '+d1+' m del escenario. La casa más cercana está a '+d2+' m. ¿Qué nivel le llega si el sistema se comporta como una fuente puntual? ¿Y si se comportara como una fuente lineal ideal?';
 return make('concert-house','prop',2,55,'El concierto y la casa de al lado',st,
 'Puntual: ΔL = 20 · log (d₂ / d₁). Lineal: ΔL = 10 · log (d₂ / d₁)',
 'd₂ / d₁ = '+d2+' / '+d1+' = '+factor+'. Puntual: ΔL = 20 · log '+factor+' ≈ '+fmt(L-fields[0].shown,1)+' dB → '+L+' − '+fmt(L-fields[0].shown,1)+'. Lineal: ΔL = 10 · log '+factor+' ≈ '+fmt(L-fields[1].shown,1)+' dB → '+L+' − '+fmt(L-fields[1].shown,1),
 fields,'La fuente puntual pierde el doble de nivel que la lineal ideal para la misma relación de distancias. En la realidad el viento y la temperatura pueden modificar el resultado por refracción (apartado 2.6.4).');
}
function inverse(r){
 const L=rand(90,110,r),d=choice([2,5,10,15],r),loss=choice([6,8,10,12,16,20],r),target=L-loss,v=t2(d*t2(10**t2(loss/20)));
 return make('inverse-distance','prop',3,53,'Distancia para un nivel objetivo','A '+d+' m de una fuente puntual hay '+L+' dB SPL. ¿A qué distancia habrá '+target+' dB SPL?','d₂ = d₁ · 10^(ΔL / 20)','ΔL = '+L+' − '+target+' = '+loss+' dB; d₂ = '+d+' × 10^('+loss+' / 20) = '+d+' × '+fmt(t2(10**(loss/20))),[field('distance','d₂','m',F.distanceForLevel(L,d,target),v,[],[{value:d*10**(-loss/20),feedback:'Al disminuir el nivel objetivo, debe aumentar la distancia.'}])],'Se despeja la ley de distancia puntual.');
}
function power(r,level){
 const p=choice([50,100,125,200,250,300],r),ratio=choice([2,4,10],r),p2=p*ratio;
 if(level===1)return make('power-change','prop',1,57,'Variación de nivel por potencia','Un altavoz recibe '+p+' W y pasa a recibir '+p2+' W. En condiciones lineales, ¿cuánto aumenta el nivel?','ΔL = 10 · log (P₂ / P₁)','ΔL = 10 × log ('+p2+' / '+p+')',[field('gain','ΔL','dB',F.powerChangeDb(p,p2),t2(10*logT(ratio)),[ratio===2?3:ratio===4?6:10],[{value:20*Math.log10(ratio),feedback:'La potencia usa 10 · log, no 20 · log.'}])],'Se supone rendimiento constante.');
 const gain=choice([3,6,9,10,12],r),v=t2(p*t2(10**(gain/10)));
 return make('power-inverse','prop',level,58,'Potencia necesaria','Un sistema recibe '+p+' W. ¿Qué potencia debe recibir para aumentar '+gain+' dB, suponiendo funcionamiento lineal?','P₂ = P₁ · 10^(ΔL / 10)','P₂ = '+p+' × 10^('+gain+' / 10) = '+p+' × '+fmt(t2(10**(gain/10))),[field('power','P₂','W',F.powerForLevelChange(p,gain),v)],'Hay que multiplicar la potencia, no sumar vatios y decibelios.');
}
// EJ. 59: encadena la ley de distancia y la ley de potencia.
function distancePower(r){
 const p=choice([50,100,125,200,250,300],r),d1=choice([5,10,15,20],r),factor=choice([2,3,4,5],r),d2=d1*factor,L=rand(85,100,r);
 const loss=F.distanceLossDb('point',d1,d2),did=t2(20*logT(t2(d2/d1))),shown=round1(loss);
 const exactP=F.powerForLevelChange(p,loss),didP=t2(p*t2(10**t2(did/10))),roundedP=F.powerForLevelChange(p,shown);
 const approx=factor===2||factor===4?6*Math.log2(factor):null;
 const st='A '+d1+' m de una fuente puntual medimos '+L+' dB SPL con '+p+' W de potencia eléctrica. El público pasa a '+d2+' m. Calcula la pérdida de nivel y la potencia necesaria para recuperar los '+L+' dB SPL, suponiendo rendimiento constante y funcionamiento lineal.';
 return make('distance-power','prop',3,59,'Distancia y potencia a la vez',st,
 'ΔL = 20 · log (d₂ / d₁); P₂ = P₁ · 10^(ΔL / 10)',
 'ΔL = 20 × log ('+fmt(d2)+' / '+fmt(d1)+') ≈ '+fmt(shown,1)+' dB; P₂ = '+p+' × 10^('+fmt(shown,1)+' / 10) ≈ '+fmt(roundedP)+' W',
 [field('loss','Pérdida de nivel','dB',loss,shown,[did,...(approx===null?[]:[approx])]),
 field('power','P₂','W',exactP,roundedP,[didP,F.powerForLevelChange(p,did),...(approx===null?[]:[F.powerForLevelChange(p,approx),t2(p*t2(10**(approx/10)))])],[{value:p*factor,feedback:'La distancia modifica el nivel; calcula primero la pérdida en dB y después aplica la ley de potencia.'}])],
 'Para conservar el nivel, hay que compensar exactamente la pérdida por distancia mediante un aumento de potencia. Se supone rendimiento constante.');
}
function swl(r,level){
 const w=choice([.05,.1,.2,.5,1,2,5,10],r),L=choice([90,95,100,105,110,115],r);
 if(level===1)return make('swl','prop',1,31,'Nivel de potencia acústica','Una fuente emite '+fmt(w)+' W acústicos. Calcula su nivel de potencia.','Lw = 10 · log (W / 10⁻¹²)','Lw = 10 × log ('+fmt(w)+' / 10⁻¹²)',[field('swl','Lw','dB SWL',F.powerToLevelDb(w),t2(10*logT(w/1e-12)))],'El nivel de potencia caracteriza lo que emite la fuente.');
 const d=choice([4,5,8,10,15,20],r),ex=F.swlForLevelDb(L,d),v=t2(L+t2(20*logT(d))+11),wv=small(1e-12*10**t2(v/10));
 return make('swl-inverse','prop',3,33,'De nivel en el público a potencia','Queremos '+L+' dB SPL a '+d+' m de una fuente puntual en campo libre. Usa el atajo de los apuntes. Calcula Lw y W acústicos.','Lw = L + 20 · log r + 11; W = 10⁻¹² · 10^(Lw / 10)','Lw = '+L+' + 20 × log '+d+' + 11 = '+fmt(v)+' dB SWL; W = 10⁻¹² × 10^('+fmt(v)+' / 10)',[field('swl','Lw','dB SWL',ex,v),field('power','W','W',F.levelDbToPower(ex),wv,[small(F.levelDbToPower(v))])],'El atajo usa 11 dB como aproximación. Son vatios acústicos, no eléctricos.');
}
function chain(r){
 const w=choice([.1,.2,.5,1,2,3,5],r),d=choice([2,4,5,10],r),d2=d*4;
 const i=F.intensityAt('point',w,d),it=small(w/t2(4*PI*d*d)),lw=F.powerToLevelDb(w),l=F.intensityToLevelDb(i),lt=t2(10*logT(it/1e-12)),far=F.levelAtDistance('point',l,d,d2),ft=lt-12;
 return make('chain','prop',3,66,'Una fuente, de principio a fin','Una fuente puntual emite '+fmt(w)+' W acústicos. Calcula Lw, intensidad y SIL a '+d+' m, nivel a '+d2+' m y nivel total allí al añadir otra fuente igual no coherente. Usa las reglas aproximadas para duplicaciones y fuentes iguales.','Lw = 10 · log (W / 10⁻¹²); I = W / (4 · π · r²); LI = 10 · log (I / 10⁻¹²); −6 dB por duplicación; +3 dB para dos fuentes iguales no coherentes.','Lw = 10 × log ('+fmt(w)+' / 10⁻¹²); I = '+fmt(w)+' / (4 × 3,1416 × '+d+'²) = '+mag(it)+'; LI = 10 × log ('+mag(it)+' / 10⁻¹²); nivel lejano = '+fmt(lt)+' − 2 × 6; nivel total = '+fmt(ft)+' + 3.',[
 field('swl','Lw','dB SWL',lw,t2(10*logT(w/1e-12))),field('intensity','I','W/m²',i,it,[small(i)]),field('sil','LI','dB SIL',l,lt),field('far','Nivel lejano','dB SPL',far,ft,[l-12]),field('total','Nivel total','dB SPL',F.equalSourcesLevelDb(far,2),ft+3,[l-9,far+3])],'Cada apartado usa el resultado anterior. En campo libre SIL y SPL prácticamente coinciden.');
}
function sum(r,level){
 const a=rand(65,90,r),b=level===1?a:a-choice([2,3,5,8,10],r),n=2;
 const ex=level===1?F.equalSourcesLevelDb(a,n):F.sumEnergyLevelsDb([a,b]),v=level===1?a+(n===2?3:n===4?6:10):totalT(a,b);
 return make('sum','dc',level,level===1?(n===2?60:62):61,'Suma de niveles',level===1?n+' fuentes iguales no coherentes producen '+a+' dB SPL cada una. Calcula el nivel total.':'En un punto llegan '+a+' y '+b+' dB SPL de dos contribuciones no coherentes. Calcula el nivel total.',level===1?'L = L₁ + 10 · log N':'L = 10 · log (10^(L₁/10) + 10^(L₂/10))',level===1?'L = '+a+' + 10 × log '+n:'L = 10 × log (10^('+a+' / 10) + 10^('+b+' / 10))',[field('total','Nivel total','dB SPL',ex,v,[],[{value:level===1?a*n:a+b,feedback:'No se suman los dB directamente: se suman energías.'}])],'Dos contribuciones iguales no coherentes añaden aproximadamente 3 dB.');
}
// EJ. 62: tres apartados con nivel de partida variable.
function equalSeveral(r){
 const L=rand(65,90,r),a=F.equalSourcesLevelDb(L,4),b=F.equalSourcesLevelDb(L,10);
 return make('equal-several','dc',1,62,'Varias fuentes iguales',
 'a) Cuatro altavoces iguales (no coherentes) dan '+L+' dB SPL cada uno en un punto. ¿Qué nivel total hay? b) ¿Y si fueran diez? c) ¿Cuántas fuentes iguales hacen falta para subir 10 dB?',
 'L_total = L₁ + 10 · log N',
 'a) '+L+' + 10 · log 4 ≈ '+L+' + 6. b) '+L+' + 10 · log 10 = '+L+' + 10. c) 10 · log N = 10 → log N = 1 → N = 10',
 [field('four','a) Nivel con cuatro','dB SPL',a,L+6),field('ten','b) Nivel con diez','dB SPL',b,L+10),{...field('count','c) Número de fuentes','fuentes',10),kind:'count'}],
 'Cuatro fuentes es doblar dos veces (+3 y +3). Para subir 10 dB hacen falta diez fuentes iguales.');
}
// EJ. 63: diferencias de 4 y 7 dB, como el PPTX.
function threeDistinct(r){
 const a=rand(76,98,r),b=a-4,c=a-7,levels=[a,b,c];
 const ex=F.sumEnergyLevelsDb(levels),v=Math.round(ex),did=t2(10*logT(levels.reduce((s,L)=>s+10**t2(L/10),0)));
 const n=levels.map(L=>10**(L/10));
 return make('three-distinct','dc',2,63,'Tres fuentes distintas',
 'En un punto llegan tres sonidos no coherentes de '+a+' dB, '+b+' dB y '+c+' dB. ¿Qué nivel total hay? Resuélvelo con la fórmula y compruébalo con la tabla.',
 'L = 10 · log (10^(L₁/10) + 10^(L₂/10) + 10^(L₃/10))',
 'L = 10 · log (10^'+fmt(a/10)+' + 10^'+fmt(b/10)+' + 10^'+fmt(c/10)+') = 10 · log ('+n.map(x=>fmt(Math.round(x),0)).join(' + ')+'). Con la tabla: '+a+' y '+b+' se llevan 4 dB → '+a+' + 1,5 = '+fmt(a+1.5)+'; '+fmt(a+1.5)+' y '+c+' se llevan 8,5 dB → algo más de 0,4 → unos '+v,
 [field('total','Nivel total','dB',ex,v,[did,round1(ex),a+1.9,a+2],[{value:a+b+c,feedback:'No se suman los dB directamente: se suman energías.'}])],
 'Con la tabla se suman de dos en dos: primero las dos más fuertes, y al resultado se le suma la tercera. La fuente 7 dB por debajo de la más fuerte apenas aporta medio decibelio.');
}
// EJ. 69: dos fuentes puntuales iguales no coherentes, B al doble de distancia.
function differentDistances(r){
 const a=rand(76,98,r),d1=choice([2,3,4,5,6,8,10],r),d2=d1*2;
 const b=F.levelAtDistance('point',a,d1,d2),ba=a-6,ex=F.sumEnergyLevelsDb([a,b]),formula=F.sumEnergyLevelsDb([a,ba]);
 return make('different-distances','dc',3,69,'Dos altavoces a distinta distancia',
 'Un oyente está a '+d1+' m de un altavoz A, que le da '+a+' dB SPL. Hay un altavoz B igual al A, con el mismo nivel y una señal distinta (no coherente), pero situado a '+d2+' m del oyente. ¿Qué nivel recibe el oyente con los dos sonando?',
 'Distancia: −6 dB al doblar. Suma: tabla de la diferencia de niveles; L = 10 · log (10^(L₁/10) + 10^(L₂/10))',
 'B a '+d2+' m: '+a+' − 6 = '+ba+' dB. A y B se llevan '+a+' − '+ba+' = 6 dB → según la tabla, se suma 1 dB al mayor: '+a+' + 1. Con la fórmula: 10 · log (10^'+fmt(a/10)+' + 10^'+fmt(ba/10)+') ≈ '+fmt(round1(formula),1)+' dB',
 [field('total','Nivel total','dB SPL',ex,a+1,[formula,round1(formula),totalT(a,ba)],[{value:a+ba,feedback:'Suma las energías, no los dB. Primero calcula el nivel de B por distancia.'}])],
 'Aunque los dos altavoces son iguales, al estar B el doble de lejos le llega 6 dB menos, y una fuente 6 dB más floja solo suma aproximadamente 1 dB.');
}
function room(r,level,concept){
 if(level!==1)throw new RangeError('La distancia crítica solo se pregunta cualitativamente en REV10.');
 const kind=concept||choice(['gain','treatment','directivity'],r),delta=choice([3,6,9],r),labels={gain:'Aumentamos la ganancia '+delta+' dB.',treatment:'El acondicionamiento reduce el reverberante '+delta+' dB y no cambia el directo.',directivity:'Una fuente más directiva aumenta el directo en el eje '+delta+' dB y mantiene el reverberante.'},correct=kind==='gain'?'No cambia':'Aumenta';
 return make('dc-concept','dc',1,'Tema 2.1, diap. 76–77','¿Qué ocurre con la distancia crítica?',labels[kind]+' ¿Qué sucede con la distancia crítica?','En Dc: nivel directo = nivel reverberante.',kind==='gain'?'Los dos niveles aumentan por igual.':kind==='treatment'?'El reverberante baja; el directo tarda más en igualarlo.':'El directo es mayor en el eje; tarda más en igualar al reverberante.',[{id:'effect',label:'Distancia crítica',kind:'choice',unit:'',options:['Disminuye','No cambia','Aumenta'],exact:correct,shown:correct,alternatives:[],wrong:[]}],'La distancia crítica es el punto de igualdad de ambos campos.');
}
function subtract(r){
 const a=rand(76,95,r),b=a-choice([3,4,5,6,8,10],r),v=t2(10*logT(10**t2(a/10)-10**t2(b/10)));
 return make('subtract','dc',3,64,'Separa las contribuciones','El sonómetro marca '+a+' dB SPL con una máquina encendida y '+b+' dB SPL con ella apagada (ruido de fondo). Calcula el nivel de la máquina sola.','L₁ = 10 · log (10^(Ltotal/10) − 10^(L₂/10))','L₁ = 10 × log (10^('+a+' / 10) − 10^('+b+' / 10))',[field('source','Nivel de la máquina','dB SPL',F.subtractEnergyLevelsDb(a,b),v,[],[{value:a-b,feedback:'Restar los dB no da el nivel de la máquina; hay que restar energías.'}])],'La resta se realiza sobre energías.');
}
// Bloque 2: solo intensidad, duplicaciones y comprensión cualitativa.
function duplication(r,level,compare=true){
 const d1=choice([5,10,15,20],r),n=level===1?1:choice(level===2?[2,3]:[2,3,4],r),d2=d1*2**n,L=rand(85,110,r);
 const types=compare?['point','line']:[choice(['point','line'],r)],fields=types.map(s=>{const loss=n*(s==='point'?6:3);return field(s,s==='point'?'Puntual':'Lineal ideal','dB SPL',L-loss,L-loss,[F.levelAtDistance(s,L,d1,d2)])});
 return make('duplication','prop',level,15,'Nivel frente a distancia',(compare?'Dos fuentes ideales, una puntual y otra lineal, dan ':'Una fuente '+(types[0]==='point'?'puntual':'lineal ideal')+' da ')+L+' dB SPL a '+d1+' m. Calcula el nivel a '+d2+' m mediante duplicaciones.',
 'Puntual: −6 dB por duplicación. Lineal ideal: −3 dB por duplicación.',
 d1+' → '+Array.from({length:n},(_,i)=>d1*2**(i+1)).join(' → ')+' m; '+n+' duplicación'+(n===1?'':'es')+'. '+types.map(s=>(s==='point'?'Puntual':'Lineal')+': '+L+' − '+n+' × '+(s==='point'?6:3)).join('; '),fields,'La fuente lineal ideal pierde menos nivel con la distancia. Un array real no conserva este comportamiento indefinidamente.');
}
function intensityRatio(r,level){
 const line=choice([true,false],r),factor=choice(level===1?[2]:level===2?[2,4]:[4,8,16],r),d=rand(2,10,r),divisor=line?factor:factor**2;
 const opts=[String(divisor),String(line?factor**2:factor),'No cambia'];if(r()<.5)[opts[0],opts[1]]=[opts[1],opts[0]];
 return make('int-ratio','prop',level,14,'Reparto de energía','Una fuente '+(line?'lineal ideal':'puntual ideal')+' emite potencia constante. Pasamos de '+d+' a '+d*factor+' m. ¿Entre cuánto se divide la intensidad?',
 line?'I ∝ 1/r':'I ∝ 1/r²',factor+(line?'':'²')+' = '+divisor,[{id:'ratio',label:'Divisor de intensidad',kind:'choice',unit:'',options:opts,exact:String(divisor),shown:String(divisor),alternatives:[],wrong:[]}],'Al alejarse, la misma potencia se reparte sobre una superficie mayor.');
}
function dcSituation(r,level){
 const cases=[
 ['Una voz se graba muy cerca de su fuente, dentro de la distancia crítica. ¿Qué predomina?',['El directo','El reverberante','Ambos por igual'],0,'Dentro de la distancia crítica predomina el sonido directo.'],
 ['Un micrófono se coloca mucho más allá de la distancia crítica. ¿Qué predomina?',['El directo','El reverberante','Ambos por igual'],1,'Lejos de la fuente, el campo reverberante domina.'],
 ['En una sala, las curvas de nivel directo y reverberante se cruzan. ¿Qué representa ese punto?',['Distancia crítica','Máximo de reverberación','Ausencia de sonido'],0,'En la distancia crítica ambos campos tienen el mismo nivel.'],
 ['Queremos mejorar la claridad de una voz captada en una sala reverberante. ¿Qué acción es adecuada?',['Acercar el micrófono','Alejar el micrófono','Subir por igual el nivel de ambos campos'],0,'Acercar el micrófono aumenta la proporción de directo.'],
 ['Un oyente está fuera de la distancia crítica de su altavoz. ¿Qué actuación puede ayudar?',['Acercar un altavoz al oyente','Aumentar solo el volumen del mismo sistema','Añadir superficies reflectantes'],0,'Acercar el altavoz favorece la relación entre directo y reverberante.'],
 ['Queremos captar deliberadamente el ambiente de una sala. ¿Dónde conviene situar un micrófono?',['Muy cerca de la fuente','Más allá de la distancia crítica','Siempre justo en la distancia crítica'],1,'Una posición alejada favorece la captación del ambiente.']
 ];
 const q=choice(cases,r);return make('dc-situation','dc',level,'','Escucha y campo sonoro',q[0],'En Dc: directo = reverberante.','Compara la contribución de ambos campos.',[{id:'effect',label:'Respuesta',kind:'choice',unit:'',options:q[1],exact:q[1][q[2]],shown:q[1][q[2]],alternatives:[],wrong:[]}],q[3]);
}
function comparePower(r){
 const w1=choice([2,5,10,20],r),w2=w1*choice([2,3,4],r),d=choice([5,10,15],r),l=choice([2,3,4,5],r);
 const a=F.intensityAt('point',w1,d),b=F.intensityAt('line',w2,d,l);
 return make('int-compare-power','prop',3,14,'Compara dos fuentes','Una fuente puntual emite '+w1+' W acústicos y una lineal ideal de '+l+' m emite '+w2+' W acústicos. Calcula la intensidad de cada una a '+d+' m.','I puntual = W/(4πr²); I lineal = W/(2πrL)','Puntual: '+w1+'/(4 × 3,1416 × '+d+'²); lineal: '+w2+'/(2 × 3,1416 × '+d+' × '+l+')',[field('point','I puntual','W/m²',a,small(w1/t2(4*PI*d*d)),[small(a)]),field('line','I lineal','W/m²',b,small(w2/t2(2*PI*d*l)),[small(b)])],'La intensidad depende tanto de la potencia emitida como de la superficie de propagación.');
}
const banks={
 prop:{1:[r=>intensity(r,1,false),r=>duplication(r,1,false),r=>intensityRatio(r,1)],2:[r=>intensity(r,2,true),r=>duplication(r,2),r=>intensityRatio(r,2)],3:[comparePower,r=>duplication(r,3),r=>intensityRatio(r,3)]},
 dc:{1:[r=>room(r,1,'gain'),r=>room(r,1,'treatment'),r=>room(r,1,'directivity'),r=>dcSituation(r,1)]},
 // Reservados para el futuro laboratorio de decibelios. No accesibles desde prop/dc.
 db:{1:[r=>power(r,1),r=>swl(r,1),r=>sum(r,1),equalSeveral],2:[r=>distance(r,2,true),r=>distance(r,2,false),r=>power(r,2),concertHouse,r=>sum(r,2),threeDistinct],3:[inverse,r=>swl(r,3),chain,distancePower,differentDistances,subtract]}
};
export function levelsFor(lab){return ['dc','sala','lab-dc'].includes(lab)?[{id:1,label:'Conceptos y aplicaciones'}]:LEVELS;}
export function generateExercise(lab,level,rng=Math.random){const key=lab==='festival'||lab==='lab-prop'?'prop':lab==='sala'||lab==='lab-dc'?'dc':lab;const bank=banks[key]?.[Number(level)];if(!bank)throw new RangeError('Laboratorio o nivel desconocido');return choice(bank,rng)(rng);}
// Locale es-ES: 1.000 = mil, 0.123 = decimal, 1.5 = decimal;
// la mantisa científica admite punto decimal. El campo determina unidades admitidas.
export function parseAnswer(raw, expectedUnit){
 if(typeof raw==='number')return Number.isFinite(raw)?raw:NaN;
 if(typeof raw!=='string')return NaN;
 const supers={'⁰':'0','¹':'1','²':'2','³':'3','⁴':'4','⁵':'5','⁶':'6','⁷':'7','⁸':'8','⁹':'9','⁻':'-','⁺':'+'};
 let s=raw.trim().replace(/−/g,'-').replace(/μ/g,'µ');
 let scale=1;
 const suffix=s.match(/(mW|µW|uW|nW|W)(?:\s*\/\s*m(?:²|\^2|2))?$|(?:dB(?:\s+(?:SPL|SIL|SWL))?|m)$/i);
 if(suffix){
  const u=suffix[0].replace(/\s+/g,'').replace(/m\^?2$/,'m²');
  const w=u.match(/^(m|µ|u|n)?W(\/m²)?$/);
  if(w){
   const base=w[2]?'W/m²':'W';
   if(expectedUnit&&expectedUnit!==base)return NaN;
   scale=({m:1e-3,'µ':1e-6,u:1e-6,n:1e-9})[w[1]]??1;
  }else if(expectedUnit){
   const wanted=expectedUnit.replace(/\s+/g,'').toLowerCase(),got=u.toLowerCase();
   if(got!==wanted&&!(got==='db'&&wanted.startsWith('db')))return NaN;
  }
  s=s.slice(0,suffix.index).trim();
 }
 s=s.replace(/([×·*]\s*10)([⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+)/g,(_,a,b)=>a+'^'+[...b].map(c=>supers[c]).join('')).replace(/\s+/g,'');
 s=s.replace(/(?:×|·|\*)10\^?\(?([+-]?\d+)\)?$/i,'e$1');
 if(s.includes(',')){
  if(s.includes('.')&&!/^[+-]?[1-9]\d{0,2}(?:\.\d{3})+,\d+(?:e[+-]?\d+)?$/i.test(s))return NaN;
  s=s.replace(/\./g,'').replace(',','.');
 }else if(!/e/i.test(s)&&/^[+-]?[1-9]\d{0,2}(?:\.\d{3})+$/.test(s)){
  s=s.replace(/\./g,'');
 }
 if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i.test(s))return NaN;
 const n=Number(s)*scale;return Number.isFinite(n)?n:NaN;
}
export function checkAnswer(a,raw){
 if(a.kind==='choice'){const ok=raw===a.exact;return {ok,feedback:ok?'Correcto.':'Revisa el fenómeno descrito y compara las opciones.'};}
 const n=parseAnswer(a.kind==='count'&&typeof raw==='string'?raw.trim().replace(/\s*fuentes?$/i,''):raw,a.unit);if(!Number.isFinite(n))return {ok:false,feedback:'Introduce un número válido. Puedes usar coma decimal o notación científica.'};
 if(a.kind==='count'){const ok=Number.isInteger(n)&&n===a.exact;return {ok,feedback:ok?'Correcto.':'El número de fuentes debe ser un entero. Despeja N en la fórmula.'};}
 const refs=[a.exact,a.shown,parseAnswer(display(a),a.unit),...(a.alternatives||[])].filter(Number.isFinite);
 const close=(x,y)=>a.kind==='db'?Math.abs(x-y)<=.050000001:Math.abs(x-y)<=Math.max(Math.abs(y)*.01,1e-12);
 let ok=refs.some(v=>close(n,v));if(!ok&&a.kind==='linear'&&n!==0)for(let k=2;k<=6;k++)if(n===Number(a.exact.toPrecision(k))){ok=true;break;}
 if(a.kind==='linear'&&a.exact>0&&n<=0)ok=false;
 if(ok)return {ok:true,feedback:'Correcto.'};const m=(a.wrong||[]).find(w=>close(n,w.value));if(m)return {ok:false,feedback:m.feedback};
 if(a.kind==='db'&&Math.abs(n-a.exact)>=40)return {ok:false,feedback:'El valor está muy lejos del nivel esperado. Comprueba que has aplicado el logaritmo decimal y que has introducido decibelios, no vatios, pascales ni otra magnitud lineal.'};
 return {ok:false,feedback:'Revisa la fórmula, las unidades y los pasos del cálculo.'};
}
export function checkExercise(exercise,answers){const fields=exercise.fields.map(a=>({id:a.id,...checkAnswer(a,answers?.[a.id])}));return {ok:fields.every(a=>a.ok),fields};}
