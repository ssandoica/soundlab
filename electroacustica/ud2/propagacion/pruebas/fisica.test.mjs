// Ejecutar: node electroacustica/ud2/propagacion/pruebas/fisica.test.mjs
// Carga el mismo ES module del navegador sin exigir package.json type=module.
import {readFile} from 'node:fs/promises';
const src=await readFile(new URL('../fisica.js',import.meta.url),'utf8');
const f=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
function runTests(f){
let n=0; const near=(a,b,t=1e-9)=>{n++;if(!(Math.abs(a-b)<=t))throw Error(`Esperado ${b}, obtenido ${a} (tol ${t})`)};
const equal=(a,b)=>{n++;if(!Object.is(a,b))throw Error(`Esperado ${b}, obtenido ${a}`)};
const rejects=(fn)=>{n++;try{fn()}catch(e){if(e instanceof RangeError||e instanceof TypeError)return;throw e}throw Error("Debía rechazar la entrada")};
// Ejercicios REV10: 13–15, 31–33, 51–62 y 64.
near(f.intensityAt("point",20,10),0.015915494309189534);
near(f.intensityAt("line",20,5,3),0.2122065907891938);
near(f.intensityAt("point",20,5),0.06366197723675814);
near(f.surfaceArea("point",10),400*Math.PI);
near(f.surfaceArea("line",5,3),30*Math.PI);
near(f.levelAtDistance("point",100,10,40),87.95880017344075);
near(f.levelAtDistance("line",100,10,40),93.97940008672037);
near(f.powerToLevelDb(.1),110);
near(f.levelDbToPower(95),.003162277660168379);
near(f.intensityAt("point",3,2),.05968310365946075);
near(f.intensityAt("point",3,20),.0005968310365946075);
near(f.intensityToLevelDb(f.intensityAt("point",3,2)),107.75851424630942,0.001);
near(f.intensityToLevelDb(f.intensityAt("point",3,20)),87.75851424630942,0.001);
near(f.levelAtDistance("point",80,10,20),73.97940008672037);
near(f.levelAtDistance("point",102,3,30),82);
near(f.distanceForLevel(100,5,80),50);
near(f.levelAtDistance("point",90,16,1),114.0823996531185);
near(f.levelAtDistance("line",102,25,200),92.96910013008056);
near(f.powerChangeDb(250,500),3.010299956639812);
near(f.powerForLevelChange(250,10),2500);
near(f.sumEnergyLevelsDb([80,80]),83.01029995663981);
near(f.sumEnergyLevelsDb([65,63]),67.1244260279434,.001);
near(f.pressureToLevelDb(2),100);
near(f.levelDbToPressure(100),2);
near(f.dbToAmplitudeRatio(-20),.1);
for(const [rev,expected] of [[86,10**(-.3)],[80,1],[68,10**.6]]){
 const base=f.roomAt({directAt1mDb:80,reverberantLevelDb:rev,distanceM:expected});
 near(base.criticalDistanceM,expected);near(base.directLevelDb,rev);near(base.totalLevelDb,rev+3.010299956639812);
 const louder=f.roomAt({directAt1mDb:92,reverberantLevelDb:rev+12,distanceM:expected});
 near(louder.criticalDistanceM,expected);near(louder.totalLevelDb-base.totalLevelDb,12);
 const far=f.roomAt({directAt1mDb:80,reverberantLevelDb:rev,distanceM:expected*3});
 near(far.reverberantLevelDb,rev);near(far.directLevelDb-rev,-9.542425094393248);
}
for(const source of ["point","line"]){for(let i=1;i<=200;i++){const r=i/7, p=i/11, j=f.intensityAt(source,p,r,3), k=f.intensityAt(source,p,2*r,3);near(k/j,source==="point"?.25:.5);near(f.distanceLossDb(source,r,2*r),source==="point"?6.020599913279624:3.010299956639812);near(f.levelDbToIntensity(f.intensityToLevelDb(j)),j,1e-10);near(f.levelDbToPower(f.powerToLevelDb(p)),p,1e-10)}}
equal(f.intensityToLevelDb(0),-Infinity);equal(f.levelDbToPressure(-Infinity),0);equal(f.sumEnergyLevelsDb([]),-Infinity);equal(f.sumEnergyLevelsDb([-Infinity,-Infinity]),-Infinity);near(f.sumEnergyLevelsDb([-Infinity,80]),80);
rejects(()=>f.surfaceArea("invalid",2));rejects(()=>f.surfaceArea("line",2));rejects(()=>f.intensityAt("point",-1,5));rejects(()=>f.distanceLossDb("point",0,10));rejects(()=>f.roomAt({directAt1mDb:80,reverberantLevelDb:80,distanceM:0}));rejects(()=>f.powerChangeDb(0,2));rejects(()=>f.sumEnergyLevelsDb([NaN]));rejects(()=>f.pressureToLevelDb(-1));

 // EJ. 33: aproximación literal de 11 dB, no 10·log(4π).
 near(f.levelFromSwlDb(120,10),89);
 near(f.swlForLevelDb(100,8),129.06179973983887);
 near(f.levelDbToPower(f.swlForLevelDb(100,8)),8.05712263548267,1e-8);
 near(f.levelFromSwlDb(f.swlForLevelDb(100,8),8),100);
 // EJ. 62 y 64, referencias sin redondear.
 near(f.equalSourcesLevelDb(76,4),82.02059991327963);
 near(f.equalSourcesLevelDb(76,10),86);
 near(f.subtractEnergyLevelsDb(90,85),88.34911461373274,1e-6);
 near(f.subtractEnergyLevelsDb(88,85),84.97937560071716,1e-6);
 near(f.subtractEnergyLevelsDb(f.sumEnergyLevelsDb([80,80]),80),80);
 equal(f.subtractEnergyLevelsDb(80,80),-Infinity);
 equal(f.subtractEnergyLevelsDb(-Infinity,-Infinity),-Infinity);
 equal(f.subtractEnergyLevelsDb(80,-Infinity),80);
 equal(f.equalSourcesLevelDb(-Infinity,4),-Infinity);
 equal(f.levelFromSwlDb(-Infinity,1),-Infinity);
 rejects(()=>f.subtractEnergyLevelsDb(80,81));
 rejects(()=>f.subtractEnergyLevelsDb(NaN,80));
 rejects(()=>f.equalSourcesLevelDb(76,0));
 rejects(()=>f.equalSourcesLevelDb(76,1.5));
 rejects(()=>f.levelFromSwlDb(120,0));
 rejects(()=>f.swlForLevelDb(100,-1));
 // Capturas de la maqueta de festival.
 near(f.levelAtDistance("point",100,10,25.6),91.83520069376301);
 near(f.levelAtDistance("line",100,10,25.6),95.9176003468815);
 near(f.levelAtDistance("line",100,10,56.4),92.487207421923,0.001);
 for(let i=1;i<=200;i++){
  const r=i/7, l=50+i/2, known=l-1-i/20;
  near(f.swlForLevelDb(f.levelFromSwlDb(l,r),r),l);
  near(f.equalSourcesLevelDb(l,i),f.sumEnergyLevelsDb(Array(i).fill(l)));
  near(f.subtractEnergyLevelsDb(f.sumEnergyLevelsDb([l,known]),known),l);
 }
return n;
}
console.log(runTests(f)+' comprobaciones correctas');
