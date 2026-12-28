"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {usePathname} from "next/navigation";
import {appSession} from "./core/api";
export function AccountNavigation(){
 const path=usePathname(),[signedIn,setSignedIn]=useState(false);
 useEffect(()=>{let live=true;void appSession().then(s=>{if(live&&typeof s.signedIn==="boolean")setSignedIn(s.signedIn);}).catch(()=>{});const expired=()=>setSignedIn(false),ready=(event:Event)=>{if(event instanceof CustomEvent&&typeof event.detail?.signedIn==="boolean")setSignedIn(event.detail.signedIn);};window.addEventListener("jobfray-session-expired",expired);window.addEventListener("jobfray-session-ready",ready);return()=>{live=false;window.removeEventListener("jobfray-session-expired",expired);window.removeEventListener("jobfray-session-ready",ready);};},[path]);
 return <Link href={signedIn?"/dashboard":"/login"}>{signedIn?"My business":"Sign in"}</Link>;
}
