import {request as httpsRequest} from "node:https";
import type {Transport} from "./http";
export type MonitoringConfiguration="configured"|"unconfigured"|"invalid";
/** Secret URLs stay in this server module. Never return a parsed destination to clients. */
export function monitoringDestination(raw:string|undefined,kind:"heartbeat"|"incidents"):string|null{
 if(!raw)return null;
 try{
  const u=new URL(raw),host=["incidents.betterstack.com","uptime.betterstack.com"].includes(u.hostname);
  const path=kind==="heartbeat"?/^\/api\/v1\/heartbeat\/[A-Za-z0-9_-]{8,200}$/:/^\/api\/v1\/incoming-webhook\/[A-Za-z0-9_-]{8,200}$/;
  if(raw!==raw.trim()||u.protocol!=="https:"||!host||u.port||u.username||u.password||u.search||u.hash||!path.test(u.pathname))return null;
  return u.href;
 }catch{return null;}
}
export function monitoringConfiguration(raw:string|undefined,kind:"heartbeat"|"incidents"):MonitoringConfiguration{return !raw?"unconfigured":monitoringDestination(raw,kind)?"configured":"invalid";}
/** Bypass Next's patched fetch: secret path tokens must not become fetch trace/cache URLs. */
export const monitoringTransport:Transport=(url,init)=>new Promise((resolve,reject)=>{
 if(!monitoringDestination(url,"heartbeat")&&!monitoringDestination(url,"incidents")){reject(new Error("Monitoring destination unavailable"));return;}
 const u=new URL(url),body=typeof init.body==="string"?init.body:undefined;
 const request=httpsRequest({protocol:"https:",hostname:u.hostname,servername:u.hostname,port:443,path:u.pathname,method:body?"POST":"GET",rejectUnauthorized:true,agent:false,...(init.signal?{signal:init.signal}:{}),headers:body?{"Content-Type":"application/json","Content-Length":Buffer.byteLength(body)}:{}},response=>{
  const code=response.statusCode??502,status=Number.isInteger(code)&&code>=200&&code<=599?code:502,retry=response.headers["retry-after"];
  // Never retain provider bodies, cookies or headers other than bounded rate-limit guidance.
  response.on("error",()=>{});response.destroy();
  resolve(new Response(null,{status,headers:typeof retry==="string"&&retry.length<=100?{"Retry-After":retry}:{}}));
 });
 request.on("error",()=>reject(new Error("Monitoring request failed")));
 request.end(body);
});
/** No redirects, response bodies or exception text are retained. No retries in the request. */
export async function transmitMonitoring(url:string,body:Record<string,unknown>|undefined,transport:Transport=monitoringTransport,timeoutMs=1000,onCooldown?:(ms:number)=>void):Promise<boolean>{
 const controller=new AbortController();let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  const timeout=new Promise<false>(resolve=>{timer=setTimeout(()=>{controller.abort();resolve(false);},timeoutMs);});
  return await Promise.race([timeout,(async()=>{try{const response=await transport(url,{method:body?"POST":"GET",redirect:"error",signal:controller.signal,cache:"no-store",...(body?{headers:{"Content-Type":"application/json"},body:JSON.stringify(body)}:{})});if(response.status===429){const retry=response.headers.get("retry-after"),seconds=retry&&/^\d+$/.test(retry)?Number(retry):null,date=retry?Date.parse(retry):NaN,ms=seconds!==null?seconds*1000:Number.isFinite(date)?date-Date.now():0;if(Number.isFinite(ms)&&ms>0)onCooldown?.(Math.min(86400000,ms));}try{await response.body?.cancel();}catch{/* No response content is consumed or retained. */}return response.status>=200&&response.status<300;}catch{return false;}})()]);
 }finally{if(timer)clearTimeout(timer);}
}
