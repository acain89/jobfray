import type {Repository,Transaction} from "./repository";
import type {RequestRecord} from "./model";
import {hash,secret,audit,enqueue} from "./security";
import {requireAdministrator} from "./operational-admin";
import {AppError,string} from "./validation";
export const RECEIPT_ACCESS_DAYS=180;
/** Legacy links have a deterministic server-enforced transition, not cookie-based validity.
 * Access covers the original appointment and 180 subsequent days, or 180 days from creation.
 * Reissued links expire 180 days from issuance, independently of financial record retention. */
export function legacyReceiptExpiry(r:RequestRecord){return new Date(Math.max(Date.parse(r.createdAt),r.end?Date.parse(r.end):0)+RECEIPT_ACCESS_DAYS*86400000).toISOString();}
export async function assertReceiptIssuance(tx:Transaction,version:string){if(await tx.get("operations","receipt-key-revoked:"+version))throw new AppError("Booking access configuration needs review. Please retry later.",503);}
export async function receiptAccess(tx:Transaction,raw:string,now:Date,requestId?:string):Promise<RequestRecord>{
 if(!/^[A-Za-z0-9_-]{1,100}$/.test(raw))throw new AppError("Booking access not found, expired or unavailable. Contact JobFray support for recovery.",404);
 const digest=hash(raw),token=(await tx.find("tokens",{hash:digest,purpose:"REQUEST_CAPABILITY"}))[0];
 let r:RequestRecord|null=null;
 if(token&&token.context==="receipt:"+token.subject){if(token.usedAt||Date.parse(token.expiresAt)<=now.getTime())throw new AppError("Booking access not found, expired or unavailable. Contact JobFray support for recovery.",404);r=await tx.get("requests",token.subject);}
 else {r=(await tx.find("requests",{confirmationHash:digest}))[0]??null;if(r){const status=await tx.get("operations","receipt-state:"+r.id);if(status?.payload.legacyDisabled===true||await tx.get("operations","receipt-key-revoked:"+(r.confirmationKeyVersion??"v1"))||Date.parse(legacyReceiptExpiry(r))<=now.getTime())r=null;}}
 if(!r||requestId&&r.id!==requestId)throw new AppError("Booking access not found, expired or unavailable. Contact JobFray support for recovery.",404);
 const status=await tx.get("operations","receipt-state:"+r.id);if(status?.payload.revoked===true)throw new AppError("Booking access revoked. Contact JobFray support for recovery.",404);
 return r;
}
/** Recovery requires an independently authenticated, allowlisted administrator and recorded evidence.
 * Never return a bearer to an administrator or send it to a caller-supplied address. */
export async function manageReceipt(repo:Repository,session:string|undefined,admins:readonly string[],requestId:string,action:"revoke"|"reissue",evidence:string,now:Date){
 const reason=string(evidence,500);if(reason.length<10)throw new AppError("Record the recovery or incident evidence");
 if(action!=="revoke"&&action!=="reissue")throw new AppError("Choose a receipt action");
 return repo.transaction(["receipt:"+requestId],async tx=>{const admin=await requireAdministrator(tx,session,admins,now),r=await tx.get("requests",requestId);if(!r)throw new AppError("Booking not found",404);
 if(action==="reissue"&&!r.contact.email)throw new AppError("This historical booking has no recorded delivery address. Independently reviewed support recovery is required; do not change historical contact records.",409);
 // All prior receipt generations and the legacy bearer are revoked atomically.
 let afterId:string|undefined;while(true){const tokens=await tx.find("tokens",{purpose:"REQUEST_CAPABILITY",subject:r.id},{limit:100,afterId});for(const token of tokens)if(token.context==="receipt:"+r.id&&!token.usedAt)await tx.put("tokens",{...token,usedAt:now.toISOString()});if(tokens.length<100)break;afterId=tokens.at(-1)!.id;}
 const state={id:"receipt-state:"+r.id,businessId:r.businessId,kind:"RECEIPT_STATE",state:"DONE" as const,availableAt:now.toISOString(),attempts:0,leaseUntil:null,payload:{legacyDisabled:true,revoked:action==="revoke",changedAt:now.toISOString()}};await tx.put("operations",state);
 if(action==="reissue"){const raw=secret(),id="receipt:"+hash(raw);await tx.put("tokens",{id,hash:hash(raw),purpose:"REQUEST_CAPABILITY",subject:r.id,context:"receipt:"+r.id,expiresAt:new Date(now.getTime()+RECEIPT_ACCESS_DAYS*86400000).toISOString(),usedAt:null,attempts:0});await enqueue(tx,{businessId:r.businessId,destination:r.contact.email!,channel:"EMAIL",kind:"RECEIPT_ACCESS",recipientReauthorized:true,body:raw,key:"receipt-reissue:"+id},now);}
 await audit(tx,r.businessId,"RECEIPT_"+action.toUpperCase()+":"+reason,admin.id,now,r.id);return {saved:true,deliveryQueued:action==="reissue"};});
}

/** Provider-confirmed delivery must not depend on a retired historical derivation key.
 * Existing administrative revocation always wins; delivery does not undo an incident action. */
export async function receiptDelivery(tx:Transaction,r:RequestRecord,preferred:string|null,now:Date){
 const state=await tx.get("operations","receipt-state:"+r.id);if(state?.payload.revoked===true||state?.payload.legacyDisabled===true)return null;
 if(preferred&&!await tx.get("operations","receipt-key-revoked:"+(r.confirmationKeyVersion??"v1")))return preferred;
 const raw=secret(),digest=hash(raw);await tx.put("tokens",{id:"receipt:"+digest,hash:digest,purpose:"REQUEST_CAPABILITY",subject:r.id,context:"receipt:"+r.id,expiresAt:new Date(Math.max(now.getTime()+RECEIPT_ACCESS_DAYS*86400000,Date.parse(legacyReceiptExpiry(r)))).toISOString(),usedAt:null,attempts:0});return raw;
}

/** Incident cutoff is server-side and permanent for this legacy derivation version.
 * Opaque reissued links are independent of the compromised derivation key. */
export async function revokeReceiptVersion(repo:Repository,session:string|undefined,admins:readonly string[],version:string,evidence:string,now:Date){
 if(!/^[a-z0-9-]{1,40}$/.test(version))throw new AppError("Choose a valid key version");const reason=string(evidence,500);if(reason.length<10)throw new AppError("Record the key incident evidence");
 return repo.transaction(["receipt-key:"+version],async tx=>{const admin=await requireAdministrator(tx,session,admins,now),id="receipt-key-revoked:"+version;
 if(!await tx.get("operations",id)){await tx.put("operations",{id,businessId:null,kind:"RECEIPT_KEY_REVOCATION",state:"DONE",attempts:0,leaseUntil:null,availableAt:now.toISOString(),payload:{version,revoked:true,at:now.toISOString()}});await audit(tx,null,"RECEIPT_KEY_REVOKED:"+version+":"+reason,admin.id,now);}
 return {saved:true};});
}
