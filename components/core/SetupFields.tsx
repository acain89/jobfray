"use client";
import {NumericInput} from "./NumericInput";
import {WeekdayButtons} from "./WeekdayButtons";
import {CompactTime,DurationInput} from "./ScheduleInputs";
import {GeneratedSchedule} from "./GeneratedSchedule";
import { useState } from "react";
import type { OnboardingDraft, SetupService } from "@/lib/domain/onboarding";
import { setupHours, chooseServicePricing } from "@/lib/domain/onboarding";
import type { Hours } from "@/lib/core/model";
export function SetupServiceFields({service,index,onChange,onRemove}:{service:SetupService;index:number;onChange:(next:SetupService)=>void;onRemove?:()=>void}) {
 const i=service.item,change=(key:keyof typeof i,value:string)=>onChange({...service,item:{...i,[key]:value}});
 const prices=["FIXED","ESTIMATED","QUOTE_REQUIRED"] as const;
 return <fieldset className="card stack"><legend>Service {index+1}</legend><label>Service name<input value={i.name} required maxLength={120} onChange={e=>change("name",e.target.value)}/></label>
 <label>Service description (optional)<textarea value={i.description} maxLength={2000} onChange={e=>change("description",e.target.value)}/></label><label>Pricing<select required value={prices.some(p=>p===i.priceKind)&&i.mode==="SERVICE"?i.priceKind:""} onChange={e=>{const kind=prices.find(p=>p===e.target.value);if(kind)onChange(chooseServicePricing(service,kind));}}><option value="" disabled>Choose service pricing</option><option value="FIXED">Fixed price</option><option value="ESTIMATED">Estimated price range</option><option value="QUOTE_REQUIRED">Custom quote required</option></select></label>
 {i.mode!=="SERVICE"||!prices.some(p=>p===i.priceKind)?<p>Review this saved listing and choose service pricing. Your original answers are retained.</p>:i.priceKind==="QUOTE_REQUIRED"?<p>Customers request a free quote before booking an appointment.</p>:<div className="form-grid"><label>{i.priceKind==="ESTIMATED"?"Estimated minimum (USD)":"Fixed price (USD)"}<NumericInput type="number" min={0} step="0.01" required value={i.amount} onChange={e=>change("amount",e.target.value)}/></label>{i.priceKind==="ESTIMATED"&&<label>Estimated maximum (USD)<NumericInput type="number" min={0} step="0.01" required value={i.maximumAmount??""} onChange={e=>change("maximumAmount",e.target.value)}/></label>}</div>}
 {i.priceKind==="ESTIMATED"&&<small>Estimated range, not a guaranteed fixed price.</small>}
 <DurationInput min={15} label="Estimated service duration" value={Number(i.duration)} onChange={n=>change("duration",String(n))}/><small>Include travel to and from the job, preparation, the work itself, and post-job cleanup. For mobile services, estimate the entire time from leaving your operating location until returning or being ready for your next appointment.</small>
 <fieldset><legend>Where do you serve customers?</legend>{([{value:"TRAVEL",label:"I am mobile."},{value:"VISIT",label:"I have a storefront."}] as const).map(o=><label className="check" key={o.value}><input type="checkbox" checked={service.serving.includes(o.value)} onChange={e=>onChange({...service,serving:e.target.checked?[...service.serving,o.value]:service.serving.filter(v=>v!==o.value)})}/>{o.label}</label>)}</fieldset>{onRemove&&<button type="button" onClick={onRemove}>Remove this service</button>}
 </fieldset>;
}
const days=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];
export const timeLabel=(n:number)=>`${Math.floor(n/60)%12||12}:${String(n%60).padStart(2,"0")} ${n<720||n===1440?"AM":"PM"}${n===1440?" (next day)":""}`;
export function WeeklySchedule({hours,onChange,prefix=""}:{hours:Hours;onChange:(h:Hours)=>void;prefix?:string}) {
 const selected=[1,2,3,4,5,6,0].filter(d=>hours.weekly[d]?.length),first=hours.weekly[selected[0]??1]??[{start:540,end:1020}];
 const [shared,setShared]=useState(()=>new Set(selected.map(d=>JSON.stringify(hours.weekly[d]))).size<=1&&first.length===1);
 const set=(key:string,windows:Hours["weekly"][string])=>onChange({...hours,weekly:{...hours.weekly,[key]:windows}});
 const edit=(day:number,index:number,field:"start"|"end",value:number)=>{const windows=(hours.weekly[day]??first).map((w,i)=>i===index?{...w,[field]:value}:w);onChange({...hours,weekly:{...hours.weekly,...Object.fromEntries((shared?selected:[day]).map(d=>[d,windows.map(w=>({...w}))]))}});};
 const fields=(day:number)=>(hours.weekly[day]??first).map((w,i)=><div className="form-grid" key={i}><CompactTime label={prefix+(shared?"Opening time":days[day]+" opens")+(i?` interval ${i+1}`:"")} value={w.start} onChange={n=>edit(day,i,"start",n)}/><CompactTime label={prefix+(shared?"Closing time":days[day]+" closes")+(i?` interval ${i+1}`:"")} value={w.end} onChange={n=>edit(day,i,"end",n)} end/></div>);
 return <div className="weekly-schedule stack"><WeekdayButtons selected={selected} prefix={"Available on "+prefix} onToggle={(day,enabled)=>{if(!enabled&&(hours.weekly[day]?.length??0)>1&&!window.confirm("Close this day and remove its saved intervals?"))return;set(String(day),enabled?first.map(w=>({...w})):[]);}}/>
 <label className="check"><input type="checkbox" checked={shared} onChange={e=>{if(e.target.checked){if((new Set(selected.map(d=>JSON.stringify(hours.weekly[d]))).size>1||first.length>1)&&!window.confirm("Replace all selected days with the first selected day's hours?"))return;onChange({...hours,weekly:{...hours.weekly,...Object.fromEntries(selected.map(d=>[d,first.map(w=>({...w}))]))}});}setShared(e.target.checked);}}/>Same hours for all selected days</label>
 {selected.length>0&&(shared?fields(selected[0]!):selected.map(day=><section className="day-schedule" key={day}><h3>{days[day]}</h3>{fields(day)}</section>))}</div>;

}
export function SetupAvailability({draft,onChange}:{draft:OnboardingDraft;onChange:(next:OnboardingDraft)=>void}){return <GeneratedSchedule draft={{...draft,schedule:{...draft.schedule,hours:draft.schedule.hours??setupHours(draft)}}} onChange={onChange}/>;}
