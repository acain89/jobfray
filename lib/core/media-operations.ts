import type {Repository} from "./repository";
import {storedAsset,type MediaStorage} from "../integrations/cloudinary";
import {randomUUID} from "node:crypto";
import {mediaEligibility,presentationReference,businessRetentionHold,RETENTION_POLICY,PREVIOUS_RETENTION_POLICY} from "./retention-policy";
import {audit} from "./security";
/** Lease one job at a time. Provider I/O is always outside database transactions. */
export async function cleanStoredMedia(repo:Repository,storage:MediaStorage,now:Date,options:{limit?:number;deadline?:number}={}){
 const limit=options.limit??50;if(!Number.isInteger(limit)||limit<1||limit>50)throw Error("Invalid media cleanup limit");
 const began=performance.now(),at=()=>new Date(now.getTime()+performance.now()-began);
 const candidates=await repo.transaction([],async tx=>[
  ...await tx.find("operations",{kind:"MEDIA_DELETE",state:"RUNNING"},{limit,ranges:[{field:"leaseUntil",operator:"lte",value:now.toISOString()}]}),
  ...await tx.find("operations",{kind:"MEDIA_DELETE",state:"RUNNING",leaseUntil:null},{limit}),
  ...await tx.find("operations",{kind:"MEDIA_DELETE",state:"PENDING"},{limit,ranges:[{field:"availableAt",operator:"lte",value:now.toISOString()}]})
 ].slice(0,limit));
 let attempts=0;
 for(const candidate of candidates){
  if(performance.now()-began>20000||performance.now()+8000>(options.deadline??Infinity))break;
  const job=await repo.transaction(["tenant:"+candidate.businessId,candidate.id],async tx=>{
   const row=await tx.get("operations",candidate.id);if(!row||!["PENDING","RUNNING"].includes(row.state)||row.state==="RUNNING"&&row.leaseUntil&&Date.parse(row.leaseUntil)>at().getTime()||Date.parse(row.availableAt)>at().getTime())return null;
   const fail=async(reason:string)=>{await tx.put("operations",{...row,state:"FAILED",leaseUntil:null,payload:{...row.payload,failure:reason}});await audit(tx,row.businessId,"MEDIA_CLEANUP_REVIEW:"+reason,"RETENTION",at());return null;};
   if(row.attempts>=20)return fail("MEDIA_RETRY_LIMIT");
   let asset;try{asset=storedAsset(row.payload.asset);}catch{return fail("INVALID_ASSET");}
   const id=typeof row.payload.mediaId==="string"?row.payload.mediaId:asset.publicId.split("/").at(-1)!;
   if(!row.businessId||asset.publicId!=="jobfray/"+row.businessId+"/"+id)return fail("TENANT_ASSET_MISMATCH");
   const image=await tx.get("media",id),orphan=row.id==="media-orphan:"+id;
   if(image&&image.businessId!==row.businessId)return fail("TENANT_MEDIA_MISMATCH");
   if(image){
    if(orphan&&image.storage&&!row.payload.deletionCommitted){await tx.put("operations",{...row,state:"DONE",leaseUntil:null,payload:{...row.payload,skipped:"UPLOAD_COMPLETED"}});return null;}
    const decision=await mediaEligibility(tx,image,at(),orphan);
    if(!decision.eligible){
     if(row.payload.deletionCommitted)return fail("REFERENCE_APPEARED:"+decision.reason);
     await tx.put("operations",{...row,state:"PENDING",leaseUntil:null,availableAt:new Date(at().getTime()+3600000).toISOString(),payload:{...row.payload,protected:decision.reason}});return null;
    }
    if(!orphan&&row.payload.policyVersion!==RETENTION_POLICY&&!(row.payload.policyVersion===PREVIOUS_RETENTION_POLICY&&decision.reason!=="TERMINAL_QUOTE_ATTACHMENT_30D"))return fail("UNREVIEWED_LEGACY_JOB");
    if(image.storage&&(image.storage.publicId!==asset.publicId||image.storage.version!==asset.version))return fail("ASSET_VERSION_CHANGED");
   }else{
    const reason=await businessRetentionHold(tx,row.businessId,at())??await presentationReference(tx,row.businessId,id);
    if(reason)return fail("MISSING_MEDIA_PROTECTED:"+reason);
    if((await tx.find("requests",{businessId:row.businessId},{limit:1,containsPhoto:id})).length)return fail("MISSING_MEDIA_REFERENCED");
    if(!orphan&&row.payload.deletionCommitted!==true)return fail("UNREVIEWED_LEGACY_JOB");
   }
   const token=randomUUID(),value={...row,state:"RUNNING" as const,attempts:row.attempts+1,leaseToken:token,leaseUntil:new Date(at().getTime()+60000).toISOString(),payload:{...row.payload,mediaId:id,deletionCommitted:true,policyVersion:RETENTION_POLICY}};
   await tx.put("operations",value);await audit(tx,row.businessId,"MEDIA_DELETE_CLAIMED","RETENTION",at());return {row:value,asset,id};
  });
  if(!job)continue;
  attempts++;let complete=false;try{await storage.remove(job.asset);complete=true;}catch{/* durable retry, with no private provider response logging */}
  await repo.transaction(["tenant:"+job.row.businessId,job.row.id],async tx=>{
   const row=await tx.get("operations",job.row.id);if(!row||row.state!=="RUNNING"||row.leaseToken!==job.row.leaseToken)return;
   if(complete){const image=await tx.get("media",job.id);if(image&&image.businessId===row.businessId)await tx.remove("media",job.id);}
   await tx.put("operations",{...row,state:complete?"DONE":row.attempts>=20?"FAILED":"PENDING",leaseUntil:null,availableAt:new Date(at().getTime()+Math.min(3600000,30000*2**Math.min(row.attempts,7))).toISOString(),payload:{...row.payload,...(!complete?{failure:row.attempts>=20?"MEDIA_RETRY_LIMIT":"PROVIDER_DELETE_RETRY"}:{completedAt:at().toISOString()})}});
   await audit(tx,row.businessId,"MEDIA_DELETE_"+(complete?"ACKNOWLEDGED":"RETRY"),"RETENTION",at());
  });
 }
 return attempts;
}
