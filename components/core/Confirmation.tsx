"use client";
import { BookingReview } from "./BookingReview";
import { useEffect, useState } from "react";
import { ResumeCheckout } from "./ResumeCheckout";
import { CustomerAppointmentControls } from "./AppointmentControls";
import { QuoteTerms } from "./QuoteTerms";
import Link from "next/link";
import { disclosureForPolicy } from "@/lib/core/model";
import type { BookingService } from "@/lib/core/booking";
import { api, query, money } from "./api";
type Receipt = Awaited<ReturnType<BookingService["confirmation"]>>;
export function Confirmation() {
    const [receipt, setReceipt] = useState<Receipt | null>(null), [error, setError] = useState(""), [link, setLink] = useState(""), [copied, setCopied] = useState("");
    useEffect(()=>{let active=true,generation=0;const load=()=>{const ticket=++generation,token=new URLSearchParams(location.hash.slice(1)).get("access");void(async()=>{if(token){await api("confirmation-open",{token});if(active&&ticket===generation&&new URLSearchParams(location.hash.slice(1)).get("access")===token)history.replaceState(null,"",location.pathname);}const value=await query<Receipt>("confirmation");if(active&&ticket===generation){setError("");setReceipt(value);setLink(location.origin+"/confirmation#access="+encodeURIComponent(value.accessToken));}})().catch(e=>{if(active&&ticket===generation)setError((e as Error).message);});};const changed=()=>{setReceipt(null);setError("");load();};load();window.addEventListener("hashchange",changed);return()=>{active=false;window.removeEventListener("hashchange",changed);};},[]);
    if (!receipt)
        return <section><h1>Your confirmation</h1>{error ? <p role="alert">{error}</p> : <p>Opening protected confirmation...</p>}</section>;
    const r = "request" in receipt ? receipt.request : undefined;
    const appointment="appointment" in receipt?receipt.appointment:null;
    const appointmentHeading=appointment?.state==="COMPLETED"?"Appointment completed":appointment?.state==="NO_SHOW_REPORTED"?"No-show review pending":appointment?.state==="NO_SHOW_VERIFIED"?"Worker no-show verified":appointment&&["CUSTOMER_CANCELLED","WORKER_CANCELLED","LEGACY_RELEASED"].includes(appointment.state)?"Appointment cancelled / closed":null;
    return <section className="confirmation-card"><p className="eyebrow">JobFray / protected confirmation</p><h1>{receipt.refundState === "REFUNDED" ? "Platform fee refund completed" : receipt.refundState === "FAILED" ? "Refund needs attention" : receipt.refundState === "PENDING" ? "Platform fee refund pending" : appointmentHeading??(r ? "Your request is confirmed" : receipt.status === "REFUND_REQUIRED" ? "Payment needs remediation" : "Request not confirmed")}</h1><p className="confirmation-reference">{receipt.reference}</p><span className="pill">{receipt.refundState ?? receipt.status}</span>{receipt.refundState && <p>{receipt.refundState === "REFUNDED" ? "The affected platform fee was refunded. Original booking and payment history remain preserved." : receipt.refundState === "FAILED" ? "Refund processing needs operator attention. A completed refund has not been verified." : "The affected platform fee is awaiting a verified refund. This is not confirmation of refund completion."}</p>}
    {r&&appointment?.state==="COMPLETED"&&<BookingReview key={r.id} requestId={r.id}/>}
    {r ? <><h2>{r.offeringName}</h2><p>Booking fee payment: {receipt.refundState??r.payment}</p><p>{r.businessName} / {r.mode} / {r.fulfillment}</p>{r.start && r.end && <p>{new Date(r.start).toLocaleString("en-US", { timeZone: r.timeZone })} to {new Date(r.end).toLocaleString("en-US", { timeZone: r.timeZone })} / {r.timeZone}</p>}<p>{r.contact.name} / {r.contact.phone}</p>{r.contact.email&&<p>{r.contact.email}</p>}{receipt.snapshot.acceptedQuote&&<QuoteTerms response={receipt.snapshot.acceptedQuote.response}/>}{r.contact.address && <p>{r.contact.address}</p>}{r.businessAddress && <p>Business location: {r.businessAddress}</p>}<p>{r.instructions}</p>{"appointment" in receipt&&receipt.appointment&&<CustomerAppointmentControls requestId={r.id} appointment={receipt.appointment} onSaved={()=>void query<Receipt>("confirmation").then(setReceipt).catch(e=>setError((e as Error).message))}/>}<p>Quantity: {receipt.snapshot.quantity} / Party size: {receipt.snapshot.partySize}{receipt.snapshot.durationUnits ? ` / ${receipt.snapshot.durationUnits} ${receipt.snapshot.durationUnit}` : ""}</p><p>Underlying subtotal: <strong>{money(receipt.snapshot.underlyingSubtotalCents)}</strong></p><p>{receipt.snapshot.priceLabel}</p><p>Separate JF platform fee: <strong>{money(receipt.snapshot.platformFeeCents)}</strong></p><div className="notice"><h2>Contact the business directly</h2><p><a href={"tel:" + r.businessPhone}>{r.businessPhone}</a> / <a href={"mailto:" + r.businessEmail}>{r.businessEmail}</a></p><p>Contact the business for cancellations or rescheduling. Your confirmation and financial history remain preserved.</p></div><div className="actions">{r.start && <a className="button" href="/api/calendar">Add to calendar</a>}<button onClick={() => window.print()}>Print confirmation</button><button onClick={async () => { try {
        await navigator.clipboard.writeText(link);
        setCopied("Protected link copied.");
    }
    catch {
        setCopied("Select and copy the protected link below.");
    } }}>Copy confirmation link</button></div><p>Save this confirmation or copy its protected link to reopen it. A protected confirmation email is queued when an email address is supplied. Keep your link private.</p><details><summary>Protected confirmation link</summary><label>Save this private link<input readOnly value={link} onFocus={e => e.currentTarget.select()}/></label></details><p role="status">{copied}</p></> : <p>{receipt.refundState === "REFUNDED" ? "The unfulfilled request was refunded; this is not a booking confirmation." : receipt.status === "REFUND_REQUIRED" ? "JF could not fulfill this request; this is not a booking confirmation." : "A browser redirect is not proof of payment. Confirmation appears only after verified payment and successful allocation."}</p>}
    {!r&&receipt.status==="PENDING_PAYMENT"&&<ResumeCheckout requestId={receipt.snapshot.requestId}/>}
    {!r&&"bookingHref" in receipt&&receipt.bookingHref&&<Link href={receipt.bookingHref}>Return to appointment selection</Link>}
    <p>{disclosureForPolicy(receipt.snapshot.pricingPolicyVersion,receipt.snapshot.policyDisclosureVersion)}</p><Link href="/terms">Terms and privacy information</Link>
  </section>;
}
