/* Sound Lab · Teatro · ilustración original en sección longitudinal.
   El motor es la única fuente de tiempos y geometría. */
(function(){
'use strict';
const E={};
const W=960,H=288,L=44,R=916,Y=111;
const x=m=>L+(m-E.caso.escala.x0)/(E.caso.escala.x1-E.caso.escala.x0)*(R-L);
const inv=p=>E.caso.escala.x0+(p-L)/(R-L)*(E.caso.escala.x1-E.caso.escala.x0);
const seat=(p,y)=>`<g transform="translate(${p} ${y})" stroke="#9c7772" stroke-width="2"><path d="M-9 -28 Q-15 -28 -14 -21 L-10 -7 H9 V0 H-15 L-20 -27" fill="#624746"/><path d="M-5 0 V10 M7 0 V10" stroke="#76818b"/><path d="M-12 -7 H11" stroke="#b48b82"/></g>`;
E.montar=(el,caso)=>{
 E.desmontar();E.el=el;E.caso=caso;
 el.innerHTML=`<div class="rt-theatre"><svg viewBox="0 0 960 288" role="img" aria-label="Sección longitudinal del teatro; fuentes y receptor sobre un eje horizontal">
 <defs><linearGradient id="rtWall" x2="0" y2="1"><stop stop-color="#303d48"/><stop offset="1" stop-color="#1b2630"/></linearGradient><linearGradient id="rtCurtain"><stop stop-color="#49282e"/><stop offset=".5" stop-color="#84505a"/><stop offset="1" stop-color="#48282f"/></linearGradient><pattern id="rtGrille" width="3" height="3" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".65" fill="#77828c"/></pattern></defs>
 <rect width="960" height="288" fill="#141d25"/><path d="M18 204V26H242V44H936V204Z" fill="url(#rtWall)" stroke="#65717a" stroke-width="2"/>
 <path d="M24 28H235V39H24Z M243 45H932V53H243Z" fill="#52606b"/>
 <path d="M32 43H218M32 51H218M40 43V58M90 43V58M140 43V58M190 43V58" stroke="#89939a" stroke-width="2"/>
 <path d="M32 56H84V180H32Z" fill="url(#rtCurtain)"/>${[38,48,58,68,78].map(p=>`<path d="M${p} 57Q${p-5} 120 ${p} 179" stroke="#ad7079" opacity=".42" fill="none"/>`).join('')}
 <path d="M228 39H242V183H228Z" fill="#657079"/><path d="M24 182H250V199H24Z" fill="#8a7561"/><path d="M24 185H250" stroke="#c0a183" stroke-width="2"/>
 <path d="M250 199H282V216H332V203H430V198H530V193H630V188H730V183H830V178H936V224H250Z" fill="#3e4b56" stroke="#84909a" stroke-width="1.5"/>
 ${Array.from({length:14},(_,i)=>seat(346+i*42,190-Math.floor(i/2)*4)).join('')}
 <path d="M24 224H936" stroke="#697782"/><path d="M${L} ${Y}H${R}" stroke="#82929e" stroke-dasharray="4 7" opacity=".55"/>
 <g fill="#b9c5cd" font-size="12" font-family="system-ui" letter-spacing="2"><text x="34" y="19">ESCENARIO</text><text x="330" y="36">PATIO DE BUTACAS</text></g>
 <g id="rtActors"></g><g id="rtCotas"></g>
 </svg><canvas class="rt-wave" aria-hidden="true"></canvas></div><p class="rt-scene-note"></p>`;
 E.svg=el.querySelector('svg');E.cv=el.querySelector('canvas');E.actors=el.querySelector('#rtActors');E.cotas=el.querySelector('#rtCotas');
 const px=e=>(e.clientX-E.svg.getBoundingClientRect().left)*W/E.svg.getBoundingClientRect().width;
 E.down=e=>{if(!E.s||!RT.ayudas().datosVisibles||Math.abs(px(e)-x(E.m.receptor.x))>32)return;E.drag=true;E.svg.setPointerCapture(e.pointerId)};
 E.move=e=>{if(E.drag)RT.set('pos.espectador',Math.round(inv(px(e))*10)/10)};
 E.up=()=>{E.drag=false};E.svg.addEventListener('pointerdown',E.down);E.svg.addEventListener('pointermove',E.move);E.svg.addEventListener('pointerup',E.up);E.svg.addEventListener('pointercancel',E.up);
 E.resize=()=>{if(E.m)E.animar(E.t,E.m,E.s)};window.addEventListener('resize',E.resize);
};
E.actualizar=(m,s)=>{if(!E.svg)return;E.m=m;E.s=s;const [a,b]=m.fuentes,p=x(a.x),q=x(b.x),v=x(m.receptor.x),show=RT.ayudas().datosVisibles;
 const label=(xx,txt,col,yy)=>`<g><rect x="${Math.max(4,Math.min(W-126,xx-61))}" y="${yy-15}" width="122" height="22" rx="4" fill="#111a22" stroke="${col}" stroke-opacity=".5"/><text x="${Math.max(65,Math.min(W-65,xx))}" y="${yy}" fill="${col}" font-size="12" font-weight="700" text-anchor="middle">${txt}</text></g>`;
 E.actors.innerHTML=`<g transform="translate(${p} ${Y})"><circle cx="0" cy="-7" r="10" fill="#c6a78e"/><path d="M-9 -12Q-5 -24 7 -14" stroke="#403632" stroke-width="5"/><path d="M-12 8Q0 1 12 8L10 36H-10Z" fill="#657887" stroke="#a2b3bf"/><path d="M-8 36L-11 65M7 36L12 65" stroke="#8895a0" stroke-width="8" stroke-linecap="round"/><path d="M-10 13L-20 27M11 13L23 21" stroke="#778895" stroke-width="6" stroke-linecap="round"/><path d="M-2 -8H8L12 0" fill="none" stroke="#343e45" stroke-width="2"/><circle cx="12" cy="0" r="3" fill="${a.color}"/></g>
 <g transform="translate(${q} ${Y})"><path d="M0 -42V-62" stroke="#8796a2" stroke-width="3"/><rect x="-15" y="-25" width="30" height="50" rx="4" fill="#10171e" stroke="#82919c" stroke-width="2"/><rect x="-11" y="-21" width="22" height="42" rx="2" fill="url(#rtGrille)"/><circle cx="0" cy="8" r="8" fill="none" stroke="#8995a0"/><path d="M-11 22H11" stroke="${b.color}" stroke-width="3"/></g>
 <g transform="translate(${v} ${Y})"><circle cy="-7" r="10" fill="#c3a78f"/><path d="M-9 -12Q-4 -23 7 -15" stroke="#48413f" stroke-width="5"/><path d="M-10 8L8 9L12 36H-12Z" fill="#81909c" stroke="#bdc8cf"/><path d="M-4 36H20L26 56" stroke="#6b8190" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M-15 12V43H23M-11 43V63M19 43V63" stroke="#ba8c80" stroke-width="5" fill="none"/><circle r="4" fill="#f3e8cd" stroke="#111a22"/></g>
 ${label(p,'Voz del actor',a.color,78)}${label(q,'Refuerzo',b.color,78)}${label(v,'Espectador','#e5e8e9',49)}`;
 E.cotas.innerHTML=show?m.fuentes.map((f,i)=>{const a=x(f.x),b=x(m.receptor.x),y=242+i*23;return `<g stroke="${f.color}" fill="${f.color}" stroke-opacity=".8"><path d="M${a} ${y-5}v10 M${a} ${y}H${b} M${b} ${y-5}v10" fill="none"/><rect x="${(a+b)/2-36}" y="${y-9}" width="72" height="17" rx="3" fill="#141d25" stroke="none"/><text x="${(a+b)/2}" y="${y+4}" text-anchor="middle" font-size="12" font-family="monospace" stroke="none">${RT.F(f.distancia,2)} m</text></g>`}).join(''):'';
 E.el.querySelector('.rt-scene-note').textContent=show?'Modelo longitudinal · arrastra al espectador para variar la distancia.':'Modelo longitudinal · mide las llegadas con el analizador.';
};
E.animar=(t,m,s)=>{if(!E.cv)return;E.t=t;if(E.m!==m&&(!E.m||JSON.stringify(E.m)!==JSON.stringify(m)))E.actualizar(m,s);const cv=E.cv,d=devicePixelRatio||1,w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}const c=cv.getContext('2d');c.setTransform(cv.width/W,0,0,cv.height/H,0,0);c.clearRect(0,0,W,H);if(t==null)return;
 c.save();c.beginPath();c.rect(L,55,R-L,145);c.clip();m.fuentes.forEach(f=>{if(t<f.emision)return;const duration=f.llegada-f.emision,progress=duration>0?(t-f.emision)/duration:1,dist=Math.abs(x(m.receptor.x)-x(f.x)),r=dist*progress;if(r>0){c.strokeStyle=f.color;c.lineWidth=2.8;c.globalAlpha=.8;c.beginPath();c.arc(x(f.x),Y,r,0,Math.PI*2);c.stroke();c.globalAlpha=.25;c.lineWidth=7;c.stroke()}if(t>=f.llegada&&t-f.llegada<Math.max(2,f.llegada*.12)){c.globalAlpha=.95;c.strokeStyle=f.color;c.lineWidth=3;c.beginPath();c.arc(x(m.receptor.x),Y,13+(t-f.llegada)*.5,0,Math.PI*2);c.stroke()}});c.restore();
};
E.desmontar=()=>{if(E.resize)window.removeEventListener('resize',E.resize);if(E.el)E.el.innerHTML='';E.el=E.svg=E.cv=E.m=E.s=null;E.drag=false;E.t=null};
window.Escena=E;
})();