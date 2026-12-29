import {createHash,randomUUID} from "node:crypto";
import type {Account} from "./model";
import type {Repository,Transaction} from "./repository";
import {AppError} from "./validation";
const digest=(value:string)=>createHash("sha256").update(value).digest("hex");
export function emailReuseEnabled(env:Readonly<Record<string,string|undefined>>=process.env){if(env.JOBFRAY_EMAIL_REUSE_ENABLED!==undefined&&!["0","1"].includes(env.JOBFRAY_EMAIL_REUSE_ENABLED))throw new AppError("Invalid email retirement gate",503);return env.JOBFRAY_EMAIL_REUSE_ENABLED==="1";}
export const emailRetirementKey=(address:string)=>"email-retirement:"+digest(address);
export function registrationAddress(address:string){if(address.endsWith("@accounts.invalid"))throw new AppError("Enter a deliverable email address.");return address;}
/** Only a deleted identity can relinquish its address. All relational ownership remains ID-bound. */
export async function retireAccountEmail(tx:Transaction,account:Account,now:Date,actor=account.id){
 if(!account.deletedAt)throw new AppError("Account retirement required",409);
 if(account.verifiedAt&&!emailReuseEnabled()){await tx.put("accounts",account);return account;}
 if(account.retiredEmail&&account.email.endsWith("@accounts.invalid"))return account;
 const original=account.retiredEmail??account.email;
 let alias="";
 for(let n=0;n<3;n++){alias="deleted+"+digest(account.id).slice(0,24)+"-"+randomUUID().replaceAll("-","").slice(0,12)+"@accounts.invalid";if(!(await tx.find("accounts",{email:alias},{limit:1})).length)break;if(n===2)throw new AppError("Please retry account deletion.",503);}
 const retired={...account,retiredEmail:original,email:alias};await tx.put("accounts",retired);
 const id=emailRetirementKey(original);await tx.put("operations",{id,businessId:null,kind:"EMAIL_RETIREMENT",state:"DONE",availableAt:now.toISOString(),attempts:0,leaseUntil:null,payload:{accountId:account.id,generation:randomUUID(),retiredAt:now.toISOString()}});
 // A fresh identity gets its first verification immediately; address-wide hourly abuse budgets remain intact.
 for(const kind of ["verification","reset"])await tx.remove("rates",digest("mail-cooldown:"+kind+":"+original));
 await tx.put("audits",{id:randomUUID(),businessId:null,requestId:null,actor,action:"ACCOUNT_EMAIL_RETIRED",at:now.toISOString()});
 return retired;
}
/** Lazy compatibility for old deleted rows; unique-email SQL/projection checks remain unchanged. */
export async function releaseDeletedEmail(repo:Repository,address:string,now:Date){
 if(!emailReuseEnabled())return;
 const hint=await repo.transaction([],async tx=>(await tx.find("accounts",{email:address},{limit:1}))[0]);
 if(!hint?.deletedAt)return;
 await repo.transaction(["account:"+address,"account:"+hint.id],async tx=>{const current=await tx.get("accounts",hint.id);if(current?.deletedAt&&current.email===address)await retireAccountEmail(tx,current,now,"EMAIL_REUSE_RECOVERY");});
}
