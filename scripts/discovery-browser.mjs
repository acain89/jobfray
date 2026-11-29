import {confirmBrowserGeography} from "./public-geography-http-fixture.mjs";
import { localBrowserOptions } from "./local-browser-options.mjs";
// Local synthetic acceptance only; provider transport is mocked by the sandbox.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import { mkdir,writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const clean=Object.fromEntries(Object.entries(process.env).filter(([k])=>["PATH","SYSTEMROOT","WINDIR","COMSPEC","PATHEXT","TEMP","TMP","USERPROFILE","APPDATA","LOCALAPPDATA"].includes(k.toUpperCase())));
const probe=net.createServer();await new Promise(r=>probe.listen(0,"127.0.0.1",r));const port=probe.address().port;await new Promise(r=>probe.close(r));
const origin=`http://127.0.0.1:${port}`,output=resolve(process.env.DISCOVERY_ARTIFACT_DIR??"artifacts/discovery-11/browser");await mkdir(output,{recursive:true});
const server=spawn(process.execPath,["--import","./scripts/verification-network-guard.mjs","node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",String(port)],{env:{...clean,JOBFRAY_SANDBOX:"1",JOBFRAY_LOCAL_TEST:"1",JOBFRAY_PUBLIC_ORIGIN:origin,NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
let logs="",browser;server.stdout.on("data",v=>logs+=v);server.stderr.on("data",v=>logs+=v);
const evidence={checks:[],scans:[],pageErrors:[]};
try{
 let ready=false;for(let i=0;i<120;i++){try{if((await fetch(origin+"/api/health")).ok){ready=true;break;}}catch{}if(server.exitCode!==null)throw Error(logs);await new Promise(r=>setTimeout(r,250));}assert.ok(ready);
 browser=await chromium.launch(localBrowserOptions());const context=await browser.newContext();await context.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const get=async op=>{const r=await context.request.get(origin+"/api/core?op="+op);assert.equal(r.status(),200);return r.json();};
 const post=async(op,data,status=200)=>{const csrf=(await get("session")).csrf,r=await context.request.post(origin+"/api/core",{headers:{Origin:origin,"x-csrf-token":csrf},data:{op,data}}),body=await r.json();assert.equal(r.status(),status,op+": "+JSON.stringify(body));return body;};
 const id=crypto.randomUUID().slice(0,8),email=`catalog-${id}@example.test`,password="Synthetic catalog password 42!";
 await post("register",{email,password});await post("verify-email",{token:(await get("sandbox-inbox")).items.find(i=>i.destination===email&&i.kind==="VERIFY_EMAIL").body});await post("login",{email,password});
 const b=await post("save-profile",{name:"Garden Workshop "+id,slug:"catalog-workshop-"+id,category:"Local services",description:"Synthetic local services",email,phone:"+15125550123",address:"100 Test Lane, Austin, TX 78701",addressPublic:false,city:"Austin",zip:"78701",latitude:0,longitude:0,timeZone:"America/Chicago",modes:["SERVICE"],directory:true});
 const hours={weekly:Object.fromEntries(Array.from({length:7},(_,i)=>[String(i),[{start:0,end:1440}]])),exceptions:{},blocked:[]},resource=await post("save-resource",{businessId:b.id,resource:{name:"Shared appointments",capacity:3,hours}});
 await post("autosave",{businessId:b.id,revision:b.revision,design:true,content:{headline:"Professional local help",description:"Synthetic catalog acceptance",gallery:[],testimonials:[],theme:{page:0,components:0,trim:0,button:"SOFT",letters:0}}});

 await post("save-worker-details",{businessId:b.id,workerName:"Synthetic worker",licensed:"YES",insured:"NO"});
 for(const [name,price,fulfillments] of [["Lawn care",{kind:"FIXED",cents:4500},["MOBILE","STOREFRONT"]],["Garden maintenance",{kind:"ESTIMATED",minimumCents:5000,maximumCents:9000},["MOBILE"]],["Landscape plan",{kind:"QUOTE_REQUIRED"},["STOREFRONT"]]])await post("save-offering",{businessId:b.id,offering:{name,description:"Careful local garden work",photos:[],active:true,resourceId:resource.id,configurations:[{mode:"SERVICE",price,fulfillments,radiusMiles:25,durationMinutes:60,bufferBefore:15,bufferAfter:15,noticeMinutes:0}]}});
 await confirmBrowserGeography(post,get,b.id);await post("publish",{businessId:b.id});
 await context.clearCookies();
 const page=await context.newPage();page.on("pageerror",e=>evidence.pageErrors.push(e.message));
 const scan=async label=>{for(const width of [320,390,768,1280]){await page.setViewportSize({width,height:900});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,label+" overflow "+width);const a=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();evidence.scans.push({label,width,violations:a.violations.map(v=>v.id)});assert.equal(a.violations.length,0,JSON.stringify(a.violations));if(label==="matching-results"&&[390,1280].includes(width))await page.screenshot({path:resolve(output,`discovery-${width}.png`),fullPage:true});}};
 await page.goto(origin+"/find");await page.getByRole("heading",{name:"Where do you need a service?"}).waitFor();assert.equal(await page.getByRole("button",{name:"Install App",exact:true}).count(),0);await scan("location-entry");
 await page.getByLabel("What service do you need?",{exact:true}).fill("Garden Workshop "+id);await page.getByLabel("ZIP code",{exact:true}).fill("78701");await page.getByRole("button",{name:"Find Local Workers",exact:true}).click();await page.getByRole("link",{name:b.name,exact:true}).waitFor();await page.getByText(/Fixed service price:.*45.00/).waitFor();await page.getByText(/Estimated service price:.*50.00.*90.00/).waitFor();await page.getByText("Free quote before appointment booking",{exact:true}).waitFor();await scan("matching-results");
 const html=await page.content();for(const secret of ["100 Test Lane",email,"+15125550123",'"latitude":', '"longitude":'])assert.equal(html.includes(secret),false,secret);assert.equal(await page.getByRole("link",{name:/^View Website for /}).count(),1);
 await page.getByRole("link",{name:/^View Website for /}).click();await page.getByRole("heading",{name:"Professional local help",exact:true}).waitFor();const returnLink=page.getByRole("link",{name:"Discover other local services"});assert.ok((await returnLink.getAttribute("href")).includes("q=Garden"));await returnLink.click();await page.getByRole("link",{name:b.name,exact:true}).waitFor();
 await page.goto(origin+"/find?zip=78701&licensed=1&q="+encodeURIComponent(b.name));await page.getByRole("link",{name:b.name,exact:true}).waitFor();await page.goto(origin+"/find?zip=78701&insured=1&q="+encodeURIComponent(b.name));await page.getByRole("heading",{name:"No matching workers found in this area.",exact:true}).waitFor();await scan("zero-results");
 await page.goto(origin+"/find?zip=bad");await page.getByRole("alert").filter({hasText:"five-digit ZIP"}).waitFor();await scan("invalid-zip");
 await page.goto(origin+"/find?zip=78701");await page.getByRole("link",{name:b.name,exact:true}).waitFor();assert.equal(await page.locator('form[role="search"] input').count(),2);assert.equal(await page.getByText("Filter results",{exact:true}).count(),0);assert.equal(await page.getByRole("button",{name:"Use my location",exact:true}).count(),0);await page.getByLabel("What service do you need?",{exact:true}).focus();await page.keyboard.press("Tab");assert.equal(await page.getByLabel("ZIP code",{exact:true}).evaluate(el=>el===document.activeElement),true);await page.keyboard.press("Tab");assert.equal(await page.getByRole("button",{name:"Find Local Workers",exact:true}).evaluate(el=>el===document.activeElement),true);await scan("simple-search-keyboard");
 evidence.checks.push("Actual local browser: business search, all three prices, privacy, canonical sandbox links, search return criteria, legacy URL compatibility, ZIP-only search, zero-result distinction, invalid ZIP, actual keyboard order and removed optional controls, prohibited-route PWA absence");assert.equal(evidence.pageErrors.length,0,JSON.stringify(evidence.pageErrors));console.log(JSON.stringify({checks:evidence.checks,scans:evidence.scans.length,violations:0,pageErrors:0}));
}finally{await writeFile(resolve(output,"results.json"),JSON.stringify(evidence,null,2));await browser?.close();if(server.exitCode===null){const done=new Promise(r=>server.once("exit",r));server.kill();await done;}}
