import { BOOKING_FEE_COPY, CUSTOMER_COPY } from "@/lib/public-copy";
export function CustomerMarketing() {
  return <div className="stack">{CUSTOMER_COPY.paragraphs.map(p=><p key={p}>{p}</p>)}<ul className="public-benefits">{CUSTOMER_COPY.benefits.map(p=><li key={p}>{p}</li>)}</ul><p><strong>{CUSTOMER_COPY.closing}</strong></p><p>No customer account or mandatory email or SMS verification. Searching and quote requests are free. Customers pay $3 to book an appointment and pay the worker directly for services.</p><p>A quote request does not guarantee a response. Appointments are confirmed only after verified booking-fee payment.</p></div>;
}
export function BookingFeeExplanation() {
  return <div className="stack">{BOOKING_FEE_COPY.paragraphs.map(p=><p key={p}>{p}</p>)}</div>;
}
