import type {Hours} from "./model";
import {operatingWindows} from "./time";
export type AvailabilityMessage="Closed"|"Date has been blocked"|"Fully booked"|"No availability";
/** Classify authoritative eligible candidates, including full capacity, after timing restrictions. */
export function availabilityMessage(date:string,hours:Hours,opening:Hours,slots:readonly {remaining:number}[]):AvailabilityMessage|null{
 if(Object.hasOwn(hours.exceptions,date)&&hours.exceptions[date]?.length===0||Object.hasOwn(opening.exceptions,date)&&opening.exceptions[date]?.length===0)return "Date has been blocked";
 if(!operatingWindows(date,opening).length)return "Closed";
 if(slots.length&&slots.every(s=>s.remaining<1))return "Fully booked";
 return slots.some(s=>s.remaining>0)?null:"No availability";
}
