import {randomUUID} from "node:crypto";
import type {Repository,QueryOptions} from "./repository";
import {mediaEligibility,RETENTION_POLICY,PREVIOUS_RETENTION_POLICY} from "./retention-policy";
import {audit,hash} from "./security";
import {AppError} from "./validation";
export interface RetentionSummary {scanned:number;eligible:number;eligibleReasons:Record<string,number>;removed:number;queued:number;redacted:number;protected:Record<string,number>;next:Record<string,string>;dryRun:boolean}
const DAY=86400000;
export async function retentionBatch(repo:Repository,now:Date,options:{execute?:boolean;limit?:number;cursors?:Record<string,string>;budgetMs?:number}={}):Promise<RetentionSummary>{
 const limit=options.limit??10;if(!Number.isInteger(limit)||limit<1||limit>100)throw new AppError("Invalid retention batch limit");
 const summary:RetentionSummary={scanned:0,eligible:0,eligibleReasons:{},removed:0,queued:0,redacted:0,protected:{},next:{...options.cursors},dryRun:!options.execute};
 const cursor=options.cursors??{},due={field:"expiresAt",operator:"lte" as const,value:now.toISOString()};
 const specs=["sessions","tokens","rates","media","outbox"] as const;
 const budget=options.budgetMs??10000;if(!Number.isFinite(budget)||budget<0||budget>10000)throw new AppError("Invalid retention time budget");
 const began=performance.now();
 for(const table of specs){
  if(performance.now()-began>=budget)break;
  const query:QueryOptions={limit,afterId:cursor[table],...(table==="media"?{}:table==="outbox"?{ranges:[{field:"availableAt",operator:"lt" as const,value:new Date(now.getTime()-DAY).toISOString()},{field:"body",operator:"ne" as const,value:"[delivery content redacted]"}]}:{ranges:[due]})};
  const rows=await repo.transaction([],tx=>tx.find(table,table==="outbox"?{state:"SENT"}:{},query));
  summary.next[table]=rows.length===limit?rows.at(-1)!.id:"";
  let last=cursor[table]??"";
  for(const row of rows){
   if(performance.now()-began>=budget){summary.next[table]=last;break;}
   const businessId="businessId" in row?row.businessId:null;
   const checkpoint=structuredClone(summary);
   await repo.transaction([...(businessId?["tenant:"+businessId]:[]),"retention:"+table+":"+row.id],async tx=>{
    // Serializable retries must not double-count a transaction's uncommitted results.
    Object.assign(summary,structuredClone(checkpoint));
    const current=await tx.get(table,row.id);if(!current)return;summary.scanned++;
    let reason:string|null=null;
    if(table==="media"){
     const image=await tx.get("media",row.id);if(!image)return;
     const decision=await mediaEligibility(tx,image,now);if(!decision.eligible)reason=decision.reason;
     if(!reason){summary.eligible++;summary.eligibleReasons[decision.reason]=(summary.eligibleReasons[decision.reason]??0)+1;if(options.execute){
      if(image.storage){const id="media-delete:"+image.id,old=await tx.get("operations",id);if(!old){await tx.put("operations",{id,businessId:image.businessId,kind:"MEDIA_DELETE",state:"PENDING",availableAt:now.toISOString(),attempts:0,leaseUntil:null,payload:{mediaId:image.id,asset:image.storage,policyVersion:RETENTION_POLICY,reason:decision.reason}});summary.queued++;}}
      else {await tx.remove("media",image.id);summary.removed++;await audit(tx,image.businessId,"RETENTION_INLINE_MEDIA_REMOVED","RETENTION",now,null,image.quoteId);}
     }}
    }else if(table==="outbox"){
     const item=await tx.get("outbox",row.id);if(!item)return;
     const job=await tx.get("operations","notification:"+hash(item.key));
     if(item.state!=="SENT"||Date.parse(item.availableAt)>=now.getTime()-DAY||item.body==="[delivery content redacted]"||job?.state==="RUNNING")reason="NOTIFICATION_ACTIVE";
     else {summary.eligible++;if(options.execute){await tx.put("outbox",{...item,body:"[delivery content redacted]"});summary.redacted++;}}
    }else{
     const record=await tx.get(table,row.id);if(!record||!("expiresAt" in record)||!record.expiresAt||Date.parse(record.expiresAt)>now.getTime())reason="NOT_EXPIRED";
     else {summary.eligible++;if(options.execute){await tx.remove(table,row.id);summary.removed++;}}
    }
    if(reason)summary.protected[reason]=(summary.protected[reason]??0)+1;
   });
   last=row.id;
  }
 }
 return summary;
}
export function retentionConfiguration(env:Readonly<Record<string,string|undefined>>){
 const batch=env.JOBFRAY_RETENTION_BATCH_SIZE;if(batch!==undefined&&(!/^\d+$/.test(batch)||Number(batch)<1||Number(batch)>100))throw new AppError("Invalid retention batch size");
 const mode=env.JOBFRAY_RETENTION_MODE??"disabled";
 if(!["disabled","preview","execute"].includes(mode))throw new AppError("Invalid retention mode");
 if(mode==="execute"&&env.JOBFRAY_RETENTION_POLICY!==RETENTION_POLICY)throw new AppError("Retention execution requires the reviewed operational policy");
 if(env.JOBFRAY_RETENTION_POLICY!==undefined&&env.JOBFRAY_RETENTION_POLICY!==RETENTION_POLICY&&!(mode!=="execute"&&env.JOBFRAY_RETENTION_POLICY===PREVIOUS_RETENTION_POLICY))throw new AppError("Unknown retention policy");
 return mode;
}
/** Production invocation is staged after financial work. Defaults to disabled on every deployment. */
export async function retentionWorker(repo:Repository,storage:import("../integrations/cloudinary").MediaStorage|undefined,env:Readonly<Record<string,string|undefined>>,now:Date,options:{budgetMs?:number}={}){
 const deadline=performance.now()+Math.min(10000,options.budgetMs??10000);
 let mode:string;try{mode=retentionConfiguration(env);}catch{console.error(JSON.stringify({event:"jobfray.retention_configuration_invalid"}));return {mode:"invalid",skipped:true,failure:"RETENTION_CONFIGURATION"};}if(mode==="disabled")return {mode,skipped:true};
 const id="retention-worker:hour",token=randomUUID();
 const claim=await repo.transaction([id],async tx=>{const old=await tx.get("operations",id);if(old?.state==="RUNNING"&&Date.parse(old.leaseUntil??"")>now.getTime()||old&&old.state!=="RUNNING"&&old.payload.mode===mode&&old.payload.policyVersion===RETENTION_POLICY&&Date.parse(old.availableAt)>now.getTime())return null;const row={id,businessId:null,kind:"RETENTION_WORKER",state:"RUNNING" as const,attempts:(old?.attempts??0)+1,availableAt:now.toISOString(),leaseUntil:new Date(now.getTime()+120000).toISOString(),leaseToken:token,payload:{...old?.payload,...(old?.payload.mode===mode&&old.payload.policyVersion===RETENTION_POLICY?{}:{result:null,completedAt:null}),mode,policyVersion:RETENTION_POLICY,cursors:old?.payload.mode===mode&&old.payload.policyVersion===RETENTION_POLICY?old.payload.cursors??{}:{}}};await tx.put("operations",row);return row;});
 if(!claim){
  // Sweep hourly; drain already approved jobs on every financial worker tick.
  let providerAttempts=0;
  if(mode==="execute"&&storage){const {cleanStoredMedia}=await import("./media-operations");providerAttempts=await cleanStoredMedia(repo,storage,now,{limit:2,deadline});}
  return {mode,skipped:true,providerAttempts};
 }
 try{
  const cursors=claim.payload&&"cursors" in claim.payload?claim.payload.cursors as Record<string,string>:{};
  const result=await retentionBatch(repo,now,{execute:mode==="execute",limit:Number(env.JOBFRAY_RETENTION_BATCH_SIZE??10),cursors,budgetMs:Math.max(0,deadline-performance.now())});
  let providerAttempts=0;
  if(mode==="execute"&&storage){const {cleanStoredMedia}=await import("./media-operations");providerAttempts=await cleanStoredMedia(repo,storage,now,{limit:2,deadline});}
  const health=await repo.transaction([],async tx=>({failed:await tx.count("operations",{kind:"MEDIA_DELETE",state:"FAILED"}),overdue:(await tx.find("operations",{kind:"MEDIA_DELETE",state:"PENDING"},{limit:1,ranges:[{field:"availableAt",operator:"lte",value:new Date(now.getTime()-2*3600000).toISOString()}]})).length>0}));
  await repo.transaction([id],async tx=>{const op=await tx.get("operations",id);if(op?.leaseToken!==token)return;await tx.put("operations",{...op,state:"DONE",leaseUntil:null,availableAt:new Date(now.getTime()+3600000).toISOString(),payload:{consecutiveFailures:0,mode,policyVersion:RETENTION_POLICY,cursors:result.next,result,providerAttempts,health,completedAt:now.toISOString()}});});
  if(health.failed||health.overdue)console.error(JSON.stringify({event:"jobfray.retention_attention",...health}));
  console.log(JSON.stringify({event:"jobfray.retention",mode,scanned:result.scanned,eligible:result.eligible,removed:result.removed,queued:result.queued,redacted:result.redacted,providerAttempts}));
  return {mode,skipped:false,...result,providerAttempts};
 }catch{await repo.transaction([id],async tx=>{const op=await tx.get("operations",id);if(op?.leaseToken===token)await tx.put("operations",{...op,state:"FAILED",leaseUntil:null,availableAt:new Date(now.getTime()+300000).toISOString(),payload:{...op.payload,consecutiveFailures:Number(op.payload.consecutiveFailures??0)+1,failure:"RETENTION_RETRY_REQUIRED"}});});return {mode,failed:true};}
}
