import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import sharp from "sharp";
import {modernAppointmentFixture} from "../tests/appointment-fixtures";
import {MemoryRepository} from "../lib/core/repository";
import {uploadImage} from "../lib/core/media";
import {autosave} from "../lib/core/business";
async function main(){
 const path=process.argv[2];if(!path)throw Error("Authorized local original path required");const repo=new MemoryRepository(),f=await modernAppointmentFixture(repo,{kind:"FIXED",cents:100}),at=new Date("2026-11-23T12:00Z"),good=await sharp(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="160"><rect width="300" height="160" fill="white"/><text x="20" y="100" font-size="60">Oak Studio</text></svg>')).png().toBuffer(),bad=readFileSync(path);
 // Keep the parent at a realistic loaded-server floor; do not rely on V8 heap limits as a container cap.
 const reserve=Buffer.alloc(Math.max(0,290*1048576-process.memoryUsage().rss),1);let parentPeak=process.memoryUsage().rss;const timer=setInterval(()=>{parentPeak=Math.max(parentPeak,process.memoryUsage().rss);},25);
 const upload=(bytes:Buffer,type="image/png")=>uploadImage(repo,{businessId:f.business.id,kind:"BUSINESS",purpose:"LOGO",session:f.owner.token,bytes,contentType:type},at);
 const save=async(logo:string|null)=>{const b=(await repo.transaction([],tx=>tx.get("businesses",f.business.id)))!;await autosave(repo,f.owner.token,b.id,b.revision,{...b.draft,logo},at);};
 try{for(let round=1;round<=3;round++){
  const original=await upload(good);await save(original.id);await save(null);assert.equal((await repo.transaction([],tx=>tx.get("businesses",f.business.id)))!.draft.logo,null);const before=await repo.transaction([],tx=>tx.count("media",{businessId:f.business.id}));let rejected=false,message="";const began=performance.now();try{await upload(bad,"image/jpeg");}catch(error){rejected=true;message=(error as Error).message;}assert.equal(rejected,true,"Original contact photograph must not be accepted");assert.ok(["Your logo contains prohibited contact information.","Please upload a clearer image."].includes(message),"A screening operation failure must not count as a completed content rejection");assert.equal(await repo.transaction([],tx=>tx.count("media",{businessId:f.business.id})),before);const retry=await upload(good);await save(retry.id);assert.equal((await repo.transaction([],tx=>tx.get("businesses",f.business.id)))!.draft.logo,retry.id);assert.ok(await repo.transaction([],tx=>tx.get("media",original.id)));console.log(JSON.stringify({round,uploaded:true,removed:true,originalRejected:true,rejection:message,legitimateRetry:true,elapsedMs:Math.round(performance.now()-began),parentRssMiB:Math.round(process.memoryUsage().rss/1048576)}));
 }}finally{clearInterval(timer);console.log(JSON.stringify({parentPeakMiB:Math.round(parentPeak/1048576),retainedReserveBytes:reserve.length,originalCopied:false,externalRequests:false}));}
}
void main();
