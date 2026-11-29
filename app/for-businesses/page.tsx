import Link from "next/link";
import { pageMetadata } from "@/lib/site";
import { WORKER_COPY } from "@/lib/public-copy";
import { MarketingIcon } from "@/components/MarketingIcon";
export const metadata = pageMetadata("Your free service business website", "Free professional websites for independent local workers. List services, set availability, and receive bookings. No subscriptions or commissions.", "/for-businesses");
export default function BusinessPage() {
  return <div className="marketing-page creation-entry"><section className="simple-hero"><h1 className="stacked-headline"><span>Your skills.</span><span>Your business.</span><span>Your website.</span><span>Free.</span></h1></section>
    <section className="worker-pricing" aria-labelledby="website-pricing-heading"><h2 id="website-pricing-heading">Websites are free. Seriously.</h2><ul><li>No setup fees.</li><li>No subscriptions.</li><li>No commissions.</li><li>No paid upgrades.</li><li>No card required.</li></ul></section>
    <section className="earn-statement"><h2><span>You do the work.</span><span>Keep what you earn.</span></h2></section><section className="worker-introduction"><ul className="public-benefits"><li>You don&apos;t need expensive software or a big advertising budget.</li><li>Create your own professional website in about 15 minutes.</li><li>Advertise your link wherever you already advertise.</li><li>Get your own personalized web address.</li><li>No registration or renewal fees.</li></ul><p className="personalized-address" aria-label="Example personalized website address"><MarketingIcon name="window"/><span>yourbusiness<strong>.jobfray.com</strong></span></p></section>
    <section className="worker-benefits" aria-labelledby="worker-benefits-heading"><h2 id="worker-benefits-heading">Your business, made simpler.</h2><ul className="public-benefits">{WORKER_COPY.benefits.map(text=><li key={text}><span aria-hidden="true">&#10003;</span>{text}</li>)}</ul></section>
    <section className="starting-section" aria-labelledby="starting-heading"><h2 id="starting-heading">Get your service online.</h2><p className="starting-question">Got a skill, a trade, a craft, or a side hustle?</p><p className="starting-promise">Turn it into something more.</p><Link className="button" href="/register">Get Started</Link></section></div>;
}
