import {STATIC_CONTENT_SECURITY_POLICY} from "@/lib/core/csp";
import {randomBytes} from "node:crypto";
import {runtime,requireSandbox} from "@/lib/core/runtime";
import {failure,CSRF,cookieValue} from "@/lib/core/http";
import {trustedPrincipal} from "@/lib/core/edge";
import {AppError} from "@/lib/core/validation";
import {hash,rateLimit} from "@/lib/core/security";
/** Same-origin bridge: only this transient response permits its one authorized destination. */
export async function POST(request:Request){try{
 const app=await runtime();if(app.sandbox)requireSandbox(request);const principal=app.sandbox?"local":trustedPrincipal(request),origin=(app.sandbox?new URL(process.env.JOBFRAY_PUBLIC_ORIGIN??"http://localhost").protocol+"//":"https://")+(request.headers.get("host")??"");
 // A no-referrer quote page may send Origin:null. Require same-origin Fetch Metadata
 // and the existing host-only CSRF token; never accept null on the cross-host receiver.
 const suppliedOrigin=request.headers.get("origin"),sameOriginNavigation=request.headers.get("sec-fetch-site")==="same-origin";
 if(suppliedOrigin!==origin&&!(suppliedOrigin==="null"&&sameOriginNavigation)||request.headers.get("sec-fetch-site")==="cross-site"||!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded"))throw new AppError("Quote navigation unavailable",403);
 const reader=request.body?.getReader();if(!reader)throw new AppError("Quote navigation unavailable",403);let size=0;const chunks:Uint8Array[]=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1024)throw new AppError("Request too large",413);chunks.push(value);}}finally{await reader.cancel();}
 const fields=new URLSearchParams(Buffer.concat(chunks).toString("utf8")),ticket=fields.get("ticket")??"";if([...fields].length!==2||fields.getAll("ticket").length!==1||fields.getAll("csrf").length!==1||!fields.get("csrf")||fields.get("csrf")!==cookieValue(request,CSRF)||!/^[A-Za-z0-9_-]{43}$/.test(ticket))throw new AppError("Quote navigation unavailable",403);
 const now=new Date();await rateLimit(app.repo,"quote-dispatch:"+principal,30,now,1);
 const row=await app.repo.transaction([],tx=>tx.get("operations","quote-appointment-transfer:"+hash(ticket)));
 if(row?.kind!=="QUOTE_APPOINTMENT_TRANSFER"||row.state!=="PENDING"||Date.parse(row.availableAt)<=now.getTime()||row.payload.source!==origin||typeof row.payload.target!=="string")throw new AppError("Quote navigation expired or unavailable. Open your quote again.",403);
 const destination=new URL(row.payload.target),nonce=randomBytes(24).toString("base64"),escape=(v:string)=>v.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]!));
 return new Response('<!doctype html><html lang="en"><head><title>Continue to your appointment</title></head><body><form method="post" action="'+escape(destination.origin+'/api/quote-appointment')+'"><input type="hidden" name="ticket" value="'+ticket+'"><noscript><button>Continue</button></noscript></form><script nonce="'+nonce+'">document.forms[0].submit()</script></body></html>',{headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store","Referrer-Policy":"origin","X-Robots-Tag":"noindex, nofollow","Content-Security-Policy":"default-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action "+destination.origin+"; script-src 'nonce-"+nonce+"'"}});
 }catch(error){const response=failure(error);response.headers.set("Content-Security-Policy",STATIC_CONTENT_SECURITY_POLICY);return response;}}
function unavailable(){return new Response(null,{status:405,headers:{Allow:"POST","Content-Security-Policy":STATIC_CONTENT_SECURITY_POLICY}});}
export {unavailable as GET,unavailable as HEAD,unavailable as PUT,unavailable as PATCH,unavailable as DELETE,unavailable as OPTIONS};
