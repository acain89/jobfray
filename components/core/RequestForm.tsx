"use client";
import {PhoneInput} from "./PhoneInput";
import {useEffect,useRef,useState} from "react";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {PolicyConsent} from "./PolicyConsent";
import {bookingAcceptance} from "@/lib/policies/booking-consent";
import {ServiceAddressFields} from "./ServiceAddressFields";
import {customerServiceAddress,serviceAddressFields} from "@/lib/domain/customer-address";
import {serviceCardPrice} from "@/lib/domain/website-presentation";
import {servicePrice} from "@/lib/domain/service-catalog";
import {BookingFeeHelp} from "@/components/BookingFeeHelp";
import {BotCheck} from "./BotCheck";
import {SelectedAppointment} from "./SelectedAppointment";
import {fetchAvailability} from "./calendar-client";
import {api,query} from "./api";
import type {SiteData} from "./SiteView";
import type {Selection} from "@/lib/core/model";
import type {BookingService,CheckoutResult} from "@/lib/core/booking";
interface Slot {remaining?:number;capacity?:number;startLocal:string;endLocal:string;ambiguity:"EARLIER"|"LATER";endAmbiguity:"EARLIER"|"LATER";label:string}
export function RequestForm({site,offeringId,sandbox,enabled=false,today,lastDate,websiteHref,initialDate,initialStart,initialAmbiguity,initialFulfillment}:{
 site:SiteData;offeringId:string;initialMode:string;sandbox:boolean;enabled?:boolean;today:string;lastDate:string;websiteHref:string;initialDate?:string;initialStart?:string;initialAmbiguity?:string;initialFulfillment?:"MOBILE"|"STOREFRONT";
}){
 const router=useRouter(),offering=site.offerings.find(o=>o.id===offeringId),config=offering?.configurations.find(c=>c.mode==="SERVICE");
 const [fulfillment,setFulfillment]=useState<""|"MOBILE"|"STOREFRONT">(initialFulfillment&&config?.fulfillments.includes(initialFulfillment)?initialFulfillment:config?.fulfillments.length===1?config.fulfillments[0]!:""),[date,setDate]=useState(initialDate??today),[slots,setSlots]=useState<Slot[]>([]),[slot,setSlot]=useState(""),[editing,setEditing]=useState(!initialStart),[loading,setLoading]=useState(true),[phone,setPhone]=useState(""),[policyAccepted,setPolicyAccepted]=useState(false),[botToken,setBotToken]=useState(""),[botReset,setBotReset]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(""),[key]=useState(()=>crypto.randomUUID());
 const running=useRef(false),generation=useRef(0);
 const draftTouched=useRef(false),[draft,setDraft]=useState({name:"",email:"",notes:""});
 const [existing,setExisting]=useState<Awaited<ReturnType<BookingService["confirmation"]>>|null>(null),[checkingExisting,setCheckingExisting]=useState(true),[accessError,setAccessError]=useState("");
 useEffect(()=>{let active=true;void query<Awaited<ReturnType<BookingService["confirmation"]>>|null>("confirmation",{optional:"1"}).then(value=>{if(!active)return;setExisting(value);if(value&&"retryContact" in value&&value.retryContact&&value.snapshot.businessId===site.id&&value.snapshot.offeringId===offeringId&&!draftTouched.current){setDraft({name:value.retryContact.name,email:value.retryContact.email??"",notes:value.retryContact.notes});setPhone(value.retryContact.phone);}}).catch(()=>{if(active)setAccessError("Your previous booking access is unavailable. Contact JobFray support before making another payment.");}).finally(()=>{if(active)setCheckingExisting(false);});return()=>{active=false;};},[site.id,offeringId]);
 const resetAvailability=()=>{generation.current++;setSlots([]);setSlot("");setLoading(true);setError("");};
 useEffect(()=>{
  if(!config||!fulfillment||!date)return;
  const ticket=++generation.current;let active=true;const controller=new AbortController();
  void fetchAvailability("/api/core?"+new URLSearchParams({op:"slots",businessId:site.id,timeZone:site.timeZone,offeringId,mode:"SERVICE",fulfillment,date,partySize:"1"}),controller.signal).then(result=>{const value=result as {slots:Slot[]};
   if(!active||ticket!==generation.current)return;
   setSlots(value.slots);const index=value.slots.findIndex(s=>s.startLocal===initialStart&&s.ambiguity===initialAmbiguity&&s.remaining!==0);setSlot(index<0?"":String(index));if(index<0)setEditing(true);setLoading(false);
  }).catch(e=>{if(active&&ticket===generation.current){setError((e as Error).message);setLoading(false);}});
  return()=>{active=false;controller.abort();};
 },[config,site.id,site.timeZone,offeringId,fulfillment,date,initialStart,initialAmbiguity]);
 if(!offering||!config)return <p role="alert">This service is unavailable.</p>;
 const advertised=config.price.kind==="FIXED"||config.price.kind==="ESTIMATED"||config.price.kind==="QUOTE_REQUIRED"?servicePrice(config.price):null;
 const chosen=slot!==""?slots[Number(slot)]:undefined;
 if(accessError||existing&&!("request" in existing)&&existing.snapshot.businessId===site.id&&existing.snapshot.offeringId===offeringId&&existing.paymentResolution!=="UNPAID"&&!("canChooseAppointment" in existing&&existing.canChooseAppointment)&&!(existing.paymentResolution==="NOT_STARTED"&&"canContinuePayment" in existing&&!existing.canContinuePayment))return <section className="request-form booking-form"><h1>{offering.name}</h1><p>{accessError||"Your existing booking is being processed. Check its status before continuing."}</p>{accessError?<a href="mailto:helpdesk@rentfray.com">Contact JobFray support</a>:<Link className="button" href="/confirmation">Check booking status</Link>}</section>;
 return <section className="request-form booking-form"><Link href={websiteHref}>Back to {site.name}</Link><h1>{offering.name}</h1>{advertised&&<p className="booking-service-price"><strong>{serviceCardPrice(advertised)}</strong></p>}
 {sandbox&&<div className="sandbox-banner">Local mock workflow. No money is collected. Use synthetic contact details only.</div>}
 <form className="card stack" onChange={()=>{draftTouched.current=true;}} onSubmit={event=>{
  event.preventDefault();if(running.current)return;const fields=new FormData(event.currentTarget);
  void(async()=>{
   running.current=true;setBusy(true);setError("");let requestCreated=false;
   try{
    if(!sandbox&&!enabled)throw Error("Booking is unavailable.");
    if(!policyAccepted)throw Error("Agree to the Terms of Service and Cancellation & Refund Policy to continue.");
    if(!chosen||chosen.remaining===0)throw Error("Choose an available appointment.");
    const selection:Selection={businessId:site.id,offeringId,mode:"SERVICE",fulfillment:fulfillment==="MOBILE"?"MOBILE":"STOREFRONT",quantity:1,partySize:1,startLocal:chosen.startLocal,endLocal:chosen.endLocal,ambiguity:chosen.ambiguity,endAmbiguity:chosen.endAmbiguity,contact:{name:String(fields.get("name")??""),email:String(fields.get("email")??""),phone,address:fulfillment==="MOBILE"?customerServiceAddress(serviceAddressFields(fields)):"",notes:String(fields.get("notes")??"")},photos:[]};
    const review=await api<{snapshot:Awaited<ReturnType<BookingService["preview"]>>}>("review",{selection});
    if(review.snapshot.servicePrice&&JSON.stringify(review.snapshot.servicePrice)!==JSON.stringify(advertised))throw Error("The service price changed. Refresh this page and review the price before booking.");
    const proof=botToken;setBotToken("");setBotReset(n=>n+1);
    const {capability}=await api<{capability:string}>("request-capability",{businessId:site.id});
    const checkout=await api<CheckoutResult>("checkout",{selection,review:review.snapshot,confirmedPhone:review.snapshot.customerPhone,policyAcceptance:bookingAcceptance(),capability,idempotencyKey:key,turnstileToken:sandbox?"local-pass:"+crypto.randomUUID():proof});requestCreated=true;
    if(checkout.status!=="PENDING_PAYMENT"){router.push("/confirmation");return;}
    if(sandbox){await api("mock-pay",{requestId:checkout.requestId});router.push("/confirmation");return;}
    const payment=await api<{checkoutUrl:string}>("payment-start",{requestId:checkout.requestId}),url=new URL(payment.checkoutUrl);
    if(url.protocol!=="https:"||url.hostname!=="checkout.stripe.com")throw Error("Invalid payment destination");
    location.assign(url.href);
   }catch(e){if(requestCreated){router.push("/confirmation");return;}setError((e as Error).message);}
   finally{running.current=false;setBusy(false);}
  })();
 }}>
 <fieldset className="stack request-fields" disabled={busy}>
 {chosen&&<div className="booking-selection"><SelectedAppointment slot={chosen}/><button type="button" onClick={()=>setEditing(v=>!v)}>{editing?"Keep this appointment":"Change appointment"}</button></div>}
 {editing&&<div className="stack booking-time-fields">{config.fulfillments.length>1&&<label>Where<select value={fulfillment} required onChange={e=>{setFulfillment(e.target.value==="MOBILE"?"MOBILE":"STOREFRONT");resetAvailability();}}><option value="" disabled>Choose Mobile or Storefront</option>{config.fulfillments.map(f=><option value={f} key={f}>{f==="MOBILE"?"Mobile":"Storefront"}</option>)}</select></label>}<label>Date<input type="date" value={date} min={today} max={lastDate} required onChange={e=>{setDate(e.target.value);resetAvailability();}}/></label><label>Available appointment<select value={slot} required onChange={e=>setSlot(e.target.value)}><option value="">Choose a time</option>{slots.map((s,i)=><option key={s.startLocal+s.ambiguity} value={i} disabled={s.remaining===0}>{s.label}{s.capacity&&s.capacity>1?` / ${s.remaining} available`:""}</option>)}</select></label></div>}
 {loading&&fulfillment&&<p role="status">Checking availability...</p>}
 {!loading&&fulfillment&&!slots.length&&<p role="status">No appointments are available on this date.</p>}
 <label>Name<input name="name" autoComplete="name" maxLength={100} value={draft.name} onChange={e=>setDraft(v=>({...v,name:e.target.value}))} required/></label><label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} value={draft.email} onChange={e=>setDraft(v=>({...v,email:e.target.value}))} required/></label><label>Phone number<PhoneInput type="tel" autoComplete="tel" value={phone} onChange={e=>setPhone(e.target.value)} required/></label>
 {fulfillment==="MOBILE"&&<ServiceAddressFields/>}
 <label>Notes (optional)<small id="booking-notes-guidance">Include any relevant details, such as size, square footage, hazards, access restrictions, or special instructions.</small><textarea name="notes" maxLength={1000} rows={3} value={draft.notes} onChange={e=>setDraft(v=>({...v,notes:e.target.value}))} aria-describedby="booking-notes-guidance"/></label>
 <div className="booking-payment"><p><strong>$3 booking fee.</strong> Pay your service provider directly.</p><BookingFeeHelp/></div>
 {(sandbox||enabled)&&<BotCheck onToken={setBotToken} reset={botReset}/>}
 <PolicyConsent checked={policyAccepted} onChange={setPolicyAccepted} disabled={busy}/>
 <button className="button" disabled={busy||loading||checkingExisting||!chosen||!policyAccepted||config.price.kind==="QUOTE_REQUIRED"||!advertised||!sandbox&&(!enabled||!botToken)}>{busy?"Opening checkout...":"Book Now"}</button>
 </fieldset></form>{error&&<p className="error-text" role="alert">{error}</p>}</section>;
}
