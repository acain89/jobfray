import {remainingCapacity} from "./remaining-capacity";
import { AppError } from "./validation";
import type { Allocation, Business, ModeConfig, Resource, Selection } from "./model";
import { capacity } from "./allocation-capacity";
import { assertBusinessHours, checkSchedule, localInstant, localParts, operatingWindows } from "./time";
export interface AvailabilityBudget {remaining:number;instants?:Map<string,number>}
export function eligibleSlots(b: Pick<Business,"id"|"timeZone"|"storefrontHours">, offeringId:string, c:Exclude<ModeConfig,{mode:"QUOTE"}|{mode:"RENTAL"}>, r:Resource, fulfillment:string, date:string, now:Date, allocations:Allocation[], partySize?:number, firstOnly=false,budget?:AvailabilityBudget,includeFull=false) {
 assertBusinessHoursForConfiguration();
 function assertBusinessHoursForConfiguration(){if(c.mode==="SERVICE"&&(!b.storefrontHours||!Object.values(b.storefrontHours.weekly).some(w=>w.length)))assertBusinessHours(0,60000,undefined,b.timeZone);}
 const instant=(value:string,zone:string,ambiguity:"EARLIER"|"LATER")=>{if(!budget)return localInstant(value,zone,ambiguity);const cache=budget.instants??(budget.instants=new Map<string,number>()),key=zone+"|"+value+"|"+ambiguity,cached=cache.get(key);if(cached!==undefined)return cached;const result=localInstant(value,zone,ambiguity);if(cache.size<24000)cache.set(key,result);return result;};
 const businessId=b.id, slots:{start:string;end:string;startLocal:string;endLocal:string;ambiguity:"EARLIER"|"LATER";endAmbiguity:"EARLIER"|"LATER";remaining:number;capacity:number;label:string}[]=[],seen=new Set<string>();
            if(!operatingWindows(date,r.hours).length)return slots;
            const generated=r.hours.appointments?.weekly[String(new Date(date+"T12:00Z").getUTCDay())];
            const starts = c.mode==="SERVICE"&&r.hours.appointments ? (generated?Array.from({length:generated.count},(_,i)=>generated.first+i*generated.spacing):[]) : c.mode === "RESERVATION" ? [...new Set(operatingWindows(date, r.hours).flatMap(w => Array.from({ length: Math.ceil((w.end - w.start) / c.slotMinutes) }, (_, i) => w.start + i * c.slotMinutes)))] : Array.from({ length: 96 }, (_, i) => i * 15).filter(minute=>operatingWindows(date,r.hours).some(w=>minute>=w.start&&minute<w.end));
            for (const minute of starts)
                for (const ambiguity of (c.mode==="SERVICE"&&r.hours.appointments?["EARLIER"] as const:["EARLIER", "LATER"] as const)) {
                    if(budget&&--budget.remaining<0)throw new AppError("Availability check limit reached. Refine your search or remove the availability filter.",503);
                    const startLocal = date + "T" + String(Math.floor(minute / 60)).padStart(2, "0") + ":" + String(minute % 60).padStart(2, "0");
                    try {
                        const start = instant(startLocal, b.timeZone, ambiguity);
                        if(firstOnly&&start<now.getTime()+(r.hours.appointments?.noticeMinutes??c.noticeMinutes)*60000)continue;
                        const end = start + (c.mode === "SERVICE" ? c.durationMinutes : c.slotMinutes) * 60000, endLocal = localParts(end, b.timeZone).local;
                        const endAmbiguity = instant(endLocal, b.timeZone, "EARLIER") === end ? "EARLIER" as const : "LATER" as const;
                        if(firstOnly)capacity(allocations,{id:"discovery-only",businessId,requestId:"discovery-only",resourceId:r.id,start:new Date(start-(c.mode==="SERVICE"?c.bufferBefore:0)*60000).toISOString(),end:new Date(end+(c.mode==="SERVICE"?c.bufferAfter:0)*60000).toISOString(),units:1,status:"HELD",expiresAt:new Date(now.getTime()+60000).toISOString()},r.capacity,now);
                        const input: Selection = { businessId, offeringId, mode: c.mode, fulfillment: fulfillment as "MOBILE" | "STOREFRONT", quantity: 1, partySize: c.mode === "RESERVATION" ? partySize ?? c.minimumParty : 1, startLocal, endLocal, ambiguity, endAmbiguity, contact: { name: "", phone: "", address: "", notes: "" }, photos: [] };
                        const t = checkSchedule(input, c, r.hours, b.timeZone, now,b.storefrontHours);
                        if (seen.has(t.start))
                            continue;
                        const candidate={businessId,resourceId:r.id,start:t.occupiedStart,end:t.occupiedEnd},remaining=remainingCapacity(allocations,candidate,r.capacity,now),units=c.mode==="RESERVATION"&&c.capacityUnit==="PERSON"?input.partySize:1;
                        if(remaining<units&&!includeFull)continue;
                        seen.add(t.start);
                        slots.push({ remaining,capacity:r.capacity, start: t.start, end: t.end, startLocal, endLocal, ambiguity, endAmbiguity, label: new Date(start).toLocaleTimeString("en-US", { timeZone: b.timeZone, hour: "numeric", minute: "2-digit", timeZoneName: "short" }) });
                        if(firstOnly)return slots;
                    }
                    catch { /* Public output reveals availability only, never internal allocation or contact details. */ }
                }
return slots;
}
