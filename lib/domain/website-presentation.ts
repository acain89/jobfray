import type {ServicePrice} from "./service-catalog";
import type {Hours} from "../core/model";
export function durationLabel(minutes:number):string {
 const hours=Math.floor(minutes/60),rest=minutes%60;
 return [hours?`${hours} hour${hours===1?"":"s"}`:"",rest?`${rest} minute${rest===1?"":"s"}`:""].filter(Boolean).join(" and ");
}
export function fulfillmentLabel(values:readonly string[]):string {
 return values.includes("MOBILE")&&values.includes("STOREFRONT")?"\u2713 Mobile or Storefront":values.includes("MOBILE")?"\u2713 Mobile Only":"\u2713 Storefront Only";
}
export function groupedHours(hours:Hours):{days:string;hours:string}[] {
 const order=[1,2,3,4,5,6,0],names=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
 const label=(n:number)=>`${Math.floor(n/60)%12||12}:${String(n%60).padStart(2,"0")} ${n>=720&&n<1440?"PM":"AM"}${n===1440?" (next day)":""}`;
 const groups:{first:number;last:number;signature:string;text:string}[]=[];
 for(const day of order){const windows=hours.weekly[day]??[],signature=JSON.stringify(windows),last=groups.at(-1);if(last?.signature===signature)last.last=day;else groups.push({first:day,last:day,signature,text:windows.length?windows.map(w=>label(w.start)+" \u2013 "+label(w.end)).join(", "):"Closed"});}
 return groups.map(g=>({days:g.first===g.last?names[g.first]!:names[g.first]+"\u2013"+names[g.last],hours:g.text}));
}

export const CURATED_COMPONENT_COLORS=["#ACE1AF","#A9CBE8","#E9BC8C","#D1B4DF","#E5A8AB","#90C9C5","#E8D58B","#AEB9CC","#D1B8A0","#FFFFFF"];

/** Concise public service cards; transaction disclosures remain in booking/payment renderers. */
export function serviceCardPrice(price:ServicePrice):string {
 const usd=(cents:number)=>"$"+(cents/100).toFixed(2);
 return price.kind==="FIXED"?usd(price.cents):price.kind==="ESTIMATED"?`Estimated price range: ${usd(price.minimumCents)} – ${usd(price.maximumCents)}`:"Custom quote required.";
}
