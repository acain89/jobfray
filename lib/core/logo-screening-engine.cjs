/* eslint-disable @typescript-eslint/no-require-imports -- Standalone Node OCR subprocess; no TypeScript loader or new runtime dependency. */
"use strict";
const LOGO_CONTACT_MESSAGE="Your logo contains prohibited contact information.";
/** Deliberately specific: ordinary names, short numbers, and generic service descriptions are allowed. */
function prohibitedLogoText(value) {
 const t=value.normalize("NFKC");
 return /(?:https?:\/\/|www\.|mailto:|tel:)|[a-z0-9._%+-]+\s*@\s*[a-z0-9.-]+\.[a-z]{2,}|\b[a-z0-9-]+\.(?:com|net|org|io|app|biz|co|us|info|online|site|xyz|dev|me|pro|shop|store|services|ai|link|page|live|website|tech|tv)\b|\+\d(?:[ ().-]*\d){7,14}\b|\b\d{3}[- .]\d{4}\b|(?<![a-z0-9_])(?:\+?1[ .-]?)?\(?[2-9]\d{2}\)?[ .-]*\d{3}[ .-]*\d{4}\b|\b\d{1,6}\s+(?:[a-z0-9.'-]+\s+){1,5}(?:street|st|road|rd|lane|ln|avenue|ave|drive|dr|court|ct|boulevard|blvd|way|highway|hwy)\b|\b(?:book|reserve|schedule)\s+(?:online|at|via|now|on\s+(?:our|my)\s+website)|\b(?:call|text|email|whatsapp)\s+(?:us|me|at)|\bscan\s+(?:to\s+book|for\s+(?:booking|appointments))/i.test(t);
}

async function scanLogo(bytes,phase){
 const sharp=require("sharp"),english=require("@tesseract.js-data/eng"),{createWorker,PSM}=require("tesseract.js"),{BinaryBitmap,HybridBinarizer,QRCodeReader,RGBLuminanceSource}=require("@zxing/library");
 sharp.cache(false);sharp.concurrency(1);phase("decode");
 const image=await sharp(bytes,{limitInputPixels:24000000}).rotate().flatten({background:"#ffffff"}).resize({width:1280,height:1280,fit:"inside",withoutEnlargement:true}).png().toBuffer();
 const transparent=(await sharp(bytes).metadata()).hasAlpha&&!(await sharp(bytes).stats()).isOpaque;
 const images=[image,...(transparent?[await sharp(bytes).rotate().flatten({background:"#202020"}).resize({width:1280,height:1280,fit:"inside",withoutEnlargement:true}).png().toBuffer()]:[])];
 for(const source of images){
  const raw=await sharp(source).ensureAlpha().raw().toBuffer({resolveWithObject:true}),gray=new Uint8ClampedArray(raw.info.width*raw.info.height);
  for(let i=0;i<gray.length;i++)gray[i]=(raw.data[i*4]+2*raw.data[i*4+1]+raw.data[i*4+2])/4;
  const luminance=new RGBLuminanceSource(gray,raw.info.width,raw.info.height);
  for(const pixels of [luminance,luminance.invert()]){let qr=false;try{new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(pixels)));qr=true;}catch{}if(qr)throw Object.assign(Error(),{screeningCode:"CONTACT"});}
 }
 // Use the package's smaller bundled integer LSTM model with the existing
 // LSTM-only core to reduce language-data allocations during initialization.
 const path=require("node:path");
 let strongestConfidence=0,mostText=0;
 // Reclaim the WASM recognition heap between orientations rather than accumulating
 // high-water allocations for several differently shaped images in one worker.
 for(const source of images)for(const angle of [0,90,180,270]){
  phase("initialization");const worker=await createWorker("eng",1,{langPath:path.join(english.langPath,"..","4.0.0_best_int"),gzip:english.gzip,cacheMethod:"none"});
  try{
   await worker.setParameters({tessedit_pageseg_mode:PSM.SPARSE_TEXT,user_defined_dpi:"150"});phase("recognition");
   // PNG defaults to RGB even after grayscale; retain one channel at the same resolution.
   const rotated=await sharp(source).rotate(angle).grayscale().normalize().toColourspace("b-w").png().toBuffer(),{data}=await worker.recognize(rotated,{}, {text:true});
   if(data.text.replace(/\s/g,"").length>=12){strongestConfidence=Math.max(strongestConfidence,data.confidence);mostText=Math.max(mostText,data.text.replace(/\s/g,"").length);}
   if(prohibitedLogoText(data.text))throw Object.assign(Error(),{screeningCode:"CONTACT"});
  }finally{await worker.terminate();}
 }
 if(mostText>=12&&strongestConfidence<30)throw Object.assign(Error(),{screeningCode:"CLARITY"});

}
module.exports={prohibitedLogoText,LOGO_CONTACT_MESSAGE,scanLogo};
