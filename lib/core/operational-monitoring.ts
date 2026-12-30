import {retentionConfiguration} from "./retention";
import {audit} from "./security";
import {randomUUID} from "node:crypto";
import type {Repository,Transaction} from "./repository";
import type {Operation} from "./model";
import type {collectWorkerHealth} from "./worker-health";
type WorkerHealth=Awaited<ReturnType<typeof collectWorkerHealth>>;
import {monitoringConfiguration,monitoringDestination,transmitMonitoring} from "../integrations/operational-monitoring";
import type {Transport} from "../integrations/http";
type Env=Readonly<Record<string,string|undefined>>;
const MINUTE=60000;
const CONDITIONS={
 FINANCIAL_FAILURE:{severity:"critical",title:"Financial processing requires attention",action:"Open Admin > Financials > Reconciliation."},
 REFUND_FAILURE:{severity:"critical",title:"Refund processing failure",action:"Open Admin > Financials > Refunds."},
 FINANCIAL_DELAY:{severity:"attention",title:"Financial recovery is overdue",action:"Open Admin > Financials > Reconciliation."},
 EMAIL_PROVIDER:{severity:"critical",title:"Email delivery interruption",action:"Open Admin > System. Transactional email provider attempts are failing."},
 EMAIL_BACKLOG:{severity:"attention",title:"Notification delivery requires attention",action:"Open Admin > System. Eligible messages have waited more than 10 minutes."},
 EMAIL_EXHAUSTED:{severity:"attention",title:"Notification recovery requires attention",action:"Open Admin > System. Review exhausted verification and notification delivery."},
 MEDIA_BACKLOG:{severity:"attention",title:"Media cleanup backlog is growing",action:"Open Admin > System. Review sampled cleanup queue age and sweep capacity."},
 MEDIA_FAILURE:{severity:"attention",title:"Media cleanup requires attention",action:"Open Admin > System. Review provider cleanup failures."},
 RETENTION_FAILURE:{severity:"attention",title:"Retention processing requires attention",action:"Open Admin > System. Review bounded sweep health."},
 WORKER_FAILURE:{severity:"critical",title:"Financial worker execution failed",action:"Open Admin > System. Financial worker execution requires investigation."},
} as const;
type Condition=keyof typeof CONDITIONS;
const rowId=(key:Condition)=>"operational-incident:"+key;
const op=(id:string,kind:string,now:Date,payload:Record<string,unknown>):Operation=>({id,businessId:null,kind,state:"DONE",availableAt:now.toISOString(),attempts:0,leaseUntil:null,payload});
/** Existing operations are durable operational jobs (not financial facts or immutable audits).
 * One fixed row per finite condition, one random provider alert ID per episode, bounded history.
 */
export async function observeIncident(tx:Transaction,key:Condition,failing:boolean|null,now:Date){
 if(failing===null)return; // An incomplete check can never establish recovery.
 const id=rowId(key),old=await tx.get("operations",id),p=old?.payload??{},at=now.toISOString();
 if(typeof p.observedAt==="string"&&p.observedAt>=at)return;
 if(failing){
  if(p.active===true){await tx.put("operations",{...old!,payload:{...p,observedAt:at,healthySince:null,healthyChecks:0}});return;}
  // One outstanding prior recovery is preserved; never hide a returning live condition.
  const previousRecovery=p.previousRecovery??(p.attempted===true&&p.delivered!=="resolved"?{incidentId:p.incidentId}:null);
  await tx.put("operations",op(id,"OPERATIONAL_INCIDENT",now,{...CONDITIONS[key],key,incidentId:randomUUID(),previousRecovery,attempted:false,active:true,openedAt:at,observedAt:at,healthyChecks:0,deliveryAttempts:0,delivered:null,history:[...(Array.isArray(p.history)?p.history.slice(-3):[]),...(typeof p.openedAt==="string"&&typeof p.resolvedAt==="string"?[{openedAt:p.openedAt,resolvedAt:p.resolvedAt,delivery:p.delivered??null}]:[])]}));await audit(tx,null,"OPERATIONAL_INCIDENT_OPENED:"+key,"MONITORING",now);return;
 }
 if(!old||p.active!==true)return;
 const checks=Number(p.healthyChecks??0)+1,since=typeof p.healthySince==="string"?p.healthySince:at;
 const recovered=checks>=3&&now.getTime()-Date.parse(since)>=2*MINUTE;
 await tx.put("operations",{...old,payload:{...p,observedAt:at,healthySince:since,healthyChecks:checks,...(recovered?{active:false,resolvedAt:at,recurrencePending:false}:{} )}});if(recovered)await audit(tx,null,"OPERATIONAL_INCIDENT_RECOVERED:"+key,"MONITORING",now);
}
/** Completion order is serialized. Only genuine provider attempts call this function. */
export async function recordEmailAttempt(repo:Repository,result:"accepted"|"transient"|"authorization"|"recipient",now:Date){
 const id="operational-email-provider";
 await repo.transaction([id],async tx=>{
  const old=await tx.get("operations",id),p=old?.payload??{};
  if(result==="recipient")return; // recipient rejection neither fails nor heals platform health
  await tx.put("operations",op(id,"OPERATIONAL_HEALTH",now,{consecutiveFailures:result==="accepted"?0:Number(p.consecutiveFailures??0)+1,authorizationFailure:result!=="accepted"&&(result==="authorization"||p.authorizationFailure===true),lastAttemptAt:now.toISOString(),lastAcceptedAt:result==="accepted"?now.toISOString():p.lastAcceptedAt??null}));
 });
}
export async function observeOperationalHealth(repo:Repository,health:WorkerHealth,now:Date,cycleToken?:string,env:Env=process.env){
 await repo.transaction(["financial-worker:minute","operational-observations"],async tx=>{
  if(cycleToken){const cycle=await tx.get("operations","financial-worker:minute");if(cycle?.state!=="DONE"||cycle.leaseToken!==cycleToken)return;}
  const expired=(name:string,ms:number)=>{const q=health.queues[name];return !!q?.oldestScheduledAt&&Date.parse(q.oldestScheduledAt)<now.getTime()-ms;};
  const email=await tx.get("operations","operational-email-provider"),retention=await tx.get("operations","retention-worker:hour"),previous=await tx.get("operations","operational-health");
  const queue=health.queues.MEDIA_DELETE,previousCount=Number(previous?.payload.mediaQueueCount??0),growthChecks=queue&&previous&&queue.count>previousCount?Number(previous.payload.mediaGrowthChecks??0)+1:0,cappedSince=queue?.capped?typeof previous?.payload.mediaCappedSince==="string"?previous.payload.mediaCappedSince:now.toISOString():null;
  const backlogProblem=!!queue&&expired("MEDIA_DELETE",60*MINUTE)&&(queue.count>=50&&(growthChecks>=3||previous?.payload.mediaBacklogProblem===true)||!!cappedSince&&now.getTime()-Date.parse(cappedSince)>=60*MINUTE);
  const financial=(await tx.find("operations",{state:"FAILED"},{limit:1,oneOf:{field:"kind",values:["PAYMENT_EVENT","CHECKOUT_CREATE","CHECKOUT_RECONCILE","FINANCIAL_RECONCILE","FINANCIAL_EVENT","FINANCIAL_HISTORY","PAYMENT_ALERT"]}})).length>0||(await tx.find("operations",{kind:"FINANCIAL_ATTENTION"},{limit:1,ranges:[{field:"state",operator:"ne",value:"DONE"}]})).length>0;
  const terminalEmails=(await tx.find("outbox",{state:"FAILED",channel:"EMAIL"},{limit:1,oneOf:{field:"failureCode",values:["PROVIDER_AUTHORIZATION","PROVIDER_CONFIGURATION","PROVIDER_INVALID_REQUEST","PROVIDER_TRANSIENT","TRANSIENT_DELIVERY","DELIVERY_TRANSIENT","DELIVERY_UNCERTAIN"]}})).length>0;
  const mediaFailed=(await tx.find("operations",{kind:"MEDIA_DELETE",state:"FAILED"},{limit:1})).length>0||(await tx.find("operations",{kind:"MEDIA_DELETE",state:"PENDING"},{limit:101,orderBy:"availableAt"})).some(row=>row.attempts>=3);
  let retentionInvalid=false;try{retentionConfiguration(env);}catch{retentionInvalid=true;}
  const retentionMode=env.JOBFRAY_RETENTION_MODE??"disabled",retentionActive=["preview","execute"].includes(retentionMode),retentionEnabledSince=previous?.payload.retentionMode===retentionMode&&typeof previous.payload.retentionEnabledSince==="string"?previous.payload.retentionEnabledSince:now.toISOString();
  const retentionOverdue=retentionActive&&now.getTime()-Date.parse(retentionEnabledSince)>3*60*MINUTE&&(!retention||typeof retention.payload.completedAt!=="string"||now.getTime()-Date.parse(retention.payload.completedAt)>3*60*MINUTE);
  const values:Record<Condition,boolean|null>={FINANCIAL_FAILURE:financial,REFUND_FAILURE:(health.queues.REFUND_FAILED?.count??0)>0,FINANCIAL_DELAY:Object.entries(health.queues).some(([k,q])=>!k.startsWith("NOTIFICATION")&&!k.startsWith("MEDIA")&&k!=="REFUND_FAILED"&&(q.staleLeases>0||expired(k,(k.startsWith("REFUND")||k==="FINANCIAL_HISTORY")?48*60*MINUTE:30*MINUTE))),EMAIL_PROVIDER:email?email.payload.authorizationFailure===true||Number(email.payload.consecutiveFailures)>=3:null,EMAIL_BACKLOG:expired("NOTIFICATION_PENDING",10*MINUTE)||expired("NOTIFICATION_SENDING",10*MINUTE),EMAIL_EXHAUSTED:terminalEmails,MEDIA_BACKLOG:backlogProblem,MEDIA_FAILURE:mediaFailed||expired("MEDIA_DELETE",24*60*MINUTE),RETENTION_FAILURE:retentionInvalid?true:!retentionActive?null:retentionOverdue||retention?.state==="FAILED"&&Number(retention.payload.consecutiveFailures??0)>=3,WORKER_FAILURE:false};
  for(const key of Object.keys(CONDITIONS) as Condition[])await observeIncident(tx,key,values[key],now);
  await tx.put("operations",op("operational-health","OPERATIONAL_HEALTH",now,{observedAt:now.toISOString(),complete:true,retentionMode,retentionEnabledSince,mediaQueueCount:queue?.count??0,mediaGrowthChecks:growthChecks,mediaCappedSince:cappedSince,mediaBacklogProblem:backlogProblem}));
 });
}
/** One bounded external request per cycle. Provider alert-ID deduplication makes lost replies retry-safe. */
export async function deliverOperationalIncident(repo:Repository,env:Env,now:Date,transport?:Transport){
 const url=monitoringDestination(env.JOBFRAY_BETTERSTACK_INCIDENT_WEBHOOK_URL,"incidents");if(!url)return;
 const lock="operational-incident-delivery",token=randomUUID();
 const job=await repo.transaction([lock,"operational-observations"],async tx=>{
  const lease=await tx.get("operations",lock);if(lease?.state==="RUNNING"&&Date.parse(lease.leaseUntil??"")>now.getTime()||lease&&Date.parse(lease.availableAt)>now.getTime())return null;
  const ordered=(Object.keys(CONDITIONS) as Condition[]).sort((a,b)=>(CONDITIONS[a].severity==="critical"?0:1)-(CONDITIONS[b].severity==="critical"?0:1));
  for(const key of ordered){const row=await tx.get("operations",rowId(key));if(!row)continue;const previous=row.payload.previousRecovery&&typeof row.payload.previousRecovery==="object"?row.payload.previousRecovery as {incidentId:string}:null,desired=previous?"resolved":row.payload.active?"active":"resolved",alertId=previous?.incidentId??row.payload.incidentId;if(!previous&&row.payload.delivered===desired)continue;
   if(!previous)await tx.put("operations",{...row,payload:{...row.payload,attempted:true}});
   await tx.put("operations",{...op(lock,"OPERATIONAL_DELIVERY",now,{failures:lease?.payload.failures??0,lastSuccessAt:lease?.payload.lastSuccessAt??null,key,incidentId:alertId,desired}),state:"RUNNING",leaseToken:token,leaseUntil:new Date(now.getTime()+10000).toISOString(),attempts:(lease?.attempts??0)+1});return {row,desired,key,alertId,previous:Boolean(previous)};
  }return null;
 });
 if(!job)return;
 let cooldown=0;const info=CONDITIONS[job.key],ok=await transmitMonitoring(url,{incident:{id:job.alertId,status:job.desired==="active"?"alert":"resolved",severity:info.severity,title:"JOBFRAY — "+(job.desired==="active"?info.title.toUpperCase():"RECOVERED"),description:job.desired==="active"?info.action:"The monitored condition has recovered. Open Admin > System."}},transport,1000,ms=>{cooldown=ms;});
 await repo.transaction([lock,"operational-observations"],async tx=>{
  const lease=await tx.get("operations",lock),row=await tx.get("operations",job.row.id);if(lease?.leaseToken!==token)return;
  const attempts=ok?0:Number(lease.payload.failures??0)+1;
  await tx.put("operations",{...lease,state:ok?"DONE":"PENDING",leaseUntil:null,availableAt:new Date(now.getTime()+(ok?0:Math.max(cooldown,Math.min(3600000,MINUTE*2**Math.min(attempts,6))))).toISOString(),payload:{lastAttemptAt:now.toISOString(),lastSuccessAt:ok?now.toISOString():lease.payload.lastSuccessAt??null,failures:attempts,status:ok?"accepted":"DELIVERY_FAILED"}});
  if(row&&ok){if(job.previous&&row.payload.previousRecovery&&typeof row.payload.previousRecovery==="object"&&(row.payload.previousRecovery as {incidentId?:unknown}).incidentId===job.alertId)await tx.put("operations",{...row,payload:{...row.payload,previousRecovery:null}});else if(!job.previous&&row.payload.incidentId===job.alertId)await tx.put("operations",{...row,payload:{...row.payload,delivered:job.desired,lastDeliveredAt:now.toISOString()}});}
 });
}
export async function financialHeartbeat(repo:Repository,env:Env,now:Date,cycleToken:string,transport?:Transport){
 const url=monitoringDestination(env.JOBFRAY_BETTERSTACK_HEARTBEAT_URL,"heartbeat");if(!url)return;
 const id="operational-heartbeat",token=randomUUID();
 const claimed=await repo.transaction(["financial-worker:minute",id],async tx=>{
  const cycle=await tx.get("operations","financial-worker:minute"),old=await tx.get("operations",id);
  if(cycle?.state!=="DONE"||cycle.leaseToken!==cycleToken||cycle.payload.source!=="cron"||typeof cycle.payload.scheduledAt!=="string"||!Number.isFinite(Date.parse(cycle.payload.completedAt as string))||Math.abs(now.getTime()-Date.parse(cycle.payload.completedAt as string))>MINUTE||old?.payload.cycleToken===cycleToken||old&&Date.parse(old.availableAt)>now.getTime()||old?.state==="RUNNING"&&Date.parse(old.leaseUntil??"")>now.getTime())return false;
  await tx.put("operations",{...op(id,"OPERATIONAL_HEARTBEAT",now,{...old?.payload,cycleToken,lastAttemptAt:now.toISOString()}),state:"RUNNING",leaseToken:token,leaseUntil:new Date(now.getTime()+10000).toISOString()});return true;
 });
 if(!claimed)return;
 let cooldown=0;const ok=await transmitMonitoring(url,undefined,transport,1000,ms=>{cooldown=ms;});
 await repo.transaction([id],async tx=>{const row=await tx.get("operations",id);if(row?.leaseToken===token)await tx.put("operations",{...row,state:ok?"DONE":"FAILED",leaseUntil:null,availableAt:new Date(now.getTime()+cooldown).toISOString(),payload:{...row.payload,status:ok?"accepted":"DELIVERY_FAILED",...(ok?{lastSuccessAt:now.toISOString()}:{})}});});
}
export async function operationalMonitoringSnapshot(repo:Repository,now:Date,env:Env=process.env){
 return repo.transaction([],async tx=>{
  const ids=["operational-health","financial-worker:minute","operational-heartbeat","operational-incident-delivery","retention-worker:hour","operational-email-provider",...Object.keys(CONDITIONS).map(key=>rowId(key as Condition))];
  const named=new Map((await tx.find("operations",{},{limit:ids.length,oneOf:{field:"id",values:ids}})).map(row=>[row.id,row]));
  const health=named.get("operational-health"),worker=named.get("financial-worker:minute"),heartbeat=named.get("operational-heartbeat"),delivery=named.get("operational-incident-delivery"),retention=named.get("retention-worker:hour"),email=named.get("operational-email-provider");
  const providerPending=await tx.find("operations",{kind:"MEDIA_DELETE",state:"PENDING"},{limit:101,orderBy:"availableAt"}),providerFailed=await tx.find("operations",{kind:"MEDIA_DELETE",state:"FAILED"},{limit:101,orderBy:"availableAt"});
  const issues=[];
  for(const key of Object.keys(CONDITIONS) as Condition[]){const r=named.get(rowId(key));if(!r)continue;issues.push({key,...CONDITIONS[key],active:r.payload.active===true,openedAt:r.payload.openedAt as string,resolvedAt:typeof r.payload.resolvedAt==="string"?r.payload.resolvedAt:null,delivery:r.payload.delivered as string|null});
   for(const [index,item] of (Array.isArray(r.payload.history)?r.payload.history.slice(-4):[]).entries()){if(!item||typeof item!=="object")continue;const h=item as Record<string,unknown>;if(typeof h.openedAt!=="string"||typeof h.resolvedAt!=="string")continue;issues.push({key:key+":history:"+index,...CONDITIONS[key],active:false,openedAt:h.openedAt,resolvedAt:h.resolvedAt,delivery:typeof h.delivery==="string"?h.delivery:null});}
  }
  let retentionMode="invalid";try{retentionMode=retentionConfiguration(env);}catch{/* Never return invalid configuration values. */}
  const retentionEvidence=retentionMode==="disabled"||typeof retention?.payload.completedAt==="string"&&Math.abs(now.getTime()-Date.parse(retention.payload.completedAt))<=3*60*MINUTE;
  const lastWorkerSuccess=worker?.payload.completedAt??worker?.payload.previousCompletedAt;
  const fresh=retentionEvidence&&typeof lastWorkerSuccess==="string"&&Number.isFinite(Date.parse(lastWorkerSuccess))&&Math.abs(now.getTime()-Date.parse(lastWorkerSuccess))<=5*MINUTE&&typeof health?.payload.observedAt==="string"&&Math.abs(now.getTime()-Date.parse(health.payload.observedAt))<=5*MINUTE&&worker?.state!=="FAILED";
  const heartbeatConfig=monitoringConfiguration(env.JOBFRAY_BETTERSTACK_HEARTBEAT_URL,"heartbeat"),incidentConfig=monitoringConfiguration(env.JOBFRAY_BETTERSTACK_INCIDENT_WEBHOOK_URL,"incidents"),monitorFailure=retention?.state==="FAILED"||retentionMode==="invalid"||heartbeatConfig==="invalid"||incidentConfig==="invalid"||heartbeat?.state==="FAILED"||delivery?.state==="PENDING";
  return {worker:{state:worker?.state??"NOT_STARTED",completedAt:worker?.payload.completedAt??worker?.payload.previousCompletedAt??null,durationMs:worker?.payload.durationMs??null},providerCleanup:{pending:Math.min(100,providerPending.length),pendingCapped:providerPending.length>100,failed:Math.min(100,providerFailed.length),failedCapped:providerFailed.length>100},status:issues.some(i=>i.active&&i.severity==="critical")?"critical":!fresh?"unavailable":issues.some(i=>i.active)||monitorFailure?"attention":"healthy",observedAt:typeof health?.payload.observedAt==="string"?health.payload.observedAt:null,heartbeat:{configuration:heartbeatConfig,lastAttemptAt:heartbeat?.payload.lastAttemptAt??null,lastSuccessAt:heartbeat?.payload.lastSuccessAt??null,failed:heartbeat?.state==="FAILED"},incidents:{configuration:incidentConfig,lastSuccessAt:delivery?.payload.lastSuccessAt??null,deliveryFailed:delivery?.state==="PENDING"},issues,email:{consecutiveProviderFailures:Number(email?.payload.consecutiveFailures??0),lastAcceptedAt:email?.payload.lastAcceptedAt??null},retention:{mode:retentionMode,policyVersion:retention?.payload.policyVersion??null,state:retention?.state??"NOT_STARTED",completedAt:retention?.payload.completedAt??null,sweep:retention?.payload.result??null,health:retention?.payload.health??null}};
 });
}
