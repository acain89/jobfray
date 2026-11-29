import Link from "next/link";
import { MarketingIcon } from "@/components/MarketingIcon";
export default function PlatformLanding() {
  return <div className="marketing-page simple-home"><section className="simple-hero"><h1 className="stacked-headline"><span>Local talent.</span><span>Local customers.</span><span>One place.</span></h1><div className="purpose-statements"><p>Free websites for independent workers.</p><p>A simpler way for customers to find them.</p></div></section>
    <section className="audience-grid" aria-label="Choose your starting point">
      <article className="audience-card"><div className="entry-icon"><MarketingIcon name="pin" /><h2>Need a job done?</h2></div><p>Find local workers, compare prices, and book appointments.</p><Link className="button" href="/find">Find Local Workers <span aria-hidden="true">&#8599;</span></Link></article>
      <article className="audience-card"><div className="entry-icon"><MarketingIcon name="window" /><h2>Have a skill to offer?</h2></div><p>Create your own professional website. Completely free.</p><Link className="button" href="/for-businesses">Get Your Free Website <span aria-hidden="true">&#8599;</span></Link></article>
    </section>
  </div>;
}
