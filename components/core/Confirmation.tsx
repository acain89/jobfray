"use client";
import {BookingReview} from "./BookingReview";
import {ResumeCheckout} from "./ResumeCheckout";
import {useEffect,useState} from "react";
import {CustomerAppointmentControls} from "./AppointmentControls";
import Link from "next/link";
import type {BookingService} from "@/lib/core/booking";
import {api,query,money} from "./api";
import {serviceCardPrice} from "@/lib/domain/website-presentation";
type Receipt=Awaited<ReturnType<BookingService["confirmation"]>>;
export function Confirmation(){
 const [receipt,setReceipt]=useState<Receipt|null>(null),[error,setError]=useState(""),[link,setLink]=useState(""),[copied,setCopied]=useState(""),[showLink,setShowLink]=useState(false),[timedOut,setTimedOut]=useState(false),[reload,setReload]=useState(0);
 useEffect(()=>{
  let active=true,generation=0,timer:ReturnType<typeof setTimeout>|undefined,deadline=Date.now()+180000;
  const load=async()=>{
   const ticket=++generation,token=new URLSearchParams(location.hash.slice(1)).get("access");
   try{
    if(token){await api("confirmation-open",{token});if(!active||ticket!==generation)return;if(new URLSearchParams(location.hash.slice(1)).get("access")===token)history.replaceState(null,"",location.pathname);}
    const value=await query<Receipt>("confirmation");if(!active||ticket!==generation)return;
    setError("");setReceipt(value);setLink(location.origin+"/confirmation#access="+encodeURIComponent(value.accessToken));
    if(!("request" in value)&&["VERIFYING","PAYABLE","NOT_STARTED"].includes(value.paymentResolution)||value.paymentResolution==="RECOVERY"&&value.refundState==="PENDING"){
     if(Date.now()<deadline)timer=setTimeout(()=>void load(),3000);else setTimedOut(true);
    }
   }catch(e){if(!active||ticket!==generation)return;setError((e as Error).message);if(Date.now()<deadline)timer=setTimeout(()=>void load(),5000);else setTimedOut(true);}
  };
  const changed=()=>{generation++;clearTimeout(timer);deadline=Date.now()+180000;setReceipt(null);setError("");setTimedOut(false);setCopied("");setShowLink(false);void load();};
  void load();window.addEventListener("hashchange",changed);return()=>{active=false;clearTimeout(timer);window.removeEventListener("hashchange",changed);};
 },[reload]);
 const retry=()=>{setTimedOut(false);setError("");setReload(n=>n+1);};
 if(!receipt)return <section className="confirmation-card"><h1>Confirming your appointment...</h1><p role="status">{error||"Checking your booking securely..."}</p>{(timedOut||error)&&<button onClick={retry}>Check status</button>}</section>;
 const r="request" in receipt?receipt.request:undefined,appointment="appointment" in receipt?receipt.appointment:null;
 const closed=appointment&&["CUSTOMER_CANCELLED","WORKER_CANCELLED","NO_SHOW_VERIFIED","LEGACY_RELEASED"].includes(appointment.state),financial=receipt.financialSummary;
 const relevantRefund=receipt.refundState||financial&&(financial.refundedCents>0||financial.pendingRefundCents>0||financial.underReview);
 const heading=r?(appointment?.state==="COMPLETED"?"Appointment completed":closed?"Appointment cancelled":"Appointment confirmed"):["NOT_STARTED","PAYABLE"].includes(receipt.paymentResolution)?"Finish your booking":receipt.paymentResolution==="UNPAID"?"Payment not completed":["RECOVERY","REVIEW"].includes(receipt.paymentResolution)?"Your payment needs attention":"Checking your payment";
 return <section className="confirmation-card customer-confirmation"><h1>{heading}</h1><p className="confirmation-reference">Booking reference: <strong>{receipt.reference}</strong></p>
 {!r&&<div role="status">{receipt.paymentResolution==="VERIFYING"?<p>{timedOut?"Confirmation is taking longer than expected. Keep this page or your confirmation link, and check again. Please do not pay again.":"We are checking your payment and appointment. This page will update automatically. Please do not pay again."}</p>:receipt.paymentResolution==="UNPAID"?<p>No payment was completed. Choose another available appointment.</p>:["NOT_STARTED","PAYABLE"].includes(receipt.paymentResolution)?<p>Your appointment is held for 15 minutes. Continue payment to finish booking.</p>:receipt.paymentResolution==="REVIEW"?<p>We need more time to check this payment. Please do not pay again. Contact JobFray support with your booking reference.</p>:<p>We could not confirm this appointment. Your payment is being checked for recovery.</p>}</div>}
 {!r&&"requestId" in receipt&&receipt.canContinuePayment&&<ResumeCheckout requestId={receipt.requestId}/>}
 {!r&&receipt.paymentResolution==="NOT_STARTED"&&"canContinuePayment" in receipt&&!receipt.canContinuePayment&&receipt.bookingHref&&<Link href={receipt.bookingHref}>Return to appointment selection</Link>}
 {!r&&["VERIFYING","REVIEW","RECOVERY"].includes(receipt.paymentResolution)&&!timedOut&&<button onClick={retry}>Check payment status</button>}
 {r&&<><h2>{r.businessName}</h2><p className="confirmation-service">{r.offeringName}</p>
 {r.start&&r.end&&<p className="confirmation-when"><strong>{new Date(r.start).toLocaleDateString("en-US",{timeZone:r.timeZone,weekday:"long",month:"long",day:"numeric",year:"numeric"})}</strong><br/>{new Date(r.start).toLocaleTimeString("en-US",{timeZone:r.timeZone,hour:"numeric",minute:"2-digit"})} &#8211; {new Date(r.end).toLocaleTimeString("en-US",{timeZone:r.timeZone,hour:"numeric",minute:"2-digit",timeZoneName:"short"})}</p>}
 {(r.fulfillment==="MOBILE"?r.contact.address:r.businessAddress)&&<p>Location: {r.fulfillment==="MOBILE"?r.contact.address:r.businessAddress}</p>}
 <dl className="confirmation-prices"><div><dt>Booking fee paid</dt><dd>{money(receipt.snapshot.platformFeeCents)}</dd></div><div><dt>Service price</dt><dd>{receipt.snapshot.servicePrice?serviceCardPrice(receipt.snapshot.servicePrice):receipt.snapshot.priceLabel}</dd></div></dl>
 {receipt.snapshot.acceptedQuote&&<p>{receipt.snapshot.acceptedQuote.response.included==="LABOR_MATERIALS"?"Labor and materials included.":"Labor only; materials are not included."}</p>}
 <div className="confirmation-contact"><a href={"tel:"+r.businessPhone}>{r.businessPhone}</a><a href={"mailto:"+r.businessEmail}>{r.businessEmail}</a></div>
 {r.instructions&&<p>{r.instructions}</p>}
 <div className="actions confirmation-actions">{r.start&&!closed&&<a className="button" href="/api/calendar">Add to Calendar</a>}<button onClick={()=>window.print()}>Print Confirmation</button><button onClick={async()=>{try{await navigator.clipboard.writeText(link);setCopied("Confirmation link copied.");setShowLink(false);}catch{setShowLink(true);setCopied("Copy the confirmation link below.");}}}>Copy Confirmation Link</button></div>
 {showLink&&<label>Confirmation link<input readOnly value={link} onFocus={e=>e.currentTarget.select()}/></label>}{copied&&<p role="status">{copied}</p>}
 {!closed&&<p>Arrange any date or time changes directly with the business. JobFray charges no additional fee.</p>}
 {appointment&&<CustomerAppointmentControls requestId={r.id} appointment={appointment} onSaved={retry}/>}
 {appointment?.state==="COMPLETED"&&<BookingReview key={r.id} requestId={r.id}/>}
 </>}
 {relevantRefund&&<section className="confirmation-refund" aria-label="Booking fee refund"><h2>{receipt.refundState==="REFUNDED"?"Booking fee refunded":receipt.refundState==="FAILED"?"Refund needs attention":"Booking fee refund"}</h2>{financial&&financial.refundedCents>0&&<p>Refunded: {money(financial.refundedCents)}</p>}{financial&&financial.pendingRefundCents>0&&<p>Pending refund: {money(financial.pendingRefundCents)}</p>}{receipt.refundState==="PENDING"&&<p>Your refund is awaiting confirmation.</p>}{(receipt.refundState==="FAILED"||financial?.underReview)&&<p>Contact JobFray support for help with this payment.</p>}</section>}
 {(timedOut||error)&&<><p role="status">{error}</p><button onClick={retry}>Check status</button><a href="mailto:helpdesk@rentfray.com">Contact JobFray support</a></>}
 {!r&&"canChooseAppointment" in receipt&&receipt.canChooseAppointment&&receipt.bookingHref&&<Link href={receipt.bookingHref}>Return to appointment selection</Link>}
 <nav aria-label="Booking policies"><Link href={receipt.policyHref??"/terms"}>{receipt.policyHref?"Terms of Service":"Current Terms of Service"}</Link><Link href={(receipt.policyHref??"/terms")+"#cancellations-refunds"}>{receipt.policyHref?"Cancellation & Refund Policy":"Current Cancellation & Refund Policy"}</Link></nav></section>;
}
