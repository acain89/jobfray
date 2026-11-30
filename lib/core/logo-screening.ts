import {Worker as NodeWorker} from "node:worker_threads";
import sharp from "sharp";
import english from "@tesseract.js-data/eng";
import {createWorker,PSM,type Worker} from "tesseract.js";
import {BinaryBitmap,HybridBinarizer,QRCodeReader,RGBLuminanceSource} from "@zxing/library";
import {AppError} from "./validation";
export const LOGO_CONTACT_MESSAGE="Your logo contains prohibited contact information.";
/** Deliberately specific: ordinary names, short numbers, and generic service descriptions are allowed. */
export function prohibitedLogoText(value:string):boolean {
 const t=value.normalize("NFKC");
 return /(?:https?:\/\/|www\.|mailto:|tel:)|[a-z0-9._%+-]+\s*@\s*[a-z0-9.-]+\.[a-z]{2,}|\b[a-z0-9-]+\.(?:com|net|org|io|app|biz|co|us|info|online|site|xyz|dev|me|pro|shop|store|services|ai|link|page|live|website|tech|tv)\b|\+\d(?:[ ().-]*\d){7,14}\b|\b\d{3}[- .]\d{4}\b|(?:\+?1[ .-]?)?\(?[2-9]\d{2}\)?[ .-]*\d{3}[ .-]*\d{4}\b|\b\d{1,6}\s+(?:[a-z0-9.'-]+\s+){1,5}(?:street|st|road|rd|lane|ln|avenue|ave|drive|dr|court|ct|boulevard|blvd|way|highway|hwy)\b|\b(?:book|reserve|schedule)\s+(?:online|at|via|now|on\s+(?:our|my)\s+website)|\b(?:call|text|email|whatsapp)\s+(?:us|me|at)|\bscan\s+(?:to\s+book|for\s+(?:booking|appointments))/i.test(t);
}
let busy=false;
/** One bounded, local worker per scan, terminated afterward. No images or OCR text leave the process. */
export async function screenLogo(bytes:Buffer):Promise<{version:1;elapsedMs:number;peakRssBytes:number}> {
 const diagnostic=(reason:string,phase:string,elapsedMs=0)=>console.error(JSON.stringify({event:"logo_screening_failure",reason,phase,elapsedMs,rssMiB:Math.round(process.memoryUsage().rss/1048576)}));
 if(process.memoryUsage().rss>320*1048576){diagnostic("memory_admission","admission");throw new AppError("Unable to check your logo. Please try again.",503);}
 if(busy){diagnostic("concurrent_request","admission");throw new AppError("Unable to check your logo. Please try again.",429);}
 busy=true;const began=performance.now();let worker:Worker|undefined,timedOut=false,rejectLimit:((e:Error)=>void)|undefined,peak=process.memoryUsage().rss,phase="decode",reason="engine";
 const memory=setInterval(()=>{peak=Math.max(peak,process.memoryUsage().rss);if(peak>480*1048576){reason="memory_limit";timedOut=true;rejectLimit?.(new AppError("Unable to check your logo. Please try again.",503));}},25);memory.unref();
 let timeout:ReturnType<typeof setTimeout>|undefined;
 const operation=(async()=>{
  const image=await sharp(bytes,{limitInputPixels:24000000}).rotate().flatten({background:"#ffffff"}).resize({width:1280,height:1280,fit:"inside",withoutEnlargement:true}).png().toBuffer();
  const transparent=(await sharp(bytes).metadata()).hasAlpha&&!(await sharp(bytes).stats()).isOpaque;
  const images=[image,...(transparent?[await sharp(bytes).rotate().flatten({background:"#202020"}).resize({width:1280,height:1280,fit:"inside",withoutEnlargement:true}).png().toBuffer()]:[])];
  let qr=false;
  for(const source of images){
   const raw=await sharp(source).ensureAlpha().raw().toBuffer({resolveWithObject:true}),gray=new Uint8ClampedArray(raw.info.width*raw.info.height);
   for(let i=0;i<gray.length;i++)gray[i]=(raw.data[i*4]!+2*raw.data[i*4+1]!+raw.data[i*4+2]!)/4;
   const luminance=new RGBLuminanceSource(gray,raw.info.width,raw.info.height);
   for(const pixels of [luminance,luminance.invert()])try{new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(pixels)));qr=true;break;}catch{ /* No confidently decoded QR symbol. */ }
   if(qr)break;
  }
  if(qr)throw new AppError(LOGO_CONTACT_MESSAGE,422);
  if(timedOut)throw new AppError("Unable to check your logo. Please try again.",503);
  phase="initialization";worker=await createWorker("eng",1,{langPath:english.langPath,gzip:english.gzip,cacheMethod:"none"});
  if(timedOut)return;
  await worker.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT,user_defined_dpi:"150"});
  phase="recognition";let strongestConfidence=0,mostText=0;
  for(const source of images)for(const angle of [0,90,180,270]){
   if(timedOut)return;
   const rotated=await sharp(source).rotate(angle).grayscale().normalize().png().toBuffer();
   const {data}=await worker.recognize(rotated,{}, {text:true});
   if(data.text.replace(/\s/g,"").length>=12){strongestConfidence=Math.max(strongestConfidence,data.confidence);mostText=Math.max(mostText,data.text.replace(/\s/g,"").length);}
   // A complete contact pattern is stronger evidence than global OCR confidence for stylized lettering.
   if(prohibitedLogoText(data.text))throw new AppError(LOGO_CONTACT_MESSAGE,422);
  }
  if(mostText>=12&&strongestConfidence<30)throw new AppError("Please upload a clearer image.",422);
  return {version:1 as const,elapsedMs:Math.round(performance.now()-began),peakRssBytes:Math.max(peak,process.memoryUsage().rss)};
 })();
 try {
  const result=await Promise.race([operation,new Promise<never>((_,reject)=>{rejectLimit=reject;timeout=setTimeout(()=>{reason="timeout";timedOut=true;reject(new AppError("Unable to check your logo. Please try again.",503));},25000);})]);
  if(!result)throw new AppError("Unable to check your logo. Please try again.",503);return result;
 }catch(error){diagnostic(error instanceof AppError&&error.status===422?error.message===LOGO_CONTACT_MESSAGE?"contact":"clarity":reason,phase,Math.round(performance.now()-began));if(error instanceof AppError)throw error;throw new AppError("Unable to check your logo. Please try again.",503);}
 finally{clearTimeout(timeout);clearInterval(memory);
  const release=async()=>{const native=(worker as unknown as {worker?:unknown}|undefined)?.worker;try{try{await worker?.terminate();}finally{if(native instanceof NodeWorker)await native.terminate();}}catch{diagnostic("cleanup","cleanup",Math.round(performance.now()-began));throw new AppError("Unable to check your logo. Please try again.",503);}finally{busy=false;}};
  if(timedOut&&!worker){void operation.catch(()=>{}).finally(release).catch(()=>{});}else{void operation.catch(()=>{});await release();}
 }
}
