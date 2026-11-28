import type { Repository } from "./repository";
import { session } from "./security";
import { saveProfile, saveResource, saveOffering, autosave, readiness, businessOfferings } from "./business";
import { AppError, profile, string, whole } from "./validation";
import { record, keys } from "../domain/validation";
import { emptyOnboarding, onboardingDraft, setupConfiguration, setupHours } from "../domain/onboarding";
import type { OnboardingRecord } from "../domain/onboarding";
import type { Geocoder } from "./providers";
export async function readOnboarding(repo:Repository, token:string|undefined, now:Date) {
 return repo.transaction([],async tx=>{const {account}=await session(tx,token,now);const business=(await tx.find("businesses",{ownerId:account.id}))[0]??null;return {progress:account.onboarding??emptyOnboarding(),business,offerings:business?await businessOfferings(tx,business.id):[]};});
}
export async function saveOnboarding(repo:Repository,token:string|undefined,input:unknown,now:Date) {
 const v=record(input);keys(v,["revision","draft"]);const revision=whole(v.revision,0,2147483647),draft=onboardingDraft(v.draft);
 const identity=await repo.transaction([],async tx=>(await session(tx,token,now)).account.id);
 return repo.transaction(["account:"+identity],async tx=>{
  const {account}=await session(tx,token,now);const current=account.onboarding??emptyOnboarding();
  if(current.revision!==revision)throw new AppError("Setup changed in another tab. Reload before saving.",409);
  if(current.completedAt)throw new AppError("Setup is complete. Use your dashboard to edit your website.",409);
  if(draft.step>=5&&!current.businessId)throw new AppError("Finish your business details before designing your website");
  if(current.businessId){const business=await tx.get("businesses",current.businessId);if(!business||business.ownerId!==account.id)throw new AppError("Business not found",404);}
  const next:OnboardingRecord={...current,draft,revision:current.revision+1};account.onboarding=next;await tx.put("accounts",account);return next;
 });
}
/** Reuse existing business mutation contracts inside one encompassing transaction. */
export async function prepareOnboarding(repo:Repository,token:string|undefined,expectedRevision:number,geocoder:Geocoder,now:Date) {
 const initial=await repo.transaction([],async tx=>{const {account}=await session(tx,token,now);return {accountId:account.id,progress:account.onboarding??emptyOnboarding(),business:(await tx.find("businesses",{ownerId:account.id}))[0]??null};});
 if(initial.progress.revision!==expectedRevision)throw new AppError("Setup changed. Reload before continuing.",409);
 const d=initial.progress.draft,c=setupConfiguration(d);
 const data=profile({...d.profile,modes:[...new Set([...(initial.business?.modes??[]),c.mode])],latitude:0,longitude:0,addressPublic:d.profile.addressPublic&&d.serving.some(v=>v==="VISIT"||v==="PICKUP")});
 if(!d.item.name.trim()||!d.item.description.trim())throw new AppError("Add an offering name and description");
 const schedule=c.mode==="QUOTE"?null:setupHours(d),capacity=c.mode==="QUOTE"?1:whole(Number(d.schedule.capacity),1,10000);
 if(initial.business&&initial.progress.businessId!==initial.business.id)throw new AppError("This business already has a dashboard. Manage its existing offerings there.",409);
 const point=await geocoder.address(data.address),discoveryPoint=await geocoder.zip(data.zip);
 const locks=["account:"+initial.accountId,"business-slug:"+data.slug,"owner-session:"+token?.slice(0,8),...(initial.business?["tenant:"+initial.business.id]:[])];
 return repo.transaction(locks,async tx=>{
  const {account}=await session(tx,token,now),current=account.onboarding??emptyOnboarding();
  if(current.revision!==expectedRevision||current.completedAt)throw new AppError("Setup changed. Reload before continuing.",409);
  const existing=(await tx.find("businesses",{ownerId:account.id}))[0]??null;
  if(existing?.id!==initial.business?.id)throw new AppError("Your business changed. Reload before continuing.",409);
  const within:Repository={transaction:async(_locks,fn)=>fn(tx)};
  let business=await saveProfile(within,token,{...data,...point},now,discoveryPoint);
  const oldResource=current.resourceId?await tx.get("resources",current.resourceId):null;
  const oldOffering=current.offeringId?await tx.get("offerings",current.offeringId):null;
  const resource=schedule?await saveResource(within,token,business.id,current.resourceId,{name:string(d.schedule.name,100),capacity,hours:{...schedule,exceptions:oldResource?.hours.exceptions??{},blocked:oldResource?.hours.blocked??[]}},now):null;
  const item=await saveOffering(within,token,business.id,current.offeringId,{name:d.item.name,description:d.item.description,photos:oldOffering?.photos??[],active:true,resourceId:resource?.id??null,configurations:[c]},now);
  if(!business.draft.headline||!business.draft.description){await autosave(within,token,business.id,business.revision,{...business.draft,headline:business.draft.headline||business.name,description:business.draft.description||business.description},now);business=(await tx.get("businesses",business.id))!;}
  const next:OnboardingRecord={...current,revision:current.revision+1,businessId:business.id,resourceId:resource?.id??null,offeringId:item.id,draft:{...d,step:5},completedAt:null};account.onboarding=next;await tx.put("accounts",account);return {progress:next,business};
 });
}
export async function finishOnboarding(repo:Repository,token:string|undefined,now:Date) {
 const identity=await repo.transaction([],async tx=>(await session(tx,token,now)).account.id);
 return repo.transaction(["account:"+identity],async tx=>{
  const {account}=await session(tx,token,now),current=account.onboarding;
  if(!current?.businessId)throw new AppError("Finish your setup before completing it");
  const b=await tx.get("businesses",current.businessId);
  if(!b||b.ownerId!==account.id)throw new AppError("Business not found",404);
  if(b.status!=="PUBLISHED"||JSON.stringify(b.draft)!==JSON.stringify(b.published)||(await readiness(tx,b)).length)throw new AppError("Publish your reviewed, saved website before completing setup");
  if(!current.completedAt){account.onboarding={...current,completedAt:now.toISOString(),revision:current.revision+1};await tx.put("accounts",account);}
  return {completed:true};
 });
}
export async function slugAvailability(repo:Repository,token:string|undefined,slug:string,now:Date) {
 return repo.transaction([],async tx=>{const {account}=await session(tx,token,now);const match=(await tx.find("businesses",{slug}))[0];return {available:!match||match.ownerId===account.id};});
}
