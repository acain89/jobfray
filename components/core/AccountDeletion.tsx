"use client";
import {useRouter} from "next/navigation";
import {useRef,useState} from "react";
import {WorkspaceDialog} from "./WorkspaceDialog";
import {api} from "./api";
export function AccountDeletion({businessId}:{businessId:string}){
 const router=useRouter();
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(""),running=useRef(false);
 return <div><button className="account-delete" type="button" onClick={()=>setOpen(true)}>Delete Account</button>{open&&<WorkspaceDialog title="Permanently delete your account?" busy={busy} onClose={()=>{setOpen(false);setError("");}}><p>Your website and directory listing will be removed, future bookings stopped, and your website address permanently retired. Access will be revoked. Required financial and audit records are retained. Resolve all appointments and refunds first.</p><form className="stack" onSubmit={async e=>{e.preventDefault();if(running.current)return;running.current=true;setBusy(true);setError("");const f=new FormData(e.currentTarget);try{await api("delete-account",{businessId,password:f.get("password"),confirmation:f.get("confirmation")});router.replace("/login?deleted=1");router.refresh();}catch(e){setError((e as Error).message);}finally{running.current=false;setBusy(false);}}}><label>Current password<input type="password" name="password" autoComplete="current-password" required maxLength={128}/></label><label>Type DELETE to confirm<input name="confirmation" required pattern="DELETE" autoComplete="off"/></label><div className="actions"><button type="button" disabled={busy} onClick={()=>setOpen(false)}>Keep my account</button><button className="button button-danger" disabled={busy}>{busy?"Deleting...":"Permanently delete account"}</button></div>{error&&<p role="alert">{error}</p>}</form></WorkspaceDialog>}</div>;
}
