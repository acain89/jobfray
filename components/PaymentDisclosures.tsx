/** Existing fee disclosures, relocated without changing amounts or payment policy. */
export function PaymentDisclosures() {
  return <details id="fees" className="payment-disclosures"><summary>Requests, fees and payments</summary><div>
    <p>Rentals, services, quotes and reservations share one business platform. Businesses can offer any combination, with mobile, storefront or both where applicable.</p>
    <section className="fee-content" aria-labelledby="fees-heading">
      <h2 id="fees-heading">Customer-paid JobFray platform fees</h2>
      <p>The fee is based on the underlying offering subtotal, including selected quantity and rental duration where applicable.</p>
      <div className="table-scroll"><table>
        <caption>Platform fee for one request</caption>
        <thead><tr><th scope="col">Underlying subtotal</th><th scope="col">JobFray fee</th></tr></thead>
        <tbody>
          <tr><th scope="row">$0.00 to $30.00</th><td>$2</td></tr>
          <tr><th scope="row">$30.01 to $75.00</th><td>$3</td></tr>
          <tr><th scope="row">$75.01 to $150.99</th><td>$4</td></tr>
          <tr><th scope="row">$151.00 and above</th><td>$5</td></tr>
          <tr><th scope="row">Quote request or genuinely unknown offering price</th><td>$3</td></tr>
        </tbody>
      </table></div>
      <p>Quote requests cost $3 regardless of an indicative offering price. A known zero price uses the $2 tier.</p>
      <p>Customers pay businesses directly for the underlying service, rental or reservation. JobFray collects only its own platform fee and pays its own Stripe processing costs.</p>
      <p>The accepted subtotal, fee and pricing-policy version are saved at checkout. Later pricing changes do not recalculate historical transactions.</p>
    </section>
    <aside className="notice"><h2>Requests and payments are not open yet</h2>
      <p>Public customer Checkout remains disabled during the private preview. The disclosures above describe the existing payment model; they do not announce a public launch.</p>
    </aside>
  </div></details>;
}
