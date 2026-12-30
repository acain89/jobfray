import {financialHeartbeat,observeOperationalHealth,deliverOperationalIncident,observeIncident} from "./operational-monitoring";
import {randomUUID} from "node:crypto";
import type {BookingService} from "./booking";
import type {PaymentOperations} from "./payment-operations";
import type {Repository} from "./repository";
import type {NotificationTransport} from "./providers";
import {AppError} from "./validation";
import {workerConfiguration} from "./worker-configuration";
import {drainWork} from "./worker-drain";
import {drainNotifications} from "./worker-notifications";
import {collectWorkerHealth} from "./worker-health";
export const FINANCIAL_WORKER_ID="financial-worker:minute";
/** One financial coordinator; delivery has an independent budget, never another financial mutation lane. */
export async function financialWorker(repo:Repository,payments:PaymentOperations,booking:BookingService,notifications:NotificationTransport,env:Readonly<Record<string,string|undefined>>=process.env,now=new Date(),context:{source?:string;scheduledAt?:string|null;commit?:string|null;clock?:()=>number;monitoringTransport?:import("../integrations/http").Transport}={},storage?:import("../integrations/cloudinary").MediaStorage){
 if(env.JOBFRAY_WORKER_MODE!=="financial"||["JOBFRAY_DATABASE_ENABLED","JOBFRAY_RELEASE_DB_VERIFIED","JOBFRAY_PRODUCTION_PROVIDERS","JOBFRAY_PROVIDER_OPERATIONS_ENABLED","JOBFRAY_RELEASE_PROVIDERS_VERIFIED"].some(key=>env[key]!=="1"))throw new AppError("Financial worker transition is not authorized",403);
 const config=workerConfiguration(env),clock=context.clock??(()=>performance.now()),began=clock(),deadline=began+Math.max(1000,config.budgetMs-2500),liveDeadline=deadline-config.historyMs,at=()=>new Date(now.getTime()+clock()-began),token=randomUUID();let cancelled=false;
 const claimed=await repo.transaction([FINANCIAL_WORKER_ID],async tx=>{const old=await tx.get("operations",FINANCIAL_WORKER_ID);if(context.source==="cron"&&context.scheduledAt&&typeof old?.payload.lastSuccessfulSchedule==="string"&&context.scheduledAt<=old.payload.lastSuccessfulSchedule)return false;if(old?.state==="RUNNING"&&old.leaseUntil&&Date.parse(old.leaseUntil)>now.getTime())return false;await tx.put("operations",{id:FINANCIAL_WORKER_ID,businessId:null,kind:"FINANCIAL_WORKER",state:"RUNNING",availableAt:now.toISOString(),attempts:(old?.attempts??0)+1,leaseUntil:new Date(now.getTime()+900000).toISOString(),leaseToken:token,payload:{...old?.payload,startedAt:now.toISOString(),source:context.source??"authenticated",scheduledAt:context.scheduledAt??null,commit:context.commit??null,previousCompletedAt:old?.payload.completedAt??old?.payload.previousCompletedAt??null}});return true;});
 if(!claimed)return {mode:"financial",authenticated:true,executionAccepted:true,skipped:true,financialOperationsExecuted:false,mutationsExecuted:false};
 const owned=async()=>{await repo.transaction([FINANCIAL_WORKER_ID],async tx=>{const row=await tx.get("operations",FINANCIAL_WORKER_ID);if(row?.leaseToken!==token||row.state!=="RUNNING"){cancelled=true;throw new AppError("Financial worker lease changed",409);}await tx.put("operations",{...row,leaseUntil:new Date(at().getTime()+900000).toISOString()});});};
 try{
  const base={limit:1,recoveryLimit:0,reconcileLimit:0,historyLimit:0,deadline:liveDeadline};let expired=0,operations=0,refunds=0;
  const financial=async()=>{
   const live=await drainWork([
    {name:"checkouts",limit:config.recoveries,run:remaining=>booking.recoverCheckouts(at(),Math.min(1,remaining),liveDeadline)},
    {name:"events",limit:config.events,run:async()=>{const result=await payments.run(at(),{...base,processRefunds:false});operations+=result.operations;return result.operations;}},
    {name:"refunds",limit:env.JOBFRAY_REFUND_PROCESSING_ENABLED==="1"?config.refunds:0,run:async()=>{const result=await payments.run(at(),{...base,processEvents:false,processRefunds:true,includeProgress:true});refunds+=result.refunds;return result.progress?.refundRows??result.refunds;}},
    {name:"financial",limit:config.reconciliations,run:()=>payments.reconcileDue(at(),1,liveDeadline)},
    {name:"holds",limit:1,run:async()=>{expired=await booking.reconcile(at(),config.holds);return 1;}}
   ],liveDeadline,clock,owned);
   let history:{scanned:number;queued:number;complete:boolean}|null=null,historyAttempts=0;
   if(clock()<deadline){await owned();history=await payments.scanHistory(at(),config.historyScan);while(historyAttempts<config.historyObservations&&clock()<deadline){await owned();if(clock()>=deadline)break;const n=await payments.verifyHistory(at());if(!n)break;historyAttempts+=n;}}
   return {live,history,historyAttempts};
  };
  // Financial work is initiated first. Notification progress never waits behind Stripe/history latency.
  const outcomes=await Promise.allSettled([financial(),drainNotifications(repo,notifications,config,now,()=>cancelled?Infinity:clock(),owned)]);
  const failed=outcomes.find(r=>r.status==="rejected");if(failed?.status==="rejected")throw failed.reason;
  const finance=outcomes[0],delivery=outcomes[1];if(finance?.status!=="fulfilled"||delivery?.status!=="fulfilled")throw new Error("Worker outcomes unavailable");
  let retention:Awaited<ReturnType<typeof import("./retention").retentionWorker>>|{skipped:true;reason:string}|undefined;
  if(env.JOBFRAY_RETENTION_MODE&&env.JOBFRAY_RETENTION_MODE!=="disabled"){try{await owned();retention=clock()+5000<deadline?await(await import("./retention")).retentionWorker(repo,storage,env,at(),{budgetMs:Math.min(10000,Math.max(0,deadline-clock()))}):{skipped:true,reason:"FINANCIAL_PRIORITY"};}catch{retention={skipped:true,reason:"RETENTION_RETRY_REQUIRED"};}}
  await owned();const health=await repo.transaction([],tx=>collectWorkerHealth(tx,at())),alerts={operations:health.failed.count,refunds:health.queues.REFUND_FAILED?.count??0};
  const result={mode:"financial",authenticated:true,executionAccepted:true,skipped:false,providers:{operations,refunds},expired,notificationAttempts:delivery.value.attempted,notificationQuarantined:delivery.value.quarantined,alerts,financialOperationsExecuted:true,mutationsExecuted:true,workloads:finance.value,notificationBatches:delivery.value.batches,durationMs:Math.round(clock()-began),budgetMs:config.budgetMs,...(retention?{retention}:{})};
  await repo.transaction([FINANCIAL_WORKER_ID],async tx=>{const row=await tx.get("operations",FINANCIAL_WORKER_ID);if(row?.leaseToken!==token||row.state!=="RUNNING")throw new AppError("Financial worker lease changed",409);await tx.put("operations",{...row,state:"DONE",leaseUntil:null,payload:{...row.payload,completedAt:at().toISOString(),...(context.source==="cron"&&context.scheduledAt?{lastSuccessfulSchedule:context.scheduledAt}:{}),durationMs:result.durationMs,health,result}});});
  console.log(JSON.stringify({event:"jobfray.worker_completed",durationMs:result.durationMs,operations,refunds,notifications:result.notificationAttempts,notificationQuarantined:result.notificationQuarantined,historyScanned:finance.value.history?.scanned??0,historyAttempted:finance.value.historyAttempts}));if(alerts.operations||alerts.refunds)console.error(JSON.stringify({event:"jobfray.worker_attention_required",...alerts}));
  // Completion is already committed; monitoring failures never change its authoritative status.
  try{await observeOperationalHealth(repo,health,at(),token,env);}catch{console.error(JSON.stringify({event:"jobfray.monitoring_observation_failed"}));}
  try{if(context.source==="cron"&&context.scheduledAt)await financialHeartbeat(repo,env,at(),token,context.monitoringTransport);}catch{console.error(JSON.stringify({event:"jobfray.monitoring_heartbeat_failed"}));}
  try{if(clock()<began+config.budgetMs)await deliverOperationalIncident(repo,env,at(),context.monitoringTransport);}catch{console.error(JSON.stringify({event:"jobfray.monitoring_delivery_failed"}));}
  return result;
 }catch(error){cancelled=true;await repo.transaction([FINANCIAL_WORKER_ID],async tx=>{const row=await tx.get("operations",FINANCIAL_WORKER_ID);if(row?.leaseToken===token&&row.state==="RUNNING")await tx.put("operations",{...row,state:"FAILED",leaseUntil:null,payload:{...row.payload,failedAt:at().toISOString(),failure:"FINANCIAL_WORKER_FAILED",durationMs:Math.round(clock()-began)}});});try{await repo.transaction([FINANCIAL_WORKER_ID,"operational-observations"],async tx=>{const current=await tx.get("operations",FINANCIAL_WORKER_ID);if(current?.leaseToken===token&&current.state==="FAILED")await observeIncident(tx,"WORKER_FAILURE",true,at());});await deliverOperationalIncident(repo,env,at(),context.monitoringTransport);}catch{/* Durable worker failure remains visible independently. */}throw error;}
}
