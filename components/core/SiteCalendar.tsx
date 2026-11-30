"use client";
import {fulfillmentLabel} from "@/lib/domain/website-presentation";
import {useEffect,useState} from "react";
import type {SiteData} from "./SiteView";
import type {siteCalendar} from "@/lib/core/site-calendar";
import {readApplicationResponse} from "./api";
type Calendar=Awaited<ReturnType<typeof siteCalendar>>;
export function SiteCalendar({site,preview,platformOrigin,revision=0}:{site:SiteData;preview:boolean;platformOrigin:string;revision?:number}){
 const services=site.offerings.filter(o=>o.configurations.some(c=>c.mode==="SERVICE"));
 const [selection,setService]=useState(services[0]?.id??""),service=services.some(o=>o.id===selection)?selection:services[0]?.id??"",offering=services.find(o=>o.id===service),config=offering?.configurations.find(c=>c.mode==="SERVICE");
 const [fulfillment,setFulfillment]=useState<string>(config?.fulfillments.length===1?config.fulfillments[0]!:""),[snapshot,setSnapshot]=useState<{key:string;data:Calendar}|null>(null),[failed,setFailed]=useState<{key:string;message:string}|null>(null),[date,setDate]=useState(""),[previewMessage,setPreviewMessage]=useState(""),[reload,setReload]=useState(0);
 const actual=config?.fulfillments.includes(fulfillment as "MOBILE"|"STOREFRONT")?fulfillment:config?.fulfillments.length===1?config.fulfillments[0]!:"",queryKey=JSON.stringify([site.id,service,actual,preview,revision,config,reload]),calendar=snapshot?.key===queryKey?snapshot.data:null,error=failed?.key===queryKey?failed.message:"";
 useEffect(()=>{
  if(!service||!actual)return;const controller=new AbortController();
  void fetch("/api/core?"+new URLSearchParams({op:"site-calendar",businessId:site.id,offeringId:service,fulfillment:actual,...(preview?{preview:"1"}:{})}),{cache:"no-store",signal:controller.signal}).then(readApplicationResponse).then(value=>{
   if(controller.signal.aborted)return;const data=value as Calendar;setSnapshot({key:queryKey,data});setFailed(null);setDate(data.days.find(d=>d.slots.length)?.date??data.days[0]?.date??"");
  }).catch(e=>{if(!controller.signal.aborted)setFailed({key:queryKey,message:e.message});});
  return()=>controller.abort();
 },[site.id,service,actual,preview,queryKey]);
 if(!services.length)return null;
 const selected=calendar?.days.find(d=>d.date===date);
 return <section className="business-section appointment-calendar" aria-label="Appointment calendar"><h2>Find an appointment</h2><div className="form-grid"><label>Service<select aria-label="Service" value={service} onChange={e=>{setPreviewMessage("");setService(e.target.value);}}>{services.map(o=><option key={o.id} value={o.id}>{o.name}</option>)}</select>{config&&<span className="fulfillment-indicator">{fulfillmentLabel(config.fulfillments)}</span>}</label>{config&&config.fulfillments.length>1&&<label>Where<select aria-label="Where" value={actual} onChange={e=>{setPreviewMessage("");setFulfillment(e.target.value as typeof fulfillment);}}><option value="" disabled>Choose Mobile or Storefront</option>{config.fulfillments.map(f=><option key={f} value={f}>{f==="MOBILE"?"Mobile":"Storefront"}</option>)}</select></label>}</div>
 {!actual?<p>Choose Mobile or Storefront to see appointment times.</p>:error?<div role="alert"><p>{error}</p><button className="site-button" type="button" onClick={()=>{setPreviewMessage("");setReload(n=>n+1);}}>Check availability again</button></div>:!calendar?<p role="status">Checking current availability...</p>:<><div className="calendar-days" role="group" aria-label="Next 14 days">{calendar.days.map(d=><button className="site-calendar-day" type="button" key={d.date} disabled={!d.slots.length} aria-pressed={date===d.date} aria-label={new Date(d.date+"T12:00Z").toLocaleDateString("en-US",{weekday:"long",month:"long",day:"numeric",timeZone:"UTC"})+(d.slots.length?", appointments available":", unavailable")} onClick={()=>{setDate(d.date);setPreviewMessage("");}} data-available={!!d.slots.length}><span>{new Date(d.date+"T12:00Z").toLocaleDateString("en-US",{weekday:"short",timeZone:"UTC"})}</span><strong>{new Date(d.date+"T12:00Z").toLocaleDateString("en-US",{month:"2-digit",day:"2-digit",timeZone:"UTC"})}</strong></button>)}</div><p>{calendar.timeZone.replaceAll("_"," ").split("/").at(-1)} time</p><div className="calendar-times">{selected?.slots.length?selected.slots.map(s=>preview?<button type="button" className="site-button" key={s.startLocal+s.ambiguity} onClick={()=>setPreviewMessage("Preview only. No appointment has been created.")}>{s.label}</button>:<a className="site-button" key={s.startLocal+s.ambiguity} href={`${platformOrigin}/request/${site.slug}/${service}?${new URLSearchParams({mode:"SERVICE",date,start:s.startLocal,ambiguity:s.ambiguity,fulfillment:actual})}`}>{s.label}</a>):<p>No appointment times available on this date.</p>}</div>{config?.price.kind==="QUOTE_REQUIRED"&&<p>A free quote is required before booking.</p>}</>}
 {previewMessage&&<p role="status">{previewMessage}</p>}</section>;
}
