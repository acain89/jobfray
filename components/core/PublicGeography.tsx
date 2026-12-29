"use client";
import {SaveForm} from "./SaveState";
import {useState} from "react";
import type {Business,Offering} from "@/lib/core/model";
import {NumericInput} from "./NumericInput";
import {api} from "./api";
export function PublicGeography({business,offerings,onSaved}:{business:Business;offerings:Offering[];onSaved:()=>void}){
 const mobile=offerings.filter(o=>o.active&&o.configurations.some(c=>c.mode==="SERVICE"&&c.fulfillments.includes("MOBILE")));
 const limits=mobile.flatMap(o=>o.configurations.filter(c=>c.mode==="SERVICE"&&c.fulfillments.includes("MOBILE")).map(c=>c.radiusMiles));
 const [zip,setZip]=useState(business.publicGeography?.zip??business.zip),[radius,setRadius]=useState(String(business.maximumTravelMiles??(limits.length?Math.min(...limits):10))),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState("");
 return <SaveForm className="card stack service-area-form" allowInitial={!business.publicGeography||mobile.length>0&&business.maximumTravelMiles===undefined} valid={confirmed} onSubmit={async event=>{event.preventDefault();if(busy)return;setBusy(true);setError("");try{await api("service-area",{businessId:business.id,zip,...(mobile.length?{maximumTravelMiles:Number(radius)}:{}),revision:business.revision,confirmed});onSaved();}catch(error){setError((error as Error).message);return false;}finally{setBusy(false);}}}>
 <h2>Service Area</h2><p className="workspace-meta">Your public ZIP supports discovery. Your operating street address stays private.</p>
 <label>Public ZIP code<input inputMode="numeric" autoComplete="postal-code" required pattern="[0-9]{5}" maxLength={5} value={zip} onChange={event=>{setZip(event.target.value);setConfirmed(false);}}/></label>
 {mobile.length>0&&<label>Maximum travel radius (miles)<NumericInput min="0.01" max="500" step="0.01" required value={radius} onChange={event=>{setRadius(event.target.value);setConfirmed(false);}}/></label>}
 {new Set(limits).size>1&&business.maximumTravelMiles===undefined&&<p className="field-help">Your services currently have different travel limits. Saving this area applies the selected radius to every mobile service.</p>}
 <label className="check"><input type="checkbox" data-save-ignore required checked={confirmed} onChange={event=>setConfirmed(event.target.checked)}/>I confirm my service area.</label>
 {error&&<p role="alert">{error}</p>}</SaveForm>;
}
