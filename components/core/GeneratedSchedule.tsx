"use client";

import {displayDate,displayInstant,displayDuration} from "@/lib/domain/presentation";

import type {AvailabilityMessage} from "@/lib/core/availability-message";

import {api} from "./api";

import {useEffect,useRef,useState} from "react";

import type {OnboardingDraft} from "@/lib/domain/onboarding";

import type {Hours,ModeConfig} from "@/lib/core/model";

import {hours as validateHours} from "@/lib/core/validation";

import {schedulePreviewDetails} from "@/lib/domain/schedule-preview";

import {localInstant,localParts,serviceStartInterval,simplifiedServiceHours} from "@/lib/core/time";

import {NumericInput} from "./NumericInput";

import {CompactTime,DurationInput} from "./ScheduleInputs";

import {WeeklySchedule,timeLabel} from "./SetupFields";

const days=[1,2,3,4,5,6,0],names=["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

export function GeneratedSchedule({draft,onChange,previewConfigurations,previewBusinessId,previewOfferingIds,context="onboarding",onPersist}:{context?:"onboarding"|"management";onPersist?:(hours:Hours)=>Promise<void>;draft:OnboardingDraft;onChange:(d:OnboardingDraft)=>void;previewConfigurations?:Extract<ModeConfig,{mode:"SERVICE"}>[];previewBusinessId?:string;previewOfferingIds?:string[]}){

 const h=draft.schedule.hours!,opening=draft.schedule.storefrontHours??{weekly:{},exceptions:{},blocked:[]};

 const [previewService,setPreviewService]=useState(0);

 const services=[{item:draft.item,serving:draft.serving},...(draft.additionalServices??[])];

 const selectedConfiguration=previewConfigurations?.[previewService],selectedMinutes=selectedConfiguration?selectedConfiguration.durationMinutes+selectedConfiguration.bufferBefore+selectedConfiguration.bufferAfter:["duration","before","after"].reduce((total,key)=>total+Number((services[previewService]??services[0])!.item[key as "duration"]),0),durationLabel=displayDuration(selectedMinutes);

 type PreviewDay={date:string;availability?:AvailabilityMessage|null;reasons?:string[];slots:{startLocal:string;remaining:number;label:string}[]};

 const previewInput=previewBusinessId&&previewOfferingIds?.[previewService]?JSON.stringify({businessId:previewBusinessId,offeringId:previewOfferingIds[previewService],fulfillment:previewConfigurations?.[previewService]?.fulfillments[0]??"STOREFRONT",hours:h,storefrontHours:opening,capacity:Number(draft.schedule.capacity),serviceRevision:{configuration:previewConfigurations?.[previewService],timeZone:draft.profile.timeZone}}):"";

 const [remote,setRemote]=useState<{key:string;days:PreviewDay[];error:string}>({key:"",days:[],error:""});

 useEffect(()=>{if(!previewInput)return;let active=true;const timer=setTimeout(()=>{const {serviceRevision,...input}=JSON.parse(previewInput);void serviceRevision;void api<{days:PreviewDay[]}>("schedule-preview",input).then(result=>{if(active)setRemote({key:previewInput,days:result.days,error:""});}).catch(e=>{if(active)setRemote({key:previewInput,days:[],error:(e as Error).message});});},200);return()=>{active=false;clearTimeout(timer);};},[previewInput]);

 const previewTimes=(day:number)=>{try{if(!previewInput)return schedulePreviewDetails({...draft,...services[previewService]??services[0]!},day,new Date(),previewConfigurations?.[previewService]);if(remote.key!==previewInput)return {times:[],reasons:["Updating available start times..."]};if(remote.error)return {times:[],reasons:[remote.error]};const today=remote.days[0]?.date??"",entry=remote.days.find(d=>d.date>today&&new Date(d.date+"T12:00Z").getUTCDay()===day),slots=entry?.slots.filter(s=>s.remaining>0)??[];return {date:entry?.date??"",availability:entry?.availability??null,reasons:entry?.reasons??[],labels:slots.map(s=>s.label),times:slots.map(s=>Number(s.startLocal.slice(11,13))*60+Number(s.startLocal.slice(14,16)))};}catch(error){return {times:[],reasons:[(error as Error).message]};}};

 const [blockDate,setBlockDate]=useState(""),[blockTime,setBlockTime]=useState(540),[error,setError]=useState(""),[ambiguity,setAmbiguity]=useState<"REJECT"|"EARLIER"|"LATER">("REJECT");

 const update=(hours:Hours)=>onChange({...draft,schedule:{...draft.schedule,hours}});

 const [persisting,setPersisting]=useState(false),[saved,setSaved]=useState<string|null>(null),pending=useRef(false);

 const commit=async(hours:Hours)=>{if(pending.current||!onPersist)return;pending.current=true;setPersisting(true);setSaved(null);setError("");update(hours);try{await onPersist(hours);setSaved(JSON.stringify({hours,capacity:draft.schedule.capacity,opening}));}catch(e){setError((e as Error).message);}finally{pending.current=false;setPersisting(false);}};

 let issue="";try{validateHours(h);if(!Object.values(opening.weekly).some(w=>w.length))issue="Choose at least one business day.";}catch(e){issue=(e as Error).message;}

 return <div className="stack"><section><h2>Business hours</h2><WeeklySchedule prefix="Business " hours={opening} onChange={storefrontHours=>onChange({...draft,schedule:{...draft.schedule,storefrontHours,hours:simplifiedServiceHours(h,storefrontHours)}})}/></section>

 <DurationInput min={1} label="Offer appointment times every" value={serviceStartInterval(h)} onChange={startIntervalMinutes=>update({...simplifiedServiceHours(h,opening),startIntervalMinutes})}/>

 <aside className="schedule-note">Allow time for travel, setup, and cleanup. Include these in each service’s total duration.</aside><label>How many jobs can you handle at once?<NumericInput min={1} max={10000} step={1} value={draft.schedule.capacity} onChange={e=>onChange({...draft,schedule:{...draft.schedule,capacity:e.target.value}})}/></label>

 <aside className="schedule-note">If you work alone, leave this at 1. Increase it if you can handle multiple jobs at the same time.</aside><div className="schedule-preview-selection"><label>Available start times for<select data-save-ignore value={previewService} onChange={e=>setPreviewService(Number(e.target.value))}>{services.map((s,i)=><option key={i} value={i}>{s.item.name||"Service "+(i+1)}</option>)}</select></label><span className="workspace-meta" aria-label="Selected service duration" aria-live="polite">{durationLabel}</span></div><h2>Available start times</h2><p className="workspace-meta">Each time is an alternative start. Overlapping jobs share your capacity.</p>

 <div className="generated-week">{days.map(day=>{const preview=previewTimes(day),times=preview.times;return <section className="generated-day-row" key={day} aria-label={names[day]+" appointments"}><h3>{names[day]}{"date" in preview&&typeof preview.date==="string"&&preview.date&&<small className="workspace-meta"> {displayDate(preview.date)}</small>}</h3><div>{times.length?<ul className="generated-times">{times.map((time,i)=><li key={time+":"+i}>{times.indexOf(time)!==times.lastIndexOf(time)?("labels" in preview?preview.labels?.[i]:undefined)??`${timeLabel(time)} (${times.indexOf(time)===i?"first":"second"} occurrence)`:timeLabel(time)}</li>)}</ul>:<span className="workspace-meta">{preview.reasons.length?preview.reasons.join(" "):"availability" in preview?preview.availability??"No availability":"No availability"}</span>}</div></section>;})}</div>{issue&&<p role="alert">{issue}</p>}



 {context==="management"&&<section className="stack"><h2>Block dates and appointment times</h2><fieldset data-save-ignore className="stack" disabled={persisting}><label>Date<input type="date" value={blockDate} onChange={e=>{setBlockDate(e.target.value);setAmbiguity("REJECT");setSaved(null);}}/></label><CompactTime label="Appointment start to block" value={blockTime} onChange={n=>{setBlockTime(n);setAmbiguity("REJECT");setSaved(null);}}/>

 <div className="actions"><button className="button" type="button" disabled={!blockDate} onClick={()=>void commit({...h,exceptions:{...h.exceptions,[blockDate]:[]}})}>Block whole date</button><button className="button" type="button" disabled={!blockDate} onClick={()=>{try{const local=blockDate+"T"+String(Math.floor(blockTime/60)).padStart(2,"0")+":"+String(blockTime%60).padStart(2,"0"),start=localInstant(local,draft.profile.timeZone,ambiguity),next={start:new Date(start).toISOString(),end:new Date(start+60000).toISOString()};void commit({...h,blocked:[...h.blocked.filter(b=>b.start!==next.start||b.end!==next.end),next]});}catch(e){setError((e as Error).message);}}}>Block this appointment time</button></div>

 {error.includes("occurs twice")&&<label>Repeated time<select value={ambiguity} onChange={e=>setAmbiguity(e.target.value as typeof ambiguity)}><option value="REJECT">Choose occurrence</option><option value="EARLIER">First occurrence</option><option value="LATER">Second occurrence</option></select></label>}

 {(Object.entries(h.exceptions).some(([,w])=>!w.length)||h.blocked.length>0)&&<section aria-label="Blocked Dates"><h3>Blocked Dates</h3>{[...Object.entries(h.exceptions).filter(([,w])=>!w.length).map(([date])=>({key:date,sort:date+"T00:00",label:displayDate(date)+" · All day",date,index:-1,instant:0})),...h.blocked.map((b,index)=>({key:b.start+"|"+b.end,sort:localParts(Date.parse(b.start),draft.profile.timeZone).local,label:displayInstant(b.start,draft.profile.timeZone).replace(", "," \u00b7 "),date:"",index,instant:Date.parse(b.start)}))].sort((a,b)=>a.sort.localeCompare(b.sort)||a.instant-b.instant).map(row=><div className="blocked-date-row" key={row.key}><span>{row.label}</span><button className="unblock-button" type="button" aria-label={(row.index<0?"Unblock date ":"Unblock time ")+row.label} onClick={()=>{if(row.index<0){const exceptions={...h.exceptions};delete exceptions[row.date];void commit({...h,exceptions});}else void commit({...h,blocked:h.blocked.filter((_,i)=>i!==row.index)});}}>{row.index<0?"Unblock date":"Unblock time"}</button></div>)}</section>}

 </fieldset>{saved===JSON.stringify({hours:h,capacity:draft.schedule.capacity,opening})&&<p role="status" className="saved-success">Saved!</p>}{error&&<p role="alert">{error}</p>}</section>}</div>;

}
