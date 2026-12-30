"use client";
import {useEffect,useState} from "react";
import type {workerHealthSnapshot} from "@/lib/core/worker-health";
import {query} from "./api";
const date=(at:string)=>new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",month:"2-digit",day:"2-digit",year:"numeric",hour:"numeric",minute:"2-digit"}).format(new Date(at))+" CT";
type Status=Awaited<ReturnType<typeof workerHealthSnapshot>>;
export function WorkerHealth(){
 const [status,setStatus]=useState<Status|null>(null),[error,setError]=useState(false),[loading,setLoading]=useState(false);
 useEffect(()=>{let active=true;void query<Status>("admin-worker-health").then(v=>{if(active)setStatus(v);}).catch(()=>{if(active)setError(true);});return()=>{active=false;};},[]);
 const refresh=async()=>{if(loading)return;setLoading(true);setError(false);try{setStatus(await query<Status>("admin-worker-health"));}catch{setError(true);}finally{setLoading(false);}};
 return <details className="card stack"><summary>Worker health</summary><p>Cached at the last completed financial tick. Counts marked + are lower bounds; oldest sampled times reflect scheduled retries.</p>{status&&<><p>State: {status.state}. Last success: {status.completedAt?date(status.completedAt):"Not recorded"}. Duration: {status.durationMs===null?"Unknown":status.durationMs+" ms"}.</p>{status.alerts.length>0&&<p role="status">Review: {status.alerts.join(", ")}</p>}<dl>{Object.entries(status.health?.queues??{}).map(([key,value])=><div key={key}><dt>{key.replaceAll("_"," ")}</dt><dd>{value.count}{value.capped?"+":""}; retries {value.retrying}; stale leases {value.staleLeases}{value.oldestScheduledAt?"; oldest sampled scheduled "+date(value.oldestScheduledAt):""}</dd></div>)}</dl><p>Historical rows visited: {status.health?.history.scanned??0}. Completed cycles: {status.health?.history.cycles??0}.</p><p>Retention: {status.health?.retention.state??"Not recorded"}. Activation is separate.</p></>}{error&&<p role="alert">We couldn&apos;t load worker health.</p>}<button type="button" disabled={loading} onClick={()=>void refresh()}>{loading?"Checking…":"Refresh worker health"}</button></details>;
}
