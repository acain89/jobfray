import type {Repository} from "./repository";
import {ownerScope} from "./security";
import {AppError} from "./validation";
import {eligibleSlots} from "./availability";
import {schedulingCapacity} from "./appointment-capacity";
import {geographyProblem} from "./public-geography";
import {addDays,localParts,startOfDay} from "./time";
/** Read-only projection: no customer capability, hold, quote, payment, or contact data. */
export async function siteCalendar(repo:Repository,token:string|undefined,businessId:string,offeringId:string,fulfillment:string,preview:boolean,now:Date){
 return repo.transaction([],async tx=>{
  if(preview)await ownerScope(tx,token,businessId,now);
  const b=await tx.get("businesses",businessId),o=await tx.get("offerings",offeringId),c=o?.configurations.find(c=>c.mode==="SERVICE");
  if(!b||!preview&&(b.status!=="PUBLISHED"||!b.published)||!o?.active||o.businessId!==businessId||c?.mode!=="SERVICE"||!c.fulfillments.includes(fulfillment as "MOBILE"|"STOREFRONT"))throw new AppError("Service unavailable",404);
  if(fulfillment==="MOBILE"&&geographyProblem(b,[o]))throw new AppError("Public service area needs review",503);
  const resourceId=b.schedulingResourceId??o.resourceId,r=resourceId?await tx.get("resources",resourceId):null;if(!r||r.businessId!==b.id)throw new AppError("Appointment schedule unavailable",404);
  const today=localParts(now.getTime(),b.timeZone).date,start=startOfDay(today,b.timeZone),end=startOfDay(addDays(today,14),b.timeZone);
  const allocations=await schedulingCapacity(tx,b,r.id,{oneOf:{field:"status",values:["HELD","CONFIRMED"]},ranges:[{field:"end",operator:"gt",value:new Date(start-86400000).toISOString()},{field:"start",operator:"lt",value:new Date(end+86400000).toISOString()}]});
  const budget={remaining:6000};return {timeZone:b.timeZone,asOf:now.toISOString(),days:Array.from({length:14},(_,i)=>{const date=addDays(today,i);return {date,slots:eligibleSlots(b,o.id,c,r,fulfillment,date,now,allocations,undefined,false,budget,true).map(s=>({startLocal:s.startLocal,endLocal:s.endLocal,label:s.label,remaining:s.remaining,capacity:s.capacity,ambiguity:s.ambiguity,endAmbiguity:s.endAmbiguity}))};})};
 });
}
