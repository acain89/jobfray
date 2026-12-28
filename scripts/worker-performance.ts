// Synthetic local measurements, no database or external-provider access.
import {writeFileSync} from "node:fs";
import assert from "node:assert/strict";
import {MemoryRepository} from "../lib/core/repository";
import {drainNotifications} from "../lib/core/worker-notifications";
import {workerConfiguration} from "../lib/core/worker-configuration";
import {drainWork} from "../lib/core/worker-drain";
import type {Outbox} from "../lib/core/model";
import {PaymentOperations} from "../lib/core/payment-operations";
import {RefundFixtureAdapter} from "../tests/financial-provider-fixture";
import type {BookingService} from "../lib/core/booking";
async function main(){
const now=new Date("2026-12-27T12:00:00Z"),results:unknown[]=[];
for(const volume of [100,1000,10000]){
 const repo=new MemoryRepository();await repo.transaction([],async tx=>{for(let i=0;i<volume;i++)await tx.put("outbox",{id:"perf-"+String(i).padStart(6,"0"),businessId:null,destination:"synthetic@example.test",channel:"EMAIL",kind:"TEST",body:"Synthetic only",key:"perf-"+i,state:"PENDING",attempts:0,availableAt:now.toISOString(),leaseUntil:null} satisfies Outbox);});
 let delivered=0,peak=0,active=0;const start=performance.now(),rss=process.memoryUsage().rss;
 const tick=await drainNotifications(repo,{send:async()=>{active++;peak=Math.max(peak,active);await new Promise(r=>setTimeout(r,2));delivered++;active--;}},workerConfiguration({JOBFRAY_WORKER_NOTIFICATION_MS:"5000"}),now);
 assert.ok(delivered<=100&&peak<=2);results.push({type:"notifications",pending:volume,processed:tick.attempted,durationMs:performance.now()-start,providerLatencyMs:2,peakProviderConcurrency:peak,rssBeforeBytes:rss,rssAfterBytes:process.memoryUsage().rss,boundedSingleTick:true,repository:"MemoryRepository; full-state cloning is not PostgreSQL performance"});
}
for(const volume of [100,1000]){let processed=0;const start=performance.now();const result=await drainWork([{name:"financial",limit:Math.min(volume,25),run:async()=>{await new Promise(r=>setTimeout(r,2));processed++;return 1;}}],start+5000);assert.equal(processed,25);results.push({type:"financial-scheduler-only",pending:volume,processed,durationMs:performance.now()-start,providerLatencyMs:2,result,limitation:"Measures bounded serial orchestration, not payment/database throughput"});}
for(const volume of [100,1000]){const repo=new MemoryRepository();await repo.transaction([],async tx=>{for(let i=0;i<volume;i++)await tx.put("operations",{id:"unpaid-"+String(i).padStart(6,"0"),businessId:null,kind:"CHECKOUT_RECONCILE",state:"PENDING",attempts:0,availableAt:now.toISOString(),leaseUntil:null,payload:{sessionId:"cs_synthetic_"+i,expiresAt:new Date(+now-1000).toISOString()}});});let reads=0;const adapter=new RefundFixtureAdapter({status:async()=>{reads++;await new Promise(r=>setTimeout(r,2));return {status:"expired",paid:false};}}),operations=new PaymentOperations(repo,adapter,{} as BookingService),start=performance.now();const result=await operations.run(now,{limit:25,recoveryLimit:0,reconcileLimit:0,historyLimit:0,processRefunds:false,deadline:start+5000});assert.equal(reads,25);assert.equal((await repo.transaction([],tx=>tx.find("operations",{kind:"CHECKOUT_RECONCILE",state:"DONE"}))).length,25);results.push({type:"actual-PaymentOperations-unpaid-reconciliation",pending:volume,processed:reads,durationMs:performance.now()-start,providerLatencyMs:2,result,limitation:"Actual operation claims/fences/completion with memory repository and mocked expired-unpaid provider; no successful-payment or PostgreSQL throughput claim"});}
writeFileSync("artifacts/assignment5-worker-performance.json",JSON.stringify({synthetic:true,productionVerified:false,results},null,2));console.log(JSON.stringify(results));

}
void main();
