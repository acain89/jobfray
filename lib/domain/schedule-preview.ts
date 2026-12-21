import type {ModeConfig} from "../core/model";
import type {OnboardingDraft} from "./onboarding";
import {setupConfiguration} from "./onboarding";
import {eligibleSlots} from "../core/availability";
import {localParts,addDays} from "../core/time";
export function schedulePreview(draft:OnboardingDraft,day:number,now=new Date()){return schedulePreviewDetails(draft,day,now).times;}
export function schedulePreviewDetails(draft:OnboardingDraft,day:number,now=new Date(),serviceConfiguration?:Extract<ModeConfig,{mode:"SERVICE"}>){
 const rejections=new Map<string,number>();
 const hours=draft.schedule.hours;if(!hours)return {times:[],reasons:[]};
 const config=serviceConfiguration??setupConfiguration(draft);if(config.mode!=="SERVICE")return {times:[],reasons:[]};
 let date=addDays(localParts(now.getTime(),draft.profile.timeZone).date,1);
 while(new Date(date+"T12:00Z").getUTCDay()!==day)date=addDays(date,1);
 const times=eligibleSlots({id:"preview",timeZone:draft.profile.timeZone,...(draft.schedule.storefrontHours?{storefrontHours:draft.schedule.storefrontHours}:{})},"preview",config,{id:"preview",businessId:"preview",name:"Preview",capacity:Number(draft.schedule.capacity),hours},config.fulfillments[0]!,date,now,[],undefined,false,undefined,false,rejections).map(s=>localParts(Date.parse(s.start),draft.profile.timeZone).minute);
 return {times,reasons:[...rejections.keys()]};
}

/** Refresh service facts from authoritative props without replacing unsaved hours. */
export function offeringPreviewDraft(draft:OnboardingDraft,offerings:import("../core/model").Offering[]):OnboardingDraft{
 const services=offerings.filter(o=>o.active).flatMap(o=>o.configurations.flatMap(c=>c.mode==="SERVICE"?[{key:o.id,item:{...draft.item,mode:"SERVICE" as const,name:o.name,description:o.description,priceKind:c.price.kind,amount:c.price.kind==="FIXED"?String(c.price.cents/100):c.price.kind==="ESTIMATED"?String(c.price.minimumCents/100):"",maximumAmount:c.price.kind==="ESTIMATED"?String(c.price.maximumCents/100):"",duration:String(c.durationMinutes)},serving:c.fulfillments.map(f=>f==="MOBILE"?"TRAVEL" as const:"VISIT" as const)}]:[]));
 return services[0]?{...draft,item:services[0].item,serving:services[0].serving,additionalServices:services.slice(1)}:draft;
}
