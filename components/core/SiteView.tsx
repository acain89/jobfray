import {policyLinks} from "@/lib/domain/policy-links";
import {ServicePhotos} from "./ServicePhotos";
import {servicePrice} from "@/lib/domain/service-catalog";
import {BusinessMark} from "../BusinessMark";
import {PAGE_COLORS,COMPONENT_COLORS,TRIM_COLORS,foreground,headingColor,descriptionSurface} from "@/lib/domain/website-colors";
import {durationLabel,fulfillmentLabel,serviceCardPrice} from "@/lib/domain/website-presentation";
import {QuoteAppointmentEntry} from "./QuoteAppointmentEntry";
import {ServiceActions} from "./ServiceActions";
import type { CSSProperties } from "react";
import type { PublicConfiguration } from "@/lib/core/public-geography";
import type { WebsiteContent } from "@/lib/core/model";
export {PAGE_COLORS,COMPONENT_COLORS,TRIM_COLORS} from "@/lib/domain/website-colors";
export {CURATED_COMPONENT_COLORS} from "@/lib/domain/website-presentation";
function ServiceIcon({kind}:{kind:"clock"|"location"|"price"|"fulfillment"}){return <svg className="service-value-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{kind==="clock"?<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>:kind==="location"?<><path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/></>:kind==="price"?<><rect x="2" y="5" width="20" height="14" rx="3"/><path d="M2 10h20M6 15h3"/></>:<><path d="m3 11 9-8 9 8M5 10v11h14V10M10 21v-7h4v7"/></>}</svg>;}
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
    const t=site.content.theme,page=PAGE_COLORS[t.page]??PAGE_COLORS[0]!,component=t.componentColor??COMPONENT_COLORS[t.components]??COMPONENT_COLORS[0]!,trim=TRIM_COLORS[t.trim]??TRIM_COLORS[0]!,description=descriptionSurface(component);
    const style = { "--site-description":description.background,"--site-description-ink":description.ink,"--site-page":page,"--site-component":component,"--site-trim":trim,"--site-ink":foreground(page),"--site-component-ink":foreground(component),"--site-heading":headingColor(page,trim),"--site-component-heading":headingColor(component,trim),"--site-button-ink":foreground(trim), "--site-font": FONTS[t.letters],"--site-tracking":["0em",".005em",".025em",".015em",".02em"][t.letters],"--site-leading":[1.6,1.75,1.6,1.7,1.65][t.letters],"--site-heading-weight":[700,600,700,600,700][t.letters], "--site-radius": t.button === "ROUND" ? "2rem" : t.button === "SQUARE" ? "0" : "0.6rem" } as CSSProperties;
    return <QuoteAppointmentEntry businessId={site.id} preview={preview}><article className="business-site" style={style} aria-label={preview ? "Live website preview" : site.name}>
    <header className="business-mast"><div><strong>{site.name}</strong>{site.content.description&&<p>{site.content.description}</p>}{site.serviceAreaZip&&<span className="business-location" aria-label={"Service area ZIP "+site.serviceAreaZip}><ServiceIcon kind="location"/>Serving {site.serviceAreaZip} and surrounding areas.</span>}</div><BusinessMark name={site.name} image={site.content.logo?"/media/"+site.content.logo:null} preview={preview}/></header>
    <section id={preview ? undefined : "offerings"} className="business-section"><h2>Services</h2><div className="grid two">
      {site.offerings.map(o => <article className="business-card" key={o.id}>
        <h3 className="service-name-banner">{o.name}</h3><ServicePhotos photos={o.photos} name={o.name}/>{o.description&&<p className="service-description">{o.description}</p>}
        {o.configurations.map(c => <div key={c.mode} className="offering-action"><span className="service-price"><ServiceIcon kind="price"/>{c.price.kind === "FIXED" || c.price.kind === "ESTIMATED" || c.price.kind === "QUOTE_REQUIRED" ? serviceCardPrice(servicePrice(c.price)) : c.price.kind === "VARIABLE" ? "Price by request" : c.price.kind === "STARTING" ? `Starting at $${(c.price.cents / 100).toFixed(2)}` : `$${(c.price.cents / 100).toFixed(2)}${c.price.kind === "HOURLY" ? " / hour" : c.price.kind === "DAILY" ? " / day" : c.price.kind === "PER_PERSON" ? " / person" : c.price.kind === "PER_NIGHT" ? " / night" : ""}`}</span>
          <p className="fulfillment-indicator"><ServiceIcon kind="fulfillment"/><span className="sr-only">Fulfillment: </span>{fulfillmentLabel(c.fulfillments).replace(/^\u2713\s*/,"")}</p>
          {c.mode==="SERVICE"&&<div className="appointment-duration"><ServiceIcon kind="clock"/><span className="sr-only">Appointment duration: </span><strong>{durationLabel(c.durationMinutes)}</strong></div>}
        </div>)}
        <ServiceActions site={site} offeringId={o.id} preview={preview} platformOrigin={platformOrigin} revision={availabilityRevision} sandbox={sandbox} quoteEnabled={quoteEnabled}/>
      </article>)}
    </div></section>
    {(site.selfReported?.licensed||site.selfReported?.insured)&&<aside className="notice" aria-label="Self-reported credentials">{site.selfReported.licensed&&<p>{"\u2713"} Licensed</p>}{site.selfReported.insured&&<p>{"\u2713"} Insured</p>}<small>Not verified by JobFray.</small></aside>}
    <div className="business-section"><p><a href={`${platformOrigin}/for-businesses`}>Powered by JobFray — Get your own free business website.</a></p><nav aria-label="Website legal information"><a href={policyLinks(platformOrigin).terms}>Terms</a>{" · "}<a href={policyLinks(platformOrigin).privacy}>Privacy</a></nav></div>
  </article></QuoteAppointmentEntry>;
}
