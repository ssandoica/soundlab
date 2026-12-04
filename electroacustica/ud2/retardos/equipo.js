/* SoundLab · UD2 · Retardos (rediseño) · INSTRUMENTACIÓN · analizador de llegadas y DSP de rack.
   Contrato: Analizador.montar(el, ayudas) · actualizar(modelo, estado, t_ms|null) · desmontar()
             Dsp.montar(el, {entrada, salida}) · actualizar(estado) · desmontar()
   Solo leen el modelo y cambian el estado con RT.set(). */
(function(){
'use strict';
const F=RT.F;
// ---------- analizador ----------
const A={el:null,cv:null,ay:null,v0:0,v1:null,drag:null};
const geo=(w,h)=>{const L=w<520?70:124,R=w-12,v0=A.v0,v1=A.v1;return {L,R,v0,v1,T:t=>L+(t-v0)/(v1-v0)*(R-L),inv:px=>v0+(px-L)/(R-L)*(v1-v0)}};
A.montar=(el,ay)=>{A.el=el;A.ay=ay;A.v0=0;A.v1=null;
 el.innerHTML=`<div class="rt-ana"><div class="rt-ana-cab"><b>Analizador de llegadas <small class="rt-instrument-tag">TIME / IMPULSE</small></b><span class="rt-dt" id="rtDt">Δt = —</span><span class="rt-zoom"><button data-z="out" aria-label="Alejar">−</button><button data-z="in" aria-label="Ampliar">+</button><button data-z="all">Ver todo</button></span></div><canvas class="rt-cv" aria-label="Analizador: llegadas al espectador con cursores A y B"></canvas><p class="rt-ana-pie" id="rtAnaPie"></p></div>`;
 A.cv=el.querySelector('canvas');
 el.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{const s=RT.state,full=A._full,[a,c]=[A.v0,A.v1],ctr=s.cursores.a!=null&&s.cursores.b!=null?(s.cursores.a+s.cursores.b)/2:(a+c)/2;
  if(b.dataset.z==='all'){A.v0=0;A.v1=full}else{const sp=(c-a)*(b.dataset.z==='in'?.4:2.5);if(sp>=full){A.v0=0;A.v1=full}else{const n=Math.max(sp,.05);A.v0=Math.max(0,ctr-n/2);A.v1=A.v0+n}}A._pintar(null)});
 const px=e=>e.clientX-A.cv.getBoundingClientRect().left;
 const snap=v=>{if(!A.ay.imanCursores||!RT.state.hecho.escuchado)return v;const g=geo(A.cv.clientWidth,1);let best=v,bd=10;RT.modelo().fuentes.forEach(f=>{const d=Math.abs(g.T(f.llegada)-g.T(v));if(d<bd){bd=d;best=f.llegada}});return best};
 A.cv.addEventListener('pointerdown',e=>{const g=geo(A.cv.clientWidth,1),x=px(e);if(x<g.L-4)return;const s=RT.state.cursores;
  const da=s.a==null?1e9:Math.abs(g.T(s.a)-x),db=s.b==null?1e9:Math.abs(g.T(s.b)-x);A.drag=Math.min(da,db)<=20?(da<=db?'a':'b'):(s.a==null?'a':s.b==null?'b':(da<=db?'a':'b'));
  RT.set('cursores.'+A.drag,snap(g.inv(x)));A.cv.setPointerCapture(e.pointerId)});
 A.cv.addEventListener('pointermove',e=>{if(!A.drag)return;const g=geo(A.cv.clientWidth,1);RT.set('cursores.'+A.drag,snap(Math.min(g.v1,Math.max(g.v0,g.inv(px(e))))))});
 A.cv.addEventListener('pointerup',()=>{A.drag=null});A.cv.addEventListener('pointercancel',()=>{A.drag=null});A.resize=()=>A._m&&A._pintar(null);window.addEventListener('resize',A.resize)};
A.desmontar=()=>{if(A.resize)window.removeEventListener('resize',A.resize);A.drag=null;if(A.el)A.el.innerHTML='';A.el=A.cv=null};
A.actualizar=(m,s,t)=>{A._m=m;A._s=s;A._full=Math.max(...m.fuentes.map(f=>f.llegada),5)*1.15;if(A.v1==null)A.v1=A._full;A._pintar(t)};
A._pintar=t=>{if(!A.cv)return;const m=A._m,s=A._s,cv=A.cv,r=window.devicePixelRatio||1,w=Math.max(280,cv.clientWidth|0),h=184;
 if(cv.width!==Math.round(w*r)){cv.width=Math.round(w*r);cv.height=Math.round(h*r);cv.style.height=h+'px'}const x=cv.getContext('2d');x.setTransform(r,0,0,r,0,0);
 const g=geo(w,h),lanes=[42,91,140];const bg=x.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#111d26');bg.addColorStop(1,'#080e15');x.fillStyle=bg;x.fillRect(0,0,w,h);
 const span=g.v1-g.v0,st=[.01,.02,.05,.1,.2,.5,1,2,5,10,20,50,100].find(v=>v>=span/8)||100;x.font='600 9.5px monospace';x.textAlign='center';
 for(let v=Math.ceil(g.v0/st)*st;v<=g.v1+1e-9;v+=st){const p=g.T(v);x.strokeStyle='#263946';x.beginPath();x.moveTo(p,14);x.lineTo(p,h-16);x.stroke();x.fillStyle='#91a5b2';x.fillText(F(v,st<.1?2:st<1?1:0),p,h-4)}
 lanes.forEach((y,i)=>{x.fillStyle=i%2?'#ffffff03':'#ffffff06';x.fillRect(g.L,y-23,g.R-g.L,44)});const ver=s.hecho.escuchado,et=A.ay.etiquetasSenales;
 const names=[...m.fuentes.map(f=>et?(A.cv.clientWidth<520?f.corta[0].toUpperCase()+f.corta.slice(1):f.etiqueta):'Señal'),'En el '+m.receptor.etiqueta.toLowerCase()];
 x.save();x.beginPath();x.rect(g.L,0,g.R-g.L,h);x.clip();
 const pico=(t0,y,col,al)=>{x.globalAlpha=al;x.strokeStyle=col;x.lineWidth=2.2;x.beginPath();const p=g.T(t0);x.moveTo(p-5,y+8);x.lineTo(p-1,y+8);x.lineTo(p,y-16);x.lineTo(p+1,y+8);x.lineTo(p+5,y+8);x.stroke();x.globalAlpha=1};
 m.fuentes.forEach((f,i)=>{const y=lanes[i];x.strokeStyle='#455461';x.beginPath();x.moveTo(g.L,y+8);x.lineTo(g.R,y+8);x.stroke();if(!ver)return;
  if(f.dsp&&f.emision>0){x.fillStyle=f.color;x.beginPath();x.moveTo(g.T(f.emision),y-4);x.lineTo(g.T(f.emision)+5,y+5);x.lineTo(g.T(f.emision)-5,y+5);x.fill();x.setLineDash([3,3]);x.strokeStyle=f.color;x.beginPath();x.moveTo(g.T(0),y+8);x.lineTo(g.T(f.emision),y+8);x.stroke();x.setLineDash([])}
  pico(f.llegada,y,f.color,t==null||t>=f.llegada?1:.25)});
 const yb=lanes[2];x.strokeStyle='#385c53';x.beginPath();x.moveTo(g.L,yb+8);x.lineTo(g.R,yb+8);x.stroke();
 if(ver){const same=Math.abs(m.desajuste)<.05;if(same)pico(m.fuentes[0].llegada,yb,'#5dff9a',1);else m.fuentes.forEach(f=>pico(f.llegada,yb,et?f.color:'#cfd8de',t==null||t>=f.llegada?1:.25))}
 if(t!=null){x.strokeStyle='#e9f6ff66';x.beginPath();x.moveTo(g.T(t),14);x.lineTo(g.T(t),h-16);x.stroke()}
 [['A','a','#e9f6ff'],['B','b','#ffd166']].forEach(([n,k,col])=>{const v=s.cursores[k];if(v==null)return;const p=g.T(v);x.strokeStyle=col;x.setLineDash([5,3]);x.beginPath();x.moveTo(p,16);x.lineTo(p,h-16);x.stroke();x.setLineDash([]);x.fillStyle=col;x.fillRect(p-9,1,18,14);x.fillStyle='#0a0f14';x.font='800 10px monospace';x.fillText(n,p,12)});
 x.restore();x.font='700 10.5px system-ui';x.textAlign='right';names.forEach((n,i)=>{x.fillStyle=i<2&&et?m.fuentes[i].color:i===2?'#5dff9a':'#aab6bf';x.fillText(n,g.L-8,lanes[i]+6)});
 const a=s.cursores.a,b=s.cursores.b,dt=A.el&&A.el.querySelector('#rtDt');if(dt)dt.textContent=a!=null&&b!=null?'Δt = B − A = '+F(b-a,2)+' ms = '+F((b-a)/1000,5)+' s':'Δt = —';
 const pie=A.el&&A.el.querySelector('#rtAnaPie');if(pie)pie.textContent=!ver?'Pulsa «Escuchar» para registrar las llegadas.':(a==null||b==null)?'Toca el analizador para colocar A y B'+(A.ay.imanCursores?' (se pegan a las llegadas).':'.'):'Escala: '+F(st,st<.1?2:st<1?1:0)+' ms por división.'};
// ---------- DSP ----------
const D={el:null};
D.montar=(el,io)=>{D.desmontar();D.el=el;el.innerHTML=`<div class="rt-dsp"><div class="rt-rack-ear"></div><div class="rt-dsp-id"><b>SOUND LAB</b><span>RT-1 · DIGITAL DELAY</span><small>${RT.esc(io.entrada||'')} → ${RT.esc(io.salida||'')}</small></div>
<div class="rt-lcd"><span class="rt-lcd-l" id="rtLcdL">OUT 1 · DELAY</span><input id="rtLcd" inputmode="decimal" autocomplete="off" aria-label="Retardo en milisegundos"><span class="rt-lcd-u">ms</span></div>
<div class="rt-enc"><div class="rt-knob" role="slider" tabindex="0" aria-label="Encoder de retardo; flechas para ajuste fino, Mayús para ajuste rápido" aria-valuemin="0" aria-valuemax="999.99"><i></i></div><small>ENCODER</small><span>Arrastra · Mayús ×100</span></div>
<div class="rt-byp"><i class="rt-led" id="rtLed"></i><button id="rtByp">BYPASS</button><small id="rtDspStatus"></small></div><div class="rt-rack-ear"></div></div>`;
 const inp=el.querySelector('#rtLcd'),knob=el.querySelector('.rt-knob');
 inp.addEventListener('change',()=>{const v=RT.P(inp.value);if(isFinite(v))RT.set('dsp.retardo',v);D.actualizar(RT.state)});inp.addEventListener('blur',()=>D.actualizar(RT.state));inp.addEventListener('keydown',e=>{if(e.key==='Enter')inp.blur()});
 let drag=null;const adjust=v=>RT.set('dsp.retardo',RT.state.dsp.retardo+v);
 knob.onpointerdown=e=>{drag={y:e.clientY,t:performance.now()};knob.setPointerCapture(e.pointerId);e.preventDefault();knob.focus()};
 knob.onpointermove=e=>{if(!drag)return;const dy=drag.y-e.clientY;if(Math.abs(dy)<2)return;const now=performance.now(),fast=e.shiftKey||Math.abs(dy)/Math.max(1,now-drag.t)>.65;adjust(Math.trunc(dy/2)*(fast?1:.01));drag={y:e.clientY,t:now}};
 knob.onpointerup=knob.onpointercancel=()=>{drag=null};knob.onkeydown=e=>{if(['ArrowUp','ArrowRight','ArrowDown','ArrowLeft','PageUp','PageDown'].includes(e.key)){e.preventDefault();const sign=['ArrowUp','ArrowRight','PageUp'].includes(e.key)?1:-1;adjust(sign*(e.key.startsWith('Page')||e.shiftKey?1:.01))}};
 el.querySelector('#rtByp').onclick=()=>RT.set('dsp.bypass',!RT.state.dsp.bypass)};
D.desmontar=()=>{if(D.el)D.el.innerHTML='';D.el=null};
D.actualizar=s=>{if(!D.el)return;const inp=D.el.querySelector('#rtLcd'),byp=s.dsp.bypass;if(document.activeElement!==inp||byp)inp.value=byp?'BYPASS':F(s.dsp.retardo,2);inp.readOnly=byp;D.el.querySelector('.rt-lcd-u').hidden=byp;
 D.el.querySelector('#rtLed').className='rt-led '+(byp?'byp':'on');D.el.querySelector('#rtByp').setAttribute('aria-pressed',byp);D.el.querySelector('#rtLcdL').textContent=byp?'OUT 1 · SIN PROCESAR':'OUT 1 · DELAY';D.el.querySelector('#rtDspStatus').textContent=byp?'SIN RETARDO':'PROCESANDO';const k=D.el.querySelector('.rt-knob');k.setAttribute('aria-valuenow',s.dsp.retardo);k.setAttribute('aria-valuetext',F(s.dsp.retardo,2)+' ms');k.style.setProperty('--rt-angle',((s.dsp.retardo*12)%360)+'deg')};
window.Analizador=A;window.Dsp=D;
})();
