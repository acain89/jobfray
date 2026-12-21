import {fork,type ChildProcess} from "node:child_process";
import {resolve} from "node:path";
import {AppError} from "./validation";
import {prohibitedLogoText,LOGO_CONTACT_MESSAGE} from "./logo-screening-engine.cjs";
export {prohibitedLogoText,LOGO_CONTACT_MESSAGE};
let busy=false;
const unavailable=()=>new AppError("Unable to check your logo. Please try again.",503);
/** OCR is isolated in a disposable OS process; release admission only after its close event. */
export async function screenLogo(bytes:Buffer):Promise<{version:1;elapsedMs:number;peakRssBytes:number}>{
 const began=performance.now(),diagnostic=(reason:string,phase:string,peakRssBytes=process.memoryUsage().rss)=>console.error(JSON.stringify({event:"logo_screening_failure",reason,phase,elapsedMs:Math.round(performance.now()-began),rssMiB:Math.round(process.memoryUsage().rss/1048576),peakCombinedMiB:Math.round(peakRssBytes/1048576)}));
 if(process.memoryUsage().rss>320*1048576){diagnostic("memory_admission","admission");throw unavailable();}
 if(busy){diagnostic("concurrent_request","admission");throw new AppError("Unable to check your logo. Please try again.",429);}
 busy=true;let child:ChildProcess|undefined,timer:ReturnType<typeof setTimeout>|undefined,reason="engine",phase="startup",peak=process.memoryUsage().rss;
 try{return await new Promise((accept,reject)=>{
  let code:string|undefined;
  // No provider credentials, images, OCR text, or customer data in arguments/environment/logs.
  const env={...Object.fromEntries(Object.entries(process.env).filter(([key])=>["PATH","SYSTEMROOT","WINDIR","TEMP","TMP"].includes(key.toUpperCase()))),NODE_ENV:process.env.NODE_ENV??"production"};
  child=fork(resolve(process.cwd(),"scripts/logo-screening-child.cjs"),[],{serialization:"advanced",stdio:["ignore","ignore","ignore","ipc"],execArgv:["--max-old-space-size=96","--max-semi-space-size=4"],env,windowsHide:true});
  child.on("error",()=>{reason="spawn_or_ipc";child?.kill("SIGKILL");});
  child.on("message",(message:unknown)=>{
   if(!message||typeof message!=="object")return;const v=message as Record<string,unknown>;
   if(v.type==="usage"&&typeof v.rssBytes==="number"&&Number.isFinite(v.rssBytes)&&v.rssBytes>0){phase=["startup","decode","initialization","recognition"].includes(String(v.phase))?String(v.phase):"engine";peak=Math.max(peak,process.memoryUsage().rss+v.rssBytes);if(peak>448*1048576){reason="memory_limit";child?.kill("SIGKILL");}}
   if(v.type==="result"&&["OK","CONTACT","CLARITY","ENGINE"].includes(String(v.code)))code=String(v.code);
  });
  child.once("close",(exit,signal)=>{
   clearTimeout(timer);
   if(exit!==0||reason!=="engine"||!code||code==="ENGINE"){console.error(JSON.stringify({event:"logo_screening_process_exit",exitCode:exit,signal:signal??null}));diagnostic(reason,phase,peak);reject(unavailable());return;}
   if(code!=="OK"){diagnostic(code==="CONTACT"?"contact":"clarity",phase,peak);reject(new AppError(code==="CONTACT"?LOGO_CONTACT_MESSAGE:"Please upload a clearer image.",422));return;}
   const result={version:1 as const,elapsedMs:Math.round(performance.now()-began),peakRssBytes:peak};console.info(JSON.stringify({event:"logo_screening_complete",elapsedMs:result.elapsedMs,peakCombinedMiB:Math.round(peak/1048576)}));accept(result);
  });
  timer=setTimeout(()=>{reason="timeout";child?.kill("SIGKILL");},25000);
  try{child.send({bytes},error=>{if(error){reason="spawn_or_ipc";child?.kill("SIGKILL");}});}catch{reason="spawn_or_ipc";child.kill("SIGKILL");}
 });}catch(error){if(error instanceof AppError)throw error;diagnostic("spawn",phase,peak);throw unavailable();}finally{clearTimeout(timer);busy=false;}
}
