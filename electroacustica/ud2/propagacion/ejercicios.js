// SoundLab · UD2 · Generador de propagación y distancia crítica.
// PPTX REV10: EJ. 13–15, 31–33, 51–62, 64, 66. Sin fórmulas nuevas.
import * as F from './fisica.js';
export const LEVELS=[{id:1,label:'Básico'},{id:2,label:'Intermedio'},{id:3,label:'Avanzado'}];
const PI=3.1416;
const t2=x=>Math.trunc((x+Math.sign(x)*Number.EPSILON*Math.max(1,Math.abs(x)))*100)/100;
function small(x){if(x===0)return 0;const e=Math.floor(Math.log10(Math.abs(x)));return t2(x/10**e)*10**e;}
const fmt=(x,d=2)=>Number(x.toFixed(d)).toLocaleString('es-ES',{useGrouping:true,maximumFractionDigits:d});
function mag(x){if(x===0)return '0';const e=Math.floor(Math.log10(Math.abs(x)));return Math.abs(x)<.001?fmt(x/10**e,2)+' × 10^'+e:Number(x.toPrecision(3)).toLocaleString('es-ES',{useGrouping:true,maximumFractionDigits:12});}
const choice=(a,r)=>a[Math.min(a.length-1,Math.floor(r()*a.length))];
const rand=(a,b,r)=>a+Math.min(b-a,Math.floor(r()*(b-a+1)));
const field=(id,label,unit,exact,shown=exact,alternatives=[],wrong=[])=>({id,label,unit,kind:unit.startsWith('dB')?'db':'linear',exact,shown,alternatives,wrong});
function display(a){return a.kind==='choice'?a.shown:a.kind==='linear'?mag(a.shown):fmt(a.shown);}
function make(id,lab,level,reference,title,statement,formula,substitution,fields,why){return {id,lab,level,reference,title,statement,fields,solution:{datos:statement,formula,sustituimos:substitution,resultado:fields.map(a=>a.label+' = '+display(a)+(a.unit?' '+a.unit:'')).join(' · '),porQue:why}};}
const round1=x=>Math.round(x*10)/10;
const logT=x=>t2(Math.log10(x));
const distanceT=(c,L,d1,d2)=>t2(L-t2(c*logT(t2(d2/d1))));
const totalT=(a,b)=>t2(10*logT(10**t2(a/10)+10**t2(b/10)));
function intensity(r,level,line){
 const w=choice([.5,1,2,3,5,10,15,20,25,40],r),d=rand(2,35,r),l=rand(2,6,r),s=line?'line':'point';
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
 const a=rand(65,90,r),b=level===1?a:a-choice([2,3,5,8,10],r),n=level===1?choice([2,4,10],r):2;
 const ex=level===1?F.equalSourcesLevelDb(a,n):F.sumEnergyLevelsDb([a,b]),v=level===1?a+(n===2?3:n===4?6:10):totalT(a,b);
 return make('sum','dc',level,level===1?(n===2?60:62):61,'Suma de niveles',level===1?n+' fuentes iguales no coherentes producen '+a+' dB SPL cada una. Calcula el nivel total.':'En un punto llegan '+a+' y '+b+' dB SPL de dos contribuciones no coherentes. Calcula el nivel total.',level===1?'L = L₁ + 10 · log N':'L = 10 · log (10^(L₁/10) + 10^(L₂/10))',level===1?'L = '+a+' + 10 × log '+n:'L = 10 × log (10^('+a+' / 10) + 10^('+b+' / 10))',[field('total','Nivel total','dB SPL',ex,v,[],[{value:level===1?a*n:a+b,feedback:'No se suman los dB directamente: se suman energías.'}])],'Dos contribuciones iguales no coherentes añaden aproximadamente 3 dB.');
}
function room(r,level,concept){
 const a=rand(75,90,r),loss=choice(level===3?[6,8,10,12,16,18]:[0,6,12,18],r),rev=a-loss,d=choice(level===3?[2,3,5,6,8]:[.5,1,2,4,8],r),x=F.roomAt({directAt1mDb:a,reverberantLevelDb:rev,distanceM:d});
 if(level===1){const kind=concept||choice(['gain','treatment','directivity'],r),delta=choice([3,6,9],r),labels={gain:'Aumentamos la ganancia '+delta+' dB.',treatment:'El acondicionamiento reduce el reverberante '+delta+' dB y no cambia el directo.',directivity:'Una fuente más directiva aumenta el directo en el eje '+delta+' dB y mantiene el reverberante.'},correct=kind==='gain'?'No cambia':'Aumenta';
 return make('dc-concept','dc',1,'2.5','¿Qué ocurre con la distancia crítica?',labels[kind]+' ¿Qué sucede con la distancia crítica?','En Dc: nivel directo = nivel reverberante.',kind==='gain'?'Los dos niveles aumentan por igual.':kind==='treatment'?'El reverberante baja; el directo tarda más en igualarlo.':'El directo es mayor en el eje; tarda más en igualar al reverberante.',[{id:'effect',label:'Distancia crítica',kind:'choice',unit:'',options:['Disminuye','No cambia','Aumenta'],exact:correct,shown:correct,alternatives:[],wrong:[]}],'La distancia crítica es el punto de igualdad de ambos campos.');}
 if(level===2)return make('dc-distance','dc',2,'2.5 + 53','Localiza la distancia crítica','A 1 m, el directo da '+a+' dB SPL. El reverberante da '+rev+' dB SPL en toda la sala ideal. Calcula la distancia crítica.','En Dc, directo = reverberante; d₂ = d₁ · 10^(ΔL / 20)','ΔL = '+a+' − '+rev+' = '+loss+' dB; d₂ = 1 × 10^('+loss+' / 20)',[field('dc','Dc','m',x.criticalDistanceM,t2(10**t2(loss/20)),[2**(loss/6)])],'El directo va perdiendo nivel mientras el reverberante permanece constante en el modelo.');
 const ld=distanceT(20,a,1,d),tot=totalT(ld,rev);
 return make('dc-levels','dc',3,'2.5 + 51–52 + 61','Directo, reverberante y total','A 1 m, el directo da '+a+' dB SPL y el reverberante constante '+rev+' dB SPL. Calcula el directo y el total a '+fmt(d)+' m y la distancia crítica.','ΔL = 20 · log (d₂ / d₁); L = 10 · log (10^(L₁/10) + 10^(L₂/10)); en Dc ambos campos son iguales.','Directo = '+a+' − 20 × log ('+fmt(d)+' / 1) = '+fmt(ld)+'; total = 10 × log (10^('+fmt(ld)+' / 10) + 10^('+rev+' / 10)); Dc: d₂ = 1 × 10^('+loss+' / 20)',[field('direct','Directo','dB SPL',x.directLevelDb,ld),field('total','Nivel total','dB SPL',x.totalLevelDb,tot,[F.sumEnergyLevelsDb([ld,rev]),totalT(x.directLevelDb,rev)]),field('dc','Dc','m',x.criticalDistanceM,t2(10**t2(loss/20)),loss%6===0?[2**(loss/6)]:[])],'A '+fmt(d)+' m '+(x.directLevelDb>rev?'predomina el directo':x.directLevelDb<rev?'predomina el reverberante':'ambos niveles coinciden')+'. El total se obtiene sumando energías en esa posición. En Dc, y solo allí en este modelo, el total supera cada contribución en unos 3 dB.');
}
function subtract(r){
 const a=rand(76,95,r),b=a-choice([3,4,5,6,8,10],r),v=t2(10*logT(10**t2(a/10)-10**t2(b/10)));
 return make('subtract','dc',3,64,'Separa las contribuciones','El sonómetro marca '+a+' dB SPL con una máquina encendida y '+b+' dB SPL con ella apagada (ruido de fondo). Calcula el nivel de la máquina sola.','L₁ = 10 · log (10^(Ltotal/10) − 10^(L₂/10))','L₁ = 10 × log (10^('+a+' / 10) − 10^('+b+' / 10))',[field('source','Nivel de la máquina','dB SPL',F.subtractEnergyLevelsDb(a,b),v,[],[{value:a-b,feedback:'Restar los dB no da el nivel de la máquina; hay que restar energías.'}])],'La resta se realiza sobre energías.');
}
const banks={prop:{1:[r=>intensity(r,1,false),r=>distance(r,1,true),r=>distance(r,1,false),r=>power(r,1),r=>swl(r,1)],2:[r=>intensity(r,2,true),r=>distance(r,2,true),r=>distance(r,2,false),r=>power(r,2)],3:[inverse,r=>swl(r,3),chain,distancePower]},dc:{1:[r=>room(r,1,'gain'),r=>room(r,1,'treatment'),r=>room(r,1,'directivity'),r=>sum(r,1),r=>sum(r,1),r=>sum(r,1)],2:[r=>room(r,2),r=>sum(r,2)],3:[r=>room(r,3),subtract]}};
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
 if(a.kind==='choice'){const ok=raw===a.exact;return {ok,feedback:ok?'Correcto.':'Revisa cómo se desplazan las curvas del directo y del reverberante.'};}
 const n=parseAnswer(raw,a.unit);if(!Number.isFinite(n))return {ok:false,feedback:'Introduce un número válido. Puedes usar coma decimal o notación científica.'};
 const refs=[a.exact,a.shown,parseAnswer(display(a),a.unit),...(a.alternatives||[])].filter(Number.isFinite);
 const close=(x,y)=>a.kind==='db'?Math.abs(x-y)<=.050000001:Math.abs(x-y)<=Math.max(Math.abs(y)*.01,1e-12);
 let ok=refs.some(v=>close(n,v));if(!ok&&a.kind==='linear'&&n!==0)for(let k=2;k<=6;k++)if(n===Number(a.exact.toPrecision(k))){ok=true;break;}
 if(a.kind==='linear'&&a.exact>0&&n<=0)ok=false;
 if(ok)return {ok:true,feedback:'Correcto.'};const m=(a.wrong||[]).find(w=>close(n,w.value));if(m)return {ok:false,feedback:m.feedback};
 if(a.kind==='db'&&Math.abs(n-a.exact)>=40)return {ok:false,feedback:'El valor está muy lejos del nivel esperado. Comprueba que has aplicado el logaritmo decimal y que has introducido decibelios, no vatios, pascales ni otra magnitud lineal.'};
 return {ok:false,feedback:'Revisa la fórmula, las unidades y los pasos del cálculo.'};
}
export function checkExercise(exercise,answers){const fields=exercise.fields.map(a=>({id:a.id,...checkAnswer(a,answers?.[a.id])}));return {ok:fields.every(a=>a.ok),fields};}
