import type {OnboardingDraft} from "./onboarding";
import {setupConfiguration} from "./onboarding";
import {eligibleSlots} from "../core/availability";
import {localParts,addDays} from "../core/time";
export function schedulePreview(draft:OnboardingDraft,day:number,now=new Date()){
 const hours=draft.schedule.hours;if(!hours?.appointments)return [];
 const config=setupConfiguration(draft);if(config.mode!=="SERVICE")return [];
 let date=addDays(localParts(now.getTime(),draft.profile.timeZone).date,1);
 while(new Date(date+"T12:00Z").getUTCDay()!==day)date=addDays(date,1);
 return eligibleSlots({id:"preview",timeZone:draft.profile.timeZone,...(draft.schedule.storefrontHours?{storefrontHours:draft.schedule.storefrontHours}:{})},"preview",config,{id:"preview",businessId:"preview",name:"Preview",capacity:Number(draft.schedule.capacity),hours},config.fulfillments[0]!,date,now,[]).map(s=>localParts(Date.parse(s.start),draft.profile.timeZone).minute);
}

/** Refresh service facts from authoritative props without replacing unsaved hours. */
export function offeringPreviewDraft(draft:OnboardingDraft,offerings:import("../core/model").Offering[],includeBuffers=false):OnboardingDraft{
 const services=offerings.filter(o=>o.active).flatMap(o=>o.configurations.flatMap(c=>c.mode==="SERVICE"?[{key:o.id,item:{...draft.item,mode:"SERVICE" as const,name:o.name,description:o.description,priceKind:c.price.kind,amount:c.price.kind==="FIXED"?String(c.price.cents/100):c.price.kind==="ESTIMATED"?String(c.price.minimumCents/100):"",maximumAmount:c.price.kind==="ESTIMATED"?String(c.price.maximumCents/100):"",duration:String(c.durationMinutes+(includeBuffers?c.bufferBefore+c.bufferAfter:0))},serving:c.fulfillments.map(f=>f==="MOBILE"?"TRAVEL" as const:"VISIT" as const)}]:[]));
 return services[0]?{...draft,item:services[0].item,serving:services[0].serving,additionalServices:services.slice(1)}:draft;
}
