import { QuoteRequestForm } from "@/components/core/QuoteRequestForm";
import { freeQuotesEnabled } from "@/lib/core/runtime";
import { websiteUrl } from "@/lib/domain/website";
import { siteOrigin } from "@/lib/site";
import { checkoutEnabled } from "@/lib/core/runtime";
import { notFound } from "next/navigation";
import { runtime, applicationEnabled } from "@/lib/core/runtime";
import { publishedSite } from "@/lib/core/business";
import { rollingWindow } from "@/lib/core/time";
import { RequestForm } from "@/components/core/RequestForm";
export const dynamic = "force-dynamic";
export const metadata = { title: "Request an offering", robots: { index: false, follow: false } };
export default async function RequestPage({ params, searchParams }: {
    params: Promise<{
        slug: string;
        offeringId: string;
    }>;
    searchParams: Promise<{
        mode?: string;
    }>;
}) {
    if (!applicationEnabled())
        notFound();
    const app = await runtime(), p = await params, site = await publishedSite(app.repo, p.slug), mode = (await searchParams).mode ?? "";
    if (!site || !site.offerings.some(o => o.id === p.offeringId && (!mode || o.configurations.some(c => c.mode === mode))))
        notFound();
    const offered=site.offerings.find(o=>o.id===p.offeringId)!,config=offered.configurations.find(c=>c.mode===(mode||"SERVICE"));
    if(config?.price.kind==="QUOTE_REQUIRED")return <QuoteRequestForm site={site} offeringId={p.offeringId} websiteHref={websiteUrl(site.slug,app.sandbox?siteOrigin:undefined)} sandbox={app.sandbox} enabled={app.sandbox||freeQuotesEnabled()}/>;
    const window = rollingWindow(new Date(), site.timeZone,config?.mode==="SERVICE"?14:30);
    return <RequestForm websiteHref={websiteUrl(site.slug,app.sandbox?siteOrigin:undefined)} site={site} offeringId={p.offeringId} initialMode={mode} sandbox={app.sandbox} enabled={checkoutEnabled()} today={window.today} lastDate={window.lastDate}/>;
}
