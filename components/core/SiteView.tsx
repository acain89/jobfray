import {servicePrice} from "@/lib/domain/service-catalog";
import {BusinessMark} from "../BusinessMark";
import {PAGE_COLORS,COMPONENT_COLORS,TRIM_COLORS,foreground,headingColor} from "@/lib/domain/website-colors";
import {durationLabel,fulfillmentLabel,serviceCardPrice} from "@/lib/domain/website-presentation";
import {QuoteAppointmentEntry} from "./QuoteAppointmentEntry";
import {ServiceActions} from "./ServiceActions";
import type { CSSProperties } from "react";
import type { PublicConfiguration } from "@/lib/core/public-geography";
import type { WebsiteContent } from "@/lib/core/model";
export {PAGE_COLORS,COMPONENT_COLORS,TRIM_COLORS} from "@/lib/domain/website-colors";
export {CURATED_COMPONENT_COLORS} from "@/lib/domain/website-presentation";
const FONTS = ["Arial, sans-serif", "Georgia, serif", "Verdana, sans-serif", "Trebuchet MS, sans-serif", "Palatino Linotype, Georgia, serif"];
export interface SiteData {
    serviceAreaZip?:string;
    storefrontHours?:import("@/lib/core/model").Hours|undefined;
    reviews?:{rating:number;text:string;createdAt:string}[];
    reviewSummary?:import("@/lib/domain/reviews").ReviewSummary;
    id: string;
    slug: string;
    name: string;
    category: string;
    city: string;
    locationLabel?:string;
    selfReported?:{licensed:boolean;insured:boolean};
    timeZone: string;
    address: string | null;
    content: WebsiteContent;
    offerings: {
        id: string;
        name: string;
        description: string;
        photos: string[];
        configurations: PublicConfiguration[];
    }[];
}
export function SiteView({ site, preview = false, platformOrigin = "",availabilityRevision=0,sandbox=false,quoteEnabled=false }: {
    availabilityRevision?:number;
    sandbox?:boolean;quoteEnabled?:boolean;
    site: SiteData;
    preview?: boolean;
    platformOrigin?: string;
}) {
    const t=site.content.theme,page=PAGE_COLORS[t.page]??PAGE_COLORS[0]!,component=t.componentColor??COMPONENT_COLORS[t.components]??COMPONENT_COLORS[0]!,trim=TRIM_COLORS[t.trim]??TRIM_COLORS[0]!;
    const style = { "--site-page":page,"--site-component":component,"--site-trim":trim,"--site-ink":foreground(page),"--site-component-ink":foreground(component),"--site-heading":headingColor(page,trim),"--site-component-heading":headingColor(component,trim),"--site-button-ink":foreground(trim), "--site-font": FONTS[t.letters],"--site-tracking":["0em",".005em",".025em",".015em",".02em"][t.letters],"--site-leading":[1.6,1.75,1.6,1.7,1.65][t.letters],"--site-heading-weight":[700,600,700,600,700][t.letters], "--site-radius": t.button === "ROUND" ? "2rem" : t.button === "SQUARE" ? "0" : "0.6rem" } as CSSProperties;
    return <QuoteAppointmentEntry businessId={site.id} preview={preview}><article className="business-site" style={style} aria-label={preview ? "Live website preview" : site.name}>
    <header className="business-mast"><div><strong>{site.name}</strong>{site.content.description&&<p>{site.content.description}</p>}</div><BusinessMark name={site.name} image={site.content.logo?"/media/"+site.content.logo:null} preview={preview}/></header>
    <section className="business-section"><p>Serving area code {site.serviceAreaZip??""}</p></section>
    <section id={preview ? undefined : "offerings"} className="business-section"><h2>Services</h2><div className="grid two">
      {site.offerings.map(o => <article className="business-card" key={o.id}>
        <h3>{o.name}</h3>{o.description&&<p>{o.description}</p>}
        {o.configurations.map(c => <div key={c.mode} className="offering-action"><span>{c.price.kind === "FIXED" || c.price.kind === "ESTIMATED" || c.price.kind === "QUOTE_REQUIRED" ? serviceCardPrice(servicePrice(c.price)) : c.price.kind === "VARIABLE" ? "Price by request" : c.price.kind === "STARTING" ? `Starting at $${(c.price.cents / 100).toFixed(2)}` : `$${(c.price.cents / 100).toFixed(2)}${c.price.kind === "HOURLY" ? " / hour" : c.price.kind === "DAILY" ? " / day" : c.price.kind === "PER_PERSON" ? " / person" : c.price.kind === "PER_NIGHT" ? " / night" : ""}`}</span>
          <p className="fulfillment-indicator">{fulfillmentLabel(c.fulfillments)}</p>
          {c.mode==="SERVICE"&&<div className="appointment-duration"><span>Typical appointment duration:</span><strong>{durationLabel(c.durationMinutes)}</strong></div>}
        </div>)}
        <ServiceActions site={site} offeringId={o.id} preview={preview} platformOrigin={platformOrigin} revision={availabilityRevision} sandbox={sandbox} quoteEnabled={quoteEnabled}/>
      </article>)}
    </div></section>
    {(site.selfReported?.licensed||site.selfReported?.insured)&&<aside className="notice" aria-label="Self-reported credentials">{site.selfReported.licensed&&<p>{"\u2713"} Licensed</p>}{site.selfReported.insured&&<p>{"\u2713"} Insured</p>}<small>Not verified by JobFray.</small></aside>}
    <div className="business-section"><p><a href={`${platformOrigin}/for-businesses`}>Powered by JobFray — Get your own free business website.</a></p><nav aria-label="Website legal information"><a href={`${platformOrigin}/terms`}>Terms</a>{" · "}<a href={`${platformOrigin}/privacy`}>Privacy</a></nav></div>
  </article></QuoteAppointmentEntry>;
}
