import { localBrowserOptions } from "./local-browser-options.mjs";
// Local sandbox acceptance only. Never connects to live databases or providers.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import net from "node:net";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { chromium } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
const clean=Object.fromEntries(Object.entries(process.env).filter(([key])=>["PATH","SYSTEMROOT","WINDIR","COMSPEC","PATHEXT","TEMP","TMP","USERPROFILE","APPDATA","LOCALAPPDATA"].includes(key.toUpperCase())));
const probe=net.createServer();await new Promise(r=>probe.listen(0,"127.0.0.1",r));const port=probe.address().port;await new Promise(r=>probe.close(r));
const origin=`http://127.0.0.1:${port}`,output=resolve("artifacts/branding-4c"),contextKey="jf:onboarding-entry:v1";
await mkdir(output,{recursive:true});
const server=spawn(process.execPath,["--import","./scripts/verification-network-guard.mjs","node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",String(port)],{env:{...clean,JOBFRAY_SANDBOX:"1",JOBFRAY_LOCAL_TEST:"1",JOBFRAY_PUBLIC_ORIGIN:origin,NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
let logs="",browser;server.stdout.on("data",v=>{logs+=v;});server.stderr.on("data",v=>{logs+=v;});
const evidence={checks:[],accessibility:[],pageErrors:[],screenshots:[]};
try {
 let ready=false;for(let i=0;i<120;i++){try{if((await fetch(origin+"/api/health")).ok){ready=true;break;}}catch{}if(server.exitCode!==null)throw Error(logs);await new Promise(r=>setTimeout(r,250));}assert.ok(ready);
 browser=await chromium.launch(localBrowserOptions());
 const owner=await browser.newContext();await owner.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 let csrf=(await(await owner.request.get(origin+"/api/core?op=session")).json()).csrf;
 const post=async(op,data)=>{const r=await owner.request.post(origin+"/api/core",{headers:{Origin:origin,"x-csrf-token":csrf},data:{op,data}});const body=await r.json();assert.equal(r.status(),200,op+": "+JSON.stringify(body));if(body.csrf)csrf=body.csrf;return body;};
 const id=crypto.randomUUID().slice(0,8),email=`platform-${id}@example.test`,password="Synthetic local acceptance password 42!";
 await post("register",{email,password});const inbox=await(await owner.request.get(origin+"/api/core?op=sandbox-inbox")).json();await post("verify-email",{token:inbox.items.find(v=>v.destination===email&&v.kind==="VERIFY_EMAIL").body});await post("login",{email,password});
 const business=await post("save-profile",{name:"Acceptance Workshop "+id,slug:"acceptance-workshop-"+id,category:"Local services",description:"Synthetic search and dashboard acceptance fixture.",email,phone:"+15125550123",address:"100 Test Lane, Austin, TX 78701",addressPublic:false,city:"Austin",zip:"78701",latitude:0,longitude:0,timeZone:"America/Chicago",modes:["SERVICE"],directory:true});
 const hours={weekly:Object.fromEntries(Array.from({length:7},(_,i)=>[String(i),[{start:540,end:1020}]])),exceptions:{},blocked:[]};
 const resource=await post("save-resource",{businessId:business.id,resource:{name:"Acceptance capacity",capacity:1,hours}});
 await post("save-offering",{businessId:business.id,offering:{name:"Local help "+id,description:"Synthetic service for local browser acceptance.",photos:[],active:true,resourceId:resource.id,configurations:[{mode:"SERVICE",price:{kind:"FIXED",cents:5000},durationMinutes:60,bufferBefore:0,bufferAfter:0,noticeMinutes:0,fulfillments:["MOBILE","STOREFRONT"],radiusMiles:10}]}});
 await post("autosave",{businessId:business.id,revision:business.revision,design:true,content:{headline:"Independent help in your neighborhood.",description:"Synthetic local acceptance business. No production data or live providers.",gallery:[],testimonials:[],theme:{page:0,components:1,trim:0,button:"SOFT",letters:0}}});await post("save-worker-details",{businessId:business.id,workerName:"Synthetic worker",licensed:"NO",insured:"NOT_APPLICABLE"});await post("publish",{businessId:business.id});
 const context=await browser.newContext({geolocation:{latitude:30.2672,longitude:-97.7431},permissions:["geolocation"]});await context.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const page=await context.newPage();page.setDefaultTimeout(20000);page.on("pageerror",e=>evidence.pageErrors.push(e.message));
 const scan=async(label)=>{assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,label+" overflow");const r=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();evidence.accessibility.push({label,violations:r.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))});assert.equal(r.violations.length,0,JSON.stringify(evidence.accessibility.at(-1)));};
 for(const route of ["/","/for-businesses","/find","/register","/login","/recover","/terms"]){
  const response=await page.goto(origin+route);assert.equal(response.status(),200,route);await page.getByRole("heading",{level:1}).waitFor();await page.waitForTimeout(200);
  for(const img of await page.locator("img").all()){await img.scrollIntoViewIfNeeded();await img.evaluate(e=>e.decode());}await page.evaluate(()=>window.scrollTo(0,0));
  assert.equal(await page.locator(".site-header a").count(),2);assert.equal(await page.locator(".site-header").getByRole("link",{name:"Sign in",exact:true}).count(),1);assert.equal(await page.locator(".mobile-navigation").count(),0);assert.equal(await page.locator(".footer-support a").getAttribute("href"),"mailto:helpdesk@rentfray.com");assert.equal(await page.locator(".footer-support p").textContent(),"Different company. Same people.");
  for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});await scan(route+" "+width);
   if(["/","/for-businesses","/find"].includes(route)&&[390,1280].includes(width)){const name=(route==="/"?"landing":route.slice(1))+"-"+width+".png";await page.screenshot({path:resolve(output,name),fullPage:true});evidence.screenshots.push(name);}
   if(route==="/"){const cards=page.locator(".audience-card");assert.equal(await cards.count(),2);const boxes=await cards.evaluateAll(elements=>elements.map(e=>({x:e.getBoundingClientRect().x,y:e.getBoundingClientRect().y,height:e.getBoundingClientRect().height})));assert.equal(boxes[0].y===boxes[1].y,width>760);if(width>760)assert.ok(Math.abs(boxes[0].height-boxes[1].height)<1);}
   if(route==="/for-businesses"){assert.equal(await page.locator(".pricing-panels li").count(),4);assert.equal(await page.locator(".pricing-panels").evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(" ").length),width>=900?4:2);}
  }
  for(const width of [320,390,768,1280]) {
   await page.setViewportSize({width,height:900});
   if(route==="/") {
    for(const card of await page.locator(".audience-card").all()) {
     const panel=await card.locator(".entry-icon").boundingBox(),icon=await card.locator("svg").boundingBox(),button=await card.locator(".button").boundingBox();assert.ok(panel&&icon&&button);
     assert.ok(icon.width>=44&&icon.width<=48&&icon.height>=44&&icon.height<=48);assert.ok(Math.abs(icon.x+icon.width/2-panel.x-panel.width/2)<1);assert.ok(Math.abs(icon.y+icon.height/2-panel.y-panel.height/2)<1);assert.ok(Math.abs(button.width-panel.width)<1);
    }
    if(width>760){const buttons=await page.locator(".audience-card .button").evaluateAll(elements=>elements.map(e=>e.getBoundingClientRect().y));assert.ok(Math.abs(buttons[0]-buttons[1])<1);}
    const intro=await page.locator(".simple-hero .lede").evaluate(e=>({size:parseFloat(getComputedStyle(e).fontSize),weight:getComputedStyle(e).fontWeight,line:parseFloat(getComputedStyle(e).lineHeight)}));assert.ok(intro.size>=18&&intro.size<=20);assert.equal(intro.weight,"400");assert.ok(intro.line/intro.size>=1.5);
   }
   if(route==="/for-businesses") {
    const pricing=page.locator(".website-pricing");for(const e of await pricing.locator("h2, :scope > p:not(.pricing-disclosure), .pricing-panels li, .pricing-panels strong, .pricing-panels span").all())assert.equal(await e.evaluate(e=>getComputedStyle(e).textAlign),"center");
    const promise=await pricing.locator(".pricing-promise").evaluate(e=>({size:parseFloat(getComputedStyle(e).fontSize),weight:Number(getComputedStyle(e).fontWeight)}));assert.ok(promise.size>=22&&promise.size<=24&&promise.weight>=700);
    for(const card of await page.locator(".entry-card").all()){assert.equal(await card.evaluate(e=>e.tagName),"A");assert.equal(await card.locator("a,button,input,select,textarea").count(),0);assert.ok((await card.locator("svg").boundingBox()).width>=44);}
   }
  }
  assert.equal(await page.locator('img[src*="jobfray-builder"],img[srcset*="jobfray-builder"]').count(),0);
  assert.equal(await page.getByRole("button",{name:"Install App",exact:true}).count(),route==="/"?1:0);
  evidence.checks.push(route+" at four widths");
 }
 await page.goto(origin+"/for-businesses");
 for(const card of await page.locator(".entry-card").all()) {
  await page.mouse.move(0,0);const normalBorder=await card.evaluate(e=>getComputedStyle(e).borderColor);await card.hover();assert.notEqual(await card.evaluate(e=>getComputedStyle(e).borderColor),normalBorder);await page.mouse.move(0,0);await card.focus();await page.keyboard.press("Shift+Tab");await page.keyboard.press("Tab");const style=await card.evaluate(e=>({focus:e.matches(":focus-visible"),outline:getComputedStyle(e).outlineStyle,width:parseFloat(getComputedStyle(e).outlineWidth)}));assert.equal(style.focus,true);assert.equal(style.outline,"solid");assert.ok(style.width>=3);
  const href=await card.getAttribute("href");await page.keyboard.press("Enter");await page.waitForURL(origin+href);await page.goto(origin+"/for-businesses");
 }
 evidence.checks.push("48px centered icons, full-width aligned landing buttons, centered pricing and keyboard-clickable cards");
 await page.goto(origin+"/");await page.getByRole("link",{name:/Build my website/}).click();await page.waitForURL(origin+"/for-businesses");
 for(const [title,entry] of [["Start a Business","start"],["Get Your Business Online","online"],["Grow Your Business","grow"]]){
  await page.locator(".entry-card").filter({has:page.getByRole("heading",{name:title,exact:true})}).click();await page.waitForURL(origin+"/register?entry="+entry);await page.getByRole("heading",{name:"Create your free business account",exact:true}).waitFor();await page.waitForFunction(({key,value})=>sessionStorage.getItem(key)===value,{key:contextKey,value:entry});assert.equal(await page.locator(".auth-panel .eyebrow").textContent(),title);await page.locator(".public-header-actions").getByRole("link",{name:"Sign in",exact:true}).click();assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),contextKey),entry);await page.goto(origin+"/for-businesses");
 }
 await page.goto(origin+"/register?entry=admin");assert.equal(await page.locator(".auth-panel .eyebrow").textContent(),"JobFray for businesses");
 const storageBlocked=await browser.newContext();await storageBlocked.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());await storageBlocked.addInitScript(()=>{Storage.prototype.setItem=function(){throw new DOMException("Blocked","SecurityError");};});const blocked=await storageBlocked.newPage();const blockedErrors=[];blocked.on("pageerror",e=>blockedErrors.push(e.message));await blocked.goto(origin+"/register?entry=online");await blocked.getByLabel("Email",{exact:true}).waitFor();assert.equal(await blocked.getByRole("button",{name:"Create free account",exact:true}).isEnabled(),true);assert.equal(blockedErrors.length,0);await storageBlocked.close();
 evidence.checks.push("three registration destinations; context survives navigation; invalid context rejected; blocked storage does not block registration");
 for(const [oldPath,destination] of [["/start-a-business","/register?entry=start"],["/get-your-business-online","/register?entry=online"],["/grow-your-business","/register?entry=grow"],["/online-mobile-businesses","/register?entry=online"],["/storefront-businesses","/register?entry=grow"],["/how-it-works","/find#fees"]]){const r=await context.request.get(origin+oldPath,{maxRedirects:0});assert.equal(r.status(),308);assert.equal(r.headers().location,destination);}
 evidence.checks.push("all six legacy redirects");
 await page.goto(origin+"/");await page.getByRole("link",{name:/Find a business/}).click();await page.waitForURL(origin+"/find");await page.getByLabel("What are you looking for?",{exact:true}).fill(id);await page.getByLabel("Where? (ZIP code)",{exact:true}).fill("78701");assert.equal(await page.locator('select[name="mode"]').count(),0);await page.getByRole("combobox",{name:/^How would you like to receive it\?/}).selectOption("STOREFRONT");await page.getByRole("button",{name:"Find businesses",exact:true}).click();await page.getByRole("link",{name:"Acceptance Workshop "+id,exact:true}).waitFor();assert.ok(!new URL(page.url()).searchParams.has("lat"));await page.waitForLoadState("networkidle");assert.equal(await page.evaluate(async()=> (await navigator.permissions.query({name:"geolocation"})).state),"granted");await context.setGeolocation({latitude:30.2672,longitude:-97.7431});await page.getByRole("button",{name:"Use my location",exact:true}).click();await page.waitForURL(url=>url.searchParams.get("lat")==="30.2672");assert.equal(new URL(page.url()).searchParams.get("q"),id);await page.getByRole("link",{name:"Acceptance Workshop "+id,exact:true}).waitFor();assert.ok(!(await page.content()).includes("100 Test Lane"));
 await page.locator(".payment-disclosures summary").click();for(const width of [320,1280]){await page.setViewportSize({width,height:900});await scan("expanded disclosures "+width);}assert.ok((await page.locator(".payment-disclosures").textContent()).includes("$3"));assert.ok((await page.locator(".payment-disclosures").textContent()).includes("Quote requests are free"));
 evidence.checks.push("actual sandbox text/ZIP/mode/fulfillment search results; explicit mocked geolocation; private address excluded; fee disclosures accessible");
 await page.goto(origin+"/login");await page.keyboard.press("Tab");assert.equal(await page.getByRole("link",{name:"Skip to content",exact:true}).evaluate(e=>e===document.activeElement),true);await page.keyboard.press("Tab");assert.equal(await page.getByRole("link",{name:"JobFray home",exact:true}).evaluate(e=>e===document.activeElement),true);await page.keyboard.press("Tab");assert.equal(await page.locator(".public-header-actions a").evaluate(e=>e===document.activeElement),true);
 await page.setViewportSize({width:320,height:900});await context.setOffline(true);await page.getByRole("status").filter({hasText:"You are offline."}).waitFor();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,"offline warning overflow");await context.setOffline(false);
 const dashboard=await owner.newPage();await dashboard.goto(origin+"/dashboard");await dashboard.getByRole("heading",{name:"Acceptance Workshop "+id,exact:true}).waitFor();for(const tab of ["Offerings","Availability","Website content","Website design","Publish & share","Notifications"])assert.equal(await dashboard.getByRole("button",{name:tab,exact:true}).count(),1);await dashboard.getByRole("button",{name:"Website design",exact:true}).click();await dashboard.getByLabel("Headline",{exact:true}).waitFor();assert.equal(await dashboard.getByRole("button",{name:"Sign out",exact:true}).count(),1);assert.equal(await dashboard.getByRole("button",{name:"Install App",exact:true}).count(),1);
 evidence.checks.push("keyboard header navigation; actual sandbox dashboard controls and builder preserved");assert.equal(evidence.pageErrors.length,0,JSON.stringify(evidence.pageErrors));console.log(JSON.stringify({checks:evidence.checks,axeScans:evidence.accessibility.length,axeViolations:0,screenshots:evidence.screenshots.length}));
} finally {await writeFile(resolve(output,"browser-results.json"),JSON.stringify(evidence,null,2));await browser?.close();if(server.exitCode===null){const done=new Promise(r=>server.once("exit",r));server.kill();await done;}}
