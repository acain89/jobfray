import { pageMetadata } from "@/lib/site";
import { BusinessEntryCards, WebsitePricing } from "@/components/BusinessExperience";
export const metadata = pageMetadata("Let's get your business online", "A free professional website for new, small and established businesses.", "/for-businesses");
export default function BusinessPage() {
  return <div className="marketing-page creation-entry"><section className="simple-hero"><h1>Let&apos;s get your business online.</h1><p className="lede">Whether you&apos;re just getting started or you&apos;ve been doing this for years, there&apos;s a place for you here.</p></section><WebsitePricing /><section className="starting-section" aria-labelledby="starting-heading"><h2 id="starting-heading">Where are you starting from?</h2><BusinessEntryCards /></section></div>;
}
