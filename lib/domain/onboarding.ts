import { record, keys } from "./validation";
import { string, whole, bool, configuration, hours, AppError } from "../core/validation";
import type { BusinessMode, ModeConfig, Hours } from "../core/model";
import { validEntryContext, type BusinessEntryContext } from "../marketing";
export type ServeMethod = "VISIT" | "TRAVEL" | "DELIVERY" | "PICKUP";
export type FutureServeMethod = "REMOTE" | "SHIPPING";
export const SERVE_OPTIONS = [
  { value: "VISIT", label: "Customers visit my business location" },
  { value: "TRAVEL", label: "I travel to my customers" },
  { value: "DELIVERY", label: "I offer local delivery" },
  { value: "PICKUP", label: "I offer customer pickup" },
] as const;
export const FUTURE_SERVE_OPTIONS: readonly {value: FutureServeMethod;label:string}[] = [{value:"REMOTE",label:"I provide services remotely or online"},{value:"SHIPPING",label:"I ship products"}];
export function serveOptions(mode: BusinessMode) { return SERVE_OPTIONS.filter(o => mode === "RENTAL" ? o.value === "DELIVERY" || o.value === "PICKUP" : o.value === "VISIT" || o.value === "TRAVEL"); }
export const STEPS = ["Your business", "Your first offering", "Your customers", "Your location", "Your availability", "Your website", "Review & publish"] as const;
export interface OnboardingDraft {
 step: number; entry: BusinessEntryContext | null;
 profile: {name:string;slug:string;category:string;description:string;email:string;phone:string;address:string;city:string;zip:string;timeZone:string;addressPublic:boolean;directory:boolean};
 item: {mode:BusinessMode;name:string;description:string;priceKind:ModeConfig["price"]["kind"];amount:string;maximumAmount?:string;radius:string;duration:string;before:string;after:string;notice:string;minimum:string;turnaround:string;capacityUnit:"SPACE"|"PERSON";interval:"SLOT"|"MULTIDAY";slot:string;minParty:string;maxParty:string;instructions:string};
 serving: ServeMethod[];
 schedule: {name:string;capacity:string;days:number[];open:string;close:string};
}
export interface OnboardingRecord {version:1;revision:number;draft:OnboardingDraft;businessId:string|null;resourceId:string|null;offeringId:string|null;completedAt:string|null}
export function emptyOnboarding(entry: BusinessEntryContext | null = null): OnboardingRecord {
 return {version:1,revision:0,businessId:null,resourceId:null,offeringId:null,completedAt:null,draft:{step:0,entry,profile:{name:"",slug:"",category:"",description:"",email:"",phone:"",address:"",city:"",zip:"",timeZone:"America/Chicago",addressPublic:false,directory:true},item:{mode:"SERVICE",name:"",description:"",priceKind:"FIXED",amount:"",maximumAmount:"",radius:"10",duration:"60",before:"0",after:"0",notice:"60",minimum:"1",turnaround:"0",capacityUnit:"SPACE",interval:"SLOT",slot:"60",minParty:"1",maxParty:"10",instructions:""},serving:[],schedule:{name:"Main availability",capacity:"1",days:[1,2,3,4,5],open:"09:00",close:"17:00"}}};
}
const text = (value:unknown,max:number) => { string(value,max,false); return value as string; };
export function onboardingDraft(input: unknown): OnboardingDraft {
 const v=record(input);keys(v,["step","entry","profile","item","serving","schedule"]);
 const p=record(v.profile),i=record(v.item),h=record(v.schedule);
 keys(p,["name","slug","category","description","email","phone","address","city","zip","timeZone","addressPublic","directory"]);
 keys(i,["mode","name","description","priceKind","amount","maximumAmount","radius","duration","before","after","notice","minimum","turnaround","capacityUnit","interval","slot","minParty","maxParty","instructions"]);
 keys(h,["name","capacity","days","open","close"]);
 const entry=v.entry===null?null:validEntryContext(v.entry);if(entry===undefined)throw new AppError("Choose a valid starting point");
 if(!["SERVICE","RENTAL","QUOTE","RESERVATION"].includes(String(i.mode)))throw new AppError("Choose a supported offering type");
 if(!["FIXED","STARTING","VARIABLE","PER_PERSON","PER_NIGHT","HOURLY","DAILY","FREE","ESTIMATED","QUOTE_REQUIRED"].includes(String(i.priceKind)))throw new AppError("Choose a supported price");
 if(!["SPACE","PERSON"].includes(String(i.capacityUnit))||!["SLOT","MULTIDAY"].includes(String(i.interval)))throw new AppError("Choose valid reservation settings");
 if(!Array.isArray(v.serving)||v.serving.length>4||v.serving.some(x=>!SERVE_OPTIONS.some(o=>o.value===x))||new Set(v.serving).size!==v.serving.length)throw new AppError("Choose supported ways to serve customers");
 if(!Array.isArray(h.days)||h.days.length>7||new Set(h.days).size!==h.days.length)throw new AppError("Choose valid opening days");
 return {step:whole(v.step,0,6),entry,profile:{name:text(p.name,120),slug:text(p.slug,40),category:text(p.category,100),description:text(p.description,2000),email:text(p.email,254),phone:text(p.phone,32),address:text(p.address,250),city:text(p.city,100),zip:text(p.zip,5),timeZone:text(p.timeZone,80),addressPublic:bool(p.addressPublic),directory:bool(p.directory)},item:{mode:i.mode as BusinessMode,name:text(i.name,120),description:text(i.description,2000),priceKind:i.priceKind as ModeConfig["price"]["kind"],amount:text(i.amount,20),...(i.maximumAmount===undefined?{}:{maximumAmount:text(i.maximumAmount,20)}),radius:text(i.radius,10),duration:text(i.duration,10),before:text(i.before,10),after:text(i.after,10),notice:text(i.notice,10),minimum:text(i.minimum,10),turnaround:text(i.turnaround,10),capacityUnit:i.capacityUnit as "SPACE"|"PERSON",interval:i.interval as "SLOT"|"MULTIDAY",slot:text(i.slot,10),minParty:text(i.minParty,10),maxParty:text(i.maxParty,10),instructions:text(i.instructions,500)},serving:v.serving as ServeMethod[],schedule:{name:text(h.name,100),capacity:text(h.capacity,10),days:h.days.map(day=>whole(day,0,6)),open:text(h.open,5),close:text(h.close,5)}};
}
export function onboardingRecord(input:unknown):OnboardingRecord {
 const v=record(input);keys(v,["version","revision","draft","businessId","resourceId","offeringId","completedAt"]);
 if(v.version!==1)throw new AppError("Unsupported setup version",503);
 const id=(value:unknown)=>value===null?null:string(value,80);
 if(v.completedAt!==null&&(typeof v.completedAt!=="string"||!Number.isFinite(Date.parse(v.completedAt))))throw new AppError("Invalid setup completion");
 return {version:1,revision:whole(v.revision,0,2147483647),draft:onboardingDraft(v.draft),businessId:id(v.businessId),resourceId:id(v.resourceId),offeringId:id(v.offeringId),completedAt:v.completedAt as string|null};
}
export function setupConfiguration(d:OnboardingDraft): ModeConfig {
 const i=d.item;
 if(i.mode!=="SERVICE")throw new AppError("New offerings must be services. Review your saved setup and choose a service pricing type.");
 const allowed=serveOptions("SERVICE");
 if(!d.serving.length||d.serving.some(method=>!allowed.some(o=>o.value===method)))throw new AppError("Choose how customers receive this service");
 const fulfillments=[...new Set(d.serving.map(v=>v==="TRAVEL"?"MOBILE" as const:"STOREFRONT" as const))];
 const money=(value:string)=>{if(!/^\d+(?:\.\d{1,2})?$/.test(value))throw new AppError("Enter a price with up to two decimal places");const[a="0",b=""]=value.split(".");return Number(a)*100+Number(b.padEnd(2,"0"));};
 const price=i.priceKind==="QUOTE_REQUIRED"?{kind:"QUOTE_REQUIRED"}:i.priceKind==="ESTIMATED"?{kind:"ESTIMATED",minimumCents:money(i.amount),maximumCents:money(i.maximumAmount??"")}:i.priceKind==="FIXED"?{kind:"FIXED",cents:money(i.amount)}:null;
 if(!price)throw new AppError("Choose fixed price, estimated price range or custom quote required");
 return configuration({mode:"SERVICE",price,fulfillments,radiusMiles:fulfillments.includes("MOBILE")?Number(i.radius):0,durationMinutes:Number(i.duration),bufferBefore:Number(i.before),bufferAfter:Number(i.after),noticeMinutes:Number(i.notice)});
}

export function setupHours(d:OnboardingDraft):Hours {
 const minute=(value:string)=>{if(!/^(?:[01]\d|2[0-3]):[0-5]\d$|^24:00$/.test(value))throw new AppError("Use a valid opening or closing time");const[h="",m=""]=value.split(":");return Number(h)*60+Number(m);};
 if(!d.schedule.days.length)throw new AppError("Choose at least one opening day");
 return hours({weekly:Object.fromEntries(Array.from({length:7},(_,day)=>[String(day),d.schedule.days.includes(day)?[{start:minute(d.schedule.open),end:minute(d.schedule.close)}]:[]])),exceptions:{},blocked:[]});
}
