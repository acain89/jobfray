"use client";
import {PolicyConsent} from "./PolicyConsent";
import {bookingAcceptance} from "@/lib/policies/booking-consent";
import {ServiceAddressFields} from "./ServiceAddressFields";
import {customerServiceAddress,serviceAddressFields} from "@/lib/domain/customer-address";
import { NumericInput } from "@/components/core/NumericInput";
import { BookingFeeHelp } from "@/components/BookingFeeHelp";
import { BotCheck } from "./BotCheck";

import { servicePriceLabel } from "@/lib/domain/service-catalog";
import { QUOTE_UNAVAILABLE } from "@/lib/domain/fee-policy";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { SiteData } from "./SiteView";
import type { PublicConfiguration } from "@/lib/core/public-geography";
import type { Selection } from "@/lib/core/model";
import type { CustomerSnapshot } from "@/lib/core/customer-snapshot";
import type { CheckoutResult } from "@/lib/core/booking";
import { query, api, imageUpload, money } from "./api";
interface Slot {
    remaining?:number;
    capacity?:number;
    startLocal: string;
    endLocal: string;
    ambiguity: "EARLIER" | "LATER";
    endAmbiguity: "EARLIER" | "LATER";
    label: string;
}
export function RequestForm({ site, offeringId, initialMode, sandbox, enabled = false, today, lastDate, websiteHref,initialDate,initialStart,initialAmbiguity,initialFulfillment }: {
    initialDate?:string;initialStart?:string;initialAmbiguity?:string;initialFulfillment?:"MOBILE"|"STOREFRONT";
    websiteHref: string;
    site: SiteData;
    offeringId: string;
    initialMode: string;
    sandbox: boolean;
    enabled?: boolean;
    today: string;
    lastDate: string;
}) {
    const [policyAccepted,setPolicyAccepted]=useState(false);
    const [botToken,setBotToken]=useState(""),[botReset,setBotReset]=useState(0);
    const router = useRouter();
    const offering = site.offerings.find(o => o.id === offeringId)!, [mode, setMode] = useState(initialMode), config = offering.configurations.find(c => c.mode === mode) ?? offering.configurations[0]!, [fulfillment, setFulfillment] = useState(initialFulfillment&&config.fulfillments.includes(initialFulfillment)?initialFulfillment:config.fulfillments.length===1?config.fulfillments[0]!:"" as ""|"MOBILE"|"STOREFRONT"), [phone, setPhone] = useState(""), [photos, setPhotos] = useState<string[]>([]), [error, setError] = useState(""), [message, setMessage] = useState(""), [date, setDate] = useState(initialDate??today), [slots, setSlots] = useState<Slot[]>([]), [slot, setSlot] = useState(""), [result, setResult] = useState<{
        snapshot: Awaited<ReturnType<import("@/lib/core/booking").BookingService["preview"]>>;
    } | null>(null), [busy, setBusy] = useState(false), [key] = useState(() => crypto.randomUUID());
    const [phoneModal, setPhoneModal] = useState(false), [capability, setCapability] = useState("");
    const phoneInput = useRef<HTMLInputElement>(null), dialog = useRef<HTMLDialogElement>(null), yesButton = useRef<HTMLButtonElement>(null), noButton=useRef<HTMLButtonElement>(null), pending = useRef<Selection | null>(null), capabilityPromise = useRef<Promise<string> | null>(null);
    const ensureCapability = async () => { if (capability)
        return capability; capabilityPromise.current ??= api<{
        capability: string;
    }>("request-capability", { businessId: site.id }).then(v => { setCapability(v.capability); return v.capability; }).catch(error => { capabilityPromise.current = null; throw error; }); return capabilityPromise.current; };
    useEffect(() => { if (phoneModal) {
        dialog.current?.showModal();
        dialog.current?.querySelector<HTMLInputElement>('input[type="checkbox"]')?.focus();
    }
    else
        dialog.current?.close(); }, [phoneModal]);
    const editPhone = () => {dialog.current?.close();setPhoneModal(false);phoneInput.current?.focus();};
    const [partySize, setPartySize] = useState(config.mode === "RESERVATION" ? config.minimumParty : 1);
    useEffect(()=>{if(config.mode!=="SERVICE"||!fulfillment)return;let live=true;void query<{slots:Slot[]}>("slots",{businessId:site.id,offeringId:offering.id,mode:config.mode,fulfillment,date,partySize:String(partySize)}).then(v=>{if(live){setSlots(v.slots);const index=v.slots.findIndex(s=>s.startLocal===initialStart&&s.ambiguity===initialAmbiguity);setSlot(index<0?"":String(index));}}).catch(e=>{if(live)setError((e as Error).message);});return()=>{live=false;};},[config,site.id,offering.id,date,partySize,initialStart,initialAmbiguity,fulfillment]);
    const endBoundary = new Date(Date.parse(lastDate + "T12:00Z") + 86400000).toISOString().slice(0, 10) + "T00:00";
    const ranged = config.mode === "RENTAL" || config.mode === "RESERVATION" && config.interval === "MULTIDAY";
    const running = useRef(false);
    const run = async (fn: () => Promise<void>) => {
        if (running.current)
            return;
        running.current = true;
        setError("");
        setMessage("");
        setBusy(true);
        try {
            await fn();
        }
        catch (e) {
            setError((e as Error).message);setResult(null);
        }
        finally {
            running.current = false;
            setBusy(false);
        }
    };
    return <section className="request-form"><Link href={websiteHref}>Back to {site.name}</Link><p className="eyebrow">{site.name} / {site.city}</p><h1>{offering.name}</h1><p>{offering.description}</p>
    {sandbox && <div className="sandbox-banner">Local mock workflow. No money is collected. Use synthetic contact details only.</div>}
    <form className="card stack" onChange={() => setResult(null)} onSubmit={e => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            void run(async () => {
                if (!sandbox && !enabled)
                    throw new Error("Booking is unavailable.");
                const chosen = slots[Number(slot)], input: Selection = { businessId: site.id, offeringId: offering.id, mode: config.mode, fulfillment:fulfillment as "MOBILE"|"STOREFRONT", quantity: config.mode === "RENTAL" ? Number(f.get("quantity")) : 1, partySize: config.mode === "RESERVATION" ? Number(f.get("party")) : 1, startLocal: config.mode === "QUOTE" ? "" : ranged ? String(f.get("start")) : chosen?.startLocal ?? "", endLocal: config.mode === "QUOTE" ? "" : ranged ? String(f.get("end")) : chosen?.endLocal ?? "", ambiguity: ranged ? String(f.get("ambiguity")) as Selection["ambiguity"] : chosen?.ambiguity ?? "REJECT", endAmbiguity: ranged ? String(f.get("endAmbiguity")) as Selection["ambiguity"] : chosen?.endAmbiguity ?? "REJECT", contact: { name: String(f.get("name")), email:String(f.get("email")), phone, address: fulfillment === "MOBILE" ? config.mode==="SERVICE"?customerServiceAddress(serviceAddressFields(f)):String(f.get("address")) : "", notes: String(f.get("notes") ?? "") }, photos };
                pending.current = input;
                setResult(await api("review", { selection: input }));
            });
        }}>
      <fieldset className="stack request-fields" disabled={busy}>
      <div className="form-grid"><label>Request type<select value={config.mode} disabled={busy} onChange={e => { setMode(e.target.value); setPhotos([]); setResult(null); pending.current = null; setPhoneModal(false); const next = offering.configurations.find(c => c.mode === e.target.value)!; setPartySize(next.mode === "RESERVATION" ? next.minimumParty : 1); setSlots([]); setSlot(""); setFulfillment(offering.configurations.find(c => c.mode === e.target.value)!.fulfillments[0]!); }}>{offering.configurations.map(c => <option value={c.mode} key={c.mode}>{c.mode}</option>)}</select></label>{config.fulfillments.length>1&&<label>Fulfillment<select required value={fulfillment} disabled={busy} onChange={e => { setFulfillment(e.target.value as "MOBILE" | "STOREFRONT"); setSlots([]); setSlot(""); }}><option value="" disabled>Choose Mobile or Storefront</option>{config.fulfillments.map(v => <option value={v} key={v}>{v === "MOBILE" ? config.mode === "RENTAL" ? "Business delivery" : "At your location" : config.mode === "RENTAL" ? "Customer pickup" : "At the business"}</option>)}</select></label>}</div>
      <p>{priceDescription(config)} A separate customer-paid JF platform fee is shown before payment.</p>
      {config.mode === "RENTAL" && <label>Quantity<NumericInput name="quantity"  min={1} max={10000} defaultValue={1} required/></label>}
      {config.mode === "RESERVATION" && <label>Party size<NumericInput name="party" type="number" min={config.minimumParty} max={config.maximumParty} value={partySize} onChange={e => { setPartySize(Number(e.target.value)); setSlots([]); setSlot(""); }} required/></label>}
        {fulfillment === "MOBILE" && (config.mode==="SERVICE"?<><ServiceAddressFields/><small>Exact eligibility is verified before checkout. Your address is not public.</small></>:<label>{config.mode === "RENTAL" ? "Delivery" : "Service"} address<input name="address" autoComplete="street-address" maxLength={250} placeholder="200 Customer Lane, Austin, TX 78701" required/><small>Exact eligibility is verified before checkout. Your address is not public.</small></label>)}
      {config.mode !== "QUOTE" && <fieldset><legend>Choose dates and times / {site.timeZone}</legend>
        {ranged ? <><div className="form-grid"><label>Start<input name="start" type="datetime-local" min={today + "T00:00"} max={lastDate + "T23:59"} required/></label><label>End<input name="end" type="datetime-local" min={today + "T00:00"} max={endBoundary} required/></label></div><label>Start-time daylight-saving occurrence<select name="ambiguity" defaultValue="REJECT"><option value="REJECT">Ask me to choose if ambiguous</option><option value="EARLIER">Earlier occurrence</option><option value="LATER">Later occurrence</option></select></label><label>End-time daylight-saving occurrence<select name="endAmbiguity" defaultValue="REJECT"><option value="REJECT">Ask me to choose if ambiguous</option><option value="EARLIER">Earlier occurrence</option><option value="LATER">Later occurrence</option></select></label>{config.mode === "RENTAL" && <p>Hourly rentals use whole elapsed hours. Daily rentals use whole business-local calendar days and return at the same local clock time. Pickup and return must fit operating windows; overnight occupancy does not require the business to stay open.</p>}</> : <><div className="form-grid"><label>Date<input type="date" min={today} max={lastDate} value={date} onChange={e => { setDate(e.target.value); setSlots([]); setSlot(""); }}/></label><button type="button" disabled={busy} onClick={() => void run(async () => {
                    if(!fulfillment)throw new Error("Choose Mobile or Storefront first.");
                    const v=await query<{slots:Slot[]}>("slots",{businessId:site.id,offeringId:offering.id,mode:config.mode,fulfillment,date,partySize:String(partySize)});
                    setSlots(v.slots);
                    const index=(v.slots as Slot[]).findIndex(s=>s.startLocal===initialStart&&s.ambiguity===initialAmbiguity);setSlot(index<0?"":String(index));
                    setMessage(v.slots.length ? "Choose an available appointment." : "No available appointments on this date.");
                })}>Find available times</button></div><label>Available appointment<select value={slot} onChange={e => setSlot(e.target.value)} required><option value="">Choose a time</option>{slots.map((v, i) => <option value={i} key={v.startLocal + v.ambiguity}>{v.label}{v.capacity&&v.capacity>1?` / ${v.remaining} available`:""}</option>)}</select></label></>}
      </fieldset>}
      <fieldset><legend>Your contact details / no account needed</legend><label>Name<input name="name" autoComplete="name" maxLength={100} required/></label><label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required/><small>Private until confirmed payment. We send your protected confirmation here.</small></label><label>Phone (international format)<input type="tel" value={phone} autoComplete="tel" placeholder="+15125550124" ref={phoneInput} onChange={e => { setPhone(e.target.value); setResult(null); setPhoneModal(false); }} required/></label>

      </fieldset>
      <label>{config.mode === "QUOTE" ? "Job description (200 characters maximum)" : "Notes (optional)"}<textarea name="notes" maxLength={config.mode === "QUOTE" ? 200 : 1000} required={config.mode === "QUOTE"} rows={3}/></label>
      {config.mode === "QUOTE" && <><label>Job photos: 1 required, maximum 3<input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={busy} onChange={e => void run(async () => {
                const added: string[] = [];
                for (const file of Array.from(e.target.files ?? []).slice(0, 3 - photos.length))
                    added.push(await imageUpload(file, site.id, "QUOTE", await ensureCapability()));
                setPhotos(v => [...v, ...added]);
            })}/><small>Up to 5 MB per image; private, validated and metadata-stripped.</small></label><div className="pills">{photos.map((id, i) => <button type="button" key={id} onClick={() => setPhotos(v => v.filter(x => x !== id))}>Photo {i + 1} / remove</button>)}</div></>}
      {(sandbox||enabled)&&<aside className="notice"><h2>Before you continue</h2><p>The $3 JobFray booking fee is separate from the worker&apos;s service price. Customer cancellations are nonrefundable, subject to applicable law. Worker cancellations and verified worker no-shows qualify for a refund, pending payment-provider confirmation.</p><Link href="/terms">Read the Terms and privacy information</Link></aside>}
      {(sandbox||enabled)&&config.mode!=="QUOTE"&&config.price.kind!=="QUOTE_REQUIRED"&&<BotCheck onToken={setBotToken} reset={botReset}/>}
      {!result && (sandbox||enabled) && <button className="button" disabled={busy || (config.mode === "QUOTE" || config.price.kind === "QUOTE_REQUIRED") || !sandbox && !enabled}>{busy ? "Checking availability..." : "Review request and separate JF fee"}</button>}
      </fieldset>
    </form>
    {result && <section className="card stack" aria-labelledby="review-heading"><h2 id="review-heading">Review your request</h2><p>Service subtotal (estimates shown separately): <strong>{money(result.snapshot.underlyingSubtotalCents)}</strong></p><p>{result.snapshot.priceLabel}</p><p>Quantity: {result.snapshot.quantity} / Party: {result.snapshot.partySize}{result.snapshot.durationUnits ? ` / Duration: ${result.snapshot.durationUnits} ${result.snapshot.durationUnit}` : ""}</p><p>Separate JobFray booking fee: <strong>{money(result.snapshot.platformFeeCents)}</strong></p><p>Total payable to JobFray now: <strong>{money(result.snapshot.platformFeeCents)}</strong>. The worker&apos;s service price is paid separately.</p><p><BookingFeeHelp/></p><p>No underlying business payment is collected by JF. Your 15-minute checkout begins only after you confirm your phone number.</p><button className="button" disabled={busy || config.mode === "QUOTE" || !sandbox&&(!enabled||!botToken)} onClick={() => {setPolicyAccepted(false);setPhoneModal(true);}}>Pay Now</button></section>}

    <dialog ref={dialog} className="phone-confirmation" onKeyDown={e=>{if(e.key!=="Tab")return;const elements=dialog.current?.querySelectorAll<HTMLElement>('input:not(:disabled),a[href],button:not(:disabled)');const first=elements?.[0],last=elements?.[elements.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}} aria-labelledby="phone-confirm-title" aria-describedby="phone-confirm-description" onCancel={() => setPhoneModal(false)} onClick={e => { if (e.target === e.currentTarget)
        setPhoneModal(false); }}>
      <h2 id="phone-confirm-title">Confirm your phone number</h2>
      <p id="phone-confirm-description">The business will use this number to contact you.</p>
      <p className="confirmed-phone"><strong>{formatPhone(result?.snapshot.customerPhone ?? "")}</strong></p>
      <p>Is this number correct?</p>
      <PolicyConsent checked={policyAccepted} onChange={setPolicyAccepted} disabled={busy}/><div className="stack"><button ref={yesButton} type="button" className="phone-confirm-yes" disabled={busy||!policyAccepted} onClick={() => {
            setPhoneModal(false);
            void run(async () => {
                if(!policyAccepted)throw new Error("Agree to the Terms of Service and Cancellation & Refund Policy to continue.");
                if (!pending.current || !result)
                    throw new Error("Review your current request first");
                const proof=botToken;setBotToken("");setBotReset(v=>v+1);
                const checkout = await api<Omit<CheckoutResult,"snapshot">&{snapshot:CustomerSnapshot}>("checkout", { turnstileToken:sandbox?"local-pass:"+crypto.randomUUID():proof, selection: pending.current, policyAcceptance:bookingAcceptance(), capability: await ensureCapability(), confirmedPhone: result.snapshot.customerPhone,review:result.snapshot, idempotencyKey: key });
                if(checkout.status!=="PENDING_PAYMENT"){router.push("/confirmation");return;}
                if (sandbox) {
                    await api("mock-pay", { requestId: checkout.requestId });
                    router.push("/confirmation");
                }
                else {
                    const payment = await api<{
                        checkoutUrl: string;
                    }>("payment-start", { requestId: checkout.requestId });
                    const url = new URL(payment.checkoutUrl);
                    if (url.protocol !== "https:" || url.hostname !== "checkout.stripe.com")
                        throw new Error("Invalid checkout destination");
                    window.location.assign(url.href);
                }
            });
        }}>Yes — Continue to Payment</button><button type="button" ref={noButton} className="phone-confirm-no" onClick={editPhone}>No — Edit Phone Number</button></div>
    </dialog>
    {(config.mode === "QUOTE" || config.price.kind === "QUOTE_REQUIRED") && <p role="status">{QUOTE_UNAVAILABLE}</p>}{error && <p role="alert" className="error-text">{error}</p>}{(error.includes("existing payment")||error.includes("hold expired"))&&<Link href="/confirmation">Open the existing protected payment attempt</Link>}{message && <p role="status">{message}</p>}
  </section>;
}
function priceDescription(c: PublicConfiguration) {
    if (c.price.kind === "ESTIMATED" || c.price.kind === "QUOTE_REQUIRED") return servicePriceLabel(c.price);
    if (c.mode === "QUOTE")
        return "Quote-only payments are unavailable. Use the free quote form.";
    if (c.price.kind === "VARIABLE")
        return "Underlying price is genuinely variable and arranged directly with the business; the appointment booking fee is $3.";
    return `${c.price.kind === "STARTING" ? "Advertised minimum, not a guaranteed final price: " : "Underlying price: "}${money(c.price.cents)}${c.price.kind === "HOURLY" ? " per whole hour" : c.price.kind === "DAILY" ? " per whole local day" : c.price.kind === "PER_PERSON" ? " per person" : c.price.kind === "PER_NIGHT" ? " per calendar night" : ""}.`;
}
function formatPhone(value: string) { return /^\+1\d{10}$/.test(value) ? "+1 (" + value.slice(2, 5) + ") " + value.slice(5, 8) + "-" + value.slice(8) : value; }
