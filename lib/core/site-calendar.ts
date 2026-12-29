import {SERVICE_BOOKING_DAYS} from "../domain/scheduling-policy";
import {availabilityMessage} from "./availability-message";
import type {Repository} from "./repository";
import {ownerScope} from "./security";
import {AppError} from "./validation";
import {eligibleSlots} from "./availability";
import {hours,whole} from "./validation";
import {serviceSchedulingResource,schedulingCapacity} from "./appointment-capacity";
import {geographyProblem} from "./public-geography";
import {addDays,localParts,startOfDay} from "./time";
/** Read-only projection: no customer capability, hold, quote, payment, or contact data. */
export async function siteCalendar(repo:Repository,token:string|undefined,businessId:string,offeringId:string,fulfillment:string,preview:boolean,now:Date,overrides?:{hours:unknown;storefrontHours:unknown;capacity:unknown}){
 const state=await repo.transaction([],async tx=>{
  if(preview)await ownerScope(tx,token,businessId,now);
  let b=await tx.get("businesses",businessId);const o=await tx.get("offerings",offeringId),c=o?.configurations.find(c=>c.mode==="SERVICE");
  if(!b||!preview&&(b.status!=="PUBLISHED"||!b.published)||!o?.active||o.businessId!==businessId||c?.mode!=="SERVICE"||!c.fulfillments.includes(fulfillment as "MOBILE"|"STOREFRONT"))throw new AppError("Service unavailable",404);
  if(fulfillment==="MOBILE"&&geographyProblem(b,[o]))throw new AppError("Public service area needs review",503);
  const shared=await serviceSchedulingResource(tx,b);b=shared.business;let r=shared.resource;
  if(overrides){if(!preview)throw new AppError("Forbidden",403);r={...r,hours:hours(overrides.hours),capacity:whole(overrides.capacity,1,10000)};b={...b,storefrontHours:hours(overrides.storefrontHours)};}
  const today=localParts(now.getTime(),b.timeZone).date,start=startOfDay(today,b.timeZone),end=startOfDay(addDays(today,SERVICE_BOOKING_DAYS),b.timeZone);
  const allocations=await schedulingCapacity(tx,b,r.id,{oneOf:{field:"status",values:["HELD","CONFIRMED"]},ranges:[{field:"end",operator:"gt",value:new Date(start-86400000).toISOString()},{field:"start",operator:"lt",value:new Date(end+86400000).toISOString()}]});
  return {business:b,offering:o,config:c,resource:r,allocations,today};
 });
 // Availability is a read-only snapshot. Never hold a database transaction during calendar expansion.
 const {business:b,offering:o,config:c,resource:r,allocations,today}=state;
 const budget={remaining:43000};return {timeZone:b.timeZone,asOf:now.toISOString(),days:Array.from({length:SERVICE_BOOKING_DAYS},(_,i)=>{const date=addDays(today,i),slots=eligibleSlots(b,o.id,c,r,fulfillment,date,now,allocations,undefined,false,budget,true);return {date,availability:availabilityMessage(date,r.hours,b.storefrontHours??r.hours,slots),slots:slots.map(s=>({startLocal:s.startLocal,endLocal:s.endLocal,label:s.label,remaining:s.remaining,capacity:s.capacity,ambiguity:s.ambiguity,endAmbiguity:s.endAmbiguity}))};})};
}
