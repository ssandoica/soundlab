/* SoundLab · UD2 · Retardos (rediseño) · ESCENA PROVISIONAL — la sustituye GPT (SVG en alzado longitudinal).
   Solo cumple el contrato: montar(el, caso) · actualizar(modelo, estado) · animar(t_ms|null, modelo, estado) · desmontar().
   Lee el modelo; no calcula nada propio. El arrastre del espectador llama a RT.set('pos.espectador', m). */
(function(){
'use strict';
const E={el:null,cv:null,caso:null,drag:false,_m:null,_s:null};
const geo=(w,h)=>{const e=E.caso.escala,pad=26,X=m=>pad+(m-e.x0)/(e.x1-e.x0)*(w-2*pad);return {X,M:px=>e.x0+(px-pad)/(w-2*pad)*(e.x1-e.x0),ey:Math.round(h*.42),gy:h-52}};
E.montar=(el,caso)=>{E.el=el;E.caso=caso;el.innerHTML='<canvas class="rt-cv" aria-label="Escena del teatro en corte longitudinal (provisional)"></canvas>';E.cv=el.querySelector('canvas');
 const pos=e=>{const r=E.cv.getBoundingClientRect();return e.clientX-r.left};
 E._down=e=>{if(!E._s||!RT.ayudas().datosVisibles)return;const g=geo(E.cv.clientWidth,E.cv.clientHeight);if(Math.abs(pos(e)-g.X(E._s.pos.espectador))<24){E.drag=true;E.cv.setPointerCapture(e.pointerId)}};
 E._move=e=>{if(!E.drag)return;const g=geo(E.cv.clientWidth,E.cv.clientHeight);RT.set('pos.espectador',Math.round(g.M(pos(e))*10)/10)};
 E._up=()=>{E.drag=false};
 E.cv.addEventListener('pointerdown',E._down);E.cv.addEventListener('pointermove',E._move);E.cv.addEventListener('pointerup',E._up);
 E._rs=()=>E._m&&E.animar(null,E._m,E._s);window.addEventListener('resize',E._rs)};
E.desmontar=()=>{if(E._rs)window.removeEventListener('resize',E._rs);if(E.el)E.el.innerHTML='';E.el=E.cv=null};
E.actualizar=(m,s)=>{E._m=m;E._s=s};
E.animar=(t,m,s)=>{if(!E.cv)return;E._m=m;E._s=s;const cv=E.cv,r=window.devicePixelRatio||1,w=Math.max(280,cv.clientWidth|0),h=240;
 if(cv.width!==Math.round(w*r)){cv.width=Math.round(w*r);cv.height=Math.round(h*r);cv.style.height=h+'px'}const x=cv.getContext('2d');x.setTransform(r,0,0,r,0,0);x.clearRect(0,0,w,h);
 const g=geo(w,h),{X,ey,gy}=g,ay=RT.ayudas(),c=m.c,ppm=(w-52)/(E.caso.escala.x1-E.caso.escala.x0);
 x.fillStyle='#0d141b';x.fillRect(0,0,w,h);x.fillStyle='#1b2530';x.fillRect(0,gy,w,h-gy);
 // escenario y patio (bloques provisionales)
 x.fillStyle='#2c3a45';x.fillRect(X(-2),gy-14,X(1.5)-X(-2),14);x.fillStyle='#3b1d26';x.fillRect(X(-2),18,X(-1.2)-X(-2),gy-32);
 for(let k=X(4);k<X(23);k+=14){x.fillStyle='#24313c';x.fillRect(k,gy-8,9,8)}
 // frentes: salen de cada fuente en su instante de emisión
 if(t!=null)m.fuentes.forEach(f=>{const r0=(t-f.emision)/1000*c*ppm;if(r0<=0)return;x.save();x.beginPath();x.rect(0,10,w,gy-10);x.clip();x.strokeStyle=f.color;x.shadowColor=f.color;x.shadowBlur=10;x.lineWidth=2.2;x.beginPath();x.arc(X(f.x),ey,r0,0,2*Math.PI);x.stroke();x.restore()});
 const box=(px,col,lab,y0,hh)=>{x.fillStyle='#46545f';x.fillRect(px-7,y0,14,hh);x.fillStyle=col;x.fillRect(px-7,y0+hh-2,14,2);x.fillStyle='#e9f6ff';x.font='700 11px system-ui';x.textAlign='center';x.fillText(lab,px,y0-6)};
 const voz=m.fuentes[0],alt=m.fuentes[1],lleg=f=>t!=null&&t>=f.llegada&&t<=f.llegada+Math.max(voz.llegada,alt.llegada)*.08;
 box(X(voz.x),voz.color,'Actor',ey-10,gy-14-(ey-10));box(X(alt.x),alt.color,'Altavoz',ey-14,28);x.fillStyle='#6d7c87';x.fillRect(X(alt.x)-1,ey+14,2,gy-ey-14);
 const hit=lleg(voz)?voz.color:lleg(alt)?alt.color:'#e9f6ff';x.fillStyle=hit;x.beginPath();x.arc(X(m.receptor.x),ey,7,0,2*Math.PI);x.fill();x.fillRect(X(m.receptor.x)-6,ey+9,12,gy-ey-9);x.fillStyle='#e9f6ff';x.fillText('Espectador',X(m.receptor.x),ey-14);
 if(ay.datosVisibles){x.strokeStyle='#8fc4cf';x.fillStyle='#8fc4cf';x.font='600 10.5px monospace';[[voz,gy+18],[alt,gy+36]].forEach(([f,y])=>{const a=X(f.x),b=X(m.receptor.x);x.beginPath();x.moveTo(a,y);x.lineTo(b,y);x.moveTo(a,y-4);x.lineTo(a,y+4);x.moveTo(b,y-4);x.lineTo(b,y+4);x.stroke();x.fillText(RT.F(f.distancia,2)+' m',(a+b)/2,y-4)})}
 x.font='600 10px monospace';x.fillStyle='#8a99a4';x.textAlign='left';x.fillText('Escena provisional (motor). La sustituye el corte longitudinal en SVG.',8,14)};
window.Escena=E;
})();
