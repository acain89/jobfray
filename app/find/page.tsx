import { PaymentDisclosures } from "@/components/PaymentDisclosures";
import { headers } from "next/headers";
import { trustedPrincipal } from "@/lib/core/edge";
import { rateLimit } from "@/lib/core/security";
import Link from "next/link";
import { directory } from "@/lib/core/business";
import { runtime, applicationEnabled } from "@/lib/core/runtime";
import { LocateButton } from "@/components/core/LocateButton";
import { pageMetadata } from "@/lib/site";
export const dynamic = "force-dynamic";
export const metadata = pageMetadata("Find a business", "Discover published rental, service, quote and reservation offerings nearby.", "/find");
export default async function FindPage({ searchParams }: {
    searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
    const p = await searchParams, get = (key: string) => typeof p[key] === "string" ? (p[key] as string).slice(0, key === "after" ? 1000 : 120) : "", text = get("q"), zip = get("zip"), mode = get("mode"), fulfillment = get("fulfillment");
    let results: Awaited<ReturnType<typeof directory>> = [], error = "";
    if (applicationEnabled())
        try {
            const app = await runtime(), lat = Number(get("lat")), lon = Number(get("lon"));
            const point = get("lat") && get("lon") && Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { latitude: lat, longitude: lon } : undefined;
            if (!app.sandbox)
                await rateLimit(app.repo, "directory-edge:" + trustedPrincipal(new Request("https://jobfray.com/find", { headers: await headers() })), 60, new Date(), 1);
            results = await directory(app.repo, { text, mode, fulfillment, zip, ...(get("after") ? { after: get("after") } : {}), ...(point ? { point } : {}) }, app.geocoder);
        }
        catch {
            error = "Search is temporarily unavailable. Please retry later.";
        }
    const cursor = results.length === 100 ? results.at(-1)?.cursor : undefined;
    const next = new URLSearchParams({ q: text, mode, fulfillment, zip, ...(get("lat") ? { lat: get("lat"), lon: get("lon") } : {}), ...(cursor ? { after: cursor } : {}) });
    return <div className="discovery-search"><div className="page-intro"><p className="eyebrow">Discover independent businesses</p><h1>Find local. Book local. Support local.</h1><p className="lede">Search for businesses and services in your area. Every business listed here has created a website through JobFray.</p></div>
    <form className="filter-form" action="/find" method="get" role="search" aria-label="Find businesses"><label>What are you looking for?<input placeholder="Haircuts, lawn care, equipment rentals..." name="q" defaultValue={text} maxLength={120}/></label><label>Where? (ZIP code)<input placeholder="Enter ZIP code" name="zip" defaultValue={zip} inputMode="numeric" pattern="[0-9]{5}" maxLength={5}/></label><label>What do you need?<select name="mode" defaultValue={mode}><option value="">All modes</option>{["RENTAL", "SERVICE", "QUOTE", "RESERVATION"].map(v => <option value={v} key={v}>{v}</option>)}</select></label><label>How would you like to receive it?<select name="fulfillment" defaultValue={fulfillment}><option value="">Any location</option><option value="MOBILE">Mobile / delivery</option><option value="STOREFRONT">Storefront / pickup</option></select></label><button className="button">Find businesses</button><LocateButton /></form>
    <p className="muted">Location is optional. Precise location is requested only when you choose it. Private mobile-business base addresses are never listed. Service-address eligibility is verified before checkout.</p>
    {error && <p role="alert">{error}</p>}{!results.length ? <section className="empty-state"><h2>No matching published businesses yet.</h2><p>Try another category, mode or ZIP. Businesses appear automatically after publishing unless they opt out.</p><Link href="/for-businesses">Create your free business website</Link></section> : <section className="grid two section" aria-label="Search results">{results.map(b => <article className="card" key={b.slug}><p className="eyebrow">{b.category} / {b.city}{b.distance !== null ? ` / about ${b.distance} miles` : ""}</p><h2><Link href={"/sites/" + b.slug}>{b.name}</Link></h2><ul>{b.offerings.map((o, i) => <li key={i}>{o.name} / {[...new Set(o.modes)].join(", ")}</li>)}</ul></article>)}</section>}
  {cursor && <Link className="button" href={"/find?" + next}>More businesses</Link>}<PaymentDisclosures /></div>;
}
