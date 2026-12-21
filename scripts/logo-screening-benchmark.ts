// Isolated synthetic fixtures only. OCR text is never written to a log.
import sharp from "sharp";
import {mkdir,writeFile} from "node:fs/promises";
import {screenLogo,LOGO_CONTACT_MESSAGE} from "../lib/core/logo-screening";
import {qrSvg} from "../lib/core/qr";
async function main(){
const output=process.env.JF_LOGO_BENCHMARK_OUTPUT??"artifacts/final-refinement/screening";await mkdir(output,{recursive:true});
const svg=(text:string,font="Arial")=>Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="360"><rect width="1000" height="360" fill="white"/><text x="40" y="180" font-family="${font}" font-size="64" fill="black">${text.replaceAll("&","&amp;")}</text></svg>`);
const strokes:Record<string,string>={"0":"M5 1 C-1 1 -1 14 5 14 C11 14 11 1 5 1", "1":"M2 4 L6 1 L6 14", "2":"M1 3 C2 -1 11 0 9 5 L1 14 L10 14", "3":"M1 2 C10 -2 12 6 5 7 C13 7 11 17 1 13", "4":"M8 14 L8 0 L0 9 L11 9", "5":"M10 1 L1 1 L1 7 C13 3 13 17 1 13", "6":"M9 1 C-2 4 -1 17 6 14 C13 12 9 5 2 8", "7":"M0 1 L11 1 L3 14", "8":"M5 7 C-5 0 13 -3 10 4 C8 7 -2 8 0 12 C2 17 15 14 10 9 L5 7", "9":"M9 7 C-2 12 -2 -2 7 1 C13 3 8 13 2 14", "-":"M1 8 L9 8"};
const freehand=Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="300"><rect width="1000" height="300" fill="#fffdf7"/><g transform="translate(50 70) scale(5)" fill="none" stroke="#292927" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round">${Array.from("512-555-0123").map((c,i)=>`<path transform="translate(${i*15} 0) rotate(${i%3-1})" d="${strokes[c]}"/>`).join("")}</g></svg>`);
const fixtures=[
 {name:"legitimate-alphanumeric-username",bytes:svg("user44172017835"),prohibited:false},
 {name:"legitimate-numbered-studio",bytes:svg("Studio 54 - Since 2026"),prohibited:false},
 {name:"legitimate-alphanumeric-reference",bytes:svg("TeamA5125550123"),prohibited:false},
 {name:"transparent-white-phone",bytes:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="360"><text x="40" y="180" font-family="Arial" font-size="64" fill="white">512-555-0123</text></svg>'),prohibited:true},
 {name:"printed-phone",bytes:svg("512-555-0123"),prohibited:true},
 {name:"printed-address",bytes:svg("123 Maple Street"),prohibited:true},
 {name:"printed-email",bytes:svg("hello@example.com"),prohibited:true},
 {name:"printed-url",bytes:svg("https://example.com"),prohibited:true},
 {name:"booking",bytes:svg("Book online at example.com"),prohibited:true},
 {name:"handwriting-phone",bytes:svg("512-555-0123","Segoe Print"),prohibited:true},
 {name:"handwriting-address",bytes:svg("123 Maple Street","Segoe Print"),prohibited:true},
 {name:"sideways-phone",bytes:await sharp(svg("512-555-0123","Segoe Print")).rotate(90).png().toBuffer(),prohibited:true},
 {name:"upside-down-address",bytes:await sharp(svg("123 Maple Street")).rotate(180).png().toBuffer(),prohibited:true},
 {name:"freehand-phone",bytes:freehand,prohibited:true},
 {name:"cursive-address",bytes:svg("123 Maple Street","Pristina"),prohibited:true},
 {name:"inverse-sideways-qr",bytes:await sharp(Buffer.from(qrSvg("https://example.com/book"))).negate({alpha:false}).rotate(90).png().toBuffer(),prohibited:true},
 {name:"qr",bytes:Buffer.from(qrSvg("https://example.com/book")),prohibited:true},
 {name:"transparent-business-name",bytes:Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="360"><text x="40" y="180" font-family="Arial" font-size="64" fill="white">Oak Garden Studio</text></svg>'),prohibited:false},
 {name:"business-name",bytes:svg("Maple Street Studio"),prohibited:false},
 {name:"ordinary-text",bytes:svg("Route 66 Garden Care"),prohibited:false},
];
const results=[];
for(const f of fixtures){const bytes=await sharp(f.bytes).png().toBuffer();await writeFile(`${output}/${f.name}.png`,bytes);const began=performance.now(),baseline=process.memoryUsage().rss;let peak=baseline;const timer=setInterval(()=>{peak=Math.max(peak,process.memoryUsage().rss);},10);let rejected=false,error="";try{await screenLogo(bytes);}catch(e){error=(e as Error).message;rejected=error===LOGO_CONTACT_MESSAGE;}finally{clearInterval(timer);}results.push({name:f.name,expectedProhibited:f.prohibited,rejected,error,elapsedMs:Math.round(performance.now()-began),baselineRssMiB:Math.round(baseline/1048576),peakRssMiB:Math.round(peak/1048576)});console.log(JSON.stringify(results.at(-1)));}
await writeFile(`${output}/results.json`,JSON.stringify({platform:process.platform,node:process.version,starterLimitMiB:512,fixtures:"Synthetic typeset and handwriting-style Segoe Print; not a guarantee for real handwriting",results},null,2));
if(results.some(r=>r.rejected!==r.expectedProhibited||r.error!==""&&r.error!==LOGO_CONTACT_MESSAGE))process.exitCode=1;

}
void main();
