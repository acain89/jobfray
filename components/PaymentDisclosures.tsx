import Link from "next/link";
/** Current policy for new bookings; historical receipts retain their recorded policy. */
export function PaymentDisclosures() {
  return <details id="fees" className="payment-disclosures"><summary>Requests, fees and payments</summary><div>
    <section className="fee-content" aria-labelledby="fees-heading">
      <h2 id="fees-heading">A flat $3 customer booking fee</h2>
      <p>Customers pay JobFray exactly $3 when booking an appointment, exclusive of any legally required tax that may subsequently be established. The worker&apos;s service price does not change this fee.</p>
      <p>All worker functionality is free. Quote requests are free, and accepting a quote does not itself incur a charge. Workers respond through structured quotes. No quote-only payment can be started.</p>
      <p>Customers pay businesses directly for all service payments. JobFray collects only its own booking fee and absorbs its processing expenses. No worker subscriptions or commissions. No worker payment information is required.</p>
      <p>The accepted service-price information, booking fee and pricing-policy version are saved at checkout. Later pricing changes do not recalculate historical transactions. Earlier transactions retain their original recorded fees and refund eligibility.</p>
      <p>Tax treatment remains subject to review. This policy does not represent the booking fee as tax-exempt or enable tax collection.</p>
      <p><Link href="/booking-fee">A small fee. A meaningful difference.</Link></p>
      <p>Licensing and insurance declarations are self-reported, not independently verified. Verified-booking reviews come from eligible paid, completed appointments; worker-provided testimonials are separate. JobFray does not guarantee workmanship or insure service performance. Quote requests do not guarantee a response.</p>
      <p>Customer cancellations are nonrefundable by default, subject to applicable law. Worker cancellations and administratively verified worker no-shows qualify for a refund of the recorded booking fee. Refunds remain pending until provider confirmation. <Link href="/terms">Draft Terms and refund information</Link>.</p>
    </section>
    <aside className="notice"><h2>Private preview</h2><p>Public customer Checkout remains disabled during the private preview. This policy does not announce a public launch.</p></aside>
  </div></details>;
}
