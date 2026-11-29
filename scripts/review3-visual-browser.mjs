// Local black-box acceptance; external provider networking is blocked.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {mkdir,writeFile} from "node:fs/promises";
import net from "node:net";
import {resolve} from "node:path";
import {chromium} from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {localBrowserOptions} from "./local-browser-options.mjs";
const probe=net.createServer();await new Promise(r=>probe.listen(0,"127.0.0.1",r));const port=probe.address().port;await new Promise(r=>probe.close(r));
const origin=`http://127.0.0.1:${port}`,output=resolve("artifacts/review3/visual");await mkdir(output,{recursive:true});
const clean=Object.fromEntries(Object.entries(process.env).filter(([k])=>["PATH","SYSTEMROOT","WINDIR","COMSPEC","PATHEXT","TEMP","TMP","USERPROFILE","APPDATA","LOCALAPPDATA"].includes(k.toUpperCase())));
const server=spawn(process.execPath,["--import","./scripts/verification-network-guard.mjs","node_modules/next/dist/bin/next","start","--hostname","127.0.0.1","--port",String(port)],{env:{...clean,JOBFRAY_SANDBOX:"1",JOBFRAY_LOCAL_TEST:"1",JOBFRAY_PUBLIC_ORIGIN:origin,NEXT_TELEMETRY_DISABLED:"1"},stdio:["ignore","pipe","pipe"]});
let logs="",browser;server.stdout.on("data",v=>logs=(logs+v).slice(-12000));server.stderr.on("data",v=>logs=(logs+v).slice(-12000));
const evidence={scans:[],screenshots:[],pageErrors:[],checks:[]};
try{
 let ready=false;for(let i=0;i<160;i++){try{if((await fetch(origin+"/api/health")).ok){ready=true;break;}}catch{}if(server.exitCode!==null)throw Error(logs);await new Promise(r=>setTimeout(r,250));}assert.ok(ready,logs);
 browser=await chromium.launch(localBrowserOptions());
 for(const width of [320,390,768,1280]){
  const context=await browser.newContext({viewport:{width,height:900},isMobile:width<600,hasTouch:width<600});
  await context.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  const page=await context.newPage();page.on("pageerror",e=>evidence.pageErrors.push(e.message));
  for(const [path,name] of [["/","landing"],["/for-businesses","worker"],["/find","find"]]){
   await page.goto(origin+path);await page.locator("h1").first().waitFor();
   assert.equal(await page.locator('meta[name="theme-color"]').getAttribute("content"),"#36454F");
   if(name==="landing"){
    assert.equal(await page.locator(".audience-card").count(),2);
    assert.deepEqual(await page.locator(".purpose-statements p").allTextContents(),["Free websites for independent workers.","A simpler way for customers to find them."]);
    assert.equal(await page.locator(".purpose-statements p").first().evaluate(e=>getComputedStyle(e).backgroundColor),"rgb(172, 225, 175)");
    assert.equal(await page.locator(".purpose-statements p").nth(1).evaluate(e=>getComputedStyle(e).backgroundColor),"rgb(54, 69, 79)");
    assert.equal(await page.locator(".purpose-statements p").first().evaluate(e=>getComputedStyle(e).color),"rgb(54, 69, 79)");
    assert.equal(await page.locator(".purpose-statements p").nth(1).evaluate(e=>getComputedStyle(e).color),"rgb(250, 249, 246)");
   }
   if(name==="worker"){
    assert.equal(await page.locator('a[href="/register"]').count(),1);
    assert.equal(await page.locator(".personalized-address").evaluate(e=>getComputedStyle(e).color),"rgb(250, 249, 246)");
    assert.equal(await page.locator(".personalized-address").evaluate(e=>getComputedStyle(e).backgroundColor),"rgb(54, 69, 79)");
    assert.deepEqual(await page.locator(".worker-introduction li").allTextContents(),["You don't need expensive software or a big advertising budget.","Create your own professional website in about 15 minutes.","Advertise your link wherever you already advertise.","Get your own personalized web address.","No registration or renewal fees."]);
    assert.equal(await page.locator(".worker-pricing h2").textContent(),"Websites are free. Seriously.");
    assert.deepEqual(await page.locator(".worker-pricing li").allTextContents(),["No setup fees.","No subscriptions.","No commissions.","No paid upgrades.","No card required."]);
    assert.equal(await page.locator(".starting-section").evaluate(e=>getComputedStyle(e).backgroundColor),"rgb(54, 69, 79)");
    assert.equal(await page.locator(".starting-section .button").evaluate(e=>getComputedStyle(e).backgroundColor),"rgb(172, 225, 175)");
    assert.equal(await page.locator(".starting-question").evaluate(e=>getComputedStyle(e).color),"rgb(250, 249, 246)");
    assert.equal(await page.locator(".starting-section .button").evaluate(e=>getComputedStyle(e).color),"rgb(54, 69, 79)");
    assert.ok(await page.locator(".starting-question").evaluate(e=>Number(getComputedStyle(e).fontWeight)>=600&&parseFloat(getComputedStyle(e).fontSize)>=24));
   }
   if(name==="find"){
    assert.equal(await page.locator('form[role="search"] input').count(),2);assert.equal(await page.locator('form[role="search"] select').count(),0);
    assert.equal(await page.getByRole("button",{name:"Use my location",exact:true}).count(),0);assert.equal(await page.getByText("Filter results",{exact:true}).count(),0);
    await page.getByLabel("What service do you need?",{exact:true}).focus();await page.keyboard.press("Tab");assert.equal(await page.getByLabel("ZIP code",{exact:true}).evaluate(e=>e===document.activeElement),true);
    await page.keyboard.press("Tab");assert.equal(await page.getByRole("button",{name:"Find Local Workers",exact:true}).evaluate(e=>e===document.activeElement),true);
   }
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,`${name} overflow at ${width}`);
   const scan=await new AxeBuilder({page}).withTags(["wcag2a","wcag2aa","wcag21aa"]).analyze();evidence.scans.push({name,width,violations:scan.violations});assert.equal(scan.violations.length,0,JSON.stringify(scan.violations));
   if(width===390||width===1280){const path=resolve(output,`${name}-${width}.png`);await page.screenshot({path,fullPage:true});evidence.screenshots.push(path);}
  }
  await page.goto(origin+"/find?zip=%2078701%20");assert.equal(await page.locator('p[role="alert"]').count(),0,await page.locator('p[role="alert"]').allTextContents());assert.equal(await page.getByLabel("ZIP code",{exact:true}).inputValue(),"78701");
  await page.goto(origin+"/find?zip=78701&q=zzjobfrayvisualnomatch");await page.getByRole("heading",{name:"No matching workers found in this area.",exact:true}).waitFor();assert.equal(await page.locator('p[role="alert"]').count(),0);
  const response=await context.request.get(origin+"/manifest.webmanifest"),manifest=await response.json();assert.equal(manifest.theme_color,"#36454F");assert.equal(manifest.background_color,"#FAF9F6");assert.match(response.headers()["cache-control"]??"",/no-cache|no-store|max-age=0/);
  await context.close();
 }
 assert.equal(evidence.pageErrors.length,0,JSON.stringify(evidence.pageErrors));evidence.checks.push("Exact served theme/manifest/cache headers; two purpose blocks; five pricing benefits; single registration entry; contrasting CTA; simplified keyboard search; ZIP-only normalization and genuine zero results");
 console.log(JSON.stringify({checks:evidence.checks,scans:evidence.scans.length,violations:0,screenshots:evidence.screenshots.length}));
}finally{
 await writeFile(resolve(output,"results.json"),JSON.stringify(evidence,null,2));await browser?.close();
 if(server.exitCode===null){const stopped=new Promise(r=>server.once("exit",r));server.kill();await stopped;}
}
