import {assertGeographyWritesAllowed} from "./geography-rollout";
import {randomUUID} from "node:crypto";
import {isServiceCategory} from "../domain/service-categories";
import {locationFingerprint,onboardingPublicArea,resolveOnboardingLocation} from "./onboarding-location";
import { availableSlug, normalizeSlug } from "../domain/website";
import { confirmDeclarations, declarationChoice } from "../domain/declarations";
import type { Repository } from "./repository";
import { hash, session } from "./security";
import { saveProfile, saveResource, saveOffering, autosave, readiness, businessOfferings, tenantRecord } from "./business";
import { AppError, profile, string, whole } from "./validation";
import { record, keys } from "../domain/validation";
import { emptyOnboarding, onboardingDraft, setupConfiguration, setupHours, preparationInput, setupIssue } from "../domain/onboarding";
import type { OnboardingRecord } from "../domain/onboarding";
import type { Geocoder } from "./providers";
export async function readOnboarding(repo:Repository, token:string|undefined, now:Date) {
 return repo.transaction([],async tx=>{const {account}=await session(tx,token,now);const business=(await tx.find("businesses",{ownerId:account.id}))[0]??null;let publicArea:null|ReturnType<typeof onboardingPublicArea>=null;let publicAreaError="";if(account.onboarding?.locationValidation&&account.onboarding.locationValidation.fingerprint===locationFingerprint(account.onboarding.draft.profile))try{publicArea=onboardingPublicArea(account.onboarding.draft,account.onboarding.locationValidation);}catch(e){publicAreaError=(e as Error).message;}return {publicArea,publicAreaError,accountEmail:account.email,progress:account.onboarding??emptyOnboarding(),business,offerings:business?await businessOfferings(tx,business.id):[]};});
}
export async function saveOnboarding(repo:Repository,token:string|undefined,input:unknown,now:Date) {
 const v=record(input);keys(v,["revision","draft"]);const revision=whole(v.revision,0,2147483647),draft=onboardingDraft(v.draft);
 if(draft.profile.category&&!isServiceCategory(draft.profile.category))throw new AppError("Choose a service type.");
 const identity=await repo.transaction([],async tx=>(await session(tx,token,now)).account.id);
 return repo.transaction(["account:"+identity],async tx=>{
  const {account}=await session(tx,token,now);const current=account.onboarding??emptyOnboarding();
  if(current.revision!==revision)throw new AppError("Setup changed in another tab. Reload before saving.",409);
  if(current.draft.flowVersion===2&&draft.flowVersion!==2)throw new AppError("Simplified setup cannot be downgraded");
  if(current.completedAt)throw new AppError("Setup is complete. Use your dashboard to edit your website.",409);
  if(draft.step>=5&&!current.businessId)throw new AppError("Finish your business details before designing your website");
  if(current.businessId){const business=await tx.get("businesses",current.businessId);if(!business||business.ownerId!==account.id)throw new AppError("Business not found",404);}
  const declarationConfirmations=draft.flowVersion===2&&draft.step>=4?confirmDeclarations(declarationChoice(draft.declarations?.licensed),declarationChoice(draft.declarations?.insured),now,current.declarationConfirmations):current.declarationConfirmations;
  const changedLegacyDuration=[current.draft.item,...(current.draft.additionalServices??[]).map(s=>s.item)].some(i=>Number(i.before)!==0||Number(i.after)!==0)&&JSON.stringify([current.draft.item,current.draft.additionalServices])!==JSON.stringify([draft.item,draft.additionalServices]);
  const next:OnboardingRecord={...current,...(changedLegacyDuration||!current.draft.schedule.hours?.appointments&&draft.schedule.hours?.appointments?{legacyDraft:current.legacyDraft??structuredClone(current.draft)}:{}),draft,revision:current.revision+1,...(declarationConfirmations?{declarationConfirmations}:{})};account.onboarding=next;await tx.put("accounts",account);return next;
 });
}
export async function upgradeOnboarding(repo:Repository,token:string|undefined,revision:number,now:Date) {
 const identity=await repo.transaction([],async tx=>(await session(tx,token,now)).account.id);
 return repo.transaction(["account:"+identity],async tx=>{const {account}=await session(tx,token,now),old=account.onboarding??emptyOnboarding();
 if(old.revision!==revision||old.completedAt)throw new AppError("Setup changed. Reload before continuing.",409);
 if(old.draft.flowVersion===2)return old;
 const b=old.businessId?await tx.get("businesses",old.businessId):null;if(b&&b.ownerId!==account.id)throw new AppError("Business not found",404);
 const resource=old.resourceId&&b?await tenantRecord(tx,"resources",old.resourceId,b.id):null;
 const historicalOffering=old.offeringId&&b?await tenantRecord(tx,"offerings",old.offeringId,b.id):null;
 const d=old.draft,draft:import("../domain/onboarding").OnboardingDraft={...d,flowVersion:2,step:0,workerName:b?.workerName??"",declarations:{licensed:b?.declarations?.licensed.answer??null,insured:b?.declarations?.insured.answer??null},additionalServices:[],profile:{...d.profile,addressPublic:false},schedule:{...d.schedule,...(resource?{name:resource.name,capacity:String(resource.capacity),hours:resource.hours}:{})}};
 const next:OnboardingRecord={...old,...(historicalOffering?.configurations.some(c=>c.mode!=="SERVICE")?{legacyOfferingId:historicalOffering.id,offeringId:null}:{}),legacyDraft:old.legacyDraft??structuredClone(d),draft,revision:old.revision+1};account.onboarding=next;await tx.put("accounts",account);return next;
 });
}
/** One owner-scoped transaction prepares every service, shared availability and declarations. */
export async function prepareOnboarding(repo:Repository,token:string|undefined,expectedRevision:number,geocoder:Geocoder,now:Date) {
 assertGeographyWritesAllowed();
 const initial=await repo.transaction([],async tx=>{const {account}=await session(tx,token,now);return {accountId:account.id,progress:account.onboarding??emptyOnboarding(),business:(await tx.find("businesses",{ownerId:account.id}))[0]??null};});
 if(initial.progress.revision!==expectedRevision||initial.progress.completedAt)throw new AppError("Setup changed. Reload before continuing.",409);
 const d=initial.progress.draft;if(d.flowVersion!==2)throw new AppError("Review your saved answers in the simplified setup before continuing");
 const issue=setupIssue(d);if(issue)throw new AppError(`Step ${issue.step+1}: ${issue.message}`);
 const workerName=string(d.workerName,120),licensed=declarationChoice(d.declarations?.licensed),insured=declarationChoice(d.declarations?.insured);
 const services=[{key:"primary",item:d.item,serving:d.serving},...(d.additionalServices??[])].map(s=>({...s,configuration:setupConfiguration({...d,item:s.item,serving:s.serving})}));
 for(const s of services)if(!s.item.name.trim())throw new AppError("Add a service name");
 const data=profile({...d.profile,modes:[...new Set([...(initial.business?.modes??[]),"SERVICE"])],latitude:0,longitude:0,addressPublic:false});
 const schedule=setupHours(d),capacity=whole(Number(d.schedule.capacity),1,10000);
 if(!Object.values(schedule.weekly).some(w=>w.length))throw new AppError("Choose working hours for at least one day");
 if(initial.business&&initial.progress.businessId!==initial.business.id)throw new AppError("This business already has a dashboard. Manage its services there.",409);
 const validated=await resolveOnboardingLocation(d,initial.progress,geocoder,now),point=validated.operatingPoint,discoveryPoint=validated.zipPoint;
 const projection=onboardingPublicArea(d,validated);
 const locks=["account:"+initial.accountId,"business-slug:"+data.slug,"owner-session:"+token?.slice(0,8),...(initial.business?["tenant:"+initial.business.id]:[])];
 return repo.transaction(locks,async tx=>{
  const {account}=await session(tx,token,now),current=account.onboarding??emptyOnboarding();
  if(current.revision!==expectedRevision||current.completedAt)throw new AppError("Setup changed. Reload before continuing.",409);
  const existing=(await tx.find("businesses",{ownerId:account.id}))[0]??null;if(existing?.id!==initial.business?.id)throw new AppError("Your business changed. Reload before continuing.",409);
  const within:Repository={transaction:async(_locks,fn)=>fn(tx)};
  if(d.schedule.travelRadius!==undefined&&existing?.publicGeography){const replacing={...existing};delete replacing.publicGeography;delete replacing.maximumTravelMiles;delete replacing.schedulingResourceId;await tx.put("businesses",replacing);}
  let business=await saveProfile(within,token,{...data,...point},now,discoveryPoint);

  if(current.offeringId)await tenantRecord(tx,"offerings",current.offeringId,business.id);
  for(const id of Object.values(current.serviceIds??{}))await tenantRecord(tx,"offerings",id,business.id);
  const oldResource=current.resourceId?await tenantRecord(tx,"resources",current.resourceId,business.id):null;
  const resource=await saveResource(within,token,business.id,current.resourceId,{name:string(d.schedule.name,100),capacity,hours:{...(d.schedule.hours??schedule),exceptions:{...(oldResource?.hours.exceptions??{}),...(d.schedule.hours?.exceptions??{})},blocked:[...new Map([...(oldResource?.hours.blocked??[]),...(d.schedule.hours?.blocked??[])].map(b=>[b.start+"|"+b.end,b])).values()]}},now);
  const serviceIds:Record<string,string>={...current.serviceIds};
  for(const s of services){const id=s.key==="primary"?current.offeringId:(Object.hasOwn(serviceIds,s.key)?serviceIds[s.key]!:null),old=id?await tenantRecord(tx,"offerings",id,business.id):null;
   const item=await saveOffering(within,token,business.id,id,{name:s.item.name,description:s.item.description,photos:old?.photos??[],active:true,resourceId:resource.id,configurations:[s.configuration]},now);serviceIds[s.key]=item.id;
  }
  for(const[key,id]of Object.entries(serviceIds))if(!services.some(s=>s.key===key)){const old=await tenantRecord(tx,"offerings",id,business.id);if(old.active){const{businessId:ignoredBusiness,id:ignoredId,...fields}=old;void ignoredBusiness;void ignoredId;await saveOffering(within,token,business.id,id,{...fields,active:false},now);}}
  business=(await tx.get("businesses",business.id))!;
  if(d.schedule.hours?.appointments||d.schedule.hours?.startIntervalMinutes!==undefined)business.schedulingResourceId=resource.id;
  if(d.schedule.travelRadius!==undefined){if(services.some(s=>s.serving.includes("TRAVEL")))business.maximumTravelMiles=Number(d.schedule.travelRadius);business.publicGeography={version:2,revision:randomUUID(),zip:projection.zip,label:projection.label,anchor:{...validated.zipPoint},confirmedAt:now.toISOString(),coverage:Object.fromEntries(Object.entries(projection.coverage).map(([key,r])=>[serviceIds[key]!,r]))};}
  if(d.schedule.storefrontHours)business.storefrontHours=d.schedule.storefrontHours;business.workerOnboardingVersion=2;business.workerName=workerName;
  business.declarations=confirmDeclarations(licensed,insured,now,current.declarationConfirmations??business.declarations);business.addressPublic=false;await tx.put("businesses",business);
  if((!initial.business||initial.business.description!==business.description)&&business.draft.description!==business.description){await autosave(within,token,business.id,business.revision,{...business.draft,description:business.description},now);business=(await tx.get("businesses",business.id))!;}
  const next:OnboardingRecord={...current,locationValidation:validated,preparedInputHash:hash(preparationInput(d)),revision:current.revision+1,businessId:business.id,resourceId:resource.id,offeringId:serviceIds.primary!,serviceIds,declarationConfirmations:business.declarations!,draft:{...d,step:5},completedAt:null};account.onboarding=next;await tx.put("accounts",account);return {progress:next,business};
 }).catch(error=>{if(error instanceof AppError&&/^(Public coverage|Confirm a public service-area|Mobile service)/.test(error.message))throw new AppError("Step 3: "+error.message,error.status);throw error;});
}
export async function finishOnboarding(repo:Repository,token:string|undefined,now:Date) {
 const identity=await repo.transaction([],async tx=>(await session(tx,token,now)).account.id);
 return repo.transaction(["account:"+identity],async tx=>{
  const {account}=await session(tx,token,now),current=account.onboarding;
  if(current?.draft.flowVersion===2&&current.preparedInputHash!==hash(preparationInput(current.draft)))throw new AppError("Prepare your saved setup before publishing");
  if(!current?.businessId)throw new AppError("Finish your setup before completing it");
  const b=await tx.get("businesses",current.businessId);
  if(!b||b.ownerId!==account.id)throw new AppError("Business not found",404);
  if(b.status!=="PUBLISHED"||JSON.stringify(b.draft)!==JSON.stringify(b.published)||(await readiness(tx,b)).length)throw new AppError("Publish your reviewed, saved website before completing setup");
  if(!current.completedAt){account.onboarding={...current,completedAt:now.toISOString(),revision:current.revision+1};await tx.put("accounts",account);}
  return {completed:true};
 });
}
export async function slugAvailability(repo:Repository,token:string|undefined,slug:string,now:Date) {
 slug=normalizeSlug(slug);
 return repo.transaction([],async tx=>{const {account}=await session(tx,token,now);const match=(await tx.find("businesses",{slug}))[0];if(match?.ownerId===account.id)return {available:true};try{availableSlug(slug);}catch{return {available:false};}return {available:!match};});
}
