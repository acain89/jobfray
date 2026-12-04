/* eslint-disable @typescript-eslint/no-require-imports -- Standalone Node OCR subprocess; no TypeScript loader or new runtime dependency. */
"use strict";
// One request per OS process. Exit reclaims WASM/native memory and every OCR thread.
const {scanLogo}=require("../lib/core/logo-screening-engine.cjs");let phase="startup",peak=process.memoryUsage().rss;
const usage=()=>{peak=Math.max(peak,process.memoryUsage().rss);if(process.connected)process.send({type:"usage",rssBytes:process.memoryUsage().rss,peakRssBytes:peak,phase});};
const timer=setInterval(usage,25);
process.once("disconnect",()=>process.exit(1));
process.once("message",async input=>{
 let code="ENGINE";try{if(!input||!(input.bytes instanceof Uint8Array))throw Error();await scanLogo(Buffer.from(input.bytes),value=>{phase=value;usage();});code="OK";}catch(error){if(error?.screeningCode==="CONTACT"||error?.screeningCode==="CLARITY")code=error.screeningCode;}
 clearInterval(timer);usage();if(process.connected)process.send({type:"result",code,peakRssBytes:peak},()=>process.exit(0));else process.exit(1);
});
