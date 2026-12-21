import type {Repository,Transaction} from "./repository";
import {ownerScope,session,verifyPassword,rateLimit,audit} from "./security";
import {AppError} from "./validation";
import {paymentProgress} from "./payment-progress";
import {appointmentRecord} from "./appointments";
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
   if(r.status==="PENDING_PAYMENT"||r.payment==="REFUND_REQUIRED")throw new AppError("Resolve pending checkouts or refunds before deleting your account.",409);
   if(!r.confirmedAt&&r.payment==="CREATED"){const creation=await tx.get("operations","checkout-create:"+r.id);if(r.paymentIntentId&&await paymentProgress(tx,r)!=="UNPAID"||creation&&creation.state!=="DONE")throw new AppError("A previous checkout is still being reconciled. Resolve it before deleting your account.",409);}
   if(r.confirmedAt&&(r.mode==="SERVICE"?["CONFIRMED","NO_SHOW_REPORTED"].includes((await appointmentRecord(tx,r)).state):r.status==="CONFIRMED"))throw new AppError("Complete or resolve existing appointments before deleting your account.",409);
  }if(rows.length<100)break;afterId=rows.at(-1)!.id;}while(true);
  if(await tx.count("refunds",{businessId,state:"REQUIRED"})||await tx.count("refunds",{businessId,state:"PROCESSING"})||await tx.count("refunds",{businessId,state:"FAILED"}))throw new AppError("Resolve outstanding refunds before deleting your account.",409);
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
