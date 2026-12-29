"use client";
import {useEffect,useRef,useState} from "react";
import type {AppointmentView} from "./AppointmentControls";
import {api} from "./api";
import {WorkspaceActions} from "./WorkspaceActions";
import {WorkspaceDialog} from "./WorkspaceDialog";
type Action="COMPLETE"|"DELETE"|"BLOCK";
export function JobControls({businessId,requestId,appointment,browserIdentified,archived,onSaved}:{businessId:string;requestId:string;appointment:AppointmentView;browserIdentified:boolean;archived:boolean;onSaved:()=>void}){
 const [clock,setClock]=useState(()=>Date.now()),[action,setAction]=useState<Action|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),running=useRef(false);
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),30000);return()=>clearInterval(timer);},[]);
 const active=appointment.state==="CONFIRMED",future=active&&Date.parse(appointment.start)>clock;
 const open=(value:Action)=>{setError("");setAction(value);};
 async function submit(){if(!action||running.current)return;running.current=true;setBusy(true);setError("");try{
  if(action==="DELETE")await api("job-archive",{businessId,requestId,version:appointment.version});
  else if(action==="BLOCK")await api("customer-block",{businessId,requestId,reason:"OTHER"});
  else await api("appointment-worker",{businessId,requestId,action:"complete",details:{version:appointment.version}});
  setAction(null);onSaved();
 }catch(error){setError((error as Error).message);}finally{running.current=false;setBusy(false);}}
 const titles:Record<Action,string>={COMPLETE:"Complete appointment?",DELETE:"Delete appointment?",BLOCK:"Block future requests?"};
 return <div className="job-management"><WorkspaceActions label="appointment" busy={busy} completeDisabled={!active||Date.parse(appointment.end)>clock} deleteDisabled={archived} blockDisabled={!browserIdentified} onComplete={()=>open("COMPLETE")} onDelete={()=>open("DELETE")} onBlock={()=>open("BLOCK")}/>
 {action&&<WorkspaceDialog title={titles[action]} busy={busy} onClose={()=>{setAction(null);setError("");}}>
 {action==="BLOCK"&&<p>Existing appointments remain unchanged.</p>}{action==="DELETE"&&<p>{future?"This will cancel the appointment and remove it from Upcoming Jobs.":"Remove this appointment from your job list."}</p>}
 <form className="stack" onSubmit={event=>{event.preventDefault();void submit();}}>
 <div className="actions routine-confirm-actions"><button type="button" disabled={busy} onClick={()=>setAction(null)}>Back</button><button className={"button"+(action==="DELETE"||action==="BLOCK"?" button-danger":action==="COMPLETE"?" button-success":"")} disabled={busy}>{busy?"Saving...":action==="DELETE"?"Delete":action==="BLOCK"?"Block":"Complete"}</button></div>{error&&<p role="alert">{error}</p>}</form></WorkspaceDialog>}
 </div>;
}
