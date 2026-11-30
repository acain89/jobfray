import sharp from "sharp";
import {screenLogo} from "../lib/core/logo-screening";
// Authorized local file only. Never copies the photo or records recognized text.
async function main(){
 const original=process.argv[2];if(!original)throw Error("Authorized local path required");
 let peak=process.memoryUsage().rss;const timer=setInterval(()=>{peak=Math.max(peak,process.memoryUsage().rss);},25);
 try{
  const bad=await sharp(original).rotate().resize({width:1920,height:1920,fit:"inside"}).webp({quality:82}).toBuffer(),good=await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="160"><rect width="300" height="160" fill="white"/><text x="20" y="100" font-size="60">Oak Studio</text></svg>')).png().toBuffer();
  for(let i=0;i<6;i++){const began=performance.now(),before=process.memoryUsage().rss;let accepted=false,message="";try{await screenLogo(i%2?good:bad);accepted=true;}catch(e){message=(e as Error).message;}console.log(JSON.stringify({attempt:i+1,kind:i%2?"legitimate":"original",accepted,message,ms:Math.round(performance.now()-began),beforeMiB:Math.round(before/1048576),afterMiB:Math.round(process.memoryUsage().rss/1048576)}));}
 }finally{clearInterval(timer);console.log(JSON.stringify({sampledProcessPeakMiB:Math.round(peak/1048576)}));}
}
void main();
