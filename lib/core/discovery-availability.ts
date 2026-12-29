import {SERVICE_BOOKING_DAYS} from "../domain/scheduling-policy";
import {projectSchedulingCapacity} from "./appointment-capacity";
import { AppError } from "./validation";
import type { Allocation, Business, Offering, Resource } from "./model";
import type { DirectoryQuery,DirectoryRow } from "./discovery-contract";
import { eligibleSlots,type AvailabilityBudget } from "./availability";
import { addDays,localParts,startOfDay } from "./time";
/** Bounded evaluation of the same service horizon and slot generator as booking. No capacity is reserved. */
export function nextAvailability(b:Business,offerings:Offering[],resources:Resource[],allocations:Allocation[],row:DirectoryRow,q:DirectoryQuery,budget:AvailabilityBudget={remaining:6000},serviceIds:ReadonlySet<string>=new Set()):string|undefined{
 const canonical=b.schedulingResourceId??resources.filter(r=>r.businessId===b.id).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)[0]?.id;if(canonical)b={...b,schedulingResourceId:canonical};
 const now=q.now??new Date(),today=localParts(now.getTime(),b.timeZone).date;
 for(let day=0;day<SERVICE_BOOKING_DAYS;day++){const date=addDays(today,day);
 for(const o of offerings){const match=row.offerings.find(m=>m.name===o.name);const c=o.configurations.find(c=>c.mode==="SERVICE"),r=resources.find(r=>r.id===(b.schedulingResourceId??o.resourceId)&&r.businessId===b.id);if(!match||!c||!r)continue;
 const availableCapacity=projectSchedulingCapacity(b,r.id,allocations,serviceIds);
 const dayStart=startOfDay(date,b.timeZone),dayEnd=startOfDay(addDays(date,1),b.timeZone);
 if(dayEnd<=now.getTime()+(r.hours.appointments?.noticeMinutes??c.noticeMinutes)*60000)continue;
 const busy=availableCapacity.filter(a=>a.resourceId===r.id&&a.businessId===b.id&&a.status!=="RELEASED"&&(a.status==="CONFIRMED"||a.expiresAt&&Date.parse(a.expiresAt)>now.getTime())&&Date.parse(a.start)<=dayStart&&Date.parse(a.end)>=dayEnd).reduce((n,a)=>n+a.units,0);if(busy>=r.capacity)continue;
 try{if(eligibleSlots(b,o.id,c,r,match.fulfillments[0]!,date,now,availableCapacity,undefined,true,budget).length)return day===0?"Available today":day===1?"Available tomorrow":"Next available: "+new Date(date+"T12:00:00Z").toLocaleDateString("en-US",{timeZone:"UTC",weekday:"short",month:"2-digit",day:"2-digit",year:"numeric"});}catch(error){if(error instanceof AppError&&error.status===409)return undefined;if(!(error instanceof AppError)||error.status!==503)throw error;if(q.available)throw error;return undefined;}}}
 return undefined;
}
