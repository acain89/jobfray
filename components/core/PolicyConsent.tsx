import Link from "next/link";
import {BOOKING_POLICY_HREF} from "@/lib/policies/booking-consent";
export function PolicyConsent({checked,onChange,disabled=false}:{checked:boolean;onChange:(value:boolean)=>void;disabled?:boolean}){
 return <label className="check"><input type="checkbox" required checked={checked} disabled={disabled} onChange={event=>onChange(event.target.checked)}/><span>I agree to JobFray&apos;s <Link href={BOOKING_POLICY_HREF} target="_blank" rel="noopener noreferrer">Terms of Service</Link> and <Link href={BOOKING_POLICY_HREF+"#cancellations-refunds"} target="_blank" rel="noopener noreferrer">Cancellation &amp; Refund Policy</Link>.</span></label>;
}
