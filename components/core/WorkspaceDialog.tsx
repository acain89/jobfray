"use client";
import {useEffect,useId,useRef,type ReactNode} from "react";
import {WorkspaceIcon} from "./WorkspaceIcon";
export function WorkspaceDialog({title,onClose,children,busy=false}:{title:string;onClose:()=>void;children:ReactNode;busy?:boolean}){
 const ref=useRef<HTMLDialogElement>(null),heading=useId();
 useEffect(()=>{const previous=document.activeElement,dialog=ref.current;dialog?.showModal();return()=>{dialog?.close();if(previous instanceof HTMLElement&&previous.isConnected)previous.focus();};},[]);
 return <dialog ref={ref} className="workspace-dialog workspace-ui" aria-labelledby={heading} onCancel={event=>{event.preventDefault();if(!busy)onClose();}}><div className="workspace-dialog-heading"><h2 id={heading}>{title}</h2><button type="button" className="workspace-icon-action" aria-label="Close dialog" disabled={busy} onClick={onClose}><WorkspaceIcon name="close"/></button></div>{children}</dialog>;
}
