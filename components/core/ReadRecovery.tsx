"use client";
import Link from "next/link";
export function ReadRecovery({status,retry,setup=false}:{status:"loading"|"failed"|"auth"|"ready";retry:()=>Promise<boolean>;setup?:boolean}){
 if(status==="ready")return null;
 if(status==="auth")return <div className="stack"><p role="alert">Sign in to access your workspace.</p><Link className="button" href="/login">Sign in</Link></div>;
 if(status==="loading")return <p role="status">{setup?"Loading your saved progress...":"Loading your workspace..."}</p>;
 return <div className="stack"><p role="alert">{setup?"We couldn't load your saved setup.":"We couldn't load your dashboard."}</p><button type="button" onClick={()=>void retry()}>Try again</button></div>;
}
