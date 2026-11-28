import Link from "next/link";
import { businessEntries, registrationHref } from "@/lib/marketing";
import { MarketingIcon } from "./MarketingIcon";
export function WebsitePricing() {
  return <section className="website-pricing" aria-labelledby="website-pricing-heading">
    <h2 id="website-pricing-heading">Simple, transparent pricing.</h2><p>Everything you need to get your business online.</p>
    <ul className="pricing-panels">{["Website creation", "Monthly subscription", "Setup fees", "Marketplace listing"].map(label => <li key={label}><strong>$0</strong><span>{label}</span></li>)}</ul>
    <p className="pricing-promise">No card required. It&apos;s free.</p>
    <p className="pricing-disclosure">Website and listing prices only. <Link href="/find#fees">Customers pay $3 to book; quote requests are free</Link>.</p>
  </section>;
}
export function BusinessEntryCards() {
  return <div className="entry-grid starting-points">{businessEntries.map(entry => <Link className="entry-card" href={registrationHref(entry.context)} key={entry.context}>
    <span className="entry-icon"><MarketingIcon name={entry.icon} /></span><h3>{entry.title}</h3>
    {entry.short && <p>{entry.short}</p>}<p>{entry.description}</p><span className="entry-link">Get started <span aria-hidden="true">&#8599;</span></span>
  </Link>)}</div>;
}
