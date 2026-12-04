import {NextResponse} from "next/server";
import {runtime,requireSandbox} from "@/lib/core/runtime";
import {QUOTE_COOKIE,QUOTE_SELECTION_COOKIE,secure,failure} from "@/lib/core/http";
import {AppError} from "@/lib/core/validation";
import {trustedPrincipal} from "@/lib/core/edge";
import {rateLimit} from "@/lib/core/security";
import {websiteUrl} from "@/lib/domain/website";
export async function POST(request:Request){try{
 const app=await runtime();if(app.sandbox)requireSandbox(request);const principal=app.sandbox?"local":trustedPrincipal(request);
 if(!app.quotes||!request.headers.get("content-type")?.startsWith("application/x-www-form-urlencoded")||request.headers.get("sec-fetch-site")==="cross-site")throw new AppError("Quote navigation unavailable",403);
 const reader=request.body?.getReader();if(!reader)throw new AppError("Quote navigation unavailable",403);let size=0;const chunks:Uint8Array[]=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>1024)throw new AppError("Request too large",413);chunks.push(value);}}finally{await reader.cancel();}
 const fields=new URLSearchParams(Buffer.concat(chunks).toString("utf8")),ticket=fields.get("ticket")??"";if([...fields].length!==1||!/^[A-Za-z0-9_-]{43}$/.test(ticket))throw new AppError("Quote navigation unavailable",403);
 const now=new Date();await rateLimit(app.repo,"quote-transfer:"+principal,30,now,1);
 const target=(app.sandbox?new URL(process.env.JOBFRAY_PUBLIC_ORIGIN??"http://localhost").protocol+"//":"https://")+(request.headers.get("host")??""),result=await app.quotes.receiveTransfer(ticket,request.headers.get("origin")??"",target,now),platform=new URL(process.env.JOBFRAY_PUBLIC_ORIGIN??"https://jobfray.com").origin;
 const {slug}=await app.quotes.appointment(result.raw,result.businessId,now),destination=result.selected?platform+"/quote#appointment":websiteUrl(slug,platform)+"#quote-appointments";
 const response=NextResponse.redirect(destination,303);response.headers.set("Cache-Control","private, no-store");response.headers.set("Referrer-Policy","no-referrer");response.headers.set("X-Robots-Tag","noindex, nofollow");
 const options={httpOnly:true,secure:secure(),sameSite:"strict" as const,path:"/",maxAge:14*86400};response.cookies.set(QUOTE_COOKIE,result.raw,options);if(result.selected)response.cookies.set(QUOTE_SELECTION_COOKIE,ticket,{...options,maxAge:300});return response;
 }catch(error){return failure(error);}}
