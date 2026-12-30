import {operationalMonitoringSnapshot} from "./operational-monitoring";
import type {Repository} from "./repository";
import {requireAdministrator} from "./operational-admin";
import {aggregateAdministratorMemory} from "./admin-aggregate-memory";
import {administratorRecordsMemory,type AdminRecordQuery} from "./admin-records";
import {reportingInput,type AdminAggregate} from "./admin-reporting";
import {workerHealthSnapshot} from "./worker-health";
import {websiteUrl} from "../domain/website";
import {AppError} from "./validation";
const inFlight=new WeakMap<Repository,Map<string,Promise<AdminAggregate>>>();
const summaries=new WeakMap<Repository,Map<string,{at:number;value:AdminAggregate}>>();
export async function administratorAccess(repo:Repository,token:string|undefined,admins:readonly string[],now:Date){await repo.transaction([],tx=>requireAdministrator(tx,token,admins,now));return {authorized:true as const};}
export async function administratorAccountCounts(repo:Repository,token:string|undefined,admins:readonly string[],now:Date){return repo.transaction([],async tx=>{await requireAdministrator(tx,token,admins,now);const ids=(process.env.JOBFRAY_ADMIN_ACCOUNT_IDS??"").split(",").filter(Boolean);if(tx.adminAccountCounts)return tx.adminAccountCounts(ids);const accounts=await tx.find("accounts",{}, {limit:10000}),businesses=await tx.find("businesses",{}, {limit:10000}),workers=accounts.filter(a=>!ids.includes(a.id)||businesses.some(b=>b.ownerId===a.id));if(accounts.length===10000)throw new Error("Use PostgreSQL for production counts");return {verified:workers.filter(a=>a.verifiedAt&&!a.deletedAt).length,unverified:workers.filter(a=>!a.verifiedAt&&!a.deletedAt).length,deleted:workers.filter(a=>a.deletedAt).length,historical:workers.length};});}
export async function administratorOverview(repo:Repository,token:string|undefined,admins:readonly string[],now:Date,period="30",chart="30",from="",to=""){
 // Authorization is repeated on every request, even when an aggregate is cached. No customer data is cached.
 await administratorAccess(repo,token,admins,now);const input=reportingInput(now,period,chart,from,to),key=input.ranges[0]!.from+":"+period+":"+chart+":"+from+":"+to+":"+input.adminIds.join(","),cache=summaries.get(repo)??new Map();summaries.set(repo,cache);const cached=cache.get(key);
 let value:AdminAggregate;if(cached&&now.getTime()-cached.at>=0&&now.getTime()-cached.at<45000)value=cached.value;else{const pending=inFlight.get(repo)??new Map<string,Promise<AdminAggregate>>();inFlight.set(repo,pending);let request=pending.get(key);if(!request){if(pending.size)throw new AppError("Reporting is busy. Try again.",503);request=repo.transaction([],async tx=>{await requireAdministrator(tx,token,admins,now);return tx.adminAggregate?tx.adminAggregate(input):aggregateAdministratorMemory(tx,input);});pending.set(key,request);}try{value=await request;}finally{if(pending.get(key)===request)pending.delete(key);}if(cache.size>=20)cache.delete(cache.keys().next().value!);cache.set(key,{at:now.getTime(),value});}
 return {...value,asOf:new Date(cache.get(key)!.at).toISOString(),timeZone:"America/Chicago",worker:await workerHealthSnapshot(repo,now),monitoring:await operationalMonitoringSnapshot(repo,now)};
}
export async function administratorRecords(repo:Repository,token:string|undefined,admins:readonly string[],now:Date,input:AdminRecordQuery){const page=await repo.transaction([],async tx=>{await requireAdministrator(tx,token,admins,now);return tx.adminRecords?tx.adminRecords(input,now):administratorRecordsMemory(tx,input,now);});const pins=new Set((process.env.JOBFRAY_ADMIN_ACCOUNT_IDS??"").split(","));return {...page,items:page.items.map(row=>({...row,...(row.accountId&&!row.businessId&&pins.has(row.accountId)?{administratorOnly:true}:{}),...(row.slug?{website:websiteUrl(row.slug,process.env.JOBFRAY_PUBLIC_ORIGIN??"https://jobfray.com")}: {})}))};}
