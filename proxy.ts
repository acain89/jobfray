import { randomBytes } from "node:crypto";
import { contentSecurityPolicy } from "./lib/core/csp";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireTrustedIngress } from "./lib/core/ingress";
import { AppError } from "./lib/core/validation";
import { hostSlug, slugFormat, websiteUrl } from "./lib/domain/website";
import { localSandboxAllowed } from "./lib/core/configuration";
export function proxy(request:NextRequest) {
 try{requireTrustedIngress(request);}catch(error){return new NextResponse("Trusted ingress is required",{status:error instanceof AppError?error.status:403,headers:{"Cache-Control":"private, no-store","X-Robots-Tag":"noindex, nofollow"}});}
 const base=process.env.JOBFRAY_BASE_HOST??"jobfray.com",host=(request.headers.get("host")??"").toLowerCase().replace(/:443$/,"");
 const path=request.nextUrl.pathname;
 // Raw APIs/webhooks are never redirected or reconstructed.
 if(path.startsWith("/api/")||path.startsWith("/_next/")||path.startsWith("/media/"))return NextResponse.next();
 const nonce=randomBytes(24).toString("base64"),policy=contentSecurityPolicy(nonce,process.env.NODE_ENV==="development");
 const next=()=>{const headers=new Headers(request.headers);headers.set("x-nonce",nonce);headers.set("x-jf-admin-shell",path==="/admin"||path.startsWith("/admin/")?"1":"0");headers.set("Content-Security-Policy",policy);const localSite=/^\/sites\/([^/]+)$/.exec(path);headers.set("x-jf-worker-site",hostSlug(host,base)||(localSandboxAllowed()&&localSite&&slugFormat(localSite[1]!))?"1":"0");const response=NextResponse.next({request:{headers}});response.headers.set("Content-Security-Policy",policy);response.headers.set("Cache-Control","private, no-store");return response;};
 const platform=new URL(process.env.JOBFRAY_PUBLIC_ORIGIN??"https://jobfray.com");
 const redirect=(url:URL)=>{const response=NextResponse.redirect(url,308);response.headers.set("Cache-Control","private, no-store");return response;};
 if(host==="www."+base){platform.pathname=path;platform.search=request.nextUrl.search;return redirect(platform);}
 const slug=hostSlug(host,base);
 if(path==="/privacy"||path==="/privacy/")return redirect(new URL("/terms#privacy",platform));
 if(slug){
  if(path==="/"||path==="/robots.txt"||path==="/sitemap.xml")return next(); // Discovery stays on its owning host.
  if(path.startsWith("/sites/")){if(path!=="/sites/"+slug)return new NextResponse("Not found",{status:404});return redirect(new URL(websiteUrl(slug)));}
  platform.pathname=path;platform.search=request.nextUrl.search;return redirect(platform);
 }
 const legacy=/^\/sites\/([^/]+)$/.exec(path);
 if(!localSandboxAllowed()&&legacy&&slugFormat(legacy[1]!.toLowerCase())&&hostSlug(legacy[1]+"."+base,base))return redirect(new URL(websiteUrl(legacy[1]!)));
 return next();
}
export const config={matcher:["/:path*"]};
