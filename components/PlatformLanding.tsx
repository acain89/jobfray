import Link from "next/link";
import { MarketingIcon } from "@/components/MarketingIcon";
import { MARKETPLACE_MESSAGE } from "@/lib/public-copy";
export default function PlatformLanding() {
  return <div className="marketing-page simple-home"><section className="simple-hero"><h1>What you do<br />deserves a <em>place.</em></h1><p className="lede">{MARKETPLACE_MESSAGE}</p></section>
    <section className="audience-grid" aria-label="Choose your starting point">
      <article className="audience-card"><div className="entry-icon"><MarketingIcon name="pin" /></div><h2>Find Local Workers</h2><p>Find independent workers in your area. Compare services, request a free quote or choose an appointment.</p><Link className="button" href="/find">Find Local Workers <span aria-hidden="true">&#8599;</span></Link><p className="audience-statement">No customer account required.</p></article>
      <article className="audience-card"><div className="entry-icon"><MarketingIcon name="window" /></div><h2>Get Your Free Website</h2><p>Give your services a professional home. Set your service area and schedule, and receive local bookings.</p><Link className="button" href="/for-businesses">Get Your Free Website <span aria-hidden="true">&#8599;</span></Link><p className="audience-statement">No card required. It&apos;s free.</p></article>
    </section>
  </div>;
}
