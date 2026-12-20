import {markQuoteWorkflow} from "./quote-workflow";
import { randomUUID } from "node:crypto";
import type { Repository,Transaction } from "./repository";
import type { Operation } from "./model";
import { AppError,phone,email,string,whole } from "./validation";
import { audit,hash,ownerScope,session } from "./security";
import { CustomerIdentity } from "./customer-identity";
import type { BotVerifier } from "../integrations/turnstile";
export const ABUSE_REASONS=["SPAM","INAPPROPRIATE","MISLEADING","HARASSMENT","OTHER"] as const;
export type AbuseReason=typeof ABUSE_REASONS[number];
export interface AbusePolicy {quoteWorker:number;quotePlatform:number;quoteIP:number;bookingBrowser:number;bookingIP:number;failedBrowser:number;failedIP:number}
export function abusePolicy(env:Readonly<Record<string,string|undefined>>=process.env):AbusePolicy {const value=(key:string,fallback:number,max=1000)=>env[key]===undefined?fallback:whole(Number(env[key]),1,max);return {quoteWorker:value("JOBFRAY_QUOTES_PER_WORKER_24H",3,100),quotePlatform:value("JOBFRAY_QUOTES_PLATFORM_24H",10,100),quoteIP:value("JOBFRAY_QUOTES_IP_24H",100),bookingBrowser:value("JOBFRAY_BOOKING_ATTEMPTS_15M",20),bookingIP:value("JOBFRAY_BOOKING_IP_15M",100),failedBrowser:value("JOBFRAY_FAILED_CHALLENGES_15M",10),failedIP:value("JOBFRAY_FAILED_CHALLENGES_IP_15M",50)};}
/** Exact rolling windows. Caller holds the named advisory lock; no raw identifiers stored. */
export async function rolling(tx:Transaction,id:string,limit:number,now:Date,milliseconds:number){const old=await tx.get("rates",id);const entries=(old?.entries??[]).filter(t=>Date.parse(t)>now.getTime()-milliseconds);if(entries.length>=limit)throw new AppError("Too many attempts. Please try later.",429);entries.push(now.toISOString());await tx.put("rates",{id,count:entries.length,entries,expiresAt:new Date(now.getTime()+milliseconds).toISOString()});}
const operation=(id:string,businessId:string|null,kind:string,payload:Record<string,unknown>,expiresAt:string):Operation=>({id,businessId,kind,state:"DONE",availableAt:expiresAt,attempts:0,leaseUntil:null,payload});
export class AbuseProtection {
 readonly identity:CustomerIdentity;
 constructor(readonly repo:Repository,key:string,private verifier:BotVerifier,readonly policy:AbusePolicy=abusePolicy()){this.identity=new CustomerIdentity(key);}
 quoteGuardId(browser:string,business:string){return "aquote:"+this.identity.digest("quote-outstanding",business+":"+browser);}
 private blockId(business:string,browserHash:string){return "ablock:"+this.identity.digest("block",business+":"+browserHash);}
 async assertUnblocked(tx:Transaction,business:string,browserHash:string,now:Date){const row=await tx.get("operations",this.blockId(business,browserHash));if(row?.payload.active===true&&Date.parse(row.availableAt)>now.getTime())throw new AppError("This request cannot be completed. Contact JobFray support if you need help.",403);}
 private async limits(values:[string,number][],now:Date,period=900000){const ids=values.map(([v,n])=>[this.identity.digest("rate",v),n] as const);await this.repo.transaction(ids.map(([id])=>"abuse-rate:"+id),async tx=>{for(const [id,n] of ids)await rolling(tx,id,n,now,period);});}
 async review(browser:string,business:string,principal:string,now:Date){if(!principal)throw new AppError("Security verification is unavailable",503);await this.repo.transaction(["tenant:"+business],tx=>this.assertUnblocked(tx,business,hash(browser),now));await this.limits([["review-browser:"+browser,this.policy.bookingBrowser],["review-ip:"+principal,this.policy.bookingIP]],now);}
 async booking(browser:string,business:string,contactPhone:string,principal:string,token:unknown,now:Date){
  if(!principal||principal.length>128)throw new AppError("Security verification is unavailable. Please retry.",503);
  await this.repo.transaction(["tenant:"+business],tx=>this.assertUnblocked(tx,business,hash(browser),now));
  await this.limits([["book-browser:"+browser,this.policy.bookingBrowser],["book-ip:"+principal,this.policy.bookingIP],["book-contact:"+browser+":"+phone(contactPhone),this.policy.bookingBrowser]],now);
  await this.challenge(browser,principal,token,"booking",now);
 }
 /** Shared verification/replay boundary for the future canonical-host free quote endpoint. */
 async challenge(browser:string,principal:string,token:unknown,action:"booking"|"quote",now:Date,expectedHostname?:string){
  if(!principal||principal.length>128)throw new AppError("Security verification is unavailable. Please retry.",503);
  const failed=["failed-browser:"+browser,"failed-ip:"+principal];
  // Reject sustained failures before another provider call. Failed attempts are counted below.
  await this.repo.transaction([],async tx=>{for(const [i,v] of failed.entries()){const row=await tx.get("rates",this.identity.digest("rate",v));if((row?.entries??[]).filter(t=>Date.parse(t)>now.getTime()-900000).length>=(i===0?this.policy.failedBrowser:this.policy.failedIP))throw new AppError("Too many security checks. Please try later.",429);}});
  try{
   if(typeof token!=="string"||!token||token.length>2048)throw new AppError("Security check expired or missing. Please retry.",403);
   const raw=token,id=this.identity.digest("turnstile",raw);
   await this.repo.transaction(["challenge:"+id],async tx=>{if(await tx.get("rates",id))throw new AppError("Security check already used. Please retry.",403);await tx.put("rates",{id,count:1,expiresAt:new Date(now.getTime()+600000).toISOString()});});
   await this.verifier.verify(raw,action,now,expectedHostname);
  }catch(error){await this.limits([[failed[0]!,this.policy.failedBrowser],[failed[1]!,this.policy.failedIP]],now);throw error;}
 }
 /** Future free quote workflow must call this in its SAME transaction as inserting the quote, with quoteLocks(). */
 quoteLocks(browser:string,business:string,principal:string){return ["tenant:"+business,"quote-customer:"+this.identity.digest("browser",browser),"quote-ip:"+this.identity.digest("ip",principal)];}
 async reserveQuote(tx:Transaction,input:{browser:string;businessId:string;requestId:string;idempotencyKey:string;payloadHash:string;phone?:string;email?:string;principal:string},now:Date){
  const b=await tx.get("businesses",input.businessId);if(b?.status!=="PUBLISHED"||!b.published)throw new AppError("Business unavailable",404);
  await this.assertUnblocked(tx,b.id,hash(input.browser),now);
  if(!/^[a-f0-9]{64}$/.test(input.payloadHash))throw new AppError("Invalid quote fingerprint");
  const fingerprint=this.identity.digest("quote-payload",input.payloadHash);
  const key=this.identity.digest("quote-idempotency",input.browser+":"+b.id+":"+string(input.idempotencyKey,100));
  const replay=await tx.get("operations","aqretry:"+key);if(replay&&Date.parse(replay.availableAt)>now.getTime()){if(replay.payload.requestId!==input.requestId||replay.payload.payloadHash!==fingerprint)throw new AppError("Request already submitted",409);return;}
  const id="aquote:"+this.identity.digest("quote-outstanding",b.id+":"+input.browser),previous=await tx.get("operations",id);
  if(previous&&Date.parse(previous.availableAt)>now.getTime()&&["PENDING","RESPONDED"].includes(String(previous.payload.quoteState)))throw new AppError("You already have an outstanding quote request with this business.",409);
  const signals:[[string,number],...[string,number][]]=[["quote-worker:"+b.id+":"+input.browser,this.policy.quoteWorker],["quote-platform:"+input.browser,this.policy.quotePlatform],["quote-ip:"+input.principal,this.policy.quoteIP]];
  // Composite contact signals cannot let an attacker deny another browser by spoofing a phone/email.
  if(input.phone)signals.push(["quote-phone:"+input.browser+":"+phone(input.phone),this.policy.quotePlatform]);
  if(input.email)signals.push(["quote-email:"+input.browser+":"+email(input.email),this.policy.quotePlatform]);
  for(const [v,n] of signals)await rolling(tx,this.identity.digest("rate",v),n,now,86400000);
  const expiry=new Date(now.getTime()+48*3600000).toISOString();await tx.put("operations",operation(id,b.id,"ABUSE_QUOTE",{requestId:input.requestId,quoteState:"PENDING"},expiry));await tx.put("operations",operation("aqretry:"+key,b.id,"ABUSE_RETRY",{requestId:input.requestId,payloadHash:fingerprint},expiry));
 }
 async closeQuote(tx:Transaction,business:string,browser:string,requestId:string,state:"DECLINED"|"COMPLETED"|"EXPIRED"|"CANCELLED",now:Date){if(!["DECLINED","COMPLETED","EXPIRED","CANCELLED"].includes(state))throw new AppError("Invalid quote state");const id="aquote:"+this.identity.digest("quote-outstanding",business+":"+browser),row=await tx.get("operations",id);if(row?.payload.requestId!==requestId)throw new AppError("Quote not found",404);row.payload.quoteState=state;row.availableAt=now.toISOString();await tx.put("operations",row);}
 async manage(token:string|undefined,business:string,requestId:string,action:"block"|"unblock"|"report",reason:unknown,now:Date){
  if(!ABUSE_REASONS.includes(reason as AbuseReason))throw new AppError("Choose a reporting reason");
  return this.repo.transaction(["tenant:"+business],async tx=>{const scope=await ownerScope(tx,token,business,now),booking=await tx.get("requests",requestId),quote=booking?null:await tx.get("operations",requestId);const request=booking??(quote?.kind==="FREE_QUOTE"&&quote.businessId===business?{businessId:business,confirmedAt:true,browserHash:String(quote.payload.browserHash)}:null);if(!request||request.businessId!==business||!request.confirmedAt)throw new AppError("Request not found",404);
   const expiry=new Date(now.getTime()+(action==="report"?180:90)*86400000).toISOString();
   if(action!=="report"&&!request.browserHash)throw new AppError("Browser identification is unavailable for this historical request");
   const id=action==="report"?"areport:"+randomUUID():this.blockId(business,request.browserHash!);
   await tx.put("operations",operation(id,business,action==="report"?"ABUSE_REPORT":"ABUSE_BLOCK",{requestId,reason,actor:scope.accountId,createdAt:now.toISOString(),...(action!=="report"?{active:action==="block"}:{})},expiry));
   if(quote?.kind==="FREE_QUOTE"&&action==="report")await markQuoteWorkflow(tx,business,requestId,"REPORT",scope.accountId,now);
   await audit(tx,business,"CUSTOMER_"+action.toUpperCase()+"_"+String(reason),scope.accountId,now,booking?requestId:null,booking?undefined:requestId);return {saved:true};});
 }
 async list(token:string|undefined,business:string,now:Date,after?:string){return this.repo.transaction([],async tx=>{await ownerScope(tx,token,business,now);const rows=await tx.find("operations",{businessId:business,kind:"ABUSE_BLOCK"},{limit:100,afterId:after,ranges:[{field:"availableAt",operator:"gt",value:now.toISOString()}]});return {items:rows.map(r=>({id:r.id,requestId:String(r.payload.requestId),active:r.payload.active===true,reason:String(r.payload.reason),expiresAt:r.availableAt})),next:rows.length===100?rows.at(-1)!.id:null};});}
}
export async function abuseReports(repo:Repository,token:string|undefined,admins:readonly string[],now:Date,after?:string){return repo.transaction([],async tx=>{const {account}=await session(tx,token,now);if(!admins.includes(account.email))throw new AppError("Forbidden",403);return tx.find("operations",{kind:"ABUSE_REPORT"},{limit:100,afterId:after,ranges:[{field:"availableAt",operator:"gt",value:now.toISOString()}]});});}
export async function expireAbuseRecords(repo:Repository,now:Date){return repo.transaction(["abuse-cleanup"],async tx=>{const rows=await tx.find("operations",{},{limit:100,oneOf:{field:"kind",values:["ABUSE_BLOCK","ABUSE_REPORT","ABUSE_QUOTE","ABUSE_RETRY"]},ranges:[{field:"availableAt",operator:"lte",value:now.toISOString()}]});for(const row of rows)await tx.remove("operations",row.id);return rows.length;});}
