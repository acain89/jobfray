"use client";
import {useEffect,useId,useRef,useState} from "react";
import type {SiteData} from "./SiteView";
import {useAppointmentQuote} from "./QuoteAppointmentEntry";
import {SiteCalendar} from "./SiteCalendar";
import {QuoteRequestForm} from "./QuoteRequestForm";
export function ServiceActions({site,offeringId,preview,platformOrigin,revision,sandbox,quoteEnabled}:{site:SiteData;offeringId:string;preview:boolean;platformOrigin:string;revision:number;sandbox:boolean;quoteEnabled:boolean}){
 const entry=useAppointmentQuote(),quote=entry.quote?.offeringId===offeringId?entry.quote:null;
 const [choice,setPanel]=useState<"appointments"|"quote"|"closed"|null>(null),dialog=useRef<HTMLDialogElement>(null),title=useId();
 const panel=choice==="closed"?null:choice??(quote||entry.error&&site.offerings[0]?.id===offeringId?"appointments":null);
 useEffect(()=>{if(panel&&!dialog.current?.open)dialog.current?.showModal();else if(!panel&&dialog.current?.open)dialog.current.close();},[panel]);
 return <><div className="service-actions"><button type="button" className="site-button" onClick={()=>setPanel("appointments")}>See Available Appointments</button><button type="button" className="site-button" onClick={()=>setPanel("quote")}>Request Free Quote</button></div><dialog ref={dialog} className="service-panel" aria-labelledby={title} onClose={()=>setPanel("closed")}><button type="button" className="site-button" onClick={()=>dialog.current?.close()}>Close</button><h2 id={title}>{panel==="quote"?"Request Free Quote":"See Available Appointments"}</h2>{panel==="appointments"&&(entry.error?<p role="alert">{entry.error}</p>:<SiteCalendar site={site} offeringId={offeringId} preview={preview} platformOrigin={platformOrigin} revision={revision} quote={quote??undefined}/>)} {panel==="quote"&&<QuoteRequestForm site={site} offeringId={offeringId} websiteHref={"#"} sandbox={sandbox} enabled={quoteEnabled} preview={preview} inPanel/>}</dialog></>;
}
