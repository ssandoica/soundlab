/* SoundLab · UD2 · Retardos (rediseño) · MOTOR — Claude
   Estado, pasos, modelo de llegadas, audio, reloj de animación, calculadora y corrector.
   Las escenas, el analizador y el DSP (escena.js, equipo.js) solo leen el estado y lo cambian con RT.set().

   Contrato con los módulos visuales (cada uno: montar, actualizar, desmontar):
     Escena.montar(el, caso) · Escena.actualizar(modelo, estado) · Escena.animar(t_ms|null, modelo, estado) · Escena.desmontar()
     Analizador.montar(el, ayudas) · Analizador.actualizar(modelo, estado, t_ms|null) · Analizador.desmontar()
     Dsp.montar(el) · Dsp.actualizar(estado) · Dsp.desmontar()
   Estado: RT.state = {caso, modo, paso, T, pos, dsp:{retardo, bypass}, cursores:{a, b}, sonando, ...}
   Cambios: RT.set('dsp.retardo', ms) · RT.set('dsp.bypass', bool) · RT.set('cursores.a', ms) · RT.set('pos.espectador', m) ...
   Avisos: RT.on('cambio'|'golpe'|'ver'|'paso'|'modo', fn) */
(function(){
'use strict';
const C=T=>331+0.6*T;
// Formato con la precisión del repaso (redondeo, coma decimal, ceros fijos)
const F=(v,d)=>(Math.round(v*10**d+(v>=0?1e-9:-1e-9))/10**d).toLocaleString('es-ES',{minimumFractionDigits:d,maximumFractionDigits:d,useGrouping:false});
const P=s=>{s=String(s).trim().replace(/\s/g,'');if(s==='')return NaN;if(s.includes(',')){if(s.includes('.')&&!/^[+-]?[1-9]\d{0,2}(?:\.\d{3})+,\d*$/.test(s))return NaN;s=s.replace(/\./g,'').replace(',','.')}else if(/^[+-]?[1-9]\d{0,2}(?:\.\d{3})+$/.test(s))s=s.replace(/\./g,'');return Number(s)};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const RT={C,F,P,esc,casos:{},state:null,caso:null,_on:{},_el:null,_raf:0,_ctx:null,_master:null,_buf:null,_reloj:null,_avisos:[]};
RT.registrar=caso=>{RT.casos[caso.id]=caso};
RT.on=(ev,fn)=>{(RT._on[ev]=RT._on[ev]||[]).push(fn);return ()=>RT.off(ev,fn)};
RT.off=(ev,fn)=>{RT._on[ev]=(RT._on[ev]||[]).filter(f=>f!==fn)};
RT.emit=(ev,d)=>{(RT._on[ev]||[]).slice().forEach(f=>{try{f(d)}catch(e){console.error(e)}})};
// ---------- estado ----------
const LIM={'dsp.retardo':[0,999.99],'pos.altavoz':[.5,22],'pos.espectador':[.5,24],'cursores.a':[0,1e4],'cursores.b':[0,1e4]};
RT.set=(ruta,v)=>{const s=RT.state;if(!s)return;const k=ruta.split('.');
 if(typeof v==='number'){if(!isFinite(v))return;const l=LIM[ruta];if(l)v=Math.min(l[1],Math.max(l[0],v));if(ruta==='dsp.retardo')v=Math.round(v*100)/100}
 let o=s;for(let i=0;i<k.length-1;i++)o=o[k[i]];if(o[k[k.length-1]]===v)return;o[k[k.length-1]]=v;
 if(ruta.startsWith('dsp.')||ruta.startsWith('pos.'))RT._tonoAplicar();
 RT._repintar();RT.emit('cambio',{ruta,v})};
RT.modelo=()=>RT.caso.modelo(RT.state);
RT.ayudas=()=>RT.caso.ayudas[RT.state.modo];
// ---------- audio ----------
RT.audio=()=>{if(!RT._ctx){const A=window.AudioContext||window.webkitAudioContext;RT._ctx=new A();RT._master=RT._ctx.createGain();RT._master.gain.value=RT.state?RT.state.vol:.3;RT._master.connect(RT._ctx.destination)}if(RT._ctx.state!=='running')RT._ctx.resume();return RT._ctx};
RT._golpeBuf=()=>{const ctx=RT._ctx;if(RT._buf&&RT._buf.sampleRate===ctx.sampleRate)return RT._buf;const sr=ctx.sampleRate,n=Math.round(sr*.16),b=ctx.createBuffer(1,n,sr),x=b.getChannelData(0);let q=12345;
 for(let i=0;i<n;i++){const t=i/sr;q=(q*1103515245+12345)&0x7fffffff;x[i]=.75*(q/0x3fffffff-1)*Math.exp(-t/.010)+.55*Math.sin(2*Math.PI*165*t)*Math.exp(-t/.045)}x[0]=0;return RT._buf=b};
// Golpe real: cada llegada se programa a su instante redondeado a muestra entera (error < 1 muestra).
RT.escuchar=()=>{const m=RT.modelo(),ctx=RT.audio(),sr=ctx.sampleRate,b=RT._golpeBuf(),s=RT.state,ll=m.fuentes.map(f=>f.llegada),mn=Math.min(...ll),t0=ctx.currentTime+.06;
 m.fuentes.forEach((f,i)=>{if(s.solo!=null&&s.solo!==f.id)return;const src=ctx.createBufferSource(),g=ctx.createGain();src.buffer=b;g.gain.value=.42;src.connect(g);g.connect(RT._master);src.start(t0+Math.round((f.llegada-mn)/1000*sr)/sr)});
 s.hecho.escuchado=true;RT._animar(1,'golpe');RT.emit('golpe',{llegadas:ll});RT._repintar()};
// Ver cómo viaja: la misma propagación, ralentizada y sin sonido.
RT.ver=()=>{const m=RT.modelo(),fin=Math.max(...m.fuentes.map(f=>f.llegada),1),k=[5,10,20,50,100,200,500,1000].reduce((a,x)=>Math.abs(Math.log(x*fin/3500))<Math.abs(Math.log(a*fin/3500))?x:a,10);
 RT.state.hecho.visto=true;RT._animar(k,'ver');RT.emit('ver',{lento:k});RT._repintar()};
RT._tonoAplicar=()=>{};
// ---------- reloj: un único tiempo para escena y analizador ----------
RT._animar=(k,tipo)=>{RT._reloj={t0:performance.now(),k,tipo,fin:Math.max(...RT.modelo().fuentes.map(f=>f.llegada),1)*1.15+(k===1?250:0)};if(!RT._raf)RT._raf=requestAnimationFrame(RT._frame)};
RT.tiempo=()=>{const r=RT._reloj;return r?(performance.now()-r.t0)/r.k:null};
RT._frame=()=>{RT._raf=0;const r=RT._reloj;if(!r||!RT._el)return;let t=RT.tiempo();if(t>r.fin){RT._reloj=null;t=null}
 const m=RT.modelo(),s=RT.state;if(window.Escena)Escena.animar(t,m,s);if(window.Analizador&&RT._herr('analizador'))Analizador.actualizar(m,s,t);RT._pintarReloj(t,r);
 if(RT._reloj)RT._raf=requestAnimationFrame(RT._frame)};
RT._pintarReloj=(t,r)=>{const e=RT._q('.rt-reloj');if(!e)return;if(t==null){e.textContent='';e.hidden=true;return}e.hidden=false;e.textContent='t = '+F(Math.max(0,t),2)+' ms'+(r&&r.k>1?' · '+r.k+' veces más lento, sin sonido':' · tiempo real')};
// ---------- calculadora y corrector (mismo criterio que los ejercicios) ----------
// apartado: {k, u, dec, f(A)}  A = valores anteriores (los del alumno si se aceptaron).
// Se acepta el exacto o el que sale con los valores ya aceptados del alumno; luego los errores típicos dan el mensaje.
RT.corregir=(apartados,vals)=>{const E=[],S=[];return apartados.map((p,j)=>{const e=p.f(E);E.push(e);const ss=p.f(S),x=vals[j],tol=p.tol;let ok=isFinite(x)&&(Math.abs(x-e)<=tol||Math.abs(x-ss)<=tol),why='';
 if(!isFinite(x))why='Escribe un número (los decimales, con coma).';
 else if(!ok){for(const [w,msg] of (p.alt?p.alt(S.slice(0,j)):[]))if(Math.abs(x-w)<=Math.max(tol,Math.abs(w)*.004)){why=msg;break}
  if(!why){const r=x/ss;if(Math.abs(r-1000)<5||Math.abs(r-.001)<.000005)why='Te sale 1.000 veces '+(r>1?'más grande':'más pequeño')+': revisa el paso entre s y ms.'}}
 S.push(ok?x:e);return {ok,why,exacto:e}})};
const DEC_TXT={'m/s':'2 decimales','ms':'2 decimales','s':'5 decimales','m':'2 decimales','°C':'2 decimales','Hz':'2 decimales','°':'2 decimales'};
RT.PRECISION='En retardos usamos la precisión del repaso: velocidad con 2 decimales, s con 5, ms con 2, distancias con 2. Por dentro no se redondea nada, y vale tu camino si redondeas así en cada paso.';
// ---------- interfaz base (provisional en composición: GPT la reorganiza con retardos.css) ----------
RT._q=sel=>RT._el&&RT._el.querySelector(sel);
RT._herr=h=>RT.caso.pasos[RT._pasoId()].herramientas.includes(h);
RT._pasoId=()=>['escucha','mide','corrige'][RT.state.paso-1];
RT.montar=(el,casoId,modo)=>{RT.desmontar();const caso=RT.casos[casoId];RT.caso=caso;RT._el=el;
 RT.state=Object.assign({caso:casoId,modo:modo||'aprender',paso:1,vol:.3,solo:null,cursores:{a:null,b:null},sonando:false,hecho:{escuchado:false,visto:false,respuesta:null,calculo:false,comprobado:false},calc:[]},caso.inicial(modo||'aprender'));
 el.innerHTML=`<section class="rt" data-caso="${caso.id}">
<header class="rt-cab"><div><span class="rt-num">${caso.num}</span><h2>${esc(caso.titulo)}</h2></div><div class="rt-modo" role="group" aria-label="Modo"><button data-modo="aprender">Aprender</button><button data-modo="reto">Reto</button></div></header>
<nav class="rt-pasos" role="tablist">${['Escucha','Mide y calcula','Corrige'].map((t,i)=>`<button role="tab" data-paso="${i+1}"><b>0${i+1}</b> · ${t}</button>`).join('')}</nav>
<div class="rt-escena"><div class="rt-escena-in" id="rtEscena"></div><span class="rt-reloj" hidden></span></div>
<div class="rt-acc"><button class="rt-btn" data-acc="ver">◉ Ver cómo viaja</button><button class="rt-btn rt-btn-pri" data-acc="escuchar">▶ Escuchar</button><div class="rt-solo" role="group" aria-label="Qué escuchar"></div><label class="rt-vol">Vol <input type="range" min="0" max="100" value="30" aria-label="Volumen"></label></div>
<div class="rt-panel" id="rtPanel"></div>
</section>`;
 el.querySelectorAll('[data-modo]').forEach(b=>b.onclick=()=>RT.montar(el,casoId,b.dataset.modo));
 el.querySelectorAll('[data-paso]').forEach(b=>b.onclick=()=>RT.irPaso(+b.dataset.paso));
 el.querySelector('[data-acc=ver]').onclick=RT.ver;el.querySelector('[data-acc=escuchar]').onclick=RT.escuchar;
 el.querySelector('.rt-vol input').oninput=e=>{RT.state.vol=e.target.value/100;if(RT._master)RT._master.gain.setTargetAtTime(RT.state.vol,RT._ctx.currentTime,.02)};
 if(window.Escena)Escena.montar(el.querySelector('#rtEscena'),caso);
 RT.irPaso(1)};
RT.desmontar=()=>{if(RT._raf)cancelAnimationFrame(RT._raf);RT._raf=0;RT._reloj=null;['Escena','Analizador','Dsp'].forEach(n=>{try{window[n]&&window[n].desmontar()}catch(e){}});RT._on={};if(RT._el)RT._el.innerHTML='';RT._el=null};
RT.irPaso=n=>{const s=RT.state;s.paso=n;['Analizador','Dsp'].forEach(x=>{try{window[x]&&window[x].desmontar()}catch(e){}});RT._pintarPanel();RT._repintar();RT.emit('paso',n)};
RT._pintarPanel=()=>{const s=RT.state,caso=RT.caso,id=RT._pasoId(),p=caso.pasos[id],ay=RT.ayudas(),pan=RT._q('#rtPanel');
 let h=`<div class="rt-que"><h3>${esc(p.titulo)}</h3><p>${p.texto(s,ay)}</p></div>`;
 if(id==='escucha'&&p.pregunta){const q=p.pregunta;h+=`<div class="rt-preg"><span>${esc(q.k)}</span>${q.o.map((o,i)=>`<button class="rt-chip" data-r="${i}" aria-pressed="${s.hecho.respuesta===i}">${esc(o)}</button>`).join('')}<p class="rt-msg" id="rtResp"></p></div>`}
 if(p.herramientas.includes('analizador'))h+=`<div class="rt-herr" id="rtAna"></div>`;
 if(p.herramientas.includes('calculadora'))h+=`<div class="rt-calc" id="rtCalc"></div>`;
 if(p.herramientas.includes('dsp'))h+=`<div class="rt-herr" id="rtDsp"></div><div class="rt-comp"><button class="rt-btn rt-btn-pri" data-acc="comprobar">Comprobar</button><p class="rt-msg" id="rtFin" aria-live="polite"></p></div>`;
 const sig=s.paso<3?`<button class="rt-sig" data-paso-sig="${s.paso+1}">Siguiente: ${['','mide y calcula','corrige y comprueba'][s.paso]} →</button>`:'';
 pan.innerHTML=h+sig;
 const sg=pan.querySelector('[data-paso-sig]');if(sg)sg.onclick=()=>RT.irPaso(+sg.dataset.pasoSig);
 pan.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{const q=p.pregunta,i=+b.dataset.r;s.hecho.respuesta=i;pan.querySelectorAll('[data-r]').forEach(x=>x.setAttribute('aria-pressed',x===b));const ok=i===q.a(s);const e=pan.querySelector('#rtResp');e.className='rt-msg '+(ok?'ok':'bad');e.textContent=(ok?q.bien:q.mal)(s,RT.modelo())});
 if(p.herramientas.includes('analizador')&&window.Analizador){Analizador.montar(pan.querySelector('#rtAna'),ay);Analizador.actualizar(RT.modelo(),s,null)}
 if(p.herramientas.includes('calculadora'))RT._pintarCalc(pan.querySelector('#rtCalc'));
 if(p.herramientas.includes('dsp')&&window.Dsp){Dsp.montar(pan.querySelector('#rtDsp'),caso.dsp||{});Dsp.actualizar(s)}
 const cb=pan.querySelector('[data-acc=comprobar]');if(cb)cb.onclick=()=>{const r=p.comprobar(s,RT.modelo());s.hecho.comprobado=r.ok;const e=pan.querySelector('#rtFin');e.className='rt-msg '+(r.ok?'ok':'bad');e.textContent=(r.ok?'✓ ':'')+r.m;RT._repintar()}};
RT._pintarCalc=el=>{const s=RT.state,ay=RT.ayudas(),c=RT.caso.pasos.mide.calculo(s,ay);RT._calc=c;
 el.innerHTML=`<h4>Calcula</h4>${ay.pistas?`<dl class="rt-datos">${c.datos.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl><p class="rt-form"><b>Fórmula</b> ${esc(c.formula)}</p>`:`<p class="rt-form">${esc(c.enunciadoReto||'')}</p>`}
<p class="rt-prec">${RT.PRECISION}</p>
<div class="rt-campos">${c.apartados.map((p,j)=>`<label>${esc(p.k)} <small>(${p.u} · ${DEC_TXT[p.u]||''})</small><input inputmode="decimal" autocomplete="off" id="rtC${j}" value="${s.calc[j]!=null?esc(s.calc[j]):''}"></label>`).join('')}</div>
<div class="rt-fila"><button class="rt-btn rt-btn-pri" data-acc="calc">Comprobar el cálculo</button>${ay.pistas?'<button class="rt-btn" data-acc="sol">Ver la resolución</button>':''}</div><div class="rt-msg" id="rtCalcMsg"></div>`;
 c.apartados.forEach((p,j)=>{const i=el.querySelector('#rtC'+j);i.oninput=()=>{s.calc[j]=i.value}});
 el.querySelector('[data-acc=calc]').onclick=()=>{const vals=c.apartados.map((p,j)=>P(el.querySelector('#rtC'+j).value)),r=RT.corregir(c.apartados,vals);r.forEach((x,j)=>el.querySelector('#rtC'+j).className=x.ok?'ok':'bad');
  const msg=el.querySelector('#rtCalcMsg'),bad=r.filter(x=>!x.ok);s.hecho.calculo=!bad.length;
  msg.className='rt-msg '+(bad.length?'bad':'ok');msg.innerHTML=bad.length?'<ul>'+r.map((x,j)=>x.ok?'':`<li><b>${esc(c.apartados[j].k)}:</b> ${esc(x.why||'revisa este apartado.')}</li>`).join('')+'</ul>':esc(c.bien(vals));RT._repintar()};
 const so=el.querySelector('[data-acc=sol]');if(so)so.onclick=()=>{el.querySelector('#rtCalcMsg').className='rt-msg';el.querySelector('#rtCalcMsg').innerHTML='<div class="rt-sol">'+c.solucion.map(([h,t])=>`<div><b>${esc(h)}</b><span>${esc(t).replace(/\n/g,'<br>')}</span></div>`).join('')+'</div>'}};
RT._repintar=()=>{if(!RT._el)return;const s=RT.state,m=RT.modelo();
 RT._el.querySelectorAll('[data-modo]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.modo===s.modo));
 RT._el.querySelectorAll('[data-paso]').forEach(b=>{const n=+b.dataset.paso;b.setAttribute('aria-selected',n===s.paso);b.classList.toggle('hecho',RT.caso.pasoHecho(n,s))});
 const so=RT._q('.rt-solo');if(so){so.innerHTML=[['','Los dos'],...m.fuentes.map(f=>[f.id,'Solo '+f.corta])].map(([id,t])=>`<button data-solo="${id}" aria-pressed="${(s.solo||'')===id}">${esc(t)}</button>`).join('');so.querySelectorAll('button').forEach(b=>b.onclick=()=>{s.solo=b.dataset.solo||null;RT._repintar()})}
 if(window.Escena)Escena.actualizar(m,s);if(!RT._reloj){if(window.Escena)Escena.animar(null,m,s);if(window.Analizador&&RT._q('#rtAna'))Analizador.actualizar(m,s,null)}
 if(window.Dsp&&RT._q('#rtDsp'))Dsp.actualizar(s)};
window.RT=RT;
})();
