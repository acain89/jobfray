"use client";
import {WorkspaceStatus} from "./WorkspaceStatus";
import {WorkspaceActions} from "./WorkspaceActions";
import {NumericInput} from "./NumericInput";
import Image from "next/image";
import {useCallback,useEffect,useRef,useState} from "react";
import {api,query} from "./api";
import {quoteResponse,RANGE_REASONS,RANGE_LABELS,type QuoteResponse,type RangeReason,type FreeQuote} from "@/lib/domain/quotes";
import {QuoteTerms} from "./QuoteTerms";
import {WorkspaceDialog} from "./WorkspaceDialog";
import {WorkspaceIcon} from "./WorkspaceIcon";
interface WorkerQuote {id:string;serviceName:string;description:string;photos:string[];area:string;fulfillment:string;createdAt:string;expiresAt:string;state:FreeQuote["state"];response:QuoteResponse|null;pendingBookingId:string|null;management?:{completedAt:string|null;archivedAt:string|null;reportedAt:string|null}}
const historyLabels:Record<string,string>={COMPLETED:"Completed",DELETED:"Deleted",REPORTED:"Reported"};
function ResponseForm({businessId,quoteId,onSaved}:{businessId:string;quoteId:string;onSaved:()=>void}){
 const sending=useRef(false);
 const [kind,setKind]=useState<"FIXED"|"ESTIMATED">("FIXED"),[included,setIncluded]=useState<"LABOR_MATERIALS"|"LABOR_ONLY">("LABOR_MATERIALS"),[reasons,setReasons]=useState<RangeReason[]>([]),[preview,setPreview]=useState<QuoteResponse|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const cents=(value:FormDataEntryValue|null)=>{const text=String(value??"");if(!/^\d+(\.\d{1,2})?$/.test(text))throw Error("Enter a valid dollar amount.");const [dollars,fraction=""]=text.split(".");return Number(dollars)*100+Number(fraction.padEnd(2,"0"));};
 return <form className="stack quote-response-form" onChange={()=>setPreview(null)} onSubmit={event=>{event.preventDefault();setError("");const fields=new FormData(event.currentTarget);try{setPreview(quoteResponse({price:kind==="FIXED"?{kind,cents:cents(fields.get("amount"))}:{kind,minimumCents:cents(fields.get("minimum")),maximumCents:cents(fields.get("maximum"))},included,reasons}));}catch(e){setError((e as Error).message);}}}>
 <div className="form-grid"><label>Pricing type<select value={kind} onChange={event=>{setKind(event.target.value==="ESTIMATED"?"ESTIMATED":"FIXED");setReasons([]);}}><option value="FIXED">Fixed quote</option><option value="ESTIMATED">Estimated price range</option></select></label><label>What is included?<select value={included} onChange={event=>setIncluded(event.target.value==="LABOR_ONLY"?"LABOR_ONLY":"LABOR_MATERIALS")}><option value="LABOR_MATERIALS">Labor and materials</option><option value="LABOR_ONLY">Labor only</option></select></label></div>
 {kind==="FIXED"?<label>Service price ($)<NumericInput name="amount" min="0" step=".01" required/></label>:<div className="form-grid"><label>Minimum price ($)<NumericInput name="minimum" min="0" step=".01" required/></label><label>Maximum price ($)<NumericInput name="maximum" min="0" step=".01" required/></label></div>}
 {kind==="ESTIMATED"&&<fieldset><legend>What could affect the price? Choose at least one.</legend>{RANGE_REASONS.map(reason=><label className="check" key={reason}><input type="checkbox" checked={reasons.includes(reason)} onChange={event=>setReasons(old=>event.target.checked?[...old,reason]:old.filter(value=>value!==reason))}/>{RANGE_LABELS[reason]}</label>)}</fieldset>}
 <button className="button" disabled={busy}>Preview customer quote</button><button type="button" className="text-button" disabled={busy} onClick={async()=>{if(sending.current)return;sending.current=true;setBusy(true);setError("");try{await api("quote-decline",{businessId,quoteId});onSaved();}catch(e){setError((e as Error).message);}finally{sending.current=false;setBusy(false);}}}>Unable to provide a quote</button>{preview&&<section className="quote-response-preview" aria-label="Customer quote preview"><h4>Customer preview</h4><QuoteTerms response={preview}/><p className="workspace-meta">Expires seven days after sending.</p><button type="button" className="button" disabled={busy} onClick={async()=>{if(sending.current)return;sending.current=true;setBusy(true);setError("");try{await api("quote-respond",{businessId,quoteId,response:preview});onSaved();}catch(e){setError((e as Error).message);}finally{sending.current=false;setBusy(false);}}}>{busy?"Sending...":"Send Quote"}</button></section>}{error&&<p role="alert">{error}</p>}</form>;
}
type CardAction="COMPLETE"|"ARCHIVE"|"BLOCK";
function QuotePhoto({id,index}:{id:string;index:number}){
 const [unavailable,setUnavailable]=useState(false);
 return unavailable?<span role="img" aria-label={"Job photo "+(index+1)+" unavailable"}>Photo unavailable.</span>:<a href={"/media/"+id}><Image unoptimized src={"/media/"+id} alt={"Job photo "+(index+1)} width={96} height={72} onError={()=>setUnavailable(true)}/></a>;
}
export function QuoteDashboard({businessId,onChanged}:{businessId:string;onChanged?:()=>void}){
 const [data,setData]=useState<{items:WorkerQuote[];next:string|null}>({items:[],next:null}),[stage,setStage]=useState("ACTIVE"),[loaded,setLoaded]=useState(false),[after,setAfter]=useState<string|undefined>(),[error,setError]=useState(""),[selected,setSelected]=useState<string|null>(null),[busy,setBusy]=useState(false),[action,setAction]=useState<{kind:CardAction;quote:WorkerQuote}|null>(null),[refresh,setRefresh]=useState(0),running=useRef(false);
 const load=useCallback(()=>{setLoaded(false);setRefresh(value=>value+1);},[]);
 useEffect(()=>{let active=true;void query<typeof data>("free-quotes",{businessId,stage,...(after?{after}:{})}).then(value=>{if(active){setData(value);setLoaded(true);setError("");}}).catch(e=>{if(active)setError((e as Error).message);});return()=>{active=false;};},[businessId,stage,after,refresh]);
 const section=(value:string)=>{setLoaded(false);setStage(value);setAfter(undefined);setSelected(null);setError("");};
 const open=(kind:CardAction,quote:WorkerQuote)=>{setError("");setAction({kind,quote});};
 const act=async()=>{if(!action||running.current)return;running.current=true;setBusy(true);setError("");try{
  if(action.kind==="COMPLETE"||action.kind==="ARCHIVE")await api("quote-organize",{businessId,quoteId:action.quote.id,action:action.kind});
  else await api("customer-block",{businessId,requestId:action.quote.id,reason:"OTHER"});
  setAction(null);setSelected(null);load();onChanged?.();
 }catch(e){setError((e as Error).message);}finally{running.current=false;setBusy(false);}};
 const titles={COMPLETE:"Complete quote?",ARCHIVE:"Delete quote?",BLOCK:"Block future requests?"};
 return <section className="workspace-quotes" aria-label="Free quote requests"><div className="workspace-section-heading"><div><h2>{historyLabels[stage]?historyLabels[stage]+" quotes":"Quote Requests"}</h2></div>{historyLabels[stage]?<button type="button" onClick={()=>section("ACTIVE")}>Active requests</button>:<label className="workspace-filter">View<select value={stage} onChange={event=>section(event.target.value)}><option value="ACTIVE">Active requests</option><option value="SUBMITTED">New requests</option><option value="RESPONDED">Awaiting booking</option><option value="CLOSED">Declined or expired</option><option value="CONVERTED">Booked quotes</option></select></label>}</div>
 {!loaded&&!error&&<p role="status">Loading quote requests...</p>}{loaded&&!data.items.length&&<div className="workspace-empty"><WorkspaceIcon name="inbox"/><p>No {historyLabels[stage]?historyLabels[stage].toLowerCase():"matching"} quote requests.</p></div>}
 <div className="workspace-quote-list">{loaded&&data.items.map(quote=><article className="workspace-quote-card" key={quote.id}><header><div><h3>{quote.serviceName}</h3><p className="workspace-meta">{quote.fulfillment==="MOBILE"?"Mobile":"Storefront"} <span aria-hidden="true">&middot;</span> {quote.area}</p></div><WorkspaceStatus status={quote.state}/></header>
 <p className="workspace-quote-description">{quote.description}</p>{quote.photos.length>0&&<div className="workspace-quote-photos">{quote.photos.map((id,index)=><QuotePhoto key={id} id={id} index={index}/>)}</div>}
 {quote.response&&<QuoteTerms response={quote.response} concise/>}<p className="workspace-meta">Expires {new Date(quote.expiresAt).toLocaleDateString("en-US",{month:"2-digit",day:"2-digit",year:"numeric"})}{quote.management?.completedAt&&" / Marked complete"}{quote.management?.archivedAt&&" / Archived"}{quote.management?.reportedAt&&" / Reported"}</p>
 <footer>{quote.state==="SUBMITTED"&&<button className="workspace-respond" disabled={busy} onClick={()=>setSelected(selected===quote.id?null:quote.id)}>{selected===quote.id?"Close response":"Respond"}</button>}<WorkspaceActions label={"quote for "+quote.serviceName} busy={busy} completeDisabled={Boolean(quote.management?.completedAt)} deleteDisabled={Boolean(quote.management?.archivedAt)} onComplete={()=>open("COMPLETE",quote)} onDelete={()=>open("ARCHIVE",quote)} onBlock={()=>open("BLOCK",quote)}/>
 </footer>
 {selected===quote.id&&quote.state==="SUBMITTED"&&<ResponseForm businessId={businessId} quoteId={quote.id} onSaved={()=>{setSelected(null);load();onChanged?.();}}/>}</article>)}</div>
 <div className="actions workspace-pagination">{after&&<button type="button" onClick={()=>{setAfter(undefined);setLoaded(false);}}>First quote page</button>}{data.next&&loaded&&<button type="button" onClick={()=>{setAfter(data.next??undefined);setLoaded(false);}}>Next quote page</button>}</div>
 <nav className="workspace-quote-history" aria-label="Quote history">{[["COMPLETED","Completed"],["DELETED","Deleted"],["REPORTED","Reported"]].map(([value,label])=><button key={value} type="button" aria-pressed={stage===value} onClick={()=>section(value!)}><WorkspaceIcon name={value==="COMPLETED"?"check":value==="DELETED"?"trash":"flag"}/>{label}</button>)}</nav>
 {error&&!action&&<p role="alert">{error} <button type="button" onClick={load}>Retry quotes</button></p>}
 {action&&<WorkspaceDialog title={titles[action.kind]} busy={busy} onClose={()=>{setAction(null);setError("");}}>{action.kind==="BLOCK"&&<p>Existing appointments remain unchanged.</p>}<form className="stack" onSubmit={event=>{event.preventDefault();void act();}}><div className="actions routine-confirm-actions"><button type="button" disabled={busy} onClick={()=>{setAction(null);setError("");}}>Back</button><button className={"button"+(action.kind==="BLOCK"?" button-danger":"")} disabled={busy}>{busy?"Saving...":action.kind==="COMPLETE"?"Complete":action.kind==="ARCHIVE"?"Delete":"Block"}</button></div>{error&&<p role="alert">{error}</p>}</form></WorkspaceDialog>}
 </section>;
}
