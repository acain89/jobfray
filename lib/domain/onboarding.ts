import {locationValidation,type LocationValidation} from "./location";
import {serviceCategory} from "./service-categories";
import {normalizeSlug,publicText} from "./website";
import { declarationChoice, declarations, type DeclarationChoice, type Declarations } from "./declarations";
import { record, keys } from "./validation";
import { string, whole, bool, configuration, hours, phone, email, number, AppError } from "../core/validation";
import type { BusinessMode, ModeConfig, Hours } from "../core/model";
import { validEntryContext, type BusinessEntryContext } from "../marketing";
export type ServeMethod = "VISIT" | "TRAVEL" | "DELIVERY" | "PICKUP";
export type FutureServeMethod = "REMOTE" | "SHIPPING";
export const SERVE_OPTIONS = [
  { value: "VISIT", label: "I have a storefront." },
  { value: "TRAVEL", label: "I am mobile." },
  { value: "DELIVERY", label: "I offer local delivery" },
  { value: "PICKUP", label: "I offer customer pickup" },
] as const;
export const FUTURE_SERVE_OPTIONS: readonly {value: FutureServeMethod;label:string}[] = [{value:"REMOTE",label:"I provide services remotely or online"},{value:"SHIPPING",label:"I ship products"}];
export function serveOptions(mode: BusinessMode) { return SERVE_OPTIONS.filter(o => mode === "RENTAL" ? o.value === "DELIVERY" || o.value === "PICKUP" : o.value === "VISIT" || o.value === "TRAVEL"); }
export const STEPS = ["Business information", "Services", "Service location", "Licensing and insurance", "Availability", "Website preparation"] as const;
export function setupTimeZoneLabel(zone:string):string {
 const labels:Record<string,string>={"America/New_York":"Eastern Time","America/Chicago":"Central Time","America/Denver":"Mountain Time (daylight saving)","America/Phoenix":"Arizona Time (no daylight saving)","America/Los_Angeles":"Pacific Time","America/Anchorage":"Alaska Time","Pacific/Honolulu":"Hawaii Time","UTC":"Coordinated Universal Time"};
 try{new Intl.DateTimeFormat("en-US",{timeZone:zone}).format(0);return labels[zone]??zone.replaceAll("_"," ");}catch{return "Choose a valid time zone";}
}

export interface OnboardingDraft {
 flowVersion?:2; workerName?:string; declarations?:{licensed:DeclarationChoice|null;insured:DeclarationChoice|null}; additionalServices?:SetupService[];
 step: number; entry: BusinessEntryContext | null;
 profile: {name:string;slug:string;category:string;description:string;email:string;phone:string;address:string;city:string;zip:string;timeZone:string;addressPublic:boolean;directory:boolean};
 item: {mode:BusinessMode;name:string;description:string;priceKind:ModeConfig["price"]["kind"];amount:string;maximumAmount?:string;radius:string;duration:string;before:string;after:string;notice:string;minimum:string;turnaround:string;capacityUnit:"SPACE"|"PERSON";interval:"SLOT"|"MULTIDAY";slot:string;minParty:string;maxParty:string;instructions:string};
 serving: ServeMethod[];
 schedule: {travelRadius?:string;name:string;capacity:string;days:number[];open:string;close:string;hours?:Hours;storefrontHours?:Hours;sharedSettings?:boolean};
}
export interface SetupService {key:string;item:OnboardingDraft["item"];serving:ServeMethod[]}
/** A newly added service inherits the worker's explicit shared settings only. */
export function newSetupService(d:OnboardingDraft,key:string):SetupService {
 const item=emptyOnboarding().draft.item;
 return {key,serving:[],item:d.schedule.hours?.startIntervalMinutes===undefined&&!d.schedule.hours?.appointments&&d.schedule.sharedSettings?{...item,notice:d.item.notice}:item};
}
export interface OnboardingRecord {locationConfirmation?:{fingerprint:string;confirmedAt:string};locationValidation?:LocationValidation;preparedInputHash?:string;legacyOfferingId?:string;legacyDraft?:OnboardingDraft;declarationConfirmations?:Declarations;serviceIds?:Record<string,string>;version:1;revision:number;draft:OnboardingDraft;businessId:string|null;resourceId:string|null;offeringId:string|null;completedAt:string|null}
export function legacyEmptyOnboarding(entry: BusinessEntryContext | null = null): OnboardingRecord {
 return {version:1,revision:0,businessId:null,resourceId:null,offeringId:null,completedAt:null,draft:{step:0,entry,profile:{name:"",slug:"",category:"",description:"",email:"",phone:"",address:"",city:"",zip:"",timeZone:"America/Chicago",addressPublic:false,directory:true},item:{mode:"SERVICE",name:"",description:"",priceKind:"FIXED",amount:"",maximumAmount:"",radius:"10",duration:"60",before:"0",after:"0",notice:"60",minimum:"1",turnaround:"0",capacityUnit:"SPACE",interval:"SLOT",slot:"60",minParty:"1",maxParty:"10",instructions:""},serving:[],schedule:{name:"Main availability",capacity:"1",days:[1,2,3,4,5],open:"09:00",close:"17:00"}}};
}
export function emptyOnboarding(entry:BusinessEntryContext|null=null):OnboardingRecord {
 const old=legacyEmptyOnboarding(entry);old.draft={...old.draft,flowVersion:2,workerName:"",declarations:{licensed:null,insured:null},additionalServices:[],profile:{...old.draft.profile,category:""},schedule:{...old.draft.schedule,travelRadius:"10",hours:{weekly:Object.fromEntries([1,2,3,4,5].map(d=>[d,[{start:0,end:1440}]])),exceptions:{},blocked:[],startIntervalMinutes:60}}};return old;
}
const text = (value:unknown,max:number) => { string(value,max,false); return value as string; };
function serviceKey(value:unknown):string { const key=string(value,80);if(!/^[a-z0-9][a-z0-9_-]*$/i.test(key)||["__proto__","constructor","prototype"].includes(key))throw new AppError("Invalid service identifier");return key; }
export function onboardingDraft(input: unknown): OnboardingDraft {
 const v=record(input);keys(v,["step","entry","profile","item","serving","schedule","flowVersion","workerName","declarations","additionalServices"]);
 const p=record(v.profile),i=record(v.item),h=record(v.schedule);
 keys(p,["name","slug","category","description","email","phone","address","city","zip","timeZone","addressPublic","directory"]);
 if(p.directory!==undefined)bool(p.directory);
 keys(i,["mode","name","description","priceKind","amount","maximumAmount","radius","duration","before","after","notice","minimum","turnaround","capacityUnit","interval","slot","minParty","maxParty","instructions"]);
 keys(h,["name","capacity","days","open","close","hours","storefrontHours","sharedSettings","travelRadius"]);
 if(v.flowVersion!==undefined&&v.flowVersion!==2)throw new AppError("Unsupported setup flow");
 const answers=v.declarations===undefined?undefined:record(v.declarations);if(answers)keys(answers,["licensed","insured"]);
 const choice=(value:unknown)=>value===null?null:declarationChoice(value);
 const additional=v.additionalServices===undefined?undefined:v.additionalServices;if(additional!==undefined&&!Array.isArray(additional))throw new AppError("Invalid services");
 const extras=Array.isArray(additional)?additional.map(value=>{const r=record(value);keys(r,["key","item","serving"]);const base=legacyEmptyOnboarding().draft;const parsed=onboardingDraft({...base,item:r.item,serving:r.serving});return {key:serviceKey(r.key),item:parsed.item,serving:parsed.serving};}):undefined;
 if(extras&&(new Set(extras.map(s=>s.key)).size!==extras.length||extras.some(s=>s.key==="primary")))throw new AppError("Duplicate service identifier");
 const entry=v.entry===null?null:validEntryContext(v.entry);if(entry===undefined)throw new AppError("Choose a valid starting point");
 if(!["SERVICE","RENTAL","QUOTE","RESERVATION"].includes(String(i.mode)))throw new AppError("Choose a supported offering type");
 if(!["FIXED","STARTING","VARIABLE","PER_PERSON","PER_NIGHT","HOURLY","DAILY","FREE","ESTIMATED","QUOTE_REQUIRED"].includes(String(i.priceKind)))throw new AppError("Choose a supported price");
 if(!["SPACE","PERSON"].includes(String(i.capacityUnit))||!["SLOT","MULTIDAY"].includes(String(i.interval)))throw new AppError("Choose valid reservation settings");
 if(!Array.isArray(v.serving)||v.serving.length>4||v.serving.some(x=>!SERVE_OPTIONS.some(o=>o.value===x))||new Set(v.serving).size!==v.serving.length)throw new AppError("Choose supported ways to serve customers");
 if(!Array.isArray(h.days)||h.days.length>7||new Set(h.days).size!==h.days.length)throw new AppError("Choose valid opening days");
 return {...(v.flowVersion===2?{flowVersion:2 as const}:{}),...(v.workerName===undefined?{}:{workerName:text(v.workerName,120)}),...(answers?{declarations:{licensed:choice(answers.licensed),insured:choice(answers.insured)}}:{}),...(extras?{additionalServices:extras}:{}),step:whole(v.step,0,v.flowVersion===2?5:6),entry,profile:{name:text(p.name,120),slug:text(p.slug,40),category:text(p.category,100),description:text(p.description,2000),email:text(p.email,254),phone:text(p.phone,32),address:text(p.address,250),city:text(p.city,100),zip:text(p.zip,5),timeZone:text(p.timeZone,80),addressPublic:bool(p.addressPublic),directory:true},item:{mode:i.mode as BusinessMode,name:text(i.name,120),description:text(i.description,2000),priceKind:i.priceKind as ModeConfig["price"]["kind"],amount:text(i.amount,20),...(i.maximumAmount===undefined?{}:{maximumAmount:text(i.maximumAmount,20)}),radius:text(i.radius,10),duration:text(i.duration,10),before:text(i.before,10),after:text(i.after,10),notice:text(i.notice,10),minimum:text(i.minimum,10),turnaround:text(i.turnaround,10),capacityUnit:i.capacityUnit as "SPACE"|"PERSON",interval:i.interval as "SLOT"|"MULTIDAY",slot:text(i.slot,10),minParty:text(i.minParty,10),maxParty:text(i.maxParty,10),instructions:text(i.instructions,500)},serving:v.serving as ServeMethod[],schedule:{...(h.travelRadius===undefined?{}:{travelRadius:text(h.travelRadius,10)}),name:text(h.name,100),capacity:text(h.capacity,10),days:h.days.map(day=>whole(day,0,6)),open:text(h.open,5),close:text(h.close,5),...(h.hours===undefined?{}:{hours:hours(h.hours)}),...(h.storefrontHours===undefined?{}:{storefrontHours:hours(h.storefrontHours)}),...(h.sharedSettings===undefined?{}:{sharedSettings:bool(h.sharedSettings)})}};
}
export function onboardingRecord(input:unknown):OnboardingRecord {
 const v=record(input);keys(v,["version","revision","draft","businessId","resourceId","offeringId","completedAt","legacyDraft","declarationConfirmations","serviceIds","preparedInputHash","legacyOfferingId","locationValidation","locationConfirmation"]);
 if(v.version!==1)throw new AppError("Unsupported setup version",503);
 const id=(value:unknown)=>value===null?null:string(value,80);
 if(v.completedAt!==null&&(typeof v.completedAt!=="string"||!Number.isFinite(Date.parse(v.completedAt))))throw new AppError("Invalid setup completion");
 if(v.preparedInputHash!==undefined&&(typeof v.preparedInputHash!=="string"||!/^[a-f0-9]{64}$/.test(v.preparedInputHash)))throw new AppError("Invalid prepared setup fingerprint");
 const ids=v.serviceIds===undefined?undefined:record(v.serviceIds);if(ids)for(const[k,value]of Object.entries(ids)){serviceKey(k);string(value,80);}
 const confirmation=v.locationConfirmation===undefined?undefined:record(v.locationConfirmation);if(confirmation){keys(confirmation,["fingerprint","confirmedAt"]);if(typeof confirmation.fingerprint!=="string"||!/^[a-f0-9]{64}$/.test(confirmation.fingerprint)||typeof confirmation.confirmedAt!=="string"||!Number.isFinite(Date.parse(confirmation.confirmedAt)))throw new AppError("Invalid public location confirmation");}
 return {...(confirmation?{locationConfirmation:{fingerprint:String(confirmation.fingerprint),confirmedAt:String(confirmation.confirmedAt)}}:{}),...(v.locationValidation===undefined?{}:{locationValidation:locationValidation(v.locationValidation)}),...(v.preparedInputHash===undefined?{}:{preparedInputHash:v.preparedInputHash as string}),...(v.legacyOfferingId===undefined?{}:{legacyOfferingId:string(v.legacyOfferingId,80)}),...(v.legacyDraft===undefined?{}:{legacyDraft:onboardingDraft(v.legacyDraft)}),...(v.declarationConfirmations===undefined?{}:{declarationConfirmations:declarations(v.declarationConfirmations)}),...(ids?{serviceIds:Object.fromEntries(Object.entries(ids).map(([k,value])=>[k,string(value,80)]))}:{}),version:1,revision:whole(v.revision,0,2147483647),draft:onboardingDraft(v.draft),businessId:id(v.businessId),resourceId:id(v.resourceId),offeringId:id(v.offeringId),completedAt:v.completedAt as string|null};
}
export function setupConfiguration(d:OnboardingDraft): ModeConfig {
 const i=d.item;
 if(i.mode!=="SERVICE")throw new AppError("New offerings must be services. Review your saved setup and choose a service pricing type.");
 const allowed=serveOptions("SERVICE");
 if(!d.serving.length||d.serving.some(method=>!allowed.some(o=>o.value===method)))throw new AppError("Choose how customers receive this service");
 const duration=Number(i.duration);if(!Number.isInteger(duration)||duration<15||duration>1440)throw new AppError("Choose a service duration between 15 minutes and 24 hours.");
 const fulfillments=[...new Set(d.serving.map(v=>v==="TRAVEL"?"MOBILE" as const:"STOREFRONT" as const))];
 const money=(value:string)=>{if(!/^\d+(?:\.\d{1,2})?$/.test(value))throw new AppError("Enter a price with up to two decimal places");const[a="0",b=""]=value.split(".");return Number(a)*100+Number(b.padEnd(2,"0"));};
 const price=i.priceKind==="QUOTE_REQUIRED"?{kind:"QUOTE_REQUIRED"}:i.priceKind==="ESTIMATED"?{kind:"ESTIMATED",minimumCents:money(i.amount),maximumCents:money(i.maximumAmount??"")}:i.priceKind==="FIXED"?{kind:"FIXED",cents:money(i.amount)}:null;
 if(!price)throw new AppError("Choose fixed price, estimated price range or custom quote required");
 return configuration({mode:"SERVICE",price,fulfillments,radiusMiles:fulfillments.includes("MOBILE")?Number(d.schedule.travelRadius??i.radius):0,durationMinutes:duration+whole(Number(i.before),0,1440)+whole(Number(i.after),0,1440),bufferBefore:0,bufferAfter:0,noticeMinutes:d.schedule.hours?.appointments?.noticeMinutes??Number(i.notice)});
}

export function setupHours(d:OnboardingDraft):Hours {
 if(d.schedule.hours!==undefined)return hours(d.schedule.hours.startIntervalMinutes!==undefined&&d.schedule.storefrontHours?{...d.schedule.hours,weekly:d.schedule.storefrontHours.weekly}:d.schedule.hours);
 const minute=(value:string)=>{if(!/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(value))throw new AppError("Use a valid opening or closing time");const[h="",m=""]=value.split(":");return Number(h)*60+Number(m);};
 if(!d.schedule.days.length)throw new AppError("Choose at least one opening day");
 return hours({weekly:Object.fromEntries(Array.from({length:7},(_,day)=>[String(day),d.schedule.days.includes(day)?[{start:minute(d.schedule.open),end:minute(d.schedule.close)}]:[]])),exceptions:{},blocked:[]});
}

export function preparationInput(d:OnboardingDraft):string { return JSON.stringify({...onboardingDraft(d),step:0}); }

/** Only invoked after an explicit owner pricing choice; the original draft remains archived. */
export function chooseServicePricing(s:SetupService,kind:import("./service-catalog").ServicePrice["kind"]):SetupService {
 return {...s,item:{...s.item,mode:"SERVICE",priceKind:kind},serving:s.serving.filter(v=>v==="VISIT"||v==="TRAVEL")};
}

/** Validate completed answers without making partial autosaves require future steps. */
export function validateSetupStep(d:OnboardingDraft,step:number):void {
 if(step===0){serviceCategory(d.profile.category);normalizeSlug(d.profile.slug);publicText(d.profile.name,d.profile.address);publicText(d.profile.description,d.profile.address);string(d.workerName,120,true,"your name");string(d.profile.name,120,true,"your business name");string(d.profile.description,2000,false);email(d.profile.email);phone(d.profile.phone);}
 if(step===1)for(const s of [{item:d.item,serving:d.serving},...(d.additionalServices??[])]){string(s.item.name,120,true,"a service name");string(s.item.description,2000,false);publicText(s.item.name,d.profile.address);publicText(s.item.description,d.profile.address);setupConfiguration({...d,...s,item:{...s.item,radius:"10",before:"0",after:"0",notice:"60"}});}
 if(step===2){for(const s of [{item:d.item,serving:d.serving},...(d.additionalServices??[])])if(s.serving.includes("TRAVEL"))number(Number(d.schedule.travelRadius??s.item.radius),0.01,500);publicText(d.profile.city,d.profile.address);string(d.profile.address,250,true,"your operating address");string(d.profile.city,100,true,"your city");if(!/^\d{5}$/.test(d.profile.zip))throw new AppError("Enter a five-digit ZIP code");new Intl.DateTimeFormat("en-US",{timeZone:d.profile.timeZone}).format(0);}
 if(step===3){declarationChoice(d.declarations?.licensed);declarationChoice(d.declarations?.insured);}
 if(step===4){for(const s of [{item:d.item,serving:d.serving},...(d.additionalServices??[])])setupConfiguration({...d,...s});if(d.schedule.hours?.startIntervalMinutes===undefined&&!d.schedule.hours?.appointments&&d.schedule.sharedSettings&&(d.additionalServices??[]).some(s=>s.item.notice!==d.item.notice))throw new AppError("Shared appointment settings must match across services");setupHours(d);whole(Number(d.schedule.capacity),1,10000);{if(!d.schedule.storefrontHours)throw new AppError("Configure business hours before finalizing appointments.");const opening=hours(d.schedule.storefrontHours);if(!Object.values(opening.weekly).some(w=>w.length))throw new AppError("Choose business hours");}}
}
export function setupIssue(d:OnboardingDraft,through=4):{step:number;message:string}|null {
 for(let step=0;step<=through;step++)try{validateSetupStep(d,step);}catch(e){return {step,message:(e as Error).message};}return null;
}
