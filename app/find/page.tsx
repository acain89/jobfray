import {headers} from "next/headers";
import Link from "next/link";
import {siteOrigin,pageMetadata} from "@/lib/site";
import {websiteUrl} from "@/lib/domain/website";
import {SERVICE_CATEGORIES} from "@/lib/domain/service-categories";
import {CUSTOMER_COPY} from "@/lib/public-copy";
import {trustedPrincipal} from "@/lib/core/edge";
import {rateLimit} from "@/lib/core/security";
import {directory} from "@/lib/core/business";
import {DIRECTORY_PAGE_SIZE} from "@/lib/core/discovery-contract";
import {AppError} from "@/lib/core/validation";
import {runtime,applicationEnabled} from "@/lib/core/runtime";
import {LocationError} from "@/lib/domain/location";
export const dynamic="force-dynamic";
export const metadata=pageMetadata("Find local workers","Browse independent local businesses by ZIP code and service type.","/find");
export default async function FindPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const params=await searchParams,zip=typeof params.zip==="string"?params.zip.slice(0,120).normalize("NFKC").trim():"",after=typeof params.after==="string"?params.after.slice(0,1000):"",searched=params.zip!==undefined;
 let results:Awaited<ReturnType<typeof directory>>=[],error="";
 if(searched)try{
  if(!/^\d{5}$/.test(zip))throw new AppError("Enter a five-digit ZIP code.");
  if(!applicationEnabled())throw new AppError("Search is temporarily unavailable. Please try again.",503);
  const app=await runtime();if(!app.sandbox)await rateLimit(app.repo,"directory-edge:"+trustedPrincipal(new Request("https://jobfray.com/find",{headers:await headers()})),60,new Date(),1);
  results=await directory(app.repo,{zipOnly:true,text:"",mode:"",fulfillment:"",zip,...(after?{after}: {})},app.geocoder);
 }catch(failure){
  const code=failure&&typeof failure==="object"&&"code" in failure&&typeof failure.code==="string"?failure.code:"";
  const meta=code==="P2010"&&failure&&typeof failure==="object"&&"meta" in failure?failure.meta:null;
  const sqlState=meta&&typeof meta==="object"&&"code" in meta&&typeof meta.code==="string"&&/^[A-Z0-9]{5}$/.test(meta.code)?meta.code:undefined;
  console.error(JSON.stringify({event:"jobfray.discovery.failure",code:/^(?:P\d{4}|LOCATION_[A-Z_]+|PROVIDER_[A-Z_]+)$/.test(code)?code:"DISCOVERY_UNAVAILABLE",...(sqlState?{sqlState}: {})}));
  error=failure instanceof LocationError?failure.message:failure instanceof AppError&&failure.status===400?failure.message:"Search is temporarily unavailable. Please try again.";
 }
 const cursor=results.length===DIRECTORY_PAGE_SIZE?results.at(-1)?.cursor:undefined;
 return <div className="discovery-search premium-directory"><header className="page-intro"><h1>{CUSTOMER_COPY.heading}</h1></header>
 <form className="filter-form discovery-form" action="/find" method="get" role="search" aria-label="Find local businesses"><label>ZIP code<input placeholder="Enter ZIP code" name="zip" defaultValue={zip} required inputMode="numeric" autoComplete="postal-code" pattern="[0-9]{5}" maxLength={5}/></label><button className="button">Search</button></form>
 {error?<p role="alert">{error}</p>:!searched?<section className="empty-state"><h2>Start with your ZIP code</h2></section>:!results.length?<section className="empty-state"><h2>No businesses found for this ZIP code.</h2><p>Try a nearby ZIP code.</p></section>:<div aria-label="Search results"><p className="directory-eligibility">Approximate service areas. Your service address is checked when booking.</p>{SERVICE_CATEGORIES.map(category=>{const businesses=results.filter(b=>b.category===category.id);return businesses.length?<section className="directory-category" key={category.id} aria-labelledby={"category-"+category.id}><h2 id={"category-"+category.id}>{category.label}</h2><div className="grid two">{businesses.map(b=>{const url=new URL(websiteUrl(b.slug,siteOrigin));url.searchParams.set("discovery",new URLSearchParams({zip}).toString());return <article className="card discovery-card discovery-card-compact" key={b.slug}><h3><Link href={url.toString()}>{b.name}</Link></h3><p>ZIP {b.zip}{b.distance!==null?` · About ${b.distance} miles`:""}</p><ul>{b.offerings.map((service,index)=><li key={index}>{service.name}</li>)}</ul></article>;})}</div></section>:null;})}</div>}
 {cursor&&<Link className="button" href={"/find?"+new URLSearchParams({zip,after:cursor})}>More businesses</Link>}</div>;
}
