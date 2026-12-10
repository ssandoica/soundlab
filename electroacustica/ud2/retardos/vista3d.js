/* SoundLab · Retardos 3D. Vista del modelo longitudinal existente; no altera el DSP. */
import {T,crearVisor,caja,mat,matTex,Tubos,lineArray,escenario,terreno,publico} from '../comun3d/kit3d.js';
const CY='#3ff0ff',OR='#ffa44a',WHITE='#e9f6ff';
const names={torre:'Festival',teatro:'Teatro',eco:'Eco',micros:'Dos micros'};
export function montar(host,change){
 let v=null,kind=null,objects={},labels=[],waves=[],drag=null,st=null,dead=false;
 const canvasHost=document.createElement('div');canvasHost.style.cssText='position:absolute;inset:0;touch-action:none';
 host.append(canvasHost);
 const overlay=document.createElement('div');overlay.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden';host.append(overlay);
 const bar=document.createElement('div');bar.style.cssText='position:absolute;top:8px;right:8px;display:flex;gap:5px;z-index:3';
 host.append(bar);
 const btn=(name,fn)=>{const b=document.createElement('button');b.type='button';b.className='dl-ic';b.textContent=name;b.onclick=fn;bar.append(b);return b};
 btn('Perspectiva',()=>v?.vista('perspectiva'));btn('Lateral',()=>v?.vista('lateral'));btn('Cenital',()=>v?.vista('cenital'));
 const note=document.createElement('div');note.style.cssText='position:absolute;bottom:8px;left:8px;right:8px;pointer-events:none;color:#c5d0da;font:11px system-ui;text-shadow:0 1px 4px #000';note.textContent='Modelo longitudinal · arrastra los elementos etiquetados o usa los controles. Gira la cámara desde el fondo.';host.append(note);
 function label(key,group,title,col,y){const el=document.createElement('span');el.textContent=title;el.style.cssText='position:absolute;transform:translate(-50%,-100%);white-space:nowrap;background:#101921ed;border:1px solid '+col+';color:'+col+';border-radius:5px;padding:4px 7px;font:700 11px system-ui';overlay.append(el);labels.push({key,group,el,y,title});}
 function person(seated=false,face=1){const g=new T.Group(),skin=mat('#c4a085'),cloth=mat('#455a70'),pants=mat('#293743');
 const sphere=(r,x,y,z,m)=>{const o=new T.Mesh(new T.SphereGeometry(r,12,8),m);o.position.set(x,y,z);g.add(o);return o};
 const y=seated?.87:1.07;const body=new T.Mesh(new T.CapsuleGeometry(.19,.42,4,10),cloth);body.position.y=y;g.add(body);sphere(.13,0,y+.42,0,skin);sphere(.115,-face*.035,y+.47,0,mat('#332e2b'));sphere(.042,face*.12,y+.4,0,skin);
 for(const z of [-.13,.13]){caja(.15,seated?.13:.63,.15,pants,seated?face*.19:0,seated?.46:.34,z,g);if(seated)caja(.13,.41,.13,pants,face*.35,.25,z,g);caja(.24,.09,.16,mat('#161b22'),seated?face*.39:face*.045,.045,z,g);caja(.12,.34,.12,cloth,face*.08,y-.04,z*2,g);}
 return g}
 function seat(x,z,parent){const g=new T.Group();const red=mat('#704044'),steel=mat('#3c4148');caja(.46,.13,.48,red,0,.46,0,g);caja(.13,.57,.49,red,.23,.78,0,g);for(const q of [-.22,.22]){caja(.5,.07,.07,steel,0,.73,q,g);caja(.07,.45,.07,steel,.14,.23,q,g)}g.position.set(x,0,z);parent.add(g);return g}
 function cabinet(col){const g=new T.Group();caja(.42,.74,.46,mat('#20252a'),0,0,0,g);caja(.015,.65,.41,matTex('rejilla',{color:'#343a40'}),.217,0,0,g);caja(.025,.035,.39,mat(col),.23,-.33,0,g);return g}
 function add(key,g,title,col,y){objects[key]=g;v.scene.add(g);label(key,g,title,col,y);return g}
 function axis(x0,x1,y){const geo=new T.BufferGeometry().setFromPoints([new T.Vector3(x0,y,0),new T.Vector3(x1,y,0)]);v.scene.add(new T.Line(geo,new T.LineDashedMaterial({color:'#8496a6',transparent:true,opacity:.35,dashSize:.3,gapSize:.3})));v.scene.children.at(-1).computeLineDistances()}
 function make(p){v?.destruir();overlay.replaceChildren();labels=[];waves=[];objects={};kind=p;
 v=crearVisor(canvasHost,{fondo:'#18242e',niebla:[250,450],sombras:true});if(!v)return false;
 const scene=v.scene, floor=(w,d,x,m)=>caja(w,.16,d,m,x,-.08,0,scene);
 let span=26,mid=12;
 if(p==='torre'||p==='calle'||p==='medida'){span=140;mid=62;terreno(v,{tam:260,centro:[55,0]});escenario(v,{ancho:18,fondo:10,altoTarima:1.3,altoCubierta:10,x:-5});const pa=lineArray({n:9,altoCaja:.43});pa.position.set(0,5.4,0);add('source',pa,p==='medida'?'Referencia':'PA',CY,1.3);
 const tower=new T.Group(),tub=new Tubos(.045);tub.truss([0,0,0],[0,6,0],.65,.65).construir(tower);const arr=lineArray({n:7,altoCaja:.38});arr.position.set(0,5.5,0);tower.add(arr);caja(1.7,.12,1.7,mat('#3a434c'),0,.06,0,tower);add('dT',tower,'Torre de delay',OR,7);
 add('dL',person(), 'Oyente',WHITE,1.95);publico(v,{n:330,dentro:r=>[5+r()*105,(r()-.5)*24+3]});axis(0,130,1.5);
 }else if(p==='teatro'){span=28;mid=11;floor(31,13,11,matTex('moqueta',{color:'#33363c',rep:[12,5]}));caja(6,.38,12,matTex('tarima',{color:'#615244',rep:[4,8]}),-2,.19,0,scene);caja(.22,6,12,matTex('telon',{color:'#583740',rep:[7,1]}),-4.9,3,0,scene);caja(31,4,.2,matTex('madera_listones',{color:'#454750',rep:[10,2]}),11,2,-6.5,scene);
 const seats=new T.Group();for(let x=3;x<25;x+=1.05)for(const z of [-5,-4.25,-3.5,-2.75,-2,-1.25,1.25,2,2.75,3.5,4.25,5])seat(x,z,seats);scene.add(seats);
 const actor=person(false,1);actor.position.y=.38;const mic=new T.Mesh(new T.SphereGeometry(.035,8,6),mat('#22262d'));mic.position.set(.16,1.46,0);actor.add(mic);add('source',actor,'Actor',CY,2);
 const speaker=cabinet(OR);speaker.position.y=1.5;add('dT',speaker,'Refuerzo',OR,.75);
 const listener=person(true,-1);seat(0,0,listener);add('dL',listener,'Espectador',WHITE,1.6);axis(0,24,1.5);
 }else if(p==='eco'){span=76;mid=33;terreno(v,{tam:140,centro:[30,0]});floor(77,12,34,mat('#575d60'));add('source',person(false,1),'Palmada / oído',CY,1.9);const wall=new T.Group();caja(.35,6,12,matTex('yeso',{color:'#787e82',rep:[6,3]}),.175,3,0,wall);for(let z=-5;z<=5;z+=2)caja(.02,6,.035,mat('#50565b'),-.01,3,z,wall);add('dW',wall,'Pared reflectante',OR,6.2);axis(0,70,1.5);
 }else{span=1.9;mid=.7;floor(2.4,1.5,.65,mat('#424b53'));const drum=new T.Group();const shell=new T.Mesh(new T.CylinderGeometry(.19,.19,.15,32),mat('#584437'));shell.position.y=.28;drum.add(shell);const head=new T.Mesh(new T.CylinderGeometry(.195,.195,.015,32),mat('#c2c8ce'));head.position.y=.36;drum.add(head);add('source',drum,'Tambor',WHITE,.55);
 for(const [key,col,title] of [['m1',OR,'Micro cercano'],['m2',CY,'Micro lejano']]){const g=new T.Group(),t=new Tubos(.008);t.seg([0,0,0],[0,.32,0]);for(const z of [-.08,.08])t.seg([0,.05,0],[-.04,0,z]);t.construir(g);const o=new T.Mesh(new T.CapsuleGeometry(.022,.065,4,12),mat('#333c45'));o.rotation.z=Math.PI/2;o.position.y=.36;g.add(o);caja(.027,.04,.04,mat(col),0,.36,0,g);add(key,g,title,col,.49)}axis(0,1.5,.36);}
 const h=p==='micros'?.33:1.5;
 const pos=p==='micros'?[1.25,1.15,2.5]:[mid-span*.22,span*.48,span*.78];
 v.controls.minDistance=p==='micros'?.3:2;v.controls.maxDistance=280;
 v.definirVistas({perspectiva:{pos,tgt:[mid,h,0]},lateral:{pos:[mid,h+span*.07,span*.99],tgt:[mid,h,0]},cenital:{pos:[mid,span*1.1,.01],tgt:[mid,0,0]}});v.ajustar();v.vista('perspectiva',true);
 for(let i=0;i<16;i++){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(129*3),3));const l=new T.Line(geo,new T.LineBasicMaterial({color:CY,transparent:true,opacity:.8,depthWrite:false,toneMapped:false}));l.frustumCulled=false;l.visible=false;scene.add(l);waves.push(l)}
 v.hooks.push(()=>{const w=canvasHost.clientWidth,h=canvasHost.clientHeight;for(const a of labels){const p=a.group.position.clone();p.y+=a.y;p.project(v.camera);a.el.style.left=(p.x*.5+.5)*w+'px';a.el.style.top=(-p.y*.5+.5)*h+'px';a.el.style.visibility=p.z>1||Math.abs(p.x)>1.05||Math.abs(p.y)>1.05?'hidden':'visible'}return false});
 const cv=v.renderer.domElement;cv.style.touchAction='none';const plane=new T.Plane(new T.Vector3(0,1,0),0),hit=new T.Vector3();
 cv.addEventListener('pointerdown',e=>{if(st?.locked||st?.hidden)return;const rect=cv.getBoundingClientRect();const pt=new T.Vector2(e.clientX-rect.left,e.clientY-rect.top);let best=42;for(const a of labels){if(a.key==='source')continue;const p=a.group.position.clone();p.y+=a.y*.5;p.project(v.camera);const d=pt.distanceTo(new T.Vector2((p.x*.5+.5)*rect.width,(-p.y*.5+.5)*rect.height));if(d<best){best=d;drag=a.key}}if(drag){v.controls.enabled=false;cv.setPointerCapture(e.pointerId);e.preventDefault()}},true);
 cv.addEventListener('pointermove',e=>{if(drag&&v.rayo(e).ray.intersectPlane(plane,hit))change(drag,hit.x,false)});
 const end=()=>{if(drag){const k=drag;drag=null;v.controls.enabled=true;change(k,null,true)}};cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);return true}
 function wave(i,center,r,col,y,clip,opacity=1){const l=waves[i];if(!l||r<=0||!Number.isFinite(r))return;l.visible=true;l.material.color.set(col);l.material.opacity=opacity;const a=l.geometry.attributes.position;for(let j=0;j<=128;j++){const theta=j/128*Math.PI*2;let x=center+Math.cos(theta)*r,z=Math.sin(theta)*r;if(clip!=null)x=Math.min(clip,x);a.setXYZ(j,x,y,z)}a.needsUpdate=true}
 function update(s,m,t){if(dead)return false;st=s;if(!names[s.p]&&s.p!=='calle'&&s.p!=='medida')return false;if(!v||kind!==s.p){if(!make(s.p))return false}
 for(const k of ['dT','dL','dW','m1','m2'])if(objects[k])objects[k].position.x=s[k];
 if(s.p==='medida'){objects.dT.visible=false;objects.dL.position.x=s.dM;labels.find(a=>a.key==='dT').el.style.display='none';labels.find(a=>a.key==='dL').el.textContent='Micro de medida'}
 for(const a of labels){if(a.key==='source')continue;const val=s[a.key];a.el.textContent=(s.hidden||!Number.isFinite(val)||s.p==='medida')?a.title:a.title+' · '+val.toLocaleString('es-ES',{maximumFractionDigits:2})+' m'}
 waves.forEach(l=>l.visible=false);
 if(t!=null){const c=m.c, y=s.p==='micros'?.36:1.5,rad=e=>(t-e)*c/1000;let i=0;
 if(s.p==='eco'){const r=rad(0);if(r<=s.dW)wave(i++,0,r,CY,y,s.dW);else{wave(i++,0,r,CY,y,s.dW,.25);/* Reflected front is an arc from the image source; no physical emitter at the wall. */const l=waves[i++],a=l.geometry.attributes.position;let angle=Math.acos(Math.min(1,s.dW/r));for(let j=0;j<=128;j++){const q=Math.PI-angle+2*angle*j/128;a.setXYZ(j,2*s.dW+r*Math.cos(q),y,r*Math.sin(q))}a.needsUpdate=true;l.material.color.set(OR);l.material.opacity=.95;l.visible=true}}
 else{const src=s.p==='micros'||s.p==='medida'?[[0,0,CY]]:[[0,0,CY],[s.dT,m.ch[1].emit||0,OR]];for(const [x,e,col] of src){const r=rad(e);if(s.tone){const lam=c/s.freq;const max=s.p==='micros'?2:Math.max(30,s.dL+15);let rr=r-Math.max(0,Math.ceil((r-max)/lam))*lam;for(let n=0;n<8&&rr>0;n++,rr-=lam)wave(i++,x,rr,col,y,null,.48)}else wave(i++,x,r,col,y,null,.9)}}
 }
 v.pedir();return true}
 return {update,destroy(){dead=true;v?.destruir();v=null;host.replaceChildren()}};
}
