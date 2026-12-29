import {notifyQuoteClosure} from "./quote-notifications";
import type {Repository,Transaction} from "./repository";
import {session,verificationCredentials,verifyPassword,rateLimit,audit,hash} from "./security";
import {email,AppError} from "./validation";
import {releaseAppointmentCapacity} from "./appointment-capacity";
import {freeQuote} from "../domain/quotes";
import {markQuoteWorkflow} from "./quote-workflow";
import {cancelOnAccountClosure} from "./appointments";
/** Retire access and the unique slug; preserve history, without physical cascade deletion. */
export async function deleteAccount(repo:Repository,token:string|undefined,businessId:string|null|undefined,password:unknown,confirmation:unknown,now:Date,clock?:()=>Date){
 if(confirmation!=="DELETE")throw new AppError("Type DELETE to confirm account deletion.");
 if(typeof password!=="string"||!password.length||password.length>128)throw new AppError("Incorrect password.",403);
 const completionId=token?"account-deletion:"+hash("session:"+token):undefined;if(completionId&&await deletionCompleted(repo,completionId))return {deleted:true};
 const owner=await repo.transaction([],async tx=>(await session(tx,token,now)).account);
 await rateLimit(repo,"delete-account:"+owner.id,5,now,60);
 if(typeof password!=="string"||!password.length||password.length>128||!await verifyPassword(password,owner.passwordHash))throw new AppError("Incorrect password.",403);
 return retireAccount(repo,owner,token,businessId,now,false,0,completionId,clock);
}
/** Password-authenticated deletion only; unverified credentials cannot obtain an application session. */
export async function deleteUnverifiedAccount(repo:Repository,address:unknown,password:unknown,confirmation:unknown,now:Date,browserProof?:string){
 if(confirmation!=="DELETE")throw new AppError("Type DELETE to confirm account deletion.");
 if(typeof password!=="string"||!password.length||password.length>128)throw new AppError("Incorrect password.",403);
 const completionId=browserProof?"account-deletion:"+hash("registration:"+browserProof+":"+email(address)):undefined;if(completionId&&await deletionCompleted(repo,completionId,email(address)))return {deleted:true};
 const owner=await verificationCredentials(repo,address,password,now);
 if(owner.verifiedAt)throw new AppError("Sign in to delete your account.",403);
 return retireAccount(repo,owner,undefined,undefined,now,true,0,completionId);
}
async function retireAccount(repo:Repository,owner:import("./model").Account,token:string|undefined,businessId:string|null|undefined,now:Date,unverified=false,attempt=0,completionId?:string,clock?:()=>Date):Promise<{deleted:boolean}>{
 const hint=await repo.transaction([],async tx=>(await tx.find("businesses",{ownerId:owner.id},{limit:2}))[0]);
 return repo.transaction(["account:"+owner.id,...(hint?["tenant:"+hint.id]:[])],async tx=>{
  now=clock?.()??now;
  if(!unverified&&(await session(tx,token,now)).account.id!==owner.id)throw new AppError("Sign in again",401);
  const current=await tx.get("accounts",owner.id),businesses=await tx.find("businesses",{ownerId:owner.id},{limit:2}),business=businesses[0];
  if(!current||current.deletedAt||current.passwordHash!==owner.passwordHash||unverified&&(current.verifiedAt||business))throw new AppError("Sign in again before deleting your account.",409);
  if(business?.id!==hint?.id)throw new AppError("Account setup changed. Please try deleting again.",409);
  if(businesses.length>1)throw new AppError("Account ownership needs review.",409);
  if(businessId&&businessId!==business?.id)throw new AppError("Business not found",404);
  // Onboarding and profile creation share this account lock and revalidate the live session.
  if(business){const businessId=business.id;
  let afterId:string|undefined;
  do{const rows=await tx.find("requests",{businessId},{limit:100,afterId});for(const r of rows){
   await cancelOnAccountClosure(tx,r,owner.id,clock?.()??now);
   if(!r.confirmedAt&&r.status==="PENDING_PAYMENT"){const checkout=await tx.get("operations","checkout-create:"+r.id);if(!checkout||checkout.payload.phase==="UNPAID"){await tx.put("requests",{...r,status:"EXPIRED"});await releaseAppointmentCapacity(tx,businessId,r.id);}}
  }if(rows.length<100)break;afterId=rows.at(-1)!.id;}while(true);
  afterId=undefined;
  do{const rows:import("./model").Operation[]=await tx.find("operations",{businessId,kind:"FREE_QUOTE"},{limit:100,afterId});for(const row of rows){const q=freeQuote(row.payload);if(["SUBMITTED","RESPONDED"].includes(q.state)){const pending=q.pendingBookingId?await tx.get("requests",q.pendingBookingId):null;if(Date.parse(q.expiresAt)>now.getTime()&&!pending?.confirmedAt)await notifyQuoteClosure(tx,q,"ACCOUNT_CLOSED",now);q.state="DECLINED";q.version++;await tx.put("operations",{...row,payload:{...q}});const guard=await tx.get("operations",q.guardId);if(guard?.payload.requestId===q.id)await tx.put("operations",{...guard,availableAt:now.toISOString(),payload:{...guard.payload,quoteState:"DECLINED"}});await markQuoteWorkflow(tx,businessId,q.id,"COMPLETE",owner.id,now);await audit(tx,businessId,"QUOTE_CLOSED_WITH_ACCOUNT",owner.id,now,null,q.id);}}if(rows.length<100)break;afterId=rows.at(-1)!.id;}while(true);
  // Retained business row reserves this slug forever, even if the site was never published.
  await tx.put("businesses",{...business,status:"SUSPENDED",directory:false,pushEnabled:false,suspensionReason:"Account deleted; website address permanently retired.",revision:business.revision+1});
  }
  await tx.put("accounts",{...current,...(unverified?{retiredEmail:current.email,email:"deleted+"+current.id+"@accounts.invalid"}:{}),deletedAt:now.toISOString(),passwordHash:"scrypt-v2-32768-8-3:deleted:"+"0".repeat(128)});
  await revoke(tx,"sessions",{accountId:owner.id},row=>tx.remove("sessions",row.id));
  await revoke(tx,"tokens",{subject:owner.id},row=>row.usedAt?Promise.resolve():tx.put("tokens",{...row,usedAt:now.toISOString()}));
  await revoke(tx,"push",{accountId:owner.id},row=>tx.put("push",{...row,active:false}));
  if(completionId)await tx.put("operations",{id:completionId,businessId:business?.id??null,kind:"ACCOUNT_DELETION",state:"DONE",availableAt:now.toISOString(),attempts:0,leaseUntil:null,payload:{accountId:owner.id,completedAt:now.toISOString()}});
  await audit(tx,business?.id??null,"ACCOUNT_DELETED",owner.id,now);return {deleted:true};
 }).catch(error=>{if(error instanceof AppError&&error.message==="Account setup changed. Please try deleting again."&&attempt<2)return retireAccount(repo,owner,token,businessId,now,unverified,attempt+1,completionId,clock);throw error;});
}
async function deletionCompleted(repo:Repository,id:string,address?:string){return repo.transaction([],async tx=>{const row=await tx.get("operations",id);if(row?.kind!=="ACCOUNT_DELETION"||row.state!=="DONE")return false;const account=typeof row.payload.accountId==="string"?await tx.get("accounts",row.payload.accountId):null;if(!account?.deletedAt)return false;if(address){const current=(await tx.find("accounts",{email:address},{limit:1}))[0];if(current&&current.id!==account.id)return false;}return true;});}
async function revoke<K extends "sessions"|"tokens"|"push">(tx:Transaction,table:K,filter:Partial<import("./model").Tables[K]>,apply:(row:import("./model").Tables[K])=>Promise<void>){let afterId:string|undefined;do{const rows=await tx.find(table,filter,{limit:100,afterId});for(const row of rows)await apply(row);if(rows.length<100)return;afterId=rows.at(-1)!.id;}while(true);}
