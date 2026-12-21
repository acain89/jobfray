"use client";
import {useEffect,useRef,useState} from "react";
import type {AppointmentView} from "./AppointmentControls";
import {api} from "./api";
import {WorkspaceActions} from "./WorkspaceActions";
import {WorkspaceDialog} from "./WorkspaceDialog";
type Action="COMPLETE"|"DELETE"|"BLOCK"|"REPORT"|"CANCEL";
export function JobControls({businessId,requestId,appointment,browserIdentified,archived,onSaved}:{businessId:string;requestId:string;appointment:AppointmentView;browserIdentified:boolean;archived:boolean;onSaved:()=>void}){
 const [clock,setClock]=useState(()=>Date.now()),[action,setAction]=useState<Action|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(""),running=useRef(false);
 useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),30000);return()=>clearInterval(timer);},[]);
 const active=appointment.state==="CONFIRMED",deletable=!active&&appointment.state!=="NO_SHOW_REPORTED";
 const open=(value:Action)=>{setError("");setAction(value);};
 async function submit(form:HTMLFormElement){if(!action||running.current)return;running.current=true;setBusy(true);setError("");try{
  const fields=new FormData(form);
  if(action==="DELETE")await api("job-archive",{businessId,requestId,version:appointment.version});
  else if(action==="BLOCK"||action==="REPORT")await api(action==="BLOCK"?"customer-block":"customer-report",{businessId,requestId,reason:fields.get("reason")??"OTHER"});
  else await api("appointment-worker",{businessId,requestId,action:action==="CANCEL"?"cancel":"complete",details:{version:appointment.version}});
  setAction(null);onSaved();
 }catch(error){setError((error as Error).message);}finally{running.current=false;setBusy(false);}}
 const titles:Record<Action,string>={COMPLETE:"Complete appointment?",DELETE:"Delete appointment?",BLOCK:"Block future requests?",REPORT:"Report request",CANCEL:"Cancel appointment?"};
 return <div className="job-management"><WorkspaceActions label="appointment" busy={busy} completeDisabled={!active||Date.parse(appointment.end)>clock} deleteDisabled={archived} blockDisabled={!browserIdentified} onComplete={()=>open("COMPLETE")} onDelete={()=>open("DELETE")} onBlock={()=>open("BLOCK")}/><div className="job-secondary-actions">{active&&<><button type="button" disabled={busy} onClick={()=>open("CANCEL")}>Cancel appointment</button></>}<button type="button" disabled={busy} onClick={()=>open("REPORT")}>Report request</button></div>
 {action&&<WorkspaceDialog title={titles[action]} busy={busy} onClose={()=>{setAction(null);setError("");}}>
 {action==="BLOCK"&&<p>Existing appointments remain unchanged.</p>}{action==="DELETE"&&!deletable&&<p>Cancel this appointment before deleting it.</p>}
 {action==="DELETE"&&!deletable?<button type="button" onClick={()=>setAction(null)}>Back</button>:<form className="stack" onSubmit={event=>{event.preventDefault();void submit(event.currentTarget);}}>
 {action==="REPORT"&&<label>Reason<select name="reason" defaultValue="OTHER"><option value="SPAM">Spam or repeated requests</option><option value="INAPPROPRIATE">Inappropriate content</option><option value="MISLEADING">Misleading information</option><option value="HARASSMENT">Harassment</option><option value="OTHER">Other</option></select></label>}

 <div className="actions routine-confirm-actions"><button type="button" disabled={busy} onClick={()=>setAction(null)}>Back</button><button className={"button"+(action==="CANCEL"||action==="BLOCK"?" button-danger":action==="COMPLETE"?" button-success":"")} disabled={busy}>{busy?"Saving...":action==="DELETE"?"Delete":action==="CANCEL"?"Confirm":action==="BLOCK"?"Block":action==="REPORT"?"Report":"Complete"}</button></div>{error&&<p role="alert">{error}</p>}</form>}</WorkspaceDialog>}
 </div>;
}
