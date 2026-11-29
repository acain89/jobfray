import { MarketingIcon } from "@/components/MarketingIcon";
import { BOOKING_FEE_COPY } from "@/lib/public-copy";
export function CustomerMarketing() {
  return <section className="customer-guide" aria-labelledby="customer-guide-heading"><h2 id="customer-guide-heading">Need a job done? Find someone on JobFray.</h2><div className="customer-guide-grid"><div><MarketingIcon name="pin"/><h3>It&apos;s free to browse.</h3><p>Compare services and prices.</p></div><div><MarketingIcon name="tag"/><h3>It&apos;s free to request a quote.</h3><p>No appointment necessary.</p></div><div><MarketingIcon name="clock"/><h3>Ready to book?</h3><p>Choose an available time directly from their calendar. Just a $3 booking fee.</p></div></div><p className="guide-closing">That&apos;s it.</p></section>;
}
export function BookingFeeExplanation() {
  return <div className="stack">{BOOKING_FEE_COPY.paragraphs.map(p=><p key={p}>{p}</p>)}</div>;
}
