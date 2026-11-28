/** Current policy for new bookings; historical receipts retain their recorded policy. */
export function PaymentDisclosures() {
  return <details id="fees" className="payment-disclosures"><summary>Requests, fees and payments</summary><div>
    <section className="fee-content" aria-labelledby="fees-heading">
      <h2 id="fees-heading">A flat $3 customer booking fee</h2>
      <p>Customers pay JobFray exactly $3 when booking an appointment, exclusive of any legally required tax that may subsequently be established. The worker&apos;s service price does not change this fee.</p>
      <p>All worker functionality is free. Quote requests are free, and accepting a quote does not itself incur a charge. The free quote workflow is temporarily unavailable; no quote-only payment can be started.</p>
      <p>Customers pay businesses directly for all service payments. JobFray collects only its own booking fee and absorbs its processing expenses. No worker subscription, commission or Stripe connection is required.</p>
      <p>The accepted service-price information, booking fee and pricing-policy version are saved at checkout. Later pricing changes do not recalculate historical transactions. Earlier transactions retain their original recorded fees and refund eligibility.</p>
      <p>Tax treatment remains subject to review. This policy does not represent the booking fee as tax-exempt or enable tax collection.</p>
    </section>
    <aside className="notice"><h2>Requests and payments are not open yet</h2><p>Public customer Checkout remains disabled during the private preview. This policy does not announce a public launch.</p></aside>
  </div></details>;
}
