import type {Repository,Transaction} from "./repository";
import {ownerScope,session,verifyPassword,rateLimit,audit} from "./security";
import {AppError} from "./validation";
import {releaseAppointmentCapacity} from "./appointment-capacity";
import {freeQuote} from "../domain/quotes";
import {markQuoteWorkflow} from "./quote-workflow";
import {cancelOnAccountClosure} from "./appointments";
/** Retire access and the unique slug; preserve history, without physical cascade deletion. */
export async function deleteAccount(repo:Repository,token:string|undefined,businessId:string,password:unknown,confirmation:unknown,now:Date){
 if(confirmation!=="DELETE")throw new AppError("Type DELETE to confirm account deletion.");
 const owner=await repo.transaction([],async tx=>{await ownerScope(tx,token,businessId,now);return (await session(tx,token,now)).account;});
 await rateLimit(repo,"delete-account:"+owner.id,5,now,60);
 if(typeof password!=="string"||!password.length||password.length>128||!await verifyPassword(password,owner.passwordHash))throw new AppError("Incorrect password.",403);
 return repo.transaction(["account:"+owner.id,"tenant:"+businessId],async tx=>{
  await ownerScope(tx,token,businessId,now);const current=(await tx.get("accounts",owner.id))!,business=(await tx.get("businesses",businessId))!;
  if(current.passwordHash!==owner.passwordHash)throw new AppError("Sign in again before deleting your account.",409);
  let afterId:string|undefined;
  do{const rows=await tx.find("requests",{businessId},{limit:100,afterId});for(const r of rows){
   await cancelOnAccountClosure(tx,r,owner.id,now);
   if(!r.confirmedAt&&r.status==="PENDING_PAYMENT"){await tx.put("requests",{...r,status:"EXPIRED"});await releaseAppointmentCapacity(tx,businessId,r.id);}
  }if(rows.length<100)break;afterId=rows.at(-1)!.id;}while(true);
  afterId=undefined;
  do{const rows:import("./model").Operation[]=await tx.find("operations",{businessId,kind:"FREE_QUOTE"},{limit:100,afterId});for(const row of rows){const q=freeQuote(row.payload);if(["SUBMITTED","RESPONDED"].includes(q.state)){q.state="DECLINED";q.version++;await tx.put("operations",{...row,payload:{...q}});const guard=await tx.get("operations",q.guardId);if(guard?.payload.requestId===q.id)await tx.put("operations",{...guard,availableAt:now.toISOString(),payload:{...guard.payload,quoteState:"DECLINED"}});await markQuoteWorkflow(tx,businessId,q.id,"COMPLETE",owner.id,now);await audit(tx,businessId,"QUOTE_CLOSED_WITH_ACCOUNT",owner.id,now,null,q.id);}}if(rows.length<100)break;afterId=rows.at(-1)!.id;}while(true);
  // Retained business row reserves this slug forever, even if the site was never published.
  await tx.put("businesses",{...business,status:"SUSPENDED",directory:false,pushEnabled:false,suspensionReason:"Account deleted; website address permanently retired.",revision:business.revision+1});
  await tx.put("accounts",{...current,deletedAt:now.toISOString(),passwordHash:"scrypt-v2-32768-8-3:deleted:"+"0".repeat(128)});
  await revoke(tx,"sessions",{accountId:owner.id},row=>tx.remove("sessions",row.id));
  await revoke(tx,"tokens",{subject:owner.id},row=>row.usedAt?Promise.resolve():tx.put("tokens",{...row,usedAt:now.toISOString()}));
  await revoke(tx,"push",{accountId:owner.id},row=>tx.put("push",{...row,active:false}));
  await audit(tx,businessId,"ACCOUNT_DELETED",owner.id,now);return {deleted:true};
 });
}
async function revoke<K extends "sessions"|"tokens"|"push">(tx:Transaction,table:K,filter:Partial<import("./model").Tables[K]>,apply:(row:import("./model").Tables[K])=>Promise<void>){let afterId:string|undefined;do{const rows=await tx.find(table,filter,{limit:100,afterId});for(const row of rows)await apply(row);if(rows.length<100)return;afterId=rows.at(-1)!.id;}while(true);}
