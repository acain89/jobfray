// Public, read-only post-deployment checks. Never logs in or modifies a draft.
import assert from "node:assert/strict";
import {mkdir,writeFile} from "node:fs/promises";
const report={time:new Date().toISOString(),searches:[]};
for(const query of ["zip=77575","zip=78701","zip=10001","zip=%2077575%20","zip=77575&q=zzjobfrayacceptancenomatch77575"]){
 const response=await fetch("https://jobfray.com/find?"+query,{redirect:"error",signal:AbortSignal.timeout(30000)}),html=await response.text();
 report.searches.push({query,status:response.status,systemFailure:html.includes("Search is temporarily unavailable")||html.includes('role="alert"'),zeroMatches:html.includes("No matching workers found in this area."),results:html.includes('aria-label="Search results"'),charcoalTheme:/name="theme-color" content="#36454F"/i.test(html)});
}
const response=await fetch("https://jobfray.com/manifest.webmanifest",{redirect:"error",signal:AbortSignal.timeout(30000)}),manifest=await response.json();
report.manifest={status:response.status,theme:manifest.theme_color,background:manifest.background_color,cacheControl:response.headers.get("cache-control")};
await mkdir("artifacts/review3",{recursive:true});await writeFile("artifacts/review3/production-public.json",JSON.stringify(report,null,2));console.log(JSON.stringify(report));
if(!process.argv.includes("--baseline")){
 for(const check of report.searches){assert.equal(check.status,200,check.query);assert.equal(check.systemFailure,false,check.query);assert.ok(check.zeroMatches||check.results,check.query);assert.equal(check.charcoalTheme,true,check.query);}
 assert.equal(report.searches.at(-1).zeroMatches,true);assert.equal(report.manifest.theme.toUpperCase(),"#36454F");assert.equal(report.manifest.background.toUpperCase(),"#FAF9F6");
 assert.match(report.manifest.cacheControl??"",/no-cache|no-store|max-age=0/);
}
