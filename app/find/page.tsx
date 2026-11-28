import Image from "next/image";
import { headers } from "next/headers";
import Link from "next/link";
import { siteOrigin,pageMetadata } from "@/lib/site";
import { websiteUrl } from "@/lib/domain/website";
import { discoveryCriteria } from "@/lib/domain/discovery-navigation";
import { CUSTOMER_COPY } from "@/lib/public-copy";
import { CustomerMarketing } from "@/components/MarketplaceCopy";
import { PaymentDisclosures } from "@/components/PaymentDisclosures";
import { trustedPrincipal } from "@/lib/core/edge";
import { rateLimit } from "@/lib/core/security";
import { directory } from "@/lib/core/business";
import { DIRECTORY_PAGE_SIZE } from "@/lib/core/discovery-contract";
import { AppError } from "@/lib/core/validation";
import { runtime,applicationEnabled } from "@/lib/core/runtime";
import { LocateButton } from "@/components/core/LocateButton";
export const dynamic="force-dynamic";
export const metadata=pageMetadata("Find local workers","Find independent local service providers. Search and quote requests are free. Book an appointment for $3; pay workers directly for services.","/find");
export default async function FindPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const p=await searchParams,get=(key:string)=>typeof p[key]==="string"?p[key].slice(0,key==="after"?1000:120):"",text=get("q"),zip=get("zip"),fulfillment=get("fulfillment"),licensed=get("licensed")==="1",insured=get("insured")==="1",available=get("available")==="1";
 const lat=get("lat"),lon=get("lon"),searched=Boolean(zip||lat||lon),criteria=new URLSearchParams({q:text,zip,fulfillment,...(licensed?{licensed:"1"}:{}),...(insured?{insured:"1"}:{}),...(available?{available:"1"}:{}),...(lat||lon?{lat,lon}:{})});
 if(zip){criteria.delete("lat");criteria.delete("lon");}
 let results:Awaited<ReturnType<typeof directory>>=[],error="";
 if(applicationEnabled()&&searched)try{
 if((lat||lon)&&(!lat||!lon))throw new AppError("Choose a valid location or enter a ZIP code");
 const app=await runtime(),point=!zip&&lat&&lon?{latitude:Number(lat),longitude:Number(lon)}:undefined;
 if(!app.sandbox)await rateLimit(app.repo,"directory-edge:"+trustedPrincipal(new Request("https://jobfray.com/find",{headers:await headers()})),60,new Date(),1);
 results=await directory(app.repo,{text,mode:"",fulfillment,zip,licensed,insured,available,...(point?{point}:{}),...(get("after")?{after:get("after")}: {})},app.geocoder);
 }catch(e){error=e instanceof AppError&&(e.status===400||e.status===503&&/^(Availability check limit|No available matches|Availability is temporarily)/.test(e.message))?e.message:"Search is temporarily unavailable. Please retry or search using another ZIP code.";}
 if(searched&&!applicationEnabled())error="Search is temporarily unavailable. Please retry later.";
 const cursor=results.length===DIRECTORY_PAGE_SIZE?results.at(-1)?.cursor:undefined,next=new URLSearchParams(criteria);if(cursor)next.set("after",cursor);
 return <div className="discovery-search"><div className="page-intro"><p className="eyebrow">Local independent services</p><h1>{CUSTOMER_COPY.heading}</h1><p className="lede">Free to search. Free quotes. No customer account required.</p></div>
 <form className="filter-form discovery-form" action="/find" method="get" role="search" aria-label="Find Local Workers"><label>What service do you need?<input placeholder="Haircuts, lawn care, home cleaning..." name="q" defaultValue={text} maxLength={120}/></label><label>ZIP code or location<input placeholder="Enter ZIP code" name="zip" defaultValue={zip} inputMode="numeric" pattern="[0-9]{5}" maxLength={5}/></label><button className="button">Find Local Workers</button><LocateButton/>
 {!zip&&lat&&lon&&<><input type="hidden" name="lat" value={lat}/><input type="hidden" name="lon" value={lon}/></>}<details className="discovery-filters"><summary>Filter results</summary><label>How would you like to receive it?<select name="fulfillment" defaultValue={fulfillment}><option value="">Mobile or storefront</option><option value="MOBILE">At your location</option><option value="STOREFRONT">At the business</option></select></label><label className="check"><input type="checkbox" name="available" value="1" defaultChecked={available}/>Appointments in the next 14 days</label><label className="check"><input type="checkbox" name="licensed" value="1" defaultChecked={licensed}/>Self-reported licensed</label><label className="check"><input type="checkbox" name="insured" value="1" defaultChecked={insured}/>Self-reported insured</label></details></form>
 <p className="discovery-note">Browsing and quote requests are free. <Link href="/booking-fee">About the $3 booking fee</Link>. Location permission is optional. ZIP matches are approximate; your exact service address is checked before booking. Storefront results are within about 50 miles. Availability is not reserved until a booking hold is created.</p>
 {error?<p role="alert">{error}</p>:!searched?<section className="empty-state"><h2>Where do you need a service?</h2><p>Enter a ZIP code or choose Use my location.</p></section>:!results.length?<section className="empty-state"><h2>No matching local services.</h2><p>Try another service, nearby ZIP code or fewer filters.</p></section>:<section className="grid two section" aria-label="Search results">{results.map(b=>{const url=new URL(websiteUrl(b.slug,siteOrigin));url.searchParams.set("discovery",discoveryCriteria(criteria));return <article className="card discovery-card" key={b.slug}>{b.image&&<Image src={b.image} alt={b.name+" business gallery"} width={640} height={360} unoptimized className="discovery-image"/>}<p className="eyebrow">{b.city}{b.distance!==null?` / about ${b.distance} miles`:""}</p><h2><Link href={url.toString()}>{b.name}</Link></h2>{b.reviewSummary&&b.reviewSummary.count>0&&<p>{b.reviewSummary.average} / 5 from {b.reviewSummary.count} verified-booking reviews</p>}{b.availability&&<p className="availability">{b.availability}</p>}<ul className="discovery-services">{b.offerings.map((o,i)=><li key={i}><strong>{o.name}</strong><p>{o.priceLabel}</p><span>{o.fulfillments.map(f=>f==="MOBILE"?"Mobile service":"Storefront").join(" / ")}</span>{o.quoteRequired&&<p>Free quote before appointment booking</p>}</li>)}</ul>{b.matchingServices>b.offerings.length&&<p>{b.matchingServices-b.offerings.length} more matching services on this website.</p>}{(b.licensed||b.insured)&&<p className="discovery-note">Self-reported: {[b.licensed?"licensed":"",b.insured?"insured":""].filter(Boolean).join(" / ")}. Not independently verified.</p>}<Link className="button" href={url.toString()} aria-label={"View Website for "+b.name}>View Website</Link></article>;})}</section>}
 {cursor&&<Link className="button" href={"/find?"+next}>More businesses</Link>}<details className="public-marketing-details"><summary>How JobFray works</summary><CustomerMarketing/></details><PaymentDisclosures/></div>;
}
