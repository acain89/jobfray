import { headers } from "next/headers";
import { websiteUrl } from "@/lib/domain/website";
import { notFound } from "next/navigation";
import { runtime, applicationEnabled,freeQuotesEnabled } from "@/lib/core/runtime";
import { publishedSite } from "@/lib/core/business";
import { SiteView } from "@/components/core/SiteView";
import { siteOrigin,publicIndexing } from "@/lib/site";
export const dynamic="force-dynamic";
async function site(slug:string){if(!applicationEnabled())return null;return publishedSite((await runtime()).repo,slug);}
export async function generateMetadata({params}:{params:Promise<{slug:string}>}){const value=await site((await params).slug);return value?{robots:{index:publicIndexing,follow:publicIndexing},title:value.name,description:value.content.description.slice(0,160),alternates:{canonical:websiteUrl(value.slug,siteOrigin)},openGraph:{robots:{index:publicIndexing,follow:publicIndexing},title:value.name,description:value.content.description.slice(0,160)}}:{title:"Business not available"};}
export default async function BusinessSitePage({params}:{params:Promise<{slug:string}>}) {
  const value=await site((await params).slug);if(!value)notFound();const app=await runtime();
  const structured={"@context":"https://schema.org","@type":"LocalBusiness",name:value.name,description:value.content.description,url:websiteUrl(value.slug,siteOrigin),areaServed:value.city};
  return <><script nonce={(await headers()).get("x-nonce")??undefined} type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structured).replace(/</g,"\u003c")}}/><SiteView site={value} platformOrigin={siteOrigin} sandbox={app.sandbox} quoteEnabled={app.sandbox||freeQuotesEnabled()}/></>;
}
