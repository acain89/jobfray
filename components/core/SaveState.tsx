"use client";
import {WorkspaceIcon} from "./WorkspaceIcon";
import {useLayoutEffect,useRef,useState,type FormEvent,type ReactNode} from "react";
export type SaveStatus="unchanged"|"modified"|"saving"|"saved";
export function SaveButton({status,valid=true,onClick,type="submit"}:{status:SaveStatus;valid?:boolean;onClick?:()=>void;type?:"button"|"submit"}){
 return <button type={type} onClick={onClick} className={"button save-state-button"+(status==="saved"?" is-saved":"")} disabled={status!=="modified"||!valid} aria-live="polite">{status==="saving"?"Saving...":status==="saved"?<><WorkspaceIcon name="check"/>Saved!</>:"Save Changes"}</button>;
}
/** Native constraints plus exact persisted-baseline comparison, including unnamed controls. */
export function formSnapshot(form:HTMLFormElement){return JSON.stringify(Array.from(form.querySelectorAll<HTMLInputElement|HTMLSelectElement|HTMLTextAreaElement>("input,select,textarea")).filter(e=>e.type!=="file"&&!e.closest("[data-save-ignore]")).map(e=>[e.name,e.getAttribute("aria-label"),e instanceof HTMLInputElement&&(e.type==="checkbox"||e.type==="radio")?e.checked:e.value]));}
export function SaveForm({children,onSubmit,className="card stack",valid=true,extra="",allowInitial=false,acknowledged,externalBusy=false}:{acknowledged?:string|undefined;externalBusy?:boolean;children:ReactNode;onSubmit:(e:FormEvent<HTMLFormElement>)=>Promise<boolean|void>;className?:string;valid?:boolean;extra?:string;allowInitial?:boolean}){
 const form=useRef<HTMLFormElement>(null),baseline=useRef<string|null>(null),saved=useRef(false),running=useRef(false),[status,setStatus]=useState<SaveStatus>("unchanged"),[nativeValid,setNativeValid]=useState(false),[failure,setFailure]=useState("");
 const acknowledgement=useRef<string|undefined>(undefined);
 const snapshot=()=>form.current?formSnapshot(form.current)+extra:"";
 const refresh=()=>{if(!form.current||running.current)return;const current=snapshot();if(baseline.current===null)baseline.current=allowInitial?"":current;const dirty=current!==baseline.current;if(dirty)saved.current=false;setStatus(dirty?"modified":saved.current?"saved":"unchanged");setNativeValid(Array.from(form.current.elements).every(e=>!("validity" in e)||(e as HTMLInputElement).validity.valid));};
 useLayoutEffect(()=>{if(acknowledged!==undefined&&acknowledged!==acknowledgement.current){acknowledgement.current=acknowledged;if(acknowledged===extra){baseline.current=snapshot();saved.current=true;}}refresh();});
 return <form ref={form} className={className} onBlur={()=>queueMicrotask(refresh)} onChange={()=>{setFailure("");refresh();}} onSubmit={async e=>{e.preventDefault();refresh();if(externalBusy||running.current||snapshot()===baseline.current||!valid||!e.currentTarget.checkValidity())return;running.current=true;setStatus("saving");setFailure("");const accepted=snapshot();try{if(await onSubmit(e)===false){setStatus("modified");return;}baseline.current=accepted;saved.current=snapshot()===accepted;setStatus(saved.current?"saved":"modified");}catch(e){saved.current=false;setStatus("modified");setFailure((e as Error).message||"Unable to save. Please try again.");}finally{running.current=false;}}}>
 <fieldset disabled={status==="saving"||externalBusy} className="save-form-fields">{children}</fieldset><SaveButton status={status} valid={nativeValid&&valid&&!externalBusy}/>{failure&&<p role="alert">{failure}</p>}</form>;
}
