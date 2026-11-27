import Link from "next/link";
import { pageMetadata } from "@/lib/site";
import { MarketingIcon } from "@/components/MarketingIcon";
export const metadata = pageMetadata("A professional home for what you do", "Create a professional business website or discover talented people and small businesses near you.", "/");
export default function HomePage() {
  return <div className="marketing-page simple-home"><section className="simple-hero"><h1>What you do<br />deserves a <em>place.</em></h1><p className="lede">Turn your trade, craft or side hustle into a professional website. Or discover talented people and small businesses near you.</p></section>
    <section className="audience-grid" aria-label="Choose your starting point">
      <article className="audience-card"><div className="entry-icon"><MarketingIcon name="window" /></div><h2>Create your website</h2><p>Start a business, get your existing business online or reach more customers. Give what you do a professional home.</p><Link className="button" href="/for-businesses">Build my website <span aria-hidden="true">&#8599;</span></Link><p className="audience-statement">No card required. It&apos;s free.</p></article>
      <article className="audience-card"><div className="entry-icon"><MarketingIcon name="pin" /></div><h2>Discover businesses</h2><p>Find local businesses, explore what they offer and find the right person for what you need.</p><Link className="button" href="/find">Find a business <span aria-hidden="true">&#8599;</span></Link><p className="audience-statement">Discover. Connect. Book.</p></article>
    </section>
  </div>;
}
