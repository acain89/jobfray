import type {Repository} from "./repository";
import {hostSlug,websiteUrl} from "../domain/website";
import {publicIndexingAllowed,PUBLIC_MARKETING_PATHS} from "../domain/public-indexing";
import {publishedBusiness} from "./public-site-eligibility";
const xml=(v:string)=>v.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&apos;");
export function sitemapXml(urls:readonly string[]){return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+urls.map(url=>"<url><loc>"+xml(url)+"</loc></url>").join("")+"</urlset>\n";}
const privatePaths=["/api/","/__jobfray/","/dashboard","/admin","/confirmation","/request/","/quote","/sandbox/","/login","/register","/recover","/reset-password","/verify-email","/sites/","/terms/versions/","/find?"];
/** No retained host cache: publication and owner state are revalidated on every request. */
export async function publicDiscovery(request:Request,kind:"sitemap"|"robots",env:Readonly<Record<string,string|undefined>>,repository:()=>Promise<Repository>){
 const headers=new Headers({"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff","X-Robots-Tag":"noindex, nofollow","Content-Type":kind==="sitemap"?"application/xml; charset=utf-8":"text/plain; charset=utf-8"});
 const denied=(status=404)=>new Response(kind==="robots"?"User-agent: *\nDisallow: /\n":"Sitemap unavailable",{status:kind==="robots"&&status===404?200:status,headers});
 if(!publicIndexingAllowed(env))return denied();
 const host=(request.headers.get("host")??new URL(request.url).host).toLowerCase().replace(/:443$/,""),origin=new URL(env.JOBFRAY_PUBLIC_ORIGIN!),platform=host===origin.host,slug=hostSlug(host,env.JOBFRAY_BASE_HOST??"jobfray.com");
 if(!platform&&!slug)return denied(421);
 if(slug){try{const repo=await repository();if(!await repo.transaction([],tx=>publishedBusiness(tx,slug)))return denied();}catch{headers.set("Retry-After","60");return denied(503);}}
 // Keep discovery documents out of search results without discouraging URL discovery after opt-in.
 headers.set("X-Robots-Tag","noindex");
 const canonical=platform?origin.origin:websiteUrl(slug!),urls=platform?PUBLIC_MARKETING_PATHS.map(path=>new URL(path,origin).href):[canonical+"/"];
 if(kind==="sitemap")return new Response(sitemapXml(urls),{headers});
 const rules=platform?"Allow: /\n"+privatePaths.map(path=>"Disallow: "+path+"\n").join(""):"Allow: /$\nDisallow: /\n";
 return new Response("User-agent: *\n"+rules+"\nSitemap: "+canonical+"/sitemap.xml\n",{headers});
}
