"use client";
import { useEffect,useState } from "react";
import { api } from "./api";
import type { AppointmentState } from "@/lib/domain/appointments";
function useClock(){const [now,setNow]=useState(()=>Date.now());useEffect(()=>{const timer=setInterval(()=>setNow(Date.now()),30000);return()=>clearInterval(timer);},[]);return now;}
export interface AppointmentView {state:AppointmentState;version:number;start:string;end:string;noShowStatus:string|null}
export function CustomerAppointmentControls({requestId,appointment,onSaved}:{requestId:string;appointment:AppointmentView;onSaved:()=>void}){
 const clock=useClock(),[busy,setBusy]=useState(false),[error,setError]=useState("");
 async function act(action:string,details:object){setBusy(true);setError("");try{await api("appointment-customer",{requestId,action,details});onSaved();}catch(e){setError((e as Error).message);}finally{setBusy(false);}}
 return <section className="customer-appointment-actions">{appointment.state==="CONFIRMED"&&<button disabled={busy} onClick={()=>{if(confirm("Cancel your appointment? The booking fee is nonrefundable by default, subject to applicable law."))void act("cancel",{});}}>Cancel Appointment</button>}{["CONFIRMED","COMPLETED"].includes(appointment.state)&&!appointment.noShowStatus&&Date.parse(appointment.start)<=clock&&<details><summary>Report a worker no-show</summary><form className="stack" onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void act("no-show",{evidence:f.get("evidence")});}}><label>Describe what happened<textarea name="evidence" minLength={10} maxLength={1000} required/></label><p>Reports are reviewed before refund eligibility is determined.</p><button disabled={busy}>Submit no-show report</button></form></details>}{appointment.noShowStatus&&<p>{appointment.noShowStatus==="RESOLVED_BY_CANCELLATION"?"The appointment was cancelled; see its booking-fee refund status.":appointment.noShowStatus==="APPROVED"?"Worker no-show verified.":appointment.noShowStatus==="REJECTED"?"No-show review completed; the claim was not approved.":"Your no-show report is being reviewed."}</p>}{error&&<p role="alert">{error}</p>}</section>;
}
