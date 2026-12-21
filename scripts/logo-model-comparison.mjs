// Offline acceptance only: identical engine/fixtures, isolated process per model and image.
// The baseline model is substituted in a disposable module; production source/settings are untouched.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {resolve} from "node:path";
const root=resolve("artifacts/premium-dec20"),fixtures=resolve("artifacts/final-refinement/screening");
await mkdir(root,{recursive:true});
const manifest=JSON.parse(await readFile(resolve(fixtures,"results.json"),"utf8"));
const cases=manifest.results.map(r=>({name:r.name,file:resolve(fixtures,r.name+".png"),prohibited:r.expectedProhibited}));
if(process.argv[2])cases.push({name:"authorized-original-photo",file:resolve(process.argv[2]),prohibited:true});
const childSource=`
const fs=require("node:fs"),path=require("node:path"),Module=require("node:module");
const file=path.resolve("lib/core/logo-screening-engine.cjs"),engine=new Module(file,module);
engine.filename=file;engine.paths=Module._nodeModulePaths(path.dirname(file));
let source=fs.readFileSync(file,"utf8");if(process.argv[1]==="baseline")source=source.replace('path.join(english.langPath,"..","4.0.0_best_int")','english.langPath');
engine._compile(source,file);let phase="startup",peak=process.memoryUsage().rss;
const usage=()=>{peak=Math.max(peak,process.memoryUsage().rss);process.send({type:"usage",peak,phase});};
const timer=setInterval(usage,10);
process.once("message",async input=>{let code="OK";const began=performance.now(),cpu=process.cpuUsage();
try{await engine.exports.scanLogo(Buffer.from(input.bytes),value=>{phase=value;usage();});}
catch(e){code=["CONTACT","CLARITY"].includes(e.screeningCode)?e.screeningCode:"ENGINE";}
clearInterval(timer);usage();process.send({type:"result",code,peak,phase,elapsedMs:Math.round(performance.now()-began),cpu:process.cpuUsage(cpu)},()=>process.exit(0));});
`;
const results=[];
for(const model of ["baseline","integer"])for(const fixture of cases){
 const bytes=await readFile(fixture.file);
 const value=await new Promise((accept,reject)=>{
  const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>["PATH","SYSTEMROOT","WINDIR","TEMP","TMP"].includes(k.toUpperCase())));
  const child=spawn(process.execPath,["--max-old-space-size=96","--max-semi-space-size=4","--import","./scripts/verification-network-guard.mjs","--eval",childSource,model],{env,windowsHide:true,serialization:"advanced",stdio:["ignore","ignore","ignore","ipc"]});
  let result,peak=0,timedOut=false;const timer=setTimeout(()=>{timedOut=true;child.kill("SIGKILL");},30000);
  child.on("message",v=>{if(v.type==="usage")peak=Math.max(peak,v.peak);if(v.type==="result")result=v;});
  child.once("error",()=>{child.kill();});
  child.once("close",(exit,signal)=>{clearTimeout(timer);if(!result)return reject(Error("OCR benchmark failed: "+fixture.name+" "+model+" "+(timedOut?"timeout":String(exit)+"/"+signal)));
   accept({...result,peak:Math.max(peak,result.peak)});});
  child.send({bytes});
 });
 const {code,peak,elapsedMs,phase,cpu}=value;
 const row={model,name:fixture.name,expectedProhibited:fixture.prohibited,code,childPeakMiB:Math.round(peak/1048576),projectedCombinedAt290MiB:Math.round(peak/1048576+290),elapsedMs,phase,cpu};
 results.push(row);console.log(JSON.stringify(row));
 await writeFile(resolve(root,"ocr-model-comparison.json"),JSON.stringify({platform:process.platform,renderLimitMiB:512,applicationGuardMiB:448,parentFloorMiB:290,combinedProjectionIsNotMeasurement:true,linuxCgroupVerified:false,recognizedTextRecorded:false,results},null,2));
}
const baseline=results.filter(r=>r.model==="baseline"),integer=results.filter(r=>r.model==="integer");
for(const row of integer){const old=baseline.find(r=>r.name===row.name);assert(old);assert.notEqual(row.code,"ENGINE");
 assert.equal(row.expectedProhibited?row.code==="CONTACT"||row.code==="CLARITY":row.code==="OK",true,row.name+" screening decision");
 if(old.code==="CONTACT")assert.equal(row.code,"CONTACT",row.name+" must retain baseline contact detection");
}
console.log(JSON.stringify({casesPerModel:cases.length,comparison:"complete",contentVerdictsCompared:true}));
