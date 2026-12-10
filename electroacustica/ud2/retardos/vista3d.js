/* SoundLab · Retardos 3D. Vista del modelo longitudinal existente; no altera el DSP. */
import {T,crearVisor,caja,mat,matTex,Tubos,lineArray,gente,pantallaLogo,focos} from '../comun3d/kit3d.js?v=4ce35bf';
const CY='#36e2e8',OR='#ffa44a',WHITE='#e9f6ff';
// A crest moves outward by a fraction of a wavelength, independent of the audio clock.
function crestRadii(c,f,cycles,emit,max){const lam=c/f,phase=((cycles-f*emit/1000)%1+1)%1;const out=[];for(let r=(phase||1e-9)*lam;r<=max;r+=lam){out.push(r);if(out.length>=1024)break}return out}
const names={torre:'Festival',teatro:'Teatro',eco:'Eco',micros:'Dos micros'};
export function montar(host,change){
 let v=null,kind=null,objects={},labels=[],waves=[],footprints=[],drag=null,st=null,dead=false,cut=false,ortho=null,cutWidth=0,cutX=0,cutY=0,cutModel=null,cutTime=null,decor=[],cutOnly=[],normalFog=null,normalShadows=false,micPaths=[],cutSceneKey='',cutDrawKey='',crowdMeshes=[],cutCrowd=[],toneLines=[],pulseHalos=[],flashes=[];
 const canvasHost=document.createElement('div');canvasHost.style.cssText='position:absolute;inset:0;touch-action:none;z-index:0';
 host.append(canvasHost);
 const drawing=document.createElement('canvas');drawing.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none;display:none;z-index:1;background:transparent';host.append(drawing);
 const overlay=document.createElement('div');overlay.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:2';host.append(overlay);
 const clock=document.createElement('span');clock.style.cssText='position:absolute;right:10px;bottom:8px;z-index:5;pointer-events:none;background:#101921ed;color:#d9ebf5;border:1px solid #536a7b;border-radius:5px;padding:5px 8px;font:700 12px system-ui;display:none';host.append(clock);
 const bar=document.createElement('div');bar.style.cssText='position:absolute;top:8px;left:8px;display:flex;gap:5px;z-index:3';
 host.append(bar);
 const btn=(name,fn)=>{const b=document.createElement('button');b.type='button';b.className='dl-ic';b.textContent=name;b.onclick=fn;bar.append(b);return b};
 const viewButtons=[['Perspectiva','perspectiva'],['Planta','cenital']].map(([label,key])=>btn(label,()=>{if(v){fitCurrent();v.vista(key)}}));
 const cutButtons=[btn('Encuadrar',()=>{resetCut();v?.pedir()}),btn('−',()=>{zoomCut(1.25);v?.pedir()}),btn('+',()=>{zoomCut(.8);v?.pedir()})];cutButtons.forEach(b=>b.style.display='none');
 const note=document.createElement('div');note.style.cssText='position:absolute;bottom:8px;left:8px;right:8px;pointer-events:none;color:#c5d0da;font:11px system-ui;text-shadow:0 1px 4px #000';note.textContent='Arrastra los elementos · gira desde el fondo';host.append(note);
 function label(key,group,title,col,y){const el=document.createElement('span');el.textContent=title;el.style.cssText='position:absolute;transform:translate(-50%,-100%);white-space:nowrap;background:#101921ed;border:1px solid '+col+';color:'+col+';border-radius:5px;padding:4px 7px;font:700 11px system-ui';overlay.append(el);labels.push({key,group,el,y,title});}
 // Single movable character uses the same mesh and seated pose as the audience.
 function person(seated=false,face=1,highlight=false){
   const g=new T.Group();
   const meshes=gente(v,{puntos:[[0,0]],sentado:seated,giro:0,mira:[face,0],arriba:()=>0,colores:[highlight?'#f18a35':'#6f8293'],semilla:19});
   const matrix=new T.Matrix4(),position=new T.Vector3(),rotation=new T.Quaternion(),scale=new T.Vector3();
   for(const im of meshes){if(im.count){im.getMatrixAt(0,matrix);matrix.decompose(position,rotation,scale);matrix.compose(position,rotation,new T.Vector3(1,1,1));im.setMatrixAt(0,matrix);im.instanceMatrix.needsUpdate=true;}g.add(im);}
   return g;
 }
 function seat(x,z,parent){const g=new T.Group();const red=mat('#5b2a33'),steel=mat('#3c4148');caja(.46,.13,.48,red,0,.46,0,g);caja(.13,.57,.49,red,.23,.78,0,g);for(const q of [-.22,.22]){caja(.5,.07,.07,steel,0,.73,q,g);caja(.07,.45,.07,steel,.14,.23,q,g)}g.position.set(x,0,z);parent.add(g);return g}
 function cabinet(col){const g=new T.Group();caja(.42,.74,.46,mat('#20252a'),0,0,0,g);caja(.015,.65,.41,mat('#e76624',.65),.217,0,0,g);caja(.025,.035,.39,mat(col),.23,-.33,0,g);return g}
 function add(key,g,title,col,y){objects[key]=g;v.scene.add(g);label(key,g,title,col,y);return g}
 function axis(x0,x1,y){const geo=new T.BufferGeometry().setFromPoints([new T.Vector3(x0,y,0),new T.Vector3(x1,y,0)]);v.scene.add(new T.Line(geo,new T.LineDashedMaterial({color:'#8496a6',transparent:true,opacity:.35,dashSize:.3,gapSize:.3})));v.scene.children.at(-1).computeLineDistances()}
 function baseGrid(span,step,width,start=-step*2){const scene=v.scene;const base=new T.Mesh(new T.PlaneGeometry(span*3,span*3),mat('#1a242c',1));base.rotation.x=-Math.PI/2;base.position.set(span*.4,-.02,0);base.receiveShadow=true;scene.add(base);const pts=[];for(let x=start;x<=span+1e-8;x+=step)pts.push(x,.01,-width,x,.01,width);for(let z=-width;z<=width;z+=step)pts.push(start,.01,z,span,.01,z);const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));scene.add(new T.LineSegments(geo,new T.LineBasicMaterial({color:'#2b3945',transparent:true,opacity:.8})))}
 // Same festival geometry, materials and audience distribution as Propagation.
 function tint(g,col){const m=mat(col,.55,.05);g.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh)o.material=m})}
 function arrayForward(col,n=14){const h=.42,g=lineArray({n,altoCaja:h});let x=0,y=0;
   // Same rearward curve as the current shared kit (4ce35bf).
   // Derive module centres from rotation; front grille normal points +X.
   for(const module of g.children.filter(o=>o.isGroup)){const ang=-module.rotation.z;module.position.set(x-Math.sin(ang)*h/2,y-Math.cos(ang)*h/2,0);x-=Math.sin(ang)*h;y-=Math.cos(ang)*h}
   tint(g,col);
   for(const module of g.children.filter(o=>o.isGroup)){for(const mesh of module.children){if(mesh.geometry?.type==='PlaneGeometry'){mesh.material=mat(col==='#338ced'?'#204f7d':'#98441e',.8,.1);
     // A visible front grille: three horizontal slots, on the +X side only.
     for(let j=-1;j<=1;j++)caja(.006,.018,1.08,mat('#242b32',.8),.318,j*.095,0,module);
   }}}
   g.rotation.y=0;return g;
 }
 function stage(){const scene=v.scene,claro=mat('#d7dee4',.75),medio=mat('#8e9aa5',.8),oscuro=mat('#2c3640',.9);caja(14,1.5,26,claro,-7,.75,0,scene);caja(.4,12,26,oscuro,-13.8,7.5,0,scene);for(const z of [-12.6,12.6])for(const x of [-13.4,-.6])caja(.5,13.5,.5,medio,x,7.5,z,scene);caja(14.6,.35,26.6,medio,-7,14.4,0,scene);
 caja(.08,6.2,11,pantallaLogo(v,'Electroacústica · UD2 · Retardos'),-13.55,8.2,0,scene);
 decor.push(focos(v,{origenes:[-11,-6.5,-2,2,6.5,11].map(z=>[-1.5,14.2,z]),direccion:i=>[.9,1.25,[-.55,-.3,-.1,.1,.3,.55][i]],largo:38,radio:3.6,opacidad:.07}));
 // The side pillars are outside the cut; draw a section outline of the actual roof support at their real x and height.
 const frame=new T.Group();for(const x of [-13.4,-.6])caja(.5,13.5,.5,medio,x,7.5,0,frame);caja(14,1.5,.45,claro,-7,.75,0,frame);caja(14.6,.35,.45,medio,-7,14.4,0,frame);caja(.4,12,.45,oscuro,-13.8,7.5,0,frame);frame.visible=false;v.scene.add(frame);cutOnly.push(frame);}
 function crowd(){
   const narrow=Math.min(window.innerWidth,window.innerHeight)<600;
   crowdMeshes=gente(v,{n:narrow?1200:2200,mira:[-2,0],semilla:5,
     dentro:rnd=>{const x=5+Math.pow(rnd(),1.6)*85,z=(rnd()*2-1)*Math.min(44,14+x*.42);return Math.abs(z)<1.2?null:[x,z]},
     arriba:x=>x<30?.3:x<55?.1:.03});
   // Keep the exact original instances in the cross-section, but omit all off-slice people from GPU work.
   const matrix=new T.Matrix4(),color=new T.Color(),pos=new T.Vector3(),rot=new T.Quaternion(),sc=new T.Vector3();
   cutCrowd=crowdMeshes.map(src=>{const keep=[];for(let i=0;i<src.count;i++){src.getMatrixAt(i,matrix);matrix.decompose(pos,rot,sc);if(Math.abs(pos.z)<=2.9)keep.push(i)}const dst=new T.InstancedMesh(src.geometry,src.material,keep.length);keep.forEach((i,j)=>{src.getMatrixAt(i,matrix);dst.setMatrixAt(j,matrix);if(src.instanceColor){src.getColorAt(i,color);dst.setColorAt(j,color)}});dst.visible=false;v.scene.add(dst);return dst});
 }
 // Tight perspective fit from actual extents, independently for each camera.
 function fitView(name,points,target,dir,marginX=.94,marginY=.82){
   dir.normalize();const right=new T.Vector3().crossVectors(new T.Vector3(0,1,0),dir).normalize(),up=new T.Vector3().crossVectors(dir,right).normalize();
   const tan=Math.tan(v.camera.fov*Math.PI/360),aspect=Math.max(.35,v.camera.aspect);let dist=0;
   for(const p of points){const r=new T.Vector3(...p).sub(target),depth=r.dot(dir);dist=Math.max(dist,depth+Math.abs(r.dot(right))/(tan*aspect*marginX),depth+Math.abs(r.dot(up))/(tan*marginY))}
   const pos=target.clone().addScaledVector(dir,dist+.5);v.controls.maxDistance=Math.max(v.controls.maxDistance,dist*1.35);v.vistas[name]={pos:pos.toArray(),tgt:target.toArray()};
 }
 function fitCurrent(){if(!v)return;const fest=['torre','calle','medida'].includes(kind);
   if(!fest&&kind!=='eco')return;
   const start=fest?-14.5:-2,end=fest?Math.max(90,kind==='medida'?st.dM:Math.max(st.dL,st.dT))+5:st.dW+5,mid=(start+end)/2,high=fest?15:6.2;
   const target=new T.Vector3(mid,fest?4:2.1,0),axisPoints=[[start,0,0],[start,high,0],[end,0,0],[end,high,0]];
   const pts=fest?[...axisPoints,[-14,0,-13],[-14,14.5,13],[5,1.6,-16],[5,1.6,16],[45,1.6,-33],[45,1.6,33],[90,1.6,-44],[90,1.6,44]]:[...axisPoints,[st.dW,0,-6],[st.dW,6,6]];
   v.alejarMovil=0;
   // Low camera elevation keeps the crowd readable without spending most of the view on floor.
   fitView('perspectiva',pts,target,new T.Vector3(fest?.26:.18,fest?.29:.24,1),.94,.83);
   fitView('lateral',axisPoints,new T.Vector3(mid,high/2,0),new T.Vector3(0,.015,1),.94,.85);
   fitView('cenital',pts,new T.Vector3(mid,0,0),new T.Vector3(0,1,.001),.94,.83);
 }
 function auditorium(){const scene=v.scene;const floor=new T.Mesh(new T.PlaneGeometry(31,20),matTex('moqueta',{color:'#3a3f4a',rough:1,rep:[15,10]}));floor.rotation.x=-Math.PI/2;floor.position.set(10,0,0);floor.receiveShadow=true;scene.add(floor);caja(31.6,.5,20.6,mat('#1d2228',1),10,-.26,0,scene);
 const walls=[];for(const [x,z,w,d,nx,nz] of [[-5.5,0,.2,20,1,0],[25.5,0,.2,20,-1,0],[10,-10,31,.2,0,1],[10,10,31,.2,0,-1]]){const g=new T.Group();scene.add(g);caja(w,7,d,matTex('yeso',{color:'#bdb5a8',rough:.95,rep:[8,2]}),x,3.5,z,g);caja(w+.03,2.6,d+.03,matTex('madera_listones',{color:'#6b4a33',rough:.6,rep:[12,2]}),x,1.3,z,g);walls.push({g,x,z,nx,nz})}v.hooks.push(()=>{let changed=false;for(const w of walls){const visible=cut?Math.abs(w.nz)<.5:(v.camera.position.x-w.x)*w.nx+(v.camera.position.z-w.z)*w.nz>0;if(w.g.visible!==visible){w.g.visible=visible;changed=true}}return changed});
 caja(6,.38,18,mat('#15181c',.7),-2,.19,0,scene);caja(6,.04,18,matTex('tarima',{color:'#4a3526',rough:.45,rep:[3,9]}),-2,.4,0,scene);caja(.15,5,16,matTex('terciopelo',{color:'#4a1d27',rough:.98,rep:[6,1]}),-5.15,2.9,0,scene);
 const tapiz=matTex('tela_butaca',{color:'#5b2a33',rough:.95}),steel=mat('#1f232a',.6,.3),positions=[];for(let x=3;x<24;x+=.95)for(let z=-8.5;z<=8.5;z+=.56)if(Math.abs(z)>1&&Math.abs(Math.abs(z)-5)>0.55)positions.push([x,z]);const o=new T.Object3D();for(const [geo,m,dx,y,dz] of [[new T.BoxGeometry(.5,.1,.5),tapiz,0,.45,0],[new T.BoxGeometry(.08,.66,.5),tapiz,.27,.8,0],[new T.BoxGeometry(.06,.42,.06),steel,0,.21,0],[new T.BoxGeometry(.5,.06,.06),steel,0,.65,-.27]]){const im=new T.InstancedMesh(geo,m,positions.length);positions.forEach(([x,z],i)=>{o.position.set(x+dx,y,z+dz);o.updateMatrix();im.setMatrixAt(i,o.matrix)});im.receiveShadow=true;scene.add(im)}
 let seed=3;const occupied=positions.filter(([x])=>{seed=seed*16807%2147483647;return seed/2147483647<.42-(x-3)*.012}).map(([x,z])=>[x+.06,z]);
 gente(v,{puntos:occupied,sentado:true,giro:.15,mira:[-40,0],semilla:9,colores:['#5d6b7c','#6a5a78','#4f6152','#7a5c4e','#3f4a5c','#8a8170','#56636b','#384150']});
 }
 function make(p){v?.destruir();overlay.replaceChildren();labels=[];waves=[];footprints=[];objects={};decor=[];cutOnly=[];micPaths=[];crowdMeshes=[];cutCrowd=[];toneLines=[];pulseHalos=[];flashes=[];cutSceneKey='';cutDrawKey='';kind=p;cut=false;ortho=null;cutWidth=0;
 v=crearVisor(canvasHost,{fondo:'#0e161d',niebla:[220,420],sombras:true});if(!v)return false;
 v.renderer.domElement.style.cssText='display:block;width:100%;height:100%;max-width:100%;touch-action:none';
 // Directional-light shadow camera is a genuine OrthographicCamera in the bundled Three build.
 ortho=v.sol.shadow.camera.clone();ortho.near=.01;ortho.far=900;
 normalFog=v.scene.fog;normalShadows=v.renderer.shadowMap.enabled;
 const render=v.renderer.render.bind(v.renderer);v.renderer.render=(scene,camera)=>render(scene,cut&&camera===v.camera?ortho:camera);
 const scene=v.scene, floor=(w,d,x,m)=>caja(w,.16,d,m,x,-.08,0,scene);
 let span=26,mid=12;
 if(p==='torre'||p==='calle'||p==='medida'){span=140;mid=40;baseGrid(130,10,60);stage();const pa=arrayForward('#338ced');pa.position.set(0,14,0);add('source',pa,p==='medida'?'Referencia':'PA',CY,1.5);
 const tower=new T.Group(),tub=new Tubos(.045);tub.truss([-1.6,0,0],[-1.6,11,0],.8,.65).construir(tower);const arr=arrayForward('#e76624',9);arr.position.set(0,9.8,0);tower.add(arr);const arm=new Tubos(.055,'#8e9aa5');arm.seg([-1.6,10.95,0],[0,10.95,0]).seg([-1.6,9.2,0],[0,10.95,0]).construir(tower);caja(1.7,.12,1.7,mat('#3a434c'),-1.6,.06,0,tower);add('dT',tower,'Torre de delay',OR,12);
 const listener=person(false,-1,true);const mark=new T.Mesh(new T.RingGeometry(1.05,1.35,48),new T.MeshBasicMaterial({color:'#ffa44a',side:T.DoubleSide,toneMapped:false}));mark.rotation.x=-Math.PI/2;mark.position.y=.045;listener.add(mark);add('dL',listener,'Oyente',OR,3.8);crowd();axis(0,130,1.5);
 }else if(p==='teatro'){span=28;mid=11;auditorium();
 const actor=person(false,1);actor.position.y=.38;const mic=new T.Mesh(new T.SphereGeometry(.035,8,6),mat('#22262d'));mic.position.set(.13,1.58,0);actor.add(mic);add('source',actor,'Actor',CY,2);
 const speaker=cabinet(OR);speaker.position.y=1.5;add('dT',speaker,'Refuerzo',OR,.75);
 const listener=person(true,-1,true);seat(0,0,listener);add('dL',listener,'Espectador',OR,1.75);axis(0,24,1.5);
 }else if(p==='eco'){span=76;mid=33;baseGrid(75,5,12,-5);add('source',person(false,1,true),'Palmada / oído',CY,1.9);const wall=new T.Group();caja(.35,6,12,mat('#c5d0da',.85),.175,3,0,wall);for(let z=-5;z<=5;z+=2)caja(.02,6,.035,mat('#50565b'),-.01,3,z,wall);add('dW',wall,'Pared reflectante',OR,6.2);axis(0,70,1.5);
 }else{span=2.1;mid=.65;baseGrid(2,.1,1.8,-.4);const drum=new T.Group();const shell=new T.Mesh(new T.CylinderGeometry(.175,.175,.16,48),mat('#48525e',.45,.3));shell.rotation.z=Math.PI/2;shell.position.set(-.087,.55,0);drum.add(shell);
 const head=new T.Mesh(new T.CylinderGeometry(.175,.175,.012,48),mat('#d7dee4',.85));head.rotation.z=Math.PI/2;head.position.set(-.006,.55,0);drum.add(head);
 for(const x of [-.168,-.015]){const rim=new T.Mesh(new T.TorusGeometry(.176,.009,8,48),mat('#8e9aa5',.35,.65));rim.rotation.y=Math.PI/2;rim.position.set(x,.55,0);drum.add(rim)}
 const t=new Tubos(.009,'#8e9aa5');for(let j=0;j<8;j++){const q=j*Math.PI/4,y=.55+.18*Math.cos(q),z=.18*Math.sin(q);t.seg([-.16,y,z],[-.015,y,z])}t.seg([-.09,.37,0],[-.09,.12,0]);for(const z of [-.17,.17])t.seg([-.09,.12,0],[-.22,.01,z]);t.seg([-.09,.12,0],[.02,.01,0]);t.construir(drum);add('source',drum,'Tambor',WHITE,1.05);
 for(const [key,col,title] of [['m1',OR,'Micro cercano'],['m2',CY,'Micro lejano']]){const g=new T.Group(),t=new Tubos(.006,'#646f7a');t.seg([.14,0,.13],[.14,.42,.13]);t.seg([.14,.42,.13],[.07,.55,0]);for(const q of [0,2*Math.PI/3,4*Math.PI/3])t.seg([.14,.035,.13],[.14+.09*Math.cos(q),.008,.13+.09*Math.sin(q)]);t.construir(g);
 const body=new T.Mesh(new T.CylinderGeometry(.013,.013,.105,16),mat('#303840',.5,.25));body.rotation.z=Math.PI/2;body.position.set(.065,.55,0);g.add(body);const capsule=new T.Mesh(new T.CylinderGeometry(.015,.015,.015,16),mat('#9aa3ad',.55,.45));capsule.rotation.z=Math.PI/2;capsule.position.set(.0075,.55,0);g.add(capsule);caja(.02,.028,.028,mat(col),.105,.55,0,g);add(key,g,title,col,key==='m1'?.68:.82)}
 for(const col of [OR,CY]){const geo=new T.BufferGeometry().setFromPoints([new T.Vector3(0,.55,0),new T.Vector3(0,.55,0)]);const line=new T.Line(geo,new T.LineDashedMaterial({color:col,transparent:true,opacity:.65,dashSize:.035,gapSize:.025,depthTest:false}));line.frustumCulled=false;line.renderOrder=6;scene.add(line);micPaths.push(line)}const tick=new Tubos(.0018,'#8496a6');for(let j=0;j<=15;j++)tick.seg([j*.1,.015,-.025],[j*.1,.015,.025]);tick.construir(scene);}
 const festival=['torre','calle','medida'].includes(p);const h=p==='micros'?.48:festival?3:1.5;
 const pos=p==='micros'?[1.55,1.12,2.15]:festival?[55,90,142]:p==='teatro'?[35,15,19]:[mid+span*.22,span*.48,span*.78];
 v.alejarMovil=festival?1:.45;v.controls.minDistance=p==='micros'?.3:2;v.controls.maxDistance=280;
 v.definirVistas({perspectiva:{pos,tgt:[mid,h,0]},lateral:{pos:[mid,h+span*.07,span*.99],tgt:[mid,h,0]},cenital:{pos:[mid,span*1.1,.01],tgt:[mid,0,0]}});v.ajustar();fitCurrent();v.vista('perspectiva',true);v.render();
 for(let i=0;i<16;i++){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(129*3),3));const l=new T.Line(geo,new T.LineBasicMaterial({color:CY,transparent:true,opacity:.8,depthWrite:false,toneMapped:false}));l.frustumCulled=false;l.visible=false;scene.add(l);waves.push(l);const halo=new T.Mesh(new T.RingGeometry(.97,1.03,96),new T.MeshBasicMaterial({color:CY,transparent:true,opacity:.12,depthWrite:false,depthTest:false,side:T.DoubleSide,toneMapped:false}));halo.rotation.x=-Math.PI/2;halo.visible=false;halo.renderOrder=7;scene.add(halo);pulseHalos.push(halo);if(festival){l.material.depthTest=false;l.material.blending=T.AdditiveBlending;l.renderOrder=8;const ring=new T.Mesh(new T.RingGeometry(.985,1,128),new T.MeshBasicMaterial({color:CY,transparent:true,opacity:.2,depthWrite:false,side:T.DoubleSide,toneMapped:false}));ring.rotation.x=-Math.PI/2;ring.renderOrder=4;ring.visible=false;scene.add(ring);footprints.push(ring)}}
 for(const col of [CY,OR]){const geo=new T.BufferGeometry();const a=new T.Float32BufferAttribute(new Float32Array(1024*64*6),3);geo.setAttribute('position',a);geo.setDrawRange(0,0);const line=new T.LineSegments(geo,new T.LineBasicMaterial({color:col,transparent:true,opacity:.63,depthWrite:false,depthTest:false,toneMapped:false}));line.frustumCulled=false;line.visible=false;line.renderOrder=8;scene.add(line);toneLines.push(line);const flash=new T.Mesh(new T.RingGeometry(.85,1.12,48),new T.MeshBasicMaterial({color:col,transparent:true,opacity:0,depthWrite:false,depthTest:false,side:T.DoubleSide,toneMapped:false}));flash.rotation.x=-Math.PI/2;flash.renderOrder=9;flash.visible=false;scene.add(flash);flashes.push(flash)}
 v.hooks.push(()=>{const w=canvasHost.clientWidth,h=canvasHost.clientHeight;const camera=cut?ortho:v.camera;if(cut){sizeCut();paintCut(w,h)}camera.updateMatrixWorld(true);note.style.display=w<480?'none':'';const occupied=[];for(const a of labels){if(a.el.style.display==='none')continue;const p=a.group.position.clone();p.y+=a.y;p.project(camera);const aw=a.el.offsetWidth,ah=a.el.offsetHeight;let x=Math.max(aw/2+5,Math.min(w-aw/2-5,(p.x*.5+.5)*w)),y=Math.max(ah+48,Math.min(h-8,(-p.y*.5+.5)*h));for(const q of occupied){if(Math.abs(x-q.x)<(aw+q.aw)/2+5&&Math.abs(y-q.y)<Math.max(ah,q.ah)+4)y=Math.min(h-8,q.y+ah+5)}occupied.push({x,y,aw,ah});a.el.style.left=x+'px';a.el.style.top=y+'px';a.el.style.visibility=p.z>1||Math.abs(p.x)>1.08||Math.abs(p.y)>1.08?'hidden':'visible'}return false});
 const cv=v.renderer.domElement;cv.style.touchAction='none';const plane=new T.Plane(new T.Vector3(0,1,0),0),hit=new T.Vector3();
 const pointers=new Map();let pan=false,pinch=0,offsetX=0,offsetZ=0,dragPlane=plane,dragPointer=null;
 const stop=e=>{e.preventDefault();e.stopImmediatePropagation()};
 const toPoint=e=>{const r=cv.getBoundingClientRect();return new T.Vector2(e.clientX-r.left,e.clientY-r.top)};
 const worldX=e=>{const r=cv.getBoundingClientRect();return cutX+(e.clientX-r.left-r.width/2)*cutWidth/r.width};
 const gap=()=>{const p=[...pointers.values()];return p.length===2?p[0].distanceTo(p[1]):0};
 const ray=new T.Raycaster(),ndc=new T.Vector2();
 function rayAt(e,camera){const r=cv.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1);camera.updateMatrixWorld(true);ray.setFromCamera(ndc,camera);return ray}
 function pick(e,camera){if(st?.locked||st?.hidden)return null;const p=toPoint(e),r=rayAt(e,camera);let best=null,depth=Infinity,near=Infinity;
 for(const a of labels){if(a.key==='source'||!a.group.visible||a.el.style.display==='none')continue;a.group.updateMatrixWorld(true);const hits=r.intersectObject(a.group,true);if(hits.length&&hits[0].distance<depth){best=a;depth=hits[0].distance}}
 if(best)return best;
 for(const a of labels){if(a.key==='source'||!a.group.visible||a.el.style.display==='none')continue;const ys=kind==='micros'?[.55,.3,.05]:a.key==='dW'?[.1,1.5,3,4.5,6]:a.key==='dT'&&kind==='torre'?[1,4,7,10]:[.4,1,1.5];
 for(const y of ys){const q=a.group.position.clone();q.y+=y;q.project(camera);const d=p.distanceTo(new T.Vector2((q.x*.5+.5)*cv.clientWidth,(-q.y*.5+.5)*cv.clientHeight));if(d<near&&d<38){best=a;near=d}}}return best}
 cv.addEventListener('wheel',e=>{if(cut){stop(e);zoomCut(Math.exp(Math.max(-300,Math.min(300,e.deltaY))*.002),worldX(e));v.pedir()}},{capture:true,passive:false});
 cv.addEventListener('pointerdown',e=>{const pt=toPoint(e);if(cut){stop(e);pointers.set(e.pointerId,pt);cv.setPointerCapture(e.pointerId);if(pointers.size===2){if(drag){change(drag,null,true);drag=null}pinch=gap();pan=false;return}}
 const a=pick(e,cut?ortho:v.camera);if(!a){if(cut)pan=true;return}
 stop(e);drag=kind==='medida'&&a.key==='dL'?'dM':a.key;dragPointer=e.pointerId;v.controls.enabled=false;cv.setPointerCapture(e.pointerId);
 dragPlane=kind==='micros'?new T.Plane(new T.Vector3(0,1,0),-.55):plane;
 if(cut){offsetX=a.group.position.x-worldX(e);offsetZ=a.group.position.z}else if(rayAt(e,v.camera).ray.intersectPlane(dragPlane,hit)){offsetX=a.group.position.x-hit.x;offsetZ=a.group.position.z-hit.z}else{drag=null;v.controls.enabled=true}
 pan=false;},true);
 cv.addEventListener('pointermove',e=>{if(cut&&pointers.has(e.pointerId)){stop(e);const old=pointers.get(e.pointerId),pt=toPoint(e);pointers.set(e.pointerId,pt);
 if(pointers.size===2){const next=gap();if(next>0&&pinch>0)zoomCut(pinch/next);pinch=next}
 else if(drag){const x=worldX(e)+offsetX;change(drag,kind==='micros'?{x,z:offsetZ}:x,false)}else if(pan){cutX-=(pt.x-old.x)*cutWidth/cv.clientWidth;sizeCut()}v.pedir();return}
 if(!cut&&drag&&e.pointerId===dragPointer){stop(e);if(rayAt(e,v.camera).ray.intersectPlane(dragPlane,hit)){const x=hit.x+offsetX,z=hit.z+offsetZ;change(drag,kind==='micros'?{x,z}:x,false)}v.pedir()}},true);
 const end=e=>{if(cut&&pointers.has(e.pointerId)){stop(e);pointers.delete(e.pointerId);pinch=0;pan=pointers.size===1}if(drag&&e.pointerId===dragPointer){stop(e);const k=drag;drag=null;dragPointer=null;v.controls.enabled=!cut;change(k,null,true)}v.pedir()};
 cv.addEventListener('pointerup',end,true);cv.addEventListener('pointercancel',end,true);return true}
 function cutBounds(){
 const fest=['torre','calle','medida'].includes(kind);
 return fest?[-16,Math.max(20,kind==='medida'?st.dM:Math.max(st.dL,st.dT))+10,15.5]:kind==='teatro'?[-6,26,7.5]:kind==='eco'?[-3,st.dW+5,6.5]:[-.4,Math.max(1.6,st.m2+.2),1.1];
 }
 function resetCut(){if(!ortho)return;const [lo,hi,top]=cutBounds(),w=canvasHost.clientWidth||1,h=canvasHost.clientHeight||1;cutX=(lo+hi)/2;cutWidth=Math.max(hi-lo,(top+1)*w/Math.max(1,h-112));cutY=Math.max(top*.5,(h/2- Math.max(85,h*.24))*cutWidth/w);sizeCut()}
 function sizeCut(){if(!ortho||!cutWidth)return;const w=canvasHost.clientWidth||1,h=canvasHost.clientHeight||1,half=cutWidth/2,vertical=half*h/w;
 ortho.left=-half;ortho.right=half;ortho.top=vertical;ortho.bottom=-vertical;ortho.position.set(cutX,cutY,150);ortho.up.set(0,1,0);ortho.lookAt(cutX,cutY,0);ortho.updateProjectionMatrix();ortho.updateMatrixWorld(true)}
 function zoomCut(f,anchor=cutX){if(!cutWidth)return;const [lo,hi]=cutBounds(),next=Math.max((hi-lo)/8,Math.min((hi-lo)*2,cutWidth*f));cutX=anchor+(cutX-anchor)*next/cutWidth;cutWidth=next;sizeCut()}
 function setCut(on){if(cut===on)return;cut=on;v.controls.enabled=!on;v.tween=null;v.scene.fog=on?null:normalFog;v.renderer.shadowMap.enabled=on?false:normalShadows;
 // Clip to a real longitudinal slice; retain centre aisle, PA, delay and draggable characters.
 const slice=kind==='micros'?2:2.6;v.renderer.localClippingEnabled=on;v.renderer.clippingPlanes=on?[new T.Plane(new T.Vector3(0,0,1),slice),new T.Plane(new T.Vector3(0,0,-1),slice)]:[];
 decor.forEach(o=>o.visible=!on);cutOnly.forEach(o=>o.visible=on);crowdMeshes.forEach(o=>o.visible=!on);cutCrowd.forEach(o=>o.visible=on);cutSceneKey='';cutDrawKey='';clock.style.display='none';drawing.style.display=on?'block':'none';viewButtons.forEach(b=>b.style.display=on?'none':'');cutButtons.forEach(b=>b.style.display=on?'':'none');
 note.textContent=on?'Corte a escala · arrastra el fondo para desplazar · pellizca o usa +/−':'Arrastra los elementos · gira desde el fondo';
 if(on)resetCut();v.pedir()
 }
 function paintCut(w,h){const key=[w,h,cutX,cutY,cutWidth,cutTime,st?.hidden,st?.dT,st?.dL,st?.dW,st?.dM,st?.m1,st?.m2,st?.m1Angle,st?.m2Angle,st?.T,st?.dly,st?.mdly,st?.byp,st?.tone,st?.freq,st?.visualCycles].join('|');if(key===cutDrawKey)return;cutDrawKey=key;drawCut(w,h)}
 function drawCut(w,h){
 if(!w||!h||!cutWidth||!cutModel)return;
 const dpr=Math.min(window.devicePixelRatio||1,2),W=Math.round(w*dpr),H=Math.round(h*dpr);if(drawing.width!==W||drawing.height!==H){drawing.width=W;drawing.height=H}
 const g=drawing.getContext('2d');g.setTransform(dpr,0,0,dpr,0,0);g.clearRect(0,0,w,h);
 const scale=w/cutWidth,X=x=>w/2+(x-cutX)*scale,Y=y=>h/2-(y-cutY)*scale,s=st,m=cutModel,t=cutTime,ground=Y(0),ey=kind==='micros'?.55:1.5;
 const [lo,hi]=cutBounds(),a=X(lo),b=X(hi);g.lineWidth=1;g.strokeStyle='#718492';g.beginPath();g.moveTo(a,ground);g.lineTo(b,ground);g.stroke();
 const fest=['torre','calle','medida'].includes(kind),fmt=(x,n=2)=>(Math.abs(x)<.5*10**(-n)?0:x).toLocaleString('es-ES',{maximumFractionDigits:n});
 const ticks=kind==='micros'?[.1,.2,.5]:fest?[5,10,20,50]:[1,2,5,10,20],step=ticks.find(x=>x*scale>=43)||ticks.at(-1);
 if(!s.hidden){g.fillStyle='#a5b6c4';g.font='10px system-ui';g.textAlign='center';g.strokeStyle='#516674';for(let x=Math.ceil(lo/step)*step;x<=hi+1e-8;x+=step){const px=X(x);g.beginPath();g.moveTo(px,ground);g.lineTo(px,ground+5);g.stroke();if(x>=-1e-8)g.fillText(fmt(x)+' m',px,ground+16)}
 const dims=kind==='micros'?[[0,objects.m1.position.x,OR],[0,objects.m2.position.x,CY]]:kind==='eco'?[[0,s.dW,OR]]:kind==='medida'?[[0,s.dM,CY]]:[[0,s.dL,CY],[s.dT,s.dL,OR]];
 dims.forEach(([p,q,col],i)=>{const y=ground+41+i*22,x0=X(p),x1=X(q);g.strokeStyle=col;g.fillStyle=col;g.beginPath();g.moveTo(x0,y-3);g.lineTo(x0,y+3);g.moveTo(x0,y);g.lineTo(x1,y);g.moveTo(x1,y-3);g.lineTo(x1,y+3);g.stroke();g.font='bold 10px system-ui';const d=kind==='micros'?(i===0?s.m1:s.m2):Math.abs(q-p);g.fillText(fmt(d)+' m · '+fmt(d/m.c*1000)+' ms',Math.max(49,Math.min(w-49,(x0+x1)/2)),y-6)})}
 if(kind==='eco'){g.strokeStyle='#c5d0da';g.lineWidth=3;g.beginPath();g.moveTo(X(s.dW),Y(6));g.lineTo(X(s.dW),ground);g.stroke()}clock.style.display=t==null?'none':'block';clock.textContent=t==null?'':s.tone?'Tono · animación lenta':'t = '+fmt(Math.max(0,t))+' ms';if(t==null)return;
 g.save();g.beginPath();g.rect(0,0,w,Math.min(h,Math.max(0,ground+1)));g.clip();
 function arc(x,r,col,clipX=null,alpha=.9,y=ey){if(!(r>0)||!Number.isFinite(r))return;g.save();if(clipX!=null){g.beginPath();g.rect(0,0,Math.max(0,Math.min(w,X(clipX))),h);g.clip()}g.strokeStyle=col;const fade=Math.max(.35,1-r/(cutWidth*1.6));g.beginPath();g.arc(X(x),Y(y),r*scale,0,Math.PI*2);g.globalAlpha=alpha*fade*.12;g.lineWidth=s.tone?5:12;g.stroke();g.globalAlpha=alpha*fade*.28;g.lineWidth=s.tone?3:6;g.stroke();g.globalAlpha=alpha*fade;g.lineWidth=s.tone?1.2:2.2;g.stroke();if(fest){const py=Y(y);for(const q of [x-r,x+r]){const px=X(q);if(px>=0&&px<=w){g.beginPath();g.moveTo(px,py-5);g.lineTo(px,py+5);g.stroke()}}}g.restore()}
 const radius=e=>(t-e)*m.c/1000;
 if(kind==='eco'){const r=radius(0);arc(0,r,CY,s.dW,r>s.dW?.5:1);if(r>s.dW)arc(2*s.dW,r,OR,s.dW)}
 else{const sources=kind==='micros'?[[0,0,CY,ey]]:kind==='medida'?[[0,0,CY,11.1]]:[[0,0,CY,fest?11.1:ey],[s.dT,m.ch[1].emit||0,OR,fest?7.9:ey]];for(const [x,e,col,y] of sources){let r=radius(e);if(s.tone){const lam=m.c/s.freq,max=Math.hypot(cutWidth+Math.abs(x-cutX),cutWidth*h/w);if(lam*scale>=3)for(const rr of crestRadii(m.c,s.freq,s.visualCycles||0,e,max))arc(x,rr,col,null,.64,y)}else arc(x,r,col,null,.95,y)}}
 if(!s.tone){const flash=(x,arrival,col)=>{const dt=t-arrival,duration=Math.max(.12,Math.max(...m.ch.map(c=>c.arr))*.045);if(dt>=0&&dt<duration){g.save();g.globalAlpha=1-dt/duration;g.strokeStyle=col;g.lineWidth=2;g.beginPath();g.arc(X(x),Y(ey),7+12*dt/duration,0,Math.PI*2);g.stroke();g.restore()}};
 if(kind==='micros'){flash(objects.m1.position.x,m.ch[1].capt,OR);flash(objects.m2.position.x,m.ch[0].capt,CY)}else if(kind==='eco'){flash(0,m.ch[1].arr,OR)}else if(kind==='medida'){flash(s.dM,m.ch[1].arr,OR)}else{flash(s.dL,m.ch[0].arr,CY);flash(s.dL,m.ch[1].arr,OR)}}
 g.restore();
 }
 function wave(i,center,r,col,y,clip,opacity=1){const l=waves[i];if(!l||r<=0||!Number.isFinite(r))return;l.visible=true;l.material.color.set(col);l.material.opacity=opacity*Math.max(.35,1-r/(kind==='micros'?3:180));const halo=pulseHalos[i];if(halo&&clip==null){halo.visible=true;halo.position.set(center,y,0);halo.scale.setScalar(r);halo.material.color.set(col);halo.material.opacity=l.material.opacity*.16}const a=l.geometry.attributes.position;for(let j=0;j<=128;j++){const theta=j/128*Math.PI*2;let x=center+Math.cos(theta)*r,z=Math.sin(theta)*r;if(clip!=null)x=Math.min(clip,x);a.setXYZ(j,x,y,z)}a.needsUpdate=true;const ring=footprints[i];if(ring){ring.visible=true;ring.position.set(center,.06,0);ring.scale.setScalar(r);ring.material.color.set(col);ring.material.opacity=opacity*.24}}
 function update(s,m,t){if(dead)return false;st=s;if(!names[s.p]&&s.p!=='calle'&&s.p!=='medida')return false;if(!v||kind!==s.p){if(!make(s.p))return false}cutModel=m;cutTime=t;setCut(!!s.view2d);
 for(const k of ['dT','dL','dW'])if(objects[k])objects[k].position.x=s[k];
 if(s.p==='micros')for(const k of ['m1','m2']){const a=s[k+'Angle']||0,o=objects[k];o.position.set(s[k]*Math.cos(a),0,s[k]*Math.sin(a));o.rotation.y=-a;const line=micPaths[k==='m1'?0:1];if(line){line.visible=!cut&&!s.hidden;line.geometry.attributes.position.setXYZ(1,o.position.x,.55,o.position.z);line.geometry.attributes.position.needsUpdate=true;line.computeLineDistances()}}
 if(s.p==='medida'){objects.dT.visible=false;objects.dL.position.x=s.dM;labels.find(a=>a.key==='dT').el.style.display='none';labels.find(a=>a.key==='dL').title='Micro de medida'}
 for(const a of labels){if(a.key==='source')continue;const val=s[s.p==='medida'&&a.key==='dL'?'dM':a.key];a.el.textContent=(s.hidden||!Number.isFinite(val))?a.title:a.title+' · '+val.toLocaleString('es-ES',{maximumFractionDigits:2})+' m'}
 waves.forEach(l=>l.visible=false);footprints.forEach(l=>l.visible=false);pulseHalos.forEach(l=>l.visible=false);toneLines.forEach(l=>l.visible=false);flashes.forEach(l=>l.visible=false);
 if(!cut&&t!=null){const c=m.c, y=s.p==='micros'?.55:['torre','calle','medida'].includes(s.p)?3:1.5,rad=e=>(t-e)*c/1000;let i=0;
 if(s.p==='eco'){const r=rad(0);if(r<=s.dW)wave(i++,0,r,CY,y,s.dW);else{wave(i++,0,r,CY,y,s.dW,.25);/* Reflected front is an arc from the image source; no physical emitter at the wall. */const l=waves[i++],a=l.geometry.attributes.position;let angle=Math.acos(Math.min(1,s.dW/r));for(let j=0;j<=128;j++){const q=Math.PI-angle+2*angle*j/128;a.setXYZ(j,2*s.dW+r*Math.cos(q),y,r*Math.sin(q))}a.needsUpdate=true;l.material.color.set(OR);l.material.opacity=.95;l.visible=true}}
 else{const src=s.p==='micros'||s.p==='medida'?[[0,0,CY]]:[[0,0,CY],[s.dT,m.ch[1].emit||0,OR]];for(const [x,e,col] of src){const r=rad(e);if(s.tone){const max=s.p==='micros'?2.4:s.p==='teatro'?28:Math.max(100,s.dL+15,s.dT+15);const line=toneLines[i++],a=line.geometry.attributes.position;let n=0;const lam=c/s.freq;const minVisible=s.p==='micros'?.012:s.p==='teatro'?.14:.45;if(lam>=minVisible){for(const rr of crestRadii(c,s.freq,s.visualCycles||0,e,max)){for(let j=0;j<64;j++){const q=j/64*Math.PI*2,p=(j+1)/64*Math.PI*2;a.setXYZ(n++,x+rr*Math.cos(q),y,rr*Math.sin(q));a.setXYZ(n++,x+rr*Math.cos(p),y,rr*Math.sin(p))}}a.needsUpdate=true;line.geometry.setDrawRange(0,n);line.visible=n>0}}else wave(i++,x,r,col,y,null,.9)}}
 if(!s.tone){const duration=Math.max(.12,Math.max(...m.ch.map(q=>q.arr))*.07);const targets=s.p==='micros'?[[objects.m2,m.ch[0].capt],[objects.m1,m.ch[1].capt]]:s.p==='eco'?[[objects.source,0],[objects.source,m.ch[1].arr]]:s.p==='medida'?[[objects.dL,0],[objects.dL,m.ch[1].arr]]:[[objects.dL,m.ch[0].arr],[objects.dL,m.ch[1].arr]];targets.forEach(([o,arrival],j)=>{const dt=t-arrival;if(!o||dt<0||dt>duration)return;const f=flashes[j],p=dt/duration,k=s.p==='micros'?.045:s.p==='teatro'?.28:1.0;f.visible=true;f.position.set(o.position.x,s.p==='micros'?.55:.08,o.position.z);f.scale.setScalar(k*(1+p*1.8));f.material.opacity=(1-p)*.85})}
 }
 if(cut){sizeCut();paintCut(canvasHost.clientWidth,canvasHost.clientHeight);const key=[kind,s.dT,s.dL,s.dW,s.dM,s.m1,s.m2,s.m1Angle,s.m2Angle,cutX,cutY,cutWidth].join('|');if(key!==cutSceneKey){cutSceneKey=key;v.pedir()}}else v.pedir();return true}
 return {update,destroy(){dead=true;v?.destruir();v=null;host.replaceChildren()}};
}
