import Link from "next/link";
import { pageMetadata } from "@/lib/site";
import { WORKER_COPY } from "@/lib/public-copy";
import { BusinessEntryCards, WebsitePricing } from "@/components/BusinessExperience";
export const metadata = pageMetadata("Your free service business website", "Free professional websites for independent local workers. Advertise services, set availability and receive bookings. No subscriptions or commissions.", "/for-businesses");
export default function BusinessPage() {
  return <div className="marketing-page creation-entry"><section className="simple-hero"><h1>{WORKER_COPY.heading}</h1>{WORKER_COPY.paragraphs.map(p=><p className="lede" key={p}>{p}</p>)}</section>
    <section className="worker-benefits stack" aria-label="Your free worker website"><ul className="public-benefits">{WORKER_COPY.benefits.map(p=><li key={p}>{p}</li>)}</ul><p>{WORKER_COPY.promise}</p><p><strong>{WORKER_COPY.closing}</strong></p><Link className="button" href="/register?entry=start">Create Your Free Website</Link><p>Your personalized businessname.jobfray.com address is included, with no domain registration or renewal expenses. No worker payment information is required. There are no paid business tiers.</p><p>Customers request quotes for free. Confirmed appointments follow verified payment of the customer&apos;s $3 booking fee. You perform the service and collect your own service payments.</p><p>Made for mobile mechanics, pressure washers, handymen, landscapers, mobile detailers, welders, tree service providers and independent repair professionals.</p><p>Plan for about 15 minutes to set up your website. This is an estimate; your setup time may vary. Customers, earnings and business growth are not guaranteed.</p></section>
    <WebsitePricing /><section className="starting-section" aria-labelledby="starting-heading"><h2 id="starting-heading">Where are you starting from?</h2><BusinessEntryCards /></section></div>;
}
