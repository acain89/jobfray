"use client";
import {useEffect,useState} from "react";
import Link from "next/link";
import {appSession,query} from "./api";
import {AccountDeletion} from "./AccountDeletion";
export function AccountAccess(){
 const [signedIn,setSignedIn]=useState<boolean|null>(null),[error,setError]=useState(""),[managed,setManaged]=useState(false),[businessId,setBusinessId]=useState<string|undefined>(undefined);
 useEffect(()=>{let active=true;void appSession().then(async s=>{if(!s.available)throw Error();if(s.signedIn){const data=await query<{progress:{completedAt:string|null};business:{id:string;published:unknown}|null}>("onboarding");if(active){setManaged(!!data.progress.completedAt);setBusinessId(data.business?.id);}}if(active)setSignedIn(s.signedIn===true);}).catch(()=>{if(active)setError("Unable to connect. Refresh and try again.");});return()=>{active=false;};},[]);
 return <section className="auth-panel"><h1>Account management</h1><p>You can close an unfinished account without publishing a website.</p>{error?<p role="alert">{error}</p>:signedIn===null?<p role="status">Connecting…</p>:managed?<Link className="button" href="/dashboard">Manage your account in the dashboard</Link>:<AccountDeletion unverified={!signedIn} businessId={businessId}/>}<Link href="/login">Sign in</Link></section>;
}
