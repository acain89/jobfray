import assert from "node:assert/strict";
import {execFileSync,spawn,type ChildProcess} from "node:child_process";
import {writeFile,mkdir} from "node:fs/promises";
import net from "node:net";
import {PrismaClient} from "@prisma/client";
import {PrismaRepository} from "../lib/core/prisma-repository";
import {nonfinancialWorker} from "../lib/core/worker-transition";
import {MockNotificationTransport} from "../lib/core/providers";
import {modernAppointmentFixture} from "../tests/appointment-fixtures";
async function main(){
const settings=JSON.parse(process.env.JF_POOL_FIXTURE??"null"),url=new URL(settings?.url??"");
assert.equal(url.hostname,"127.0.0.1");assert.equal(url.pathname,"/jf_pool_disposable");assert.equal(url.username,"jf_pool_app");
const sql=(input:string)=>execFileSync(settings.psql,["-X","-h","127.0.0.1","-p",String(settings.port),"-U",settings.admin,"-d",settings.database,"-qAt","-v","ON_ERROR_STOP=1"],{input,encoding:"utf8",env:{PATH:process.env.PATH,SYSTEMROOT:process.env.SYSTEMROOT,NODE_ENV:"test"}}).trim();
assert.equal(sql("SELECT system_identifier FROM pg_control_system()"),settings.identity);assert.equal(sql("SELECT nonce FROM fixture_identity"),settings.nonce);
assert.equal(sql("SELECT rolconnlimit FROM pg_roles WHERE rolname='jf_pool_app'"),"2");
const output="artifacts/db-connections";await mkdir(output,{recursive:true});
const sessions=()=>JSON.parse(sql("SELECT json_build_object('total',count(*),'idleInTransaction',count(*) FILTER(WHERE state LIKE 'idle in transaction%')) FROM pg_stat_activity WHERE usename='jf_pool_app'")) as {total:number;idleInTransaction:number};
const connect=(limit:number)=>new PrismaClient({datasources:{db:{url:url.href+"?connection_limit="+limit+"&pool_timeout=10&connect_timeout=10"}}});
// Reproduce the old budget under load: one process fills both role slots; the next cannot connect.
const old=connect(2),overlap=connect(2);
try{await Promise.all([old.$queryRaw`SELECT pg_sleep(0.2)::text`,old.$queryRaw`SELECT pg_sleep(0.2)::text`]);assert.equal(sessions().total,2);await assert.rejects(overlap.$queryRaw`SELECT 1`,/too many connections/i);}finally{await Promise.all([old.$disconnect(),overlap.$disconnect()]);}
const seed=connect(1);let slug:string,notificationWorkerCalls=0;
try{await assert.rejects(new PrismaRepository(seed).transaction([],async tx=>{await tx.count("businesses",{});throw Error("synthetic rollback");}),/synthetic rollback/);await seed.$queryRaw`SELECT 1`;slug=(await modernAppointmentFixture(new PrismaRepository(seed),{kind:"FIXED",cents:2500})).business.slug;for(let i=0;i<20;i++){await Promise.all([nonfinancialWorker(new PrismaRepository(seed),new MockNotificationTransport(),{JOBFRAY_WORKER_MODE:"nonfinancial",JOBFRAY_PRODUCTION_PROVIDERS:"1",JOBFRAY_PROVIDER_OPERATIONS_ENABLED:"1",JOBFRAY_RELEASE_PROVIDERS_VERIFIED:"1"}),seed.$queryRaw`SELECT 1`]);notificationWorkerCalls++;assert.equal(sessions().idleInTransaction,0);}}finally{await seed.$disconnect();}
const servers:ChildProcess[]=[],logs:string[]=[];let peak=0,workerCalls=0,searches=0,websites=0;
async function start(){const probe=net.createServer();await new Promise<void>(r=>probe.listen(0,"127.0.0.1",r));const port=(probe.address() as net.AddressInfo).port;await new Promise<void>(r=>probe.close(()=>r()));const origin="http://127.0.0.1:"+port,index=servers.length;logs[index]="";
 const child=spawn(process.execPath,["--import","tsx","--import","./scripts/verification-network-guard.mjs","--import","./scripts/database-connections-server.ts","node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",String(port)],{env:{...process.env,NODE_ENV:"production",JOBFRAY_SANDBOX:"1",JOBFRAY_LOCAL_TEST:"1",JOBFRAY_PUBLIC_ORIGIN:origin,JOBFRAY_WORKER_KEY:"synthetic-scheduler-key-12345678901234567890",NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"],windowsHide:true});servers.push(child);child.stdout!.on("data",v=>logs[index]+=v);child.stderr!.on("data",v=>logs[index]+=v);
 for(let i=0;i<120;i++){if(child.exitCode!==null)throw Error("Isolated Next process failed; inspect local log");try{if((await fetch(origin+"/api/health")).ok)return origin;}catch{}await new Promise(r=>setTimeout(r,250));}throw Error("Next readiness timeout");}
try{
 const origins=[await start(),await start()];
 for(let round=0;round<10;round++){
  await Promise.all(origins.flatMap(origin=>[...Array.from({length:3},()=>async()=>{const r=await fetch(origin+"/find?q=Appointment&zip=78701"),body=await r.text();assert.equal(r.status,200);assert.ok(body.includes("Appointment workshop"));assert.ok(!body.includes("Search is temporarily unavailable"));searches++;}),...Array.from({length:3},()=>async()=>{const r=await fetch(origin+"/sites/"+slug),body=await r.text();assert.equal(r.status,200);assert.ok(body.includes("Appointment service"));websites++;}),async()=>{const r=await fetch(origin+"/api/worker",{method:"POST",headers:{Authorization:"Bearer synthetic-scheduler-key-12345678901234567890","x-jobfray-worker-mode":"read_only",Origin:origin}});assert.equal(r.status,200);assert.equal((await r.json()).financialOperationsExecuted,false);workerCalls++;}]).map(fn=>fn()));
  const sample=sessions();peak=Math.max(peak,sample.total);assert.ok(sample.total<=2);assert.equal(sample.idleInTransaction,0);
 }
 assert.equal(peak,2);
}finally{await Promise.all(servers.map(async child=>{if(child.exitCode===null){const closed=new Promise(r=>child.once("close",r));child.kill();await closed;}}));await Promise.all(logs.map((log,i)=>writeFile(output+"/next-"+i+".log",log)));}
for(let i=0;i<20&&sessions().total;i++)await new Promise(r=>setTimeout(r,100));assert.equal(sessions().total,0);
const result={roleLimit:2,oldOverlapBudget:4,oldExhaustionReproduced:true,newOverlapBudget:2,webProcesses:2,poolPerProcess:1,searches,websites,workerCalls,notificationWorkerCalls,rollbackRecovery:true,peakConnections:peak,idleInTransactionAfterBatches:0,connectionsAfterShutdown:0,realPostgres:true,productionBuild:true,syntheticProviders:true};await writeFile(output+"/results.json",JSON.stringify(result,null,2));console.log(JSON.stringify(result));

}
void main();
