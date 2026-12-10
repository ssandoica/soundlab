// Ejecutar: node electroacustica/ud2/propagacion/pruebas/fisica.test.mjs
// Carga el mismo ES module del navegador sin exigir package.json type=module.
import {readFile} from 'node:fs/promises';
const src=await readFile(new URL('../fisica.js',import.meta.url),'utf8');
const f=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
function runTests(f){
let n=0; const near=(a,b,t=1e-9)=>{n++;if(!(Math.abs(a-b)<=t))throw Error(`Esperado ${b}, obtenido ${a} (tol ${t})`)};
const equal=(a,b)=>{n++;if(!Object.is(a,b))throw Error(`Esperado ${b}, obtenido ${a}`)};
const rejects=(fn)=>{n++;try{fn()}catch(e){if(e instanceof RangeError||e instanceof TypeError)return;throw e}throw Error("Debía rechazar la entrada")};
// Ejercicios REV10: 13–15, 31–33, 51–61.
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
return n;
}
console.log(runTests(f)+' comprobaciones correctas');
