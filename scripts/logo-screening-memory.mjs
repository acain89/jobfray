// Test-only preload for measuring the combined local Next/OCR process. No production hooks.
import {writeFileSync} from "node:fs";
import {resolve,sep} from "node:path";
const destination=process.env.JF_LOGO_MEMORY_PROFILE;
if(destination){
 if(process.env.JOBFRAY_SANDBOX!=="1"||process.env.JOBFRAY_LOCAL_TEST!=="1"||!resolve(destination).startsWith(resolve("artifacts/final-refinement")+sep))throw Error("Isolated memory profile required");
 let peak=0;const start=process.cpuUsage(),began=Date.now();
 const timer=setInterval(()=>{peak=Math.max(peak,process.memoryUsage().rss);writeFileSync(destination,JSON.stringify({platform:process.platform,peakRssMiB:Math.round(peak/1048576),currentRssMiB:Math.round(process.memoryUsage().rss/1048576),elapsedMs:Date.now()-began,cpu:process.cpuUsage(start),starterLimitMiB:512}));},50);timer.unref();
}
