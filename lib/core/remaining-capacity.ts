import type {Allocation} from "./model";
/** Minimum free units over the entire half-open interval; admission still locks and asserts capacity. */
export function remainingCapacity(existing:readonly Allocation[],candidate:Pick<Allocation,"businessId"|"resourceId"|"start"|"end">,limit:number,now:Date):number {
 const start=Date.parse(candidate.start),end=Date.parse(candidate.end),events:[number,number][]=[];
 for(const a of existing){if(a.businessId!==candidate.businessId||a.resourceId!==candidate.resourceId)throw Error("Capacity scope mismatch");if(a.status==="RELEASED"||a.status==="HELD"&&(!a.expiresAt||Date.parse(a.expiresAt)<=now.getTime()))continue;
 const left=Math.max(start,Date.parse(a.start)),right=Math.min(end,Date.parse(a.end));if(left<right)events.push([left,a.units],[right,-a.units]);}
 events.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);let used=0,peak=0;for(const [,units] of events){used+=units;peak=Math.max(peak,used);}return Math.max(0,limit-peak);
}
