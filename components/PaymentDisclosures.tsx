import Link from "next/link";
/** Current policy for new bookings; historical receipts retain their recorded policy. */
export function PaymentDisclosures() {
  return <details id="fees" className="payment-disclosures"><summary>Requests, fees and payments</summary><div>
    <section className="fee-content" aria-labelledby="fees-heading">
      <h2 id="fees-heading">A flat $3 customer booking fee</h2>
      <p>Customers pay JobFray exactly $3 when booking an appointment. The total payable to JobFray is shown before Checkout. The worker&apos;s service price does not change this fee.</p>
      <p>Quote requests are free. Accepting a quote does not itself incur a charge. No quote-only payment can be started. Customers pay businesses directly for services. JobFray collects only its booking fee and absorbs processing expenses. Workers pay no subscriptions or commissions.</p>
      <p>The accepted service-price information, booking fee, and pricing-policy version are saved at checkout. Later pricing changes do not recalculate historical transactions. Earlier transactions retain their original recorded fees and refund eligibility.</p>
      <p><Link href="/booking-fee">A small fee. A meaningful difference.</Link></p>
      <p>Licensing and insurance are self-reported, not independently verified. Verified-booking reviews come from eligible paid, completed appointments; testimonials are separate. JobFray does not guarantee workmanship, insure services, or guarantee a quote response.</p>
      <p>Customer cancellations are nonrefundable by default, subject to applicable law. Worker cancellations and administratively verified worker no-shows qualify for a refund of the recorded booking fee. Refunds remain pending until provider confirmation. <Link href="/terms">Terms, privacy and refund information</Link>.</p>
    </section>
  </div></details>;
}
