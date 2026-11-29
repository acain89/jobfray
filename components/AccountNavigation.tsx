"use client";
import Link from "next/link";
import {useEffect,useState} from "react";
import {usePathname} from "next/navigation";
import {appSession} from "./core/api";
export function AccountNavigation(){
 const path=usePathname(),[signedIn,setSignedIn]=useState(false);
 useEffect(()=>{let live=true;void appSession().then(s=>{if(live)setSignedIn(s.signedIn===true);}).catch(()=>{if(live)setSignedIn(false);});const expired=()=>setSignedIn(false);window.addEventListener("jobfray-session-expired",expired);return()=>{live=false;window.removeEventListener("jobfray-session-expired",expired);};},[path]);
 return <Link href={signedIn?"/dashboard":"/login"}>{signedIn?"My business":"Sign in"}</Link>;
}
