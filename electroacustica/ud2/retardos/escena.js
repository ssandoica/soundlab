/* Sound Lab · Teatro · ilustración original en sección longitudinal.
   El motor es la única fuente de tiempos y geometría. */
(function(){
'use strict';
const E={};
const W=960,H=288,L=44,R=916,Y=111;
const x=m=>L+(m-E.caso.escala.x0)/(E.caso.escala.x1-E.caso.escala.x0)*(R-L);
const inv=p=>E.caso.escala.x0+(p-L)/(R-L)*(E.caso.escala.x1-E.caso.escala.x0);
const seat=(p,y)=>`<g transform="translate(${p} ${y}) scale(-1 1)"><ellipse cx="0" cy="12" rx="20" ry="3" fill="#10151b" opacity=".6"/><path d="M-9 0V10H-15M12 0V10H18" stroke="#66747c" stroke-width="2.8" fill="none"/><path d="M-17 -33Q-16 -38 -8 -37Q-4 -36 -3 -31L1 -8H15Q20 -8 19 -3L17 2H-9Q-14 1 -15 -5Z" fill="url(#rtSeat)" stroke="#be8a82" stroke-width=".8"/><path d="M-13 -32L-8 -7Q-7 -4 -3 -4H15" stroke="#dcada1" stroke-opacity=".5" fill="none"/><path d="M-10 -1H18M-9 -16H11Q15 -16 15 -13H-8" stroke="#302a2d" stroke-width="3" stroke-linecap="round"/><path d="M8 -13V1" stroke="#7d7775" stroke-width="1.8"/></g>`;
E.montar=(el,caso)=>{
 E.desmontar();E.el=el;E.caso=caso;
 el.innerHTML=`<div class="rt-theatre"><svg viewBox="0 0 960 288" role="img" aria-label="Sección longitudinal del teatro; fuentes y receptor sobre un eje horizontal">
 <defs>
 <linearGradient id="rtWall" x2="0" y2="1"><stop stop-color="#39434b"/><stop offset=".52" stop-color="#252e36"/><stop offset="1" stop-color="#181f27"/></linearGradient>
 <linearGradient id="rtStage" x2="0" y2="1"><stop stop-color="#382f31"/><stop offset="1" stop-color="#14191f"/></linearGradient>
 <linearGradient id="rtCurtain"><stop stop-color="#35202a"/><stop offset=".18" stop-color="#a55b65"/><stop offset=".42" stop-color="#663541"/><stop offset=".72" stop-color="#a25e67"/><stop offset="1" stop-color="#39222b"/></linearGradient>
 <linearGradient id="rtSeat" x2="0" y2="1"><stop stop-color="#a16b68"/><stop offset=".45" stop-color="#754745"/><stop offset="1" stop-color="#483136"/></linearGradient>
 <linearGradient id="rtWood" x2="0" y2="1"><stop stop-color="#ad8c68"/><stop offset=".2" stop-color="#846b55"/><stop offset="1" stop-color="#4c4039"/></linearGradient>
 <linearGradient id="rtMetal"><stop stop-color="#4c5862"/><stop offset=".3" stop-color="#252e36"/><stop offset="1" stop-color="#111820"/></linearGradient>
 <linearGradient id="rtCloth"><stop stop-color="#536773"/><stop offset=".45" stop-color="#91a2ae"/><stop offset="1" stop-color="#394a58"/></linearGradient>
 <radialGradient id="rtSpot"><stop stop-color="#ffe3ad" stop-opacity=".2"/><stop offset="1" stop-color="#ffe3ad" stop-opacity="0"/></radialGradient>
 <pattern id="rtGrille" width="3" height="3" patternUnits="userSpaceOnUse"><rect width="3" height="3" fill="#151d24"/><circle cx="1" cy="1" r=".7" fill="#68747d"/></pattern>
 <pattern id="rtPanels" width="36" height="44" patternUnits="userSpaceOnUse"><rect width="36" height="44" fill="#303941"/><path d="M35 0V44M0 43H36" stroke="#171e25"/><path d="M2 4H33" stroke="#525b60" opacity=".32"/></pattern>
 </defs>
 <rect width="960" height="288" fill="#151c23"/>
 <path d="M18 224V27H245V44H936V224Z" fill="url(#rtWall)" stroke="#69747d" stroke-width="1.5"/>
 <path d="M25 35H240V182H25Z" fill="url(#rtStage)"/>
 <path d="M253 57H928V171H253Z" fill="url(#rtPanels)" opacity=".55"/>
 <path d="M18 27H245V44H936V53H238V36H18Z" fill="#515b63" stroke="#75808a"/>
 <path d="M26 40H227M26 49H227" stroke="#737d83" stroke-width="2"/>
 ${Array.from({length:10},(_,i)=>`<path d="M${28+i*20} 40l18 9 2 -9" fill="none" stroke="#4a545c" stroke-width="1.4"/>`).join('')}
 ${[62,151,208].map(p=>`<g transform="translate(${p} 50)"><path d="M0 -7V0" stroke="#9aa5ac"/><path d="M-6 0H7L10 9H-10Z" fill="#202830" stroke="#73818b"/><path d="M-8 9H8" stroke="#e6c6a1" stroke-width="2"/><path d="M-6 11L-42 130H45L6 11Z" fill="#e6c6a1" opacity=".045"/></g>`).join('')}
 <ellipse cx="122" cy="143" rx="111" ry="63" fill="url(#rtSpot)"/>
 <path d="M30 55H81L78 182Q51 176 30 183Z" fill="url(#rtCurtain)"/>
 ${Array.from({length:7},(_,i)=>`<path d="M${31+i*7} 55Q${28+i*7} 110 ${31+i*7} 181" stroke="${i%2?'#b87981':'#33212b'}" opacity=".5" stroke-width="2.3" fill="none"/>`).join('')}
 <path d="M29 56Q130 76 232 56V43H29Z" fill="url(#rtCurtain)" stroke="#9d6972" stroke-width=".7"/>
 <path d="M228 40H242V182H228Z" fill="url(#rtWood)" stroke="#ad9377"/><path d="M232 45V178" stroke="#c1a68b" opacity=".45"/>
 <path d="M24 181H250V199H24Z" fill="url(#rtWood)" stroke="#a88c70"/>
 ${Array.from({length:11},(_,i)=>`<path d="M${29+i*20} 185v13" stroke="#55463d" opacity=".7"/>`).join('')}
 <path d="M250 199H282V216H332V203H430V198H530V193H630V188H730V183H830V178H936V224H250Z" fill="#48525a" stroke="#8b959c" stroke-width="1.3"/>
 <path d="M250 202H282V219H332V206H430V201H530V196H630V191H730V186H830V181H936" fill="none" stroke="#252b32" stroke-width="3"/>
 <path d="M332 224V203M430 224V198M530 224V193M630 224V188M730 224V183M830 224V178" stroke="#323c43"/>
 ${Array.from({length:14},(_,i)=>seat(346+i*42,190-Math.floor(i/2)*4)).join('')}
 ${[290,488,688,888].map(p=>`<g><rect x="${p}" y="67" width="34" height="5" rx="2" fill="#807b6b" opacity=".7"/><path d="M${p} 73h34l15 72h-64Z" fill="#e5c4a0" opacity=".035"/></g>`).join('')}
 <path d="M24 224H936" stroke="#697782"/><path d="M${L} ${Y}H${R}" stroke="#c3cdd3" stroke-dasharray="3 7" opacity=".35"/>
 <g fill="#c2cbd0" font-size="12" font-family="system-ui" letter-spacing="2"><text x="34" y="19">ESCENARIO</text><text x="330" y="36">PATIO DE BUTACAS</text></g>
 <g fill="#8d9ba4" font-size="9" font-family="system-ui"><text x="262" y="214">FOSO</text><text x="920" y="237" text-anchor="end">SECCIÓN LONGITUDINAL · EJE ACÚSTICO</text></g>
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
 E.actors.innerHTML=`<g transform="translate(${p} ${Y})"><circle cx="0" cy="-7" r="10" fill="#c6a78e"/><path d="M-9 -12Q-5 -24 7 -14" stroke="#403632" stroke-width="5"/><path d="M-12 8Q0 1 12 8L10 36H-10Z" fill="url(#rtCloth)" stroke="#a2b3bf"/><path d="M-8 36L-11 65M7 36L12 65" stroke="#8895a0" stroke-width="8" stroke-linecap="round"/><path d="M-10 13L-20 27M11 13L23 21" stroke="#778895" stroke-width="6" stroke-linecap="round"/><path d="M-2 -8H8L12 0" fill="none" stroke="#343e45" stroke-width="2"/><circle cx="12" cy="0" r="3" fill="${a.color}"/></g>
 <g transform="translate(${q} ${Y})"><path d="M0 -42V-62" stroke="#8796a2" stroke-width="3"/><rect x="-15" y="-25" width="30" height="50" rx="4" fill="url(#rtMetal)" stroke="#82919c" stroke-width="2"/><rect x="-11" y="-21" width="22" height="42" rx="2" fill="url(#rtGrille)"/><circle cx="0" cy="8" r="8" fill="#222b33" stroke="#77848e"/><circle cx="0" cy="8" r="4" fill="#10171e"/><path d="M-8 -17H8L5 -8H-5Z" fill="#48545e" stroke="#7b8892" stroke-width=".6"/><path d="M-13 -23V23M13 -23V23" stroke="#9eabb2" opacity=".3"/><path d="M-11 22H11" stroke="${b.color}" stroke-width="3"/></g>
 <g transform="translate(${v} ${Y}) scale(-1 1)"><circle cy="-7" r="10" fill="#c3a78f"/><path d="M-9 -12Q-4 -23 7 -15" stroke="#48413f" stroke-width="5"/><path d="M-10 8L8 9L12 36H-12Z" fill="url(#rtCloth)" stroke="#bdc8cf"/><path d="M-4 36H20L26 56" stroke="#6b8190" stroke-width="8" fill="none" stroke-linecap="round"/><path d="M-15 12V43H23M-11 43V63M19 43V63" stroke="#ba8c80" stroke-width="5" fill="none"/><circle r="4" fill="#f3e8cd" stroke="#111a22"/></g>
 ${label(p,'Voz del actor',a.color,78)}${label(q,'Refuerzo',b.color,78)}${label(v,'Espectador','#e5e8e9',49)}`;
 E.cotas.innerHTML=show?m.fuentes.map((f,i)=>{const a=x(f.x),b=x(m.receptor.x),y=242+i*23;return `<g stroke="${f.color}" fill="${f.color}" stroke-opacity=".8"><path d="M${a} ${y-5}v10 M${a} ${y}H${b} M${b} ${y-5}v10" fill="none"/><rect x="${(a+b)/2-36}" y="${y-9}" width="72" height="17" rx="3" fill="#141d25" stroke="none"/><text x="${(a+b)/2}" y="${y+4}" text-anchor="middle" font-size="12" font-family="monospace" stroke="none">${RT.F(f.distancia,2)} m</text></g>`}).join(''):'';
 E.el.querySelector('.rt-scene-note').textContent=show?'Modelo longitudinal · arrastra al espectador para variar la distancia.':'Modelo longitudinal · mide las llegadas con el analizador.';
};
E.animar=(t,m,s)=>{if(!E.cv)return;E.t=t;if(E.m!==m&&(!E.m||JSON.stringify(E.m)!==JSON.stringify(m)))E.actualizar(m,s);const cv=E.cv,d=devicePixelRatio||1,w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;if(cv.width!==Math.round(w*d)||cv.height!==Math.round(h*d)){cv.width=Math.round(w*d);cv.height=Math.round(h*d)}const c=cv.getContext('2d');c.setTransform(cv.width/W,0,0,cv.height/H,0,0);c.clearRect(0,0,W,H);if(t==null)return;
 c.save();c.beginPath();c.rect(L,55,R-L,145);c.clip();m.fuentes.forEach(f=>{if(t<f.emision)return;const duration=f.llegada-f.emision,progress=duration>0?(t-f.emision)/duration:1,dist=Math.abs(x(m.receptor.x)-x(f.x)),r=dist*progress;if(r>0){c.strokeStyle=f.color;c.lineWidth=1.6;c.globalAlpha=.95;c.beginPath();c.arc(x(f.x),Y,r,0,Math.PI*2);c.stroke();c.globalAlpha=.11;c.lineWidth=6;c.stroke();c.globalAlpha=.35;c.lineWidth=.9;c.beginPath();c.arc(x(f.x),Y,Math.max(0,r-7),0,Math.PI*2);c.stroke()}if(t>=f.llegada&&t-f.llegada<Math.max(2,f.llegada*.12)){c.globalAlpha=.95;c.strokeStyle=f.color;c.lineWidth=3;c.beginPath();c.arc(x(m.receptor.x),Y,13+(t-f.llegada)*.5,0,Math.PI*2);c.stroke()}});c.restore();
};
E.desmontar=()=>{if(E.resize)window.removeEventListener('resize',E.resize);if(E.el)E.el.innerHTML='';E.el=E.svg=E.cv=E.m=E.s=null;E.drag=false;E.t=null};
window.Escena=E;
})();