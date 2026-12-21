"use client";
import {SaveForm} from "./SaveState";
import {useState} from "react";
import type {Business} from "@/lib/core/model";
import {DECLARATION_CHOICES,type DeclarationChoice} from "@/lib/domain/declarations";
import {api} from "./api";
export function WorkerDetails({business,onSaved}:{business:Business;onSaved:()=>void}) {
 const [name,setName]=useState(business.workerName??""),[licensed,setLicensed]=useState<DeclarationChoice|"">(business.declarations?.licensed.answer??""),[insured,setInsured]=useState<DeclarationChoice|"">(business.declarations?.insured.answer??""),[error,setError]=useState("");
 return <SaveForm onSubmit={async e=>{e.preventDefault();setError("");try{await api("save-worker-details",{businessId:business.id,...(name!==business.workerName?{workerName:name}:{}),...(licensed!==business.declarations?.licensed.answer?{licensed}:{}),...(insured!==business.declarations?.insured.answer?{insured}:{})});onSaved();}catch(e){setError((e as Error).message);return false;}}}><h2>Worker details and declarations</h2><label>Your name (private)<input value={name} required maxLength={120} onChange={e=>setName(e.target.value)}/></label>{([{label:"Are you licensed to perform your services?",value:licensed,set:setLicensed,record:business.declarations?.licensed},{label:"Do you carry business liability insurance?",value:insured,set:setInsured,record:business.declarations?.insured}] as const).map(q=><label key={q.label}>{q.label}<select required value={q.value} onChange={e=>{const v=DECLARATION_CHOICES.find(c=>c===e.target.value);if(v)q.set(v);}}><option value="" disabled>Choose an answer</option><option value="YES">Yes</option><option value="NO">No</option><option value="NOT_APPLICABLE">Not applicable</option></select>{q.record&&<small>Confirmed {new Date(q.record.confirmedAt).toLocaleString()}</small>}</label>)}<p>Self-reported, not independently verified. Not applicable does not establish a legal exemption.</p>{error&&<p role="alert">{error}</p>}</SaveForm>;
}
