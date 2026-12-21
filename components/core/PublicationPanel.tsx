"use client";
import {useRef,useState} from "react";
import Link from "next/link";
import type {Business} from "@/lib/core/model";
import {api,flushDraft} from "./api";
export function PublicationPanel({business,url,onSaved}:{business:Business;url:string;onSaved:()=>void|Promise<unknown>}){
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),running=useRef(false);
 const published=business.status==="PUBLISHED",current=published;
 if(published)return <section className="card stack"><h2>Publication</h2><p role="status">Published!</p><Link href={url}>View Website</Link></section>;
 return <section className="card stack"><h2>Publication</h2><div className="actions"><button className="button" disabled={busy||current||business.status==="SUSPENDED"} onClick={async()=>{if(running.current)return;running.current=true;setBusy(true);setError("");try{await flushDraft();await api("publish",{businessId:business.id});await onSaved();}catch(e){setError((e as Error).message);}finally{running.current=false;setBusy(false);}}}>{busy?"Publishing...":current?"Published!":"Publish Website"}</button>{published&&<Link href={url}>View Website</Link>}</div>{error&&<p role="alert">{error}</p>}{business.status==="SUSPENDED"&&<p role="alert">Website unavailable: {business.suspensionReason}</p>}</section>;
}
