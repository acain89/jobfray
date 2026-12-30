import type {Media} from "./model";
import type {Transaction} from "./repository";
import {AppError} from "./validation";
import {legacyReceiptExpiry} from "./receipt-capability";
export const RETENTION_POLICY="operational-v2-quote-attachments-30d";
export const PREVIOUS_RETENTION_POLICY="operational-v1";
const DAY=86400000;
/** A deletion claim is irreversible: all supported attachment writers check this fence. */
export async function assertMediaAttachable(tx:Transaction,id:string){
 for(const key of ["media-delete:"+id,"media-orphan:"+id])if((await tx.get("operations",key))?.payload.deletionCommitted===true)throw new AppError("This image is being removed. Upload it again.",409);
}
export async function businessRetentionHold(tx:Transaction,businessId:string,now:Date){
 if((await tx.find("requests",{businessId,status:"PENDING_PAYMENT"},{limit:1})).length)return "PAYMENT_PENDING";
 if((await tx.find("refunds",{businessId},{limit:1,oneOf:{field:"state",values:["REQUIRED","PROCESSING","FAILED"]}})).length)return "REFUND_PENDING";
 for(const table of ["allocations","appointmentSlots"] as const)if((await tx.find(table,{businessId},{limit:1,oneOf:{field:"status",values:["HELD","CONFIRMED"]},ranges:[{field:"end",operator:"gt",value:now.toISOString()}]})).length)return "APPOINTMENT_PROTECTED";
 // Completed Checkout history is permanent evidence, but is not an active hold.
 if((await tx.find("operations",{businessId},{limit:1,oneOf:{field:"kind",values:["RETENTION_HOLD","NO_SHOW_CLAIM","FINANCIAL_ATTENTION","CHECKOUT_CREATE","REFUND"]},ranges:[{field:"state",operator:"ne",value:"DONE"}]})).length)return "INVESTIGATION_OR_OPERATION";
 // Reports have no approved physical-retention/closure policy; retain their attachments conservatively.
 if((await tx.find("operations",{businessId},{limit:1,oneOf:{field:"kind",values:["ABUSE_REPORT","REVIEW_REPORT"]}})).length)return "INVESTIGATION_OR_OPERATION";
 return null;
}
export async function presentationReference(tx:Transaction,businessId:string,id:string){
 const b=await tx.get("businesses",businessId);if(!b)return "BUSINESS_MISSING";
 const account=await tx.get("accounts",b.ownerId);
 const retired=b.status==="SUSPENDED"&&Boolean(account?.deletedAt);
 if(!retired&&(b.draft.logo===id||b.draft.gallery.includes(id)||b.published?.logo===id||b.published?.gallery.includes(id)))return "WEBSITE_REFERENCE";
 if(!retired&&(await tx.find("offerings",{businessId},{limit:1,containsPhoto:id})).length)return "SERVICE_REFERENCE";
 return null;
}
/** Attachment-only policy. Quote history and immutable evidence are never cleanup targets. */
export async function mediaEligibility(tx:Transaction,image:Media,now:Date,orphan=false):Promise<{eligible:boolean;reason:string}>{
 const no=(reason:string)=>({eligible:false,reason});
 const hold=await businessRetentionHold(tx,image.businessId,now);if(hold)return no(hold);
 const reference=await presentationReference(tx,image.businessId,image.id);if(reference)return no(reference);
 if(image.storage&&image.storage.publicId!=="jobfray/"+image.businessId+"/"+image.id)return no("NONCANONICAL_ASSET");
 const requests=await tx.find("requests",{businessId:image.businessId},{limit:10,containsPhoto:image.id});
 if(requests.length===10)return no("REFERENCE_SCAN_LIMIT");
 for(const r of requests){
  if(Date.parse(legacyReceiptExpiry(r))>now.getTime())return no("BOOKING_ACCESS");
  if((await tx.find("tokens",{subject:r.id,purpose:"REQUEST_CAPABILITY"},{limit:1,ranges:[{field:"expiresAt",operator:"gt",value:now.toISOString()}]})).length)return no("REISSUED_ACCESS");
  if(!r.confirmedAt){
   const creation=await tx.get("operations","checkout-create:"+r.id);
   if(image.quoteId&&r.quoteId===image.quoteId&&r.status==="EXPIRED"&&r.payment==="CREATED"&&creation?.state==="DONE"&&creation.payload.version===2&&creation.payload.phase==="UNPAID")continue;
   return no("BOOKING_ACCESS");
  }
  const appointment=await tx.get("operations","appointment:"+r.id);
  if(r.mode==="SERVICE"&&(!appointment||!["COMPLETED","CUSTOMER_CANCELLED","WORKER_CANCELLED","NO_SHOW_VERIFIED","LEGACY_RELEASED"].includes(String(appointment.payload.state))))return no("APPOINTMENT_HISTORY_REVIEW");
 }
 const quotes=await tx.find("operations",{businessId:image.businessId,kind:"FREE_QUOTE"},{limit:2,containsPhoto:image.id});
 if(quotes.length===2)return no("REFERENCE_SCAN_LIMIT");
 let terminalQuote=false;
 for(const q of quotes)if(Array.isArray(q.payload.photos)&&q.payload.photos.includes(image.id)){
  if(q.payload.state==="CONVERTED"){
   if(!requests.some(r=>r.id===q.payload.convertedBookingId&&Boolean(r.confirmedAt)))return no("CONVERTED_BOOKING_MISSING");
   continue;
  }
  let terminalAt:number;
  if(q.payload.state==="DECLINED"){
   // Closure, archive and account deletion are not evidence of a worker decline.
   const evidence=await tx.find("audits",{businessId:image.businessId,quoteId:q.id,action:"FREE_QUOTE_DECLINED"},{limit:2});
   if(evidence.length!==1)return no("QUOTE_DECLINE_TIME_UNKNOWN");
   terminalAt=Date.parse(evidence[0]!.at);
  }else if(["SUBMITTED","RESPONDED","EXPIRED"].includes(String(q.payload.state))){
   terminalAt=typeof q.payload.expiresAt==="string"?Date.parse(q.payload.expiresAt):NaN;
   if(Number.isFinite(terminalAt)&&terminalAt>now.getTime())return no("ACTIVE_QUOTE");
  }else return no("QUOTE_TERMINAL_STATE_UNKNOWN");
  const created=typeof q.payload.createdAt==="string"?Date.parse(q.payload.createdAt):NaN;
  if(!Number.isFinite(terminalAt)||!Number.isFinite(created)||terminalAt<created||terminalAt>now.getTime())return no("QUOTE_TERMINAL_TIME_UNKNOWN");
  if(terminalAt+30*DAY>now.getTime())return no("QUOTE_TERMINAL_GRACE");
  terminalQuote=true;
 }
 if(image.quoteId&&!quotes.some(q=>q.id===image.quoteId))return no("QUOTE_REFERENCE_MISSING");
 if(orphan){if(image.storage)return no("UPLOAD_COMPLETED");return Date.parse(image.createdAt)+3600000<=now.getTime()?{eligible:true,reason:"ABANDONED_UPLOAD"}:no("UPLOAD_IN_PROGRESS");}
 if(image.kind==="BUSINESS"){
  const b=await tx.get("businesses",image.businessId),owner=b?await tx.get("accounts",b.ownerId):null;
  const since=Math.max(Date.parse(image.createdAt),owner?.deletedAt?Date.parse(owner.deletedAt):0);
  return since+DAY<=now.getTime()?{eligible:true,reason:owner?.deletedAt?"RETIRED_BUSINESS_MEDIA":"UNREFERENCED_BUSINESS_MEDIA"}:no("BUSINESS_GRACE");
 }
 if(terminalQuote&&requests.every(r=>!r.confirmedAt))return {eligible:true,reason:"TERMINAL_QUOTE_ATTACHMENT_30D"};
 if(!image.expiresAt||Date.parse(image.expiresAt)>now.getTime())return no("MEDIA_NOT_EXPIRED");
 if(requests.length){if(Date.parse(image.createdAt)+180*DAY>now.getTime())return no("CONFIRMED_MEDIA_RETENTION");return {eligible:true,reason:"EXPIRED_CONFIRMED_ATTACHMENT"};}
 if(image.quoteId)return no("QUOTE_RETENTION_UNAPPROVED");
 return Date.parse(image.createdAt)+DAY<=now.getTime()?{eligible:true,reason:"UNSUBMITTED_ATTACHMENT"}:no("TEMPORARY_GRACE");
}
